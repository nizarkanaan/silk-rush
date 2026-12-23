import * as T from 'three'

// Seed the cycle from local time once. Advancing on city time keeps a shower
// still while the game is paused. Streets take longer to dry than the air.
export function weatherAt(seconds, mode = 'auto', night = 0, out = {}) {
  const { smoothstep } = T.MathUtils
  const shower = seconds % 360
  const stars = seconds % 720
  const auto = mode === 'auto'
  out.sunset = Math.sin((seconds * Math.PI) / 120)
  out.rain = auto
    ? smoothstep(shower, 100, 112) * (1 - smoothstep(shower, 144, 158))
    : Number(mode === 'rain')
  out.wet = auto ? smoothstep(shower, 102, 121) * (1 - smoothstep(shower, 154, 221)) : out.rain
  const intensity = auto
    ? smoothstep(stars, 275, 279) * (1 - smoothstep(stars, 309, 313))
    : Number(mode === 'meteors')
  out.starGlow = intensity * smoothstep(night, 0.55, 1)
  out.meteors = out.starGlow > 0
  return out
}

// Both kinds of streaks share one small batch of quads. Keep the rain in
// world space for parallax and the shooting stars fixed to the celestial sky.
export function createWeather(scene, touch) {
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex([0, 1, 2, 2, 3, 0])
  geometry.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3))
  const count = touch ? 900 : 2100
  let seed = 5263
  const seeds = Float32Array.from({ length: count * 3 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  })
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 3))
  const uniforms = { clock: { value: 0 }, strength: { value: 0 }, meteors: { value: false } }
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms,
    vertexShader: `
      uniform float clock, strength;
      uniform bool meteors;
      attribute vec3 seed;
      varying vec2 trail;
      varying vec4 tint;
      void main() {
        trail = position.xy;
        vec3 p;
        if(meteors) {
          // Spread successive paths around the dome using the golden angle.
          float i = float(gl_InstanceID);
          float cycle = clock * .2 + i / 36.;
          float age = fract(cycle) * (2.8 + seed.z);
          float a = (floor(cycle)*36.-i)*2.4;
          vec3 radial = vec3(cos(a),0.,sin(a));
          vec3 across = vec3(-radial.z,0.,radial.x);
          vec3 start = radial + vec3(0.,.36 + .87 * seed.z,0.);
          vec3 path = across * .67 - vec3(0.,.29 + .32 * seed.y,0.);
          vec3 head = start + path * (age - .44 * trail.x);
          vec3 width = normalize(cross(start,path)) * .015 * trail.y;
          p = mat3(viewMatrix) * normalize(head + width) * 394.;
          float glow = smoothstep(0.,.14,age)*(1.-smoothstep(.62,1.,age));
          tint = vec4(mix(vec3(.29,.76,1.),vec3(1.,.64,.28),seed.x),glow*strength);
        } else {
          vec3 fall = vec3(1.35,-10.-5.*seed.z,.48);
          vec3 offset = mod(seed*24. + fall*clock - cameraPosition + 12.,24.)-12.;
          float d = length(offset);
          vec3 velocity = mat3(viewMatrix) * fall;
          p = mat3(viewMatrix) * offset - velocity * trail.x * .026;
          vec2 width = vec2(-velocity.y,velocity.x);
          p.xy += width / max(.01,length(width)) * trail.y * .0022 * d;
          float fade = smoothstep(1.3,3.8,d)*(1.-smoothstep(9.,12.,d));
          tint = vec4(.57,.78,1.,strength*fade*(.23+.31*seed.x));
        }
        gl_Position = projectionMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform bool meteors;
      varying vec2 trail;
      varying vec4 tint;
      void main() {
        float shine = 1.-abs(trail.y);
        if(meteors) {
          float core = 1.-smoothstep(.0,.26,abs(trail.y));
          float head = length(vec2((trail.x-.055)*22.,trail.y*1.55));
          shine = (core + .18*shine*shine)*smoothstep(.04,.09,trail.x) + 2.5*max(0.,1.-head);
        }
        gl_FragColor = vec4(tint.rgb*shine,tint.a*(1.-trail.x));
        #include <colorspace_fragment>
      }`,
  })
  const streaks = new T.Mesh(geometry, material)
  streaks.frustumCulled = false
  scene.add(streaks)
  const state = {}
  let seconds = (Date.now() / 1000) % 720
  function update(dt, { options, night }) {
    seconds += dt
    weatherAt(seconds, options.weather, night, state)
    const { meteors, rain, starGlow } = state
    streaks.visible = meteors || rain > 0
    if (!streaks.visible) return
    streaks.renderOrder = meteors ? -4 : 0
    uniforms.clock.value = seconds
    uniforms.meteors.value = meteors
    uniforms.strength.value = (meteors ? starGlow : rain) * (options.reduceTilt ? 0.6 : 1)
    geometry.instanceCount = meteors ? 36 : options.effects && !options.reduceTilt ? count : 660
  }
  return { state, update }
}
