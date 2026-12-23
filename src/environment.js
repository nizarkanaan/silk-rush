import * as T from 'three'
import { nightMix } from './night.js'

// A merged prop is still one draw. Preserve the Blender finishes as three bytes
// per vertex rather than making a separate material and draw for every part.
export function packFinish(g, material) {
  const { roughness, metalness, emissive, color } = material
  const emission = Math.max(emissive.r, emissive.g, emissive.b) / Math.max(0.00001, color.r, color.g, color.b)
  const values = new Uint8Array(3 * g.attributes.position.count)
  const bytes = [roughness, metalness, emission].map((f) => Math.round(255 * T.MathUtils.clamp(f, 0, 1)))
  for (let i = 0; i < values.length; i += 3) values.set(bytes, i)
  g.setAttribute('finish', new T.BufferAttribute(values, 3, true))
}

export function kitMaterial() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 finish; varying vec3 vFinish;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finish;')
    shader.fragmentShader =
      'varying vec3 vFinish;\n' +
      shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `
      roughnessFactor=vFinish.x;
      metalnessFactor=vFinish.y;
      totalEmissiveRadiance+=vFinish.z*diffuseColor.rgb;
      #include <lights_physical_fragment>`,
      )
  }
  return mat
}

// Photograph the original sky and skyline in linear HDR once for each time of
// day. The lower half of the sphere reflects shaded streets rather than sky.
function capture(renderer, sky, skyline, amount) {
  const scene = new T.Scene()
  const cube = new T.WebGLCubeRenderTarget(128, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    depthBuffer: false,
  })
  const camera = new T.CubeCamera(0.1, 500, cube)
  const shader = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    // A transient shower at startup must not tint the permanent reflection probes.
    uniforms: {
      ...sky.material.uniforms,
      night: { value: amount },
      rain: { value: 0 },
      tone: { value: 0 },
      city: { value: skyline },
    },
    vertexShader: sky.material.vertexShader,
    fragmentShader:
      'uniform sampler2D city;\n' +
      sky.material.fragmentShader.replace(
        'gl_FragColor=vec4(sky,1.);',
        `
      float angle=atan(d.x,d.z)*.15915494;
      vec4 towers=texture2D(city,vec2(angle,clamp(.40+d.y*1.56,0.,1.)));
      vec3 wall=mix(vec3(.14,.095,.20),vec3(.022,.028,.098),night);
      vec3 windows=mix(vec3(1.8,.54,.095),vec3(.29,.7,1.7),step(.48,hash(floor(vec2(angle*180.,d.y*63.)))));
      vec3 blocks=wall+towers.rgb*vec3(.30,.26,.45)+windows*smoothstep(.24,.68,towers.g);
      sky=mix(sky,blocks,towers.a*(1.-smoothstep(.32,.42,d.y)));
      sky=mix(sky,wall*.62,smoothstep(.08,.44,-d.y));
      gl_FragColor=vec4(sky,1.);`,
      ),
  })
  scene.add(new T.Mesh(sky.geometry, shader))
  camera.update(renderer, scene)
  shader.dispose()
  return cube.texture
}

// Evaluate the reflected light with Three's standard BRDF. Filter increasingly
// broad lobes on rough surfaces. The hemisphere supplies the diffuse baseline.
const reflectSky = `
  #include <lights_fragment_maps>
  if(useSkyLight) {
    float rough=material.roughness;
    vec3 r=reflect(-geometryViewDir,geometryNormal);
    vec3 dir=inverseTransformDirection(normalize(mix(r,geometryNormal,rough*rough)),viewMatrix);
    float lod=clamp(rough*7.5-.74,.0,6.);
    vec3 reflected=textureLod(sunsetCube,dir,lod).rgb;
    if(skyBlend>.0) reflected=mix(reflected,textureLod(midnightCube,dir,lod).rgb,skyBlend);
    // Glass and enamel keep crisp glints. Low-frequency surfaces pick up a
    // hint of coloured bounce without bleaching the indigo building shadows.
    radiance+=reflected*mix(2.48,.42,smoothstep(.18,.65,rough));
    iblIrradiance+=reflected*rough*.24;
  }`

export function createEnvironment(renderer, scene, sky, skyline) {
  const enabled = { value: false },
    sunset = { value: null },
    midnight = { value: null }
  const supported = renderer.extensions.has('EXT_color_buffer_float')
  const prepared = new Set()
  const shadowFilter = T.ShaderChunk.lights_fragment_begin.replace(
    'directionalLightShadow.shadowRadius,',
    'directionalLightShadow.shadowRadius * (.86 + 1.55*smoothstep(20.,136.,-geometryPosition.z)),',
  )
  scene.traverse((obj) => {
    const mat = obj.material
    if (!mat?.isMeshStandardMaterial || prepared.has(mat)) return
    prepared.add(mat)
    const compile = mat.onBeforeCompile,
      key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-sky'
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      Object.assign(shader.uniforms, {
        sunsetCube: sunset,
        midnightCube: midnight,
        skyBlend: nightMix,
        useSkyLight: enabled,
      })
      shader.fragmentShader =
        'uniform samplerCube sunsetCube,midnightCube; uniform float skyBlend; uniform bool useSkyLight;\n' +
        shader.fragmentShader
          .replace('#include <lights_fragment_begin>', shadowFilter)
          .replace('#include <lights_fragment_maps>', reflectSky)
    }
  })
  return (effects) => {
    enabled.value = !!effects && supported
    if (enabled.value && !sunset.value) {
      // CubeCamera renders a separate unlit scene. It must not consume the
      // one-off request to bake the city's directional shadow atlas.
      const refresh = renderer.shadowMap.needsUpdate
      sunset.value = capture(renderer, sky, skyline, 0)
      midnight.value = capture(renderer, sky, skyline, 1)
      renderer.shadowMap.needsUpdate = refresh
    }
  }
}
