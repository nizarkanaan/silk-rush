import * as T from 'three'
import { cast } from './collision.js'

// Same order as the district pins. The visitor at each site can be
// reached by climbing as well as by landing a glide.
export const brood = [
  ['Pip', -7, 26, -22.4, '#fc789d', 'Across from the starting roof'],
  ['Skipper', -165, 48, 45, '#72f8ff', 'On the tall bridge crossbar'],
  ['Dot', 185, 17, 28, '#ffc446', 'On the suspended cargo'],
  ['Nova', -45, 112, -165, '#c992ff', 'On the 112 m roof east of the beacon'],
  ['Clover', 75, 18, 165, '#9dff68', 'Beyond the last park arch'],
  ['Halo', 105, 216, -315, '#67e8ff', 'On the cyan arch east of the 268 m crown'],
  ['Fern', 301.5, 37, 15, '#50f3b1', 'In the pool under the shorter twin falls'],
  ['Peach', 80, 59, 378, '#ff9f82', 'On the front axle tower of the big wheel'],
  ['Cinder', -315, 74, 45, '#ffa542', 'Atop the amber canal arch'],
].map(([name, x, y, z, color, hint]) => ({ name, color, hint, point: new T.Vector3(x, y + 0.62, z) }))

export class Rescue {
  constructor(names) {
    this.found = brood.filter((b) => Array.isArray(names) && names.includes(b.name))
    this.path = new T.Line3()
    this.closest = new T.Vector3()
    this.ray = new T.Vector3()
    this.flash = 0
  }

  get complete() {
    return this.found.length === brood.length
  }
  get saved() {
    return this.found.map((b) => b.name)
  }

  reset(position) {
    this.path.start.copy(position)
    this.flash = 0
    this.last = null
  }

  nearest(position) {
    let chosen,
      distance = Infinity
    for (const b of brood) {
      if (this.found.includes(b)) continue
      const d = b.point.distanceToSquared(position)
      if (d < distance) {
        distance = d
        chosen = b
      }
    }
    return chosen
  }

  step(dt, position, boxes) {
    this.flash = Math.max(0, this.flash - dt)
    const b = this.nearest(position)
    if (!b) return
    this.path.end.copy(position)
    if (position.equals(this.path.start)) this.closest.copy(position)
    else this.path.closestPointToPoint(b.point, true, this.closest)
    this.path.start.copy(position)
    const distance = this.ray.subVectors(b.point, this.closest).length()
    if (distance > 1.85 || cast(boxes, this.closest, this.ray.normalize(), distance)) return
    this.found.push(b)
    this.last = b
    this.flash = 3.3
    return b
  }
}

