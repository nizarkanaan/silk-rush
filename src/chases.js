import * as T from 'three'
import { cast } from './collision.js'

// Start on a fast approach through the launch area. The first control
// points let the moth cross into the player's view before it races away.
function path(launch, points) {
  const curve = new T.CatmullRomCurve3(points.map((xyz) => new T.Vector3(...xyz)))
  return { launch: new T.Vector3(...launch), curve, length: curve.getLength() }
}
// prettier-ignore
const paths = [
  // Downtown. Turn left at the first crossing and duck under the skywalk.
  path([2.5, 14.5, -3], [
    [0, 16, -4], [1, 14, -12], [0, 11, -23], [-2, 10, -28], [-9, 9, -30],
    [-24, 8, -30], [-29, 7, -33], [-30, 6, -47], [-30, 4, -78], [-27, 3, -89],
    [-12, 2, -90], [5, 1.5, -90], [26, 1.5, -90], [30, 1.2, -85], [30, 1.4, -45],
  ]),
  // Lantern Park. Lift at each jump stripe, fold under each arch.
  path([-75, 8.3, 165], [
    [-73, 10, 163], [-66, 10, 165], [-58, 12, 166], [-42, 11.4, 165],
    [-28, 14, 164], [-12, 13.3, 165], [2, 16, 166], [18, 15.4, 165],
    [32, 18, 164], [48, 17.4, 165], [62, 20, 166], [80, 20, 165], [86, 19.75, 165],
    [89, 16, 164], [90, 12, 156], [90, 8, 128],
  ]),
  // Copper Quay. Thread both cranes and return between the containers.
  path([149, 18, 36], [
    [150, 20, 31], [158, 18, 29], [161, 16, 20], [161, 14, 3], [160, 12, -22],
    [161, 9, -34], [161, 7, -62], [159, 7, -86], [151, 8, -88], [148, 9, -77],
    [148, 15, -59], [148, 18, -43], [148, 16, -27], [148, 13, -5],
  ]),
  // Ember Works. Dive into the canal, then bank between hanging loads.
  path([-294, 63, 24], [
    [-298, 65, 28], [-305, 62, 33], [-313, 58, 44], [-316, 53, 61], [-312, 43, 84],
    [-317, 32, 106], [-311, 26, 126], [-318, 18, 149], [-314, 13, 167],
    [-310, 10, 187], [-317, 8, 194], [-320, 7, 183], [-315, 9, 150], [-315, 13, 123],
  ]),
]
const duration = 20
const targetRadius = 2.25

export function createChases(scene, boxes) {
  const target = new T.Vector3()
  const ray = new T.Vector3()
  const art = createChaseArt(scene)
  let active = null,
    route,
    distance,
    rest = 0,
    burst = 0
  function reset() {
    active = null
    burst = 0
  }

  function step(dt, player, allowStart = true) {
    rest -= dt
    burst -= dt
    if (!allowStart) {
      reset()
      return
    }
    const { p, v } = player
    if (!active) {
      if (v.lengthSq() < 8 ** 2) return
      for (const next of paths) {
        if ((next === route && rest > 0) || p.distanceToSquared(next.launch) > 4 ** 2) continue
        const [start, ahead] = next.curve.points
        if (ray.subVectors(ahead, start).dot(v) <= 0) continue
        const gap = ray.subVectors(start, p).length()
        if (gap < 3 || cast(boxes, p, ray.normalize(), gap)) continue
        target.copy(start)
        route = next
        distance = 0
        active = { target, remaining: duration }
        return { type: 'start' }
      }
      return
    }
    active.remaining -= dt
    const age = duration - active.remaining
    // A quick burst builds a lead, then the moth tires. Runners can catch
    // up by cutting corners. Arc length keeps the speed even through turns.
    const opening = Math.max(0, 1 - age / 1.5)
    const t = Math.min(1, age / duration)
    distance = (route.length - 18) * t * (1 + 0.38 * (1 - t)) + 18 * (1 - opening * opening)
    route.curve.getPointAt(Math.min(distance / route.length, 1), target)
    const gap = ray.subVectors(target, p).length()
    if (age > 0.6 && gap < targetRadius && !cast(boxes, p, ray.normalize(), gap)) {
      active = null
      burst = 0.38
      rest = 30
      return { type: 'catch' }
    }
    if (active.remaining < 1e-8 || (gap > 110 && v.dot(ray) < -8 * gap)) {
      active = null
      rest = 3
      return { type: 'miss' }
    }
  }
  function draw(visible, player, reduceTilt) {
    art.mesh.visible = visible && (!!active || burst > 0)
    if (art.mesh.visible)
      art.draw(route, distance, target, active ? duration - active.remaining : 0, burst, reduceTilt, player.p)
  }
  return {
    reset,
    step,
    draw,
    get active() {
      return active
    },
  }
}

