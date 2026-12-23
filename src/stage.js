import * as T from 'three'
import { createNight, skyFragment } from './night.js'
import { createHoops } from './hoops.js'
import { createNursery } from './rescue.js'
import { createWake } from './wake.js'
import { createWings } from './wings.js'
import { createSpider } from './spider.js'
import { createMoths } from './moths.js'
import { createTide } from './tide.js'
import { createStudio } from './studio.js'
import { createLooks } from './looks.js'
import { createGhost } from './ghost.js'
import { createWorld } from './world.js'
import { horizon } from './horizon.js'
import { RADIUS } from './collision.js'
import { createLighting } from './lighting.js'
import { createBreeze } from './breeze.js'
import { updateSurfaces } from './surfaces.js'

function sunset(scene) {
  scene.fog = new T.Fog(0xd79cac, 48, 266)
  const sky = new T.Mesh(
    new T.SphereGeometry(410, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { drift: { value: 0 } },
      depthWrite: false,
      vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: skyFragment,
    }),
  )
  scene.add(sky, new T.HemisphereLight(0xffefff, 0xb4a0c2, 1.65))
  const sun = new T.DirectionalLight(0xffd1a4, 2.5)
  sun.position.set(-0.715, 0.365, -1).multiplyScalar(775)
  sun.castShadow = true
  sun.shadow.mapSize.set(3072, 3072)
  Object.assign(sun.shadow.camera, { left: -595, right: 595, top: 435, bottom: -188, near: 0.1, far: 1490 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.08
  sun.shadow.bias = -0.00025
  scene.add(sun)
  return { sky, sun }
}

function makeGate(color) {
  const group = new T.Group()
  for (const [r, width, opacity] of [
    [1, 0.048, 1],
    [1.085, 0.009, 0.85],
    [1, 0.12, 0.15],
  ]) {
    group.add(
      new T.Mesh(
        new T.TorusGeometry(r, width, 8, 64),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      ),
    )
  }
  group.add(
    new T.Mesh(
      new T.CircleGeometry(1, 48),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ),
  )
  return group
}

function makeShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')
  const glow = ctx.createRadialGradient(48, 48, 1, 48, 48, 48)
  glow.addColorStop(0, 'rgba(11,6,23,.88)')
  glow.addColorStop(0.53, 'rgba(14,6,27,.5)')
  glow.addColorStop(1, 'rgba(9,4,21,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 96, 96)
  return new T.Mesh(
    new T.PlaneGeometry(1.7, 1.65).rotateX(-Math.PI * 0.5),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  )
}

export async function buildStage(canvas) {
  const scene = new T.Scene()
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.shadowMap.type = T.PCFShadowMap
  const { sky, sun } = sunset(scene)
  const lighting = createLighting(renderer, sun)
  const skyline = horizon(scene)
  const [world, spider] = await Promise.all([createWorld(scene), createSpider()])
  const night = createNight(scene, sky, sun)
  const drawHoops = createHoops(scene)
  const drawNursery = createNursery(scene)
  const drawWake = createWake(scene, spider.root)
  const drawWings = createWings(scene, spider.root)
  const moths = createMoths(scene, world.boxes)
  const tideMoth = createMoths(scene, world.boxes, [[45, 45, -162, 0, -4, 0.68]])
  const drawTide = createTide(scene)
  const drawGhost = createGhost(scene, spider.root)
  const previewModel = spider.root.clone()
  let studio
  function preview(dt, view) {
    studio ??= createStudio(renderer, previewModel)
    studio(dt, view)
  }
  const setLook = createLooks(spider.root)
  const breeze = createBreeze(scene)
  for (const mesh of scene.children)
    if (mesh.castShadow && mesh.material?.isMeshStandardMaterial && !mesh.isInstancedMesh)
      mesh.material.shadowSide = T.DoubleSide
  const shadow = makeShadow()
  // The static shadow map is baked once. A contact decal follows the moving feet.
  spider.root.traverse((child) => {
    child.castShadow = false
    if (!child.isMesh) return
    // Warm edge lighting keeps dark legs legible against the shadowed streets.
    child.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float rim = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);
        outgoingLight += mix(vec3(.16,.13,.26),vec3(.95,.41,.082),smoothstep(-.45,.82,normal.y))*rim;
        #include <opaque_fragment>
      `,
      )
    }
  })
  const silk = new T.Mesh(
    new T.CylinderGeometry(0.015, 0.026, 1, 7),
    new T.MeshBasicMaterial({ color: 0xfffdf1 }),
  )
  const anchor = new T.Mesh(new T.IcosahedronGeometry(0.105, 1), new T.MeshBasicMaterial({ color: 0xffdd55 }))
  const gates = [makeGate(0xffdc36), makeGate(0xfff8dd)]
  const strands = [silk, silk.clone()]
  const ends = [anchor, anchor.clone()]
  scene.add(spider.root, shadow, ...strands, ...ends, ...gates)
  const yAxis = new T.Vector3(0, 1, 0)
  const temp = new T.Vector3()
  const origin = new T.Vector3()

  function resize(camera) {
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.6, Math.sqrt(2400000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    lighting.resize(canvas.width, canvas.height)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }

  function draw(p, rig, run, dt) {
    const cam = rig.camera
    night(rig.night ?? 0, dt, cam)
    // From the towers the streets are already 268 m away. Thin the haze
    // with altitude to keep the lower rooftops readable during a dive.
    scene.fog.far = T.MathUtils.lerp(
      266 + 66 * (rig.night ?? 0),
      405,
      T.MathUtils.smoothstep(cam.position.y, 35, 255),
    )
    sky.position.copy(cam.position)
    sky.material.uniforms.drift.value += dt * 0.025
    const effects = rig.options.effects
    skyline(cam, dt, p.p, effects)
    updateSurfaces(dt, p.p, effects)
    breeze(cam, dt, p.p, effects)
    moths.draw(!run)
    tideMoth.draw(run?.water != null && (!run.caughtAt || run.time < run.caughtAt + 0.35))
    drawTide(run?.water ?? null, run?.time ?? 0)
    drawGhost(rig.options.ghost && run ? run.ghost : null, run?.time, p, dt)
    spider.root.visible = rig.showBody
    const contact = spider.animate(dt, p)
    drawWings(p, rig, dt)
    drawWake(p, rig, dt)
    drawNursery(run ? null : rig.rescue, p.p, dt)
    shadow.visible = rig.showBody && !!contact
    if (contact) {
      // Leave clearance for raised walkways and roof trim beneath the feet.
      shadow.position.copy(p.p).addScaledVector(contact, -RADIUS + (contact.y === 1 ? 0.065 : 0.012))
      shadow.quaternion.setFromUnitVectors(yAxis, contact)
    }
    silk.material.color.setHex(p.web?.perfect || p.web?.charge === 1 ? 0xffd337 : 0xfffdf1)
    const first = 1 - T.MathUtils.smoothstep(rig.blend, 0, 0.21)
    const { from, extension } = spider.thread
    origin.copy(from)
    // Extend toward the near plane when the spider fades out. Keep a shared
    // origin so both slingshot strands form a V in first person.
    if (first && p.web) origin.addScaledVector(temp.subVectors(from, p.web.point).normalize(), first * 0.65)
    for (let i = 0; i < strands.length; i++) {
      const silk = strands[i],
        anchor = ends[i]
      const point = p.web?.anchors?.[i] ?? (i === 0 && p.web?.point)
      silk.visible = anchor.visible = !!point
      if (!point) continue
      anchor.position.lerpVectors(from, point, extension)
      anchor.scale.setScalar(0.23 + extension * 0.77)
      anchor.visible = rig.showBody || extension > 0.2
      const length = temp.subVectors(anchor.position, origin).length()
      temp.normalize()
      const width = T.MathUtils.lerp(0.8, 0.105, first)
      silk.position.lerpVectors(origin, anchor.position, 0.5)
      silk.visible = length > 0.001
      silk.scale.set(width, length, width)
      silk.quaternion.setFromUnitVectors(yAxis, temp)
    }
    drawHoops(run)
    gates.forEach((mesh, i) => {
      const g = run?.course.gates[run.index + i]
      mesh.visible = !!g && !g.direction
      if (!mesh.visible) return
      const isZip = run.course.type === 'Precision'
      mesh.position.copy(g.center)
      mesh.scale.setScalar(g.radius * (isZip ? 0.93 : 0.82))
      if (isZip) mesh.lookAt(temp.copy(g.center).add(g.respawn.up))
      else {
        mesh.position.addScaledVector(g.respawn.up, g.radius * 0.47)
        const prev = run.course.gates[run.index + i - 1]?.center ?? run.course.start.position
        mesh.lookAt(temp.copy(prev).addScaledVector(g.respawn.up, g.radius * 0.47))
      }
    })
    world.update(dt, p.p)
    if (effects) lighting.draw(scene, cam, rig.options.reduceTilt ? 0 : rig.widen)
    else renderer.render(scene, cam)
  }
  const pause = (rig) => lighting.pause(rig.first ? 9 : Math.max(1, rig.distance))
  return { boxes: world.boxes, map: world.map, moths, tideMoth, draw, resize, pause, setLook, preview }
}