// A miniature jumping spider. All bodies, legs, knee stripes,
// eyes and sparks share a single instanced mesh.
export function createNursery(scene) {
  const shapes = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 7),
    new T.MeshStandardMaterial({ roughness: 0.47 }),
    500,
  )
  const obj = new T.Object3D(),
    local = new T.Object3D(),
    color = new T.Color()
  const up = new T.Vector3(0, 1, 0),
    a = new T.Vector3(),
    b = new T.Vector3()
  shapes.frustumCulled = false
  shapes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  shapes.name = 'Spiderlings'
  const group = new T.Group()
  group.add(shapes)
  scene.add(group)
  let n = 0,
    time = 0
  const dark = 0x251b49
  function emit(tint, glow = 1) {
    local.updateMatrix()
    local.matrix.premultiply(obj.matrix)
    shapes.setMatrixAt(n, local.matrix)
    shapes.setColorAt(n++, color.set(tint).multiplyScalar(glow))
  }
  function ball(tint, x, y, z, s, h = s, d = s, glow = 1) {
    local.position.set(x, y, z)
    local.quaternion.identity()
    local.scale.set(s, h, d)
    emit(tint, glow)
  }
  function limb(tint, x, y, z, u, v, w) {
    a.set(x, y, z)
    b.set(u, v, w)
    local.position.lerpVectors(a, b, 0.5)
    b.sub(a)
    local.scale.set(0.043, b.length() * 0.6, 0.043)
    local.quaternion.setFromUnitVectors(up, b.normalize())
    emit(tint)
  }
  function baby(tint, phase) {
    const blink = (time + phase) % 3.5 < 0.095 ? 0.12 : 1
    ball(dark, 0, 0.26, -0.19, 0.28, 0.26, 0.31)
    ball(tint, 0, 0.395, -0.2, 0.235, 0.144, 0.24)
    ball(tint, 0, 0.31, 0.14, 0.32, 0.28, 0.255)
    ball(dark, 0, 0.3, 0.235, 0.315, 0.233, 0.195)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = (1.5 - i) * 0.16,
          lift = i === 0 ? 0.055 * (1 + Math.sin(phase + time * 6)) : 0
        limb(dark, sign * 0.18, 0.25, z, sign * 0.41, 0.28 + lift, z * 1.45)
        limb(dark, sign * 0.41, 0.28 + lift, z * 1.45, sign * 0.5, 0.045 + lift * 1.8, z * 1.75)
        ball(tint, sign * 0.41, 0.28 + lift, z * 1.45, 0.06)
      }
      ball(0x080617, sign * 0.127, 0.34, 0.397, 0.12, 0.137 * blink, 0.099)
      ball(0xffffff, sign * 0.126 - 0.026, 0.388, 0.486, 0.038, 0.038 * blink, 0.024, 2)
      ball(0x130c31, sign * 0.258, 0.378, 0.323, 0.045, 0.05 * blink, 0.041)
      ball(0xfff5d5, sign * 0.05, 0.19, 0.418, 0.047, 0.063, 0.047)
    }
  }

  const home = new T.Vector3(7.8, 18.08, 11.9)
  const web = []
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6
    const point = (angle, r) => [Math.cos(angle) * r, 0.01, Math.sin(angle) * r]
    web.push(0, 0, 0, ...point(t, 1))
    for (let r = 0.25; r <= 1; r += 0.25) web.push(...point(t, r), ...point(t + Math.PI / 6, r))
  }
  const thread = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(web, 3)),
    new T.LineBasicMaterial({ color: 0xc9fff9, transparent: true, opacity: 0.82 }),
  )
  const nest = thread.clone()
  nest.position.copy(home)
  nest.scale.setScalar(2.05)
  group.add(nest)
  const sites = brood.map(({ point }) => {
    const pad = thread.clone()
    pad.position.copy(point)
    pad.position.y -= 0.545
    pad.scale.setScalar(1.42)
    group.add(pad)
    return pad
  })

  return (rescue, player, dt) => {
    group.visible = !!rescue
    if (!rescue) return
    time += dt
    n = 0
    nest.visible = !!rescue.found.length && player.distanceToSquared(home) < 75 ** 2
    brood.forEach((child, i) => {
      const { point, color: tint } = child
      const safe = rescue.found.includes(child)
      const near = player.distanceToSquared(point) < 98 ** 2
      sites[i].visible = !safe && near
      if ((safe && nest.visible) || (!safe && near)) {
        const t = (i * Math.PI * 2) / brood.length
        const s = time * 3 + i * 1.75
        obj.position.copy(safe ? home : point)
        if (safe) obj.position.add(a.set(Math.sin(t) * 1.5, 0.03, Math.cos(t) * 1.5))
        else obj.position.y -= 0.5
        obj.position.y += Math.max(0, Math.sin(s)) ** 4 * (safe ? 0.12 : 0.38)
        obj.rotation.set(
          0,
          Math.atan2(player.x - obj.position.x, player.z - obj.position.z),
          0.055 * Math.sin(s),
        )
        obj.scale.setScalar(safe ? 0.82 : 1.25)
        obj.updateMatrix()
        baby(tint, i * 1.2)
        if (!safe) {
          for (let j = 0; j < 12; j++) {
            const u = (j / 12 + time * 0.42) % 1,
              phi = j * 2.4 + time
            const size = 0.054 * Math.sin(u * Math.PI)
            ball(tint, Math.cos(phi) * 0.94, u * 1.9, Math.sin(phi) * 0.94, size, size * 2, size, 3)
          }
        }
      }
      if (rescue.last === child && rescue.flash > 2.35) {
        obj.position.copy(point)
        obj.rotation.set(0, 0, 0)
        obj.scale.setScalar(1)
        obj.updateMatrix()
        const t = 3.3 - rescue.flash
        for (let j = 0; j < 44; j++) {
          const r = 0.25 + ((j % 8) + 1) * 0.52 * t,
            a = j * 2.4
          const size = (0.016 + 0.008 * (j % 4)) * (1 - t)
          ball(
            j % 2 ? tint : 0xfff8b5,
            r * Math.sin(a),
            t * (5 + (j % 6) - 6 * t),
            r * Math.cos(a),
            size,
            size * 2.2,
            size,
            6,
          )
        }
      }
    })
    shapes.count = n
    shapes.visible = !!n
    shapes.instanceMatrix.needsUpdate = true
    if (shapes.instanceColor) shapes.instanceColor.needsUpdate = true
  }
}