// One batch for the striped body, paired wings, glitter and catch burst.
// Sample behind the moth on its own curve so sparks lead through each turn.
function createChaseArt(scene) {
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 96)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name = 'Golden moth chase'
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  const gold = new T.Color(0xffbf18).multiplyScalar(2)
  const cream = new T.Color(0xffefa0).multiplyScalar(2.2)
  const amber = new T.Color(0xff6423)
  const ink = new T.Color(0x401832)
  const root = new T.Object3D()
  const part = new T.Object3D()
  const point = new T.Vector3()
  function facet(color, x, y, z, w, h = w, d = w, roll = 0) {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.z = roll
    part.updateMatrix()
    mesh.setColorAt(mesh.count, color)
    mesh.setMatrixAt(mesh.count++, part.matrix.premultiply(root.matrix))
  }

  function draw({ curve, length }, distance, target, time, burst, reduceTilt, position) {
    mesh.count = 0
    root.position.copy(target)
    if (burst > 0) {
      const f = 1 - burst / 0.38
      root.rotation.set(0, 0, 0)
      root.updateMatrix()
      const r = Math.sqrt(f) * (reduceTilt ? 0.9 : 2)
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4
        facet(i % 2 ? cream : gold, Math.cos(a) * r, Math.sin(a) * r, Math.cos(i) * r, 0.14 * (1 - f))
      }
    } else {
      curve.getPointAt(Math.min(1, (distance + 0.5) / length), point).sub(target)
      root.rotation.set(0, Math.atan2(point.x, point.z), 0.16 * Math.sin(time * 5))
      root.updateMatrix()
      facet(ink, 0, 0, 0, 0.17, 0.17, 0.57)
      facet(gold, 0, 0, -0.24, 0.17, 0.16, 0.12)
      facet(cream, 0, 0, 0.35, 0.14, 0.14, 0.18)
      const flap = 0.54 + 0.58 * Math.sin(time * 21)
      const reach = Math.cos(flap),
        lift = Math.sin(flap)
      for (const s of [-1, 1]) {
        const tip = s * reach
        facet(amber, 0.49 * tip, 0.49 * lift, -0.28, 0.55, 0.09, 0.39, s * flap)
        facet(gold, 0.72 * tip, 0.72 * lift, 0.15, 0.76, 0.08, 0.51, s * flap)
        facet(ink, 1.12 * tip, 1.12 * lift, 0.18, 0.22, 0.09, 0.25, s * flap)
        facet(cream, 1.12 * tip, 1.12 * lift, 0.18, 0.13, 0.1, 0.16, s * flap)
        facet(cream, 0.55 * tip, 0.55 * lift, -0.43, 0.15, 0.1, 0.18, s * flap)
      }
      // Fade the trail before it reaches the player. Otherwise a close spark
      // can fill the view as the camera flies through it.
      const lead = target.distanceTo(position)
      root.matrix.identity()
      for (let i = 0; i < 48; i++) {
        const back = 0.65 + i * 0.52
        if (back > distance || back >= lead) break
        curve.getPointAt((distance - back) / length, point)
        const f = i / 48
        const a = i * 2.4 + time * 3
        const size =
          (0.081 - 0.046 * f) * (1 + 0.3 * Math.sin(a * 2)) * T.MathUtils.smoothstep(lead - back, 0.2, 3)
        const spread = 0.1 + 0.55 * f
        point.x += spread * Math.cos(a)
        point.y += spread * Math.sin(a)
        facet(i % 3 ? gold : cream, point.x, point.y, point.z, size)
        if (i % 5 === 1 && !reduceTilt) {
          facet(cream, point.x, point.y, point.z, size * 0.34, size * 2.9, size * 0.34)
          facet(cream, point.x, point.y, point.z, size * 2.15, size * 0.26, size * 2.15)
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
  return { mesh, draw }
}
