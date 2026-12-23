import * as T from 'three'
import { createNight, skyFragment, keyDirection } from './night.js'
import { createWeather } from './weather.js'
import { createHoops } from './hoops.js'
import { createNursery } from './rescue.js'
import { createWake } from './wake.js'
import { createWings } from './wings.js'
import { createSpider } from './spider.js'
import { createChases } from './chases.js'
import { createLines } from './lines.js'
import { createMoths } from './moths.js'
import { createTide } from './tide.js'
import { createStudio } from './studio.js'
import { createLooks } from './looks.js'
import { createGhost } from './ghost.js'
import { createWorld } from './world.js'
import { horizon } from './horizon.js'
import { createEnvironment } from './environment.js'
import { createContactShadows } from './contactShadows.js'
import { createLighting } from './lighting.js'
import { createBreeze } from './breeze.js'
import { updateSurfaces } from './surfaces.js'
import { compactCityArt, renderRatio } from './quality.js'

function sunset(scene, shadowSize) {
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
  sun.position.copy(keyDirection).multiplyScalar(850)
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, { left: -595, right: 595, top: 450, bottom: -250, near: 0.1, far: 1490 })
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

export async function buildStage(canvas) {
  const scene = new T.Scene()
  const touch = document.documentElement.classList.contains('touch')
  const renderer = new T.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.shadowMap.type = T.PCFShadowMap
  const { sky, sun } = sunset(scene, touch ? 2048 : 3072)
  let lighting
  const skyline = horizon(scene)
  const [world, spider] = await Promise.all([createWorld(scene), createSpider()])
  if (touch) compactCityArt(scene)
  const night = createNight(scene, sky, sun)
  const weather = createWeather(scene, touch)
  const drawHoops = createHoops(scene)
  const drawNursery = createNursery(scene)
  const drawWake = createWake(scene, spider.root)
  const drawWings = createWings(scene, spider.root)
  const lines = createLines(scene)
  const chases = createChases(scene, world.boxes)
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
  spider.root.traverse((child) => {
    child.castShadow = false
    if (!child.isMesh) return
    // Warm edge lighting keeps dark legs legible against the shadowed streets.
    child.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float rim = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);
        vec3 edgeTint=mix(vec3(.95,.41,.082),vec3(.20,.68,1.),skyBlend);
        outgoingLight += mix(vec3(.16,.13,.26),edgeTint,smoothstep(-.45,.82,inverseTransformDirection(normal,viewMatrix).y))*rim;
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
  scene.add(spider.root, ...strands, ...ends, ...gates)
  const shadows = createContactShadows(scene, spider.root, world.boxes, renderer)
  const environment = createEnvironment(renderer, scene, sky, skyline.map)
  const yAxis = new T.Vector3(0, 1, 0)
  const temp = new T.Vector3()
  const origin = new T.Vector3()

  let scale = 1
  function resize(camera, resolution = scale) {
    scale = resolution
    const width = canvas.clientWidth || innerWidth
    const height = canvas.clientHeight || innerHeight
    if (!width || !height) return
    // Keep the HUD and controls in CSS pixels and leave the simulation clock alone.
    const ratio = renderRatio(width, height, window.devicePixelRatio, scale, touch)
    renderer.setDrawingBufferSize(width, height, ratio)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function draw(p, rig, run, dt) {
    const cam = rig.camera
    weather.update(dt, rig)
    night(rig.night ?? 0, weather.state, cam)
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
    environment(effects)
    skyline.update(cam, dt, p.p, effects)
    updateSurfaces(dt, p.p, effects, weather.state.wet)
    breeze(cam, dt, p.p, effects)
    moths.draw(!run)
    lines.draw(!run, p)
    chases.draw(!run, p, rig.options.reduceTilt)
    tideMoth.draw(run?.water != null && (!run.caughtAt || run.time < run.caughtAt + 0.35))
    drawTide(run?.water ?? null, run?.time ?? 0)
    drawGhost(run?.rival ?? (rig.options.ghost && run ? run.ghost : null), run?.time, p, dt)
    spider.root.visible = rig.showBody
    setLook.update(dt)
    const contact = spider.animate(dt, p)
    drawWings(p, rig, dt)
    drawWake(p, rig, dt)
    drawNursery(run ? null : rig.rescue, p.p, dt)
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
    world.update(dt, p.p, effects, renderer.shadowMap.needsUpdate ? null : cam)
    shadows(p, contact, effects, cam)
    if (effects) {
      lighting ??= createLighting(renderer, sun, !touch)
      lighting.resize(canvas.width, canvas.height)
      lighting.draw(scene, cam, rig.options.reduceTilt ? 0 : rig.widen * (rig.flow ? 1.12 : 1))
    } else {
      // Shrinking releases the GPU attachments when enhanced graphics is disabled.
      lighting?.resize(1, 1)
      renderer.render(scene, cam)
    }
  }
  const pause = (rig) => lighting?.pause(rig.first ? 9 : Math.max(1, rig.distance))
  return {
    boxes: world.boxes,
    weather: weather.state,
    map: world.map,
    lines,
    chases,
    moths,
    tideMoth,
    draw,
    resize,
    pause,
    setLook,
    preview,
  }
}
