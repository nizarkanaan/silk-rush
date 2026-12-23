import * as T from 'three'
import { nightMix, keyDirection } from './night.js'
import { Reflector } from 'three/addons/objects/Reflector.js'

// The two bays and the four exposed sides of the island. Cull the mirror pass
// when no nearby stretch of open water intersects the camera frustum.
const seaLevel = -1
const water = [
  [-330, -210, -300, 210],
  [-210, -90, -120, 90],
  [180, -90, 210, 90],
  [-820, -820, -420, 820],
  [420, -820, 820, 820],
  [-420, -820, 420, -420],
  [-420, 360, 420, 820],
  ...[-1, 1]
    .flatMap((s) => [
      [210 * s, 210, 420 * s, 360],
      [210 * s, -420, 420 * s, -210],
    ])
    .map(([a, b, c, d]) => [Math.min(a, c), b, Math.max(a, c), d]),
].map(([x1, z1, x2, z2]) => new T.Box3(new T.Vector3(x1, seaLevel, z1), new T.Vector3(x2, seaLevel, z2)))

const shader = {
  name: 'TidalWater',
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    time: { value: 0 },
    mirror: { value: 0 },
    wake: { value: new T.Vector3(0, 0, -10) },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec3 point;
    varying vec4 reflected;
    void main() {
      point=(modelMatrix*vec4(position,1.)).xyz;
      reflected=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
  fragmentShader: `
    varying vec3 point;
    varying vec4 reflected;
    uniform sampler2D tDiffuse;
    uniform float time, mirror, night;
    uniform vec3 wake;
    uniform vec3 keyDirection;
    void main() {
      vec2 p=point.xz;
      vec3 ray=point-cameraPosition;
      float d=length(ray.xz);
      vec2 s=normalize(keyDirection.xz);
      float x=dot(p,vec2(s.y,-s.x)), z=dot(p,s);
      float chop=sin(z*5.+sin(x*1.4+time)+time*2.)*.5+
        sin(z*12.+cos(x+z*.5+time*.72)-time*2.1)*.35;
      chop*=1.-smoothstep(32.,132.,d);
      float age=time-wake.z;
      float radius=distance(p,wake.xy)-8.*age;
      float ring=sin(10.*radius)*(1.-smoothstep(0.,1.2,abs(radius)))*(1.-smoothstep(.08,.42,age));
      float ripple=chop+ring*1.6;
      vec3 base=mix(vec3(.021,.082,.16),vec3(.28,.115,.24),clamp(d/90.,0.,1.));
      base=mix(base,vec3(.011,.026,.11),night*.86);
      if(mirror>0. && reflected.w>0.) {
        vec2 uv=reflected.xy/reflected.w;
        vec2 edge=min(uv,1.-uv);
        float fade=smoothstep(0.,.045,min(edge.x,edge.y));
        uv+=vec2(.003*sin(x+time+chop),.013*ripple);
        vec3 image=texture2D(tDiffuse,clamp(uv,.0,1.)).rgb;
        float grazing=1.-abs(normalize(ray).y);
        base=mix(base,image*vec3(.82,.88,1.)+.014,mirror*fade*(.31+.47*grazing*grazing));
      }
      float light=smoothstep(.9,.999,dot(s,ray.xz/max(d,.001))+ripple*.032);
      base+=.022*chop+vec3(.18,.36,.4)*max(0.,ring);
      base+=mix(vec3(1.,.46,.14),vec3(.23,.69,.94),night)*light*(.18+smoothstep(.35,.65,ripple));
      vec3 haze=mix(vec3(.67,.34,.40),vec3(.114,.052,.30),night);
      gl_FragColor=vec4(mix(base,haze,smoothstep(45.,170.,d)),1.);
      #include <colorspace_fragment>
    }`,
}

export function tidalWater(scene) {
  // Keep the plane fixed so the previous reflection can be projected onto it
  // between updates. Reflector handles the clip plane and target restoration.
  const sea = new Reflector(new T.PlaneGeometry(1900, 1900), {
    textureWidth: 448,
    textureHeight: 256,
    multisample: 0,
    shader,
  })
  sea.getRenderTarget().texture.type = T.UnsignedByteType
  sea.material.uniforms.keyDirection = { value: keyDirection }
  sea.rotation.x = -Math.PI / 2
  sea.position.y = seaLevel
  scene.add(sea)

  const uniforms = sea.material.uniforms
  uniforms.night = nightMix
  const frustum = new T.Frustum()
  const clip = new T.Matrix4()
  const capture = sea.onBeforeRender
  let last = -1
  const previous = new T.Matrix4()
  sea.onBeforeRender = function (renderer, scene, camera) {
    const t = uniforms.time.value
    const interval = previous.equals(clip) ? 0.25 : 1 / 24
    if (uniforms.mirror.value && t - last >= interval) {
      capture.call(this, renderer, scene, camera)
      previous.copy(clip)
      last = t
    }
  }
  return (camera, dt, player, enabled) => {
    const time = (uniforms.time.value += dt)
    uniforms.mirror.value = 0
    if (!enabled || camera.position.y <= seaLevel) return
    // Skip views where all four corner rays point above the horizon, including
    // when the camera has rolled onto a wall.
    const m = camera.matrixWorld.elements,
      p = camera.projectionMatrix.elements
    if (-m[9] >= Math.abs(m[1] / p[0]) + Math.abs(m[5] / p[5])) return
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (let i = 0; i < water.length; i++) {
      const bounds = water[i]
      const d = bounds.distanceToPoint(camera.position)
      // The west and east bays are visible from high up. The narrow outer
      // waterfront stays hidden by the apartment blocks until much closer.
      const range = i < 2 ? 64 : 36
      if (d < range && frustum.intersectsBox(bounds))
        uniforms.mirror.value = Math.max(
          uniforms.mirror.value,
          1 - T.MathUtils.smoothstep(d, range * 0.65, range),
        )
    }
    const wake = uniforms.wake.value
    if (
      player &&
      time - wake.z > 0.42 &&
      Math.hypot(player.x - wake.x, player.z - wake.y) > 0.5 &&
      water.some((b) => b.distanceToPoint(player) < 3)
    ) {
      wake.set(player.x, player.z, time)
    }
  }
}
