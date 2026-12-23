import * as T from 'three'

// Bend the upper canopy in local space, keeping trunks and contact shadows still.
function sway(mesh, wind, blossom) {
  const compile = mesh.material.onBeforeCompile
  mesh.material.onBeforeCompile = (shader, renderer) => {
    compile.call(mesh.material, shader, renderer)
    shader.uniforms.wind = wind
    shader.uniforms.crownOffset = { value: blossom ? 3.6 : 0 }
    shader.vertexShader =
      'uniform vec2 wind; uniform float crownOffset;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      float phase = dot(instanceMatrix[3].xz, vec2(.12, .17)) + wind.x * 1.45;
      float gust = sin(phase) + .35 * sin(phase * 2.17 + position.y);
      transformed.xz += vec2(.085, .04) * gust * wind.y * smoothstep(1.55, 4.4, position.y + crownOffset);`,
      )
  }
}

export function createBreeze(scene) {
  const wind = { value: new T.Vector2() }
  const positions = [],
    seeds = []
  let state = 2713
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  // The motes repeat in world space, fading before the edge of the moving volume.
  for (let i = 0; i < 480; i++) {
    positions.push(random(), random(), random())
    seeds.push(0, random())
  }
  const matrix = new T.Matrix4()
  scene.traverse((mesh) => {
    const blossom = mesh.name === 'Blossoms'
    if (!mesh.isInstancedMesh || (!blossom && mesh.name !== 'Laurel')) return
    sway(mesh, wind, blossom)
    if (blossom)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        positions.push(...matrix.elements.slice(12, 15))
        seeds.push(1, random())
      }
  })

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seeds, 2))
  const center = { value: new T.Vector3() }
  const material = new T.ShaderMaterial({
    uniforms: { wind, center },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform vec2 wind;
      uniform vec3 center;
      attribute vec2 seed;
      varying vec4 tint;
      varying vec2 spin;
      void main() {
        float t = wind.x;
        float a = t + seed.y * 37.;
        vec3 p;
        float size;
        if (seed.x > .5) {
          float age = fract(seed.y + t * (.12 + seed.y * .045));
          p = position + vec3(4.*age + .5*cos(a*2.), .25-4.1*age, .7*sin(a*1.8) - sign(position.z-165.)*5.*age);
          spin = vec2(cos(a*2.7), sin(a*2.7));
          size = 66. + 24.*sin(a*4.);
          tint = vec4(1., .43, .31, .68*sin(age*3.14159));
        } else {
          vec3 drift = vec3(.47*t, .8*sin(a*.6), .16*t + .6*cos(a));
          p = center + mod(position*32. + drift - center + 16., 32.) - 16.;
          spin = vec2(0.);
          size = 26. + seed.y*17.;
          tint = vec4(1.,.76,.37,(.31+.16*sin(a*2.)) * (1.-smoothstep(10.,16.,length(p-center))));
        }
        vec4 view = viewMatrix * vec4(p,1.);
        float d = -view.z;
        tint.a *= smoothstep(1.,3.,d)*(1.-smoothstep(22.,36.,d));
        gl_PointSize = clamp(size / max(1.,d), 1.5, 5.+seed.x*7.);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec2 spin;
      void main() {
        vec2 q = gl_PointCoord * 2. - 1.;
        bool petal = dot(spin,spin) > .5;
        if (petal) q = vec2(dot(q,spin),dot(q,vec2(-spin.y,spin.x))*1.85);
        gl_FragColor = vec4(tint.rgb,tint.a*(1.-smoothstep(petal ? .55 : .0,1.,length(q))));
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  scene.add(points)
  return (camera, dt, position, effectsEnabled) => {
    points.visible = effectsEnabled
    wind.value.y = effectsEnabled ? 1 : 0
    if (!effectsEnabled) return
    wind.value.x += dt
    center.value.copy(position)
  }
}
