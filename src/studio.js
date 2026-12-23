import * as T from 'three'
import { rigSpider } from './spider.js'
import { Crawler } from './movement.js'
import { createLooks } from './looks.js'
import { createWake } from './wake.js'
import { createWings } from './wings.js'

// Same camera canvas, separate pose and materials so trying an item never
// moves the player, advances a run or changes the spider in a paused game.
export function createStudio(renderer, model) {
  const scene = new T.Scene()
  const spider = rigSpider(model)
  const p = new Crawler([])
  p.p.set(0, 0.3, 0)
  p.facing.set(0, 0, -1)
  const preview = createLooks(model)
  const wings = createWings(scene, model)
  const wake = createWake(scene, model)
  const camera = new T.PerspectiveCamera(36, 1, 0.02, 80)
  const rig = {
    camera,
    showBody: true,
    first: false,
    preview: true,
    options: { effects: true, reduceTilt: false },
  }
  const sun = new T.DirectionalLight(0xfff2df, 2.2)
  sun.position.set(2, 4, -3)
  const rim = new T.DirectionalLight(0x79ceff, 4)
  rim.position.set(-2, 2, 3)
  scene.add(model, sun, rim, new T.HemisphereLight(0xfff9ff, 0xf6c4ff, 1.6))

  const tint = { value: new T.Color() }
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { tint },
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `
      varying vec2 v;
      uniform vec3 tint;
      void main(){
        vec2 p=v-vec2(.724,.62);
        float light=exp(-14.*dot(p*vec2(1.5,1.),p*vec2(1.5,1.)));
        vec3 col=mix(vec3(.004,.003,.019),vec3(.023,.016,.065),v.y);
        col+=(vec3(.028,.023,.07)+tint*.11)*light;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -100
  scene.add(backdrop)
  const plinth = new T.Group()
  const base = new T.Mesh(
    new T.CylinderGeometry(1.06, 1.02, 0.09, 80),
    new T.MeshStandardMaterial({ color: 0x252244, roughness: 0.85 }),
  )
  base.position.y = -0.047
  plinth.add(base)
  const neon = new T.MeshBasicMaterial()
  for (const r of [0.97, 1.06]) {
    const ring = new T.Mesh(new T.TorusGeometry(r, 0.006, 6, 100), neon)
    ring.rotation.x = Math.PI / 2
    ring.position.y = r > 1 ? -0.017 : 0.003
    plinth.add(ring)
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.5),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 v; void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 v;void main(){gl_FragColor=vec4(.018,.01,.06,.83*(1.-smoothstep(.08,.49,length(v-.5))));}',
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.005
  plinth.add(shadow)
  scene.add(plinth)
  let lastSlot,
    clock = 0
  return (dt, { slot, look, wing, trail, angle, color }) => {
    const airborne = slot !== 'look'
    dt = Math.min(dt, 1 / 24)
    clock += dt
    preview(look)
    preview.update(dt)
    plinth.visible = !airborne
    p.grounded = !airborne
    p.gliding = airborne
    p.v.set(0, 0, airborne ? -13 : 0)
    p.glideBank = airborne ? 0.18 * Math.sin(clock * 1.7) : 0
    p.p.y = airborne ? 0.5 + 0.05 * Math.sin(clock * 2) : 0.3
    const trails = slot === 'trail'
    const showBack = ['widow', 'regent', 'neon', 'koi'].includes(look)
    const yaw =
      (trails ? 1.38 : airborne ? 0.28 : showBack ? 2.48 : 0.76) + angle + Math.sin(clock * 0.49) * 0.2
    const radius = airborne ? (trails ? 10.8 : 9.6) : 4.75
    const elevation = trails ? 0.54 : airborne ? 0.96 : showBack ? 0.87 : 0.53
    const height = airborne ? 0.5 : 0.19,
      depth = trails ? 1.22 : 0
    const width = innerWidth,
      h = innerHeight
    const aspect = width / h
    camera.setViewOffset(width, h, -width * 0.22, h * 0.097, width, h)
    const r = radius * Math.max(1, 1.73 / aspect)
    camera.position.set(
      r * Math.cos(elevation) * Math.sin(yaw),
      height + r * Math.sin(elevation),
      depth - r * Math.cos(elevation) * Math.cos(yaw),
    )
    camera.lookAt(0, height, depth)
    tint.value.set(color)
    rim.color.copy(tint.value).lerp(sun.color, 0.33)
    neon.color.copy(tint.value)
    rig.options.effects = trails
    rig.options.wing = wing
    rig.options.trail = trail
    const frame = lastSlot === slot ? dt : 0.35
    spider.animate(frame, p)
    wings(p, rig, frame)
    wake(p, rig, frame)
    lastSlot = slot
    renderer.render(scene, camera)
  }
}
