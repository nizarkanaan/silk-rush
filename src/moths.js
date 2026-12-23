import { emberMoths } from './ember.js'
import * as T from 'three'
import { zenithMoths } from './zenith.js'
import { gardensMoths } from './gardens.js'
import { carnivalMoths } from './carnival.js'
import { cast } from './collision.js'

// Center, long axis in the street plane and half-width. The first loop crosses
// the starting roof's takeoff line. Others lead through arches or across gaps.
const loops = [
  [7.45, 19.18, 3.2, 1.63, 2.11, 0.8],
  [0, 20.2, -7, 0, -6, 2.3],
  [0, 1.12, 22, 0, 10, 1],
  [15, 45.2, -13, 5, 0, 3],
  [-30, 11.25, 15, 3, 0, 1.6],
  [-165, 15.1, 80, 0, -10, 0.75],
  [-165, 35.2, 45, 4.5, 0, 2.2],
  [-165, 16.2, -10, 0, -16, 2.6],
  [151, 21.7, 34.5, 3.5, -2, 1.7],
  [180, 33.15, 28, 8, 0, 1.4],
  [34.85, 46.6, -151.65, -2.4, -3.2, 1.7],
  [45, 45.15, -154, 0, -9, 1.3],
  [-30, 97.2, -195, 6, 0, 1.2],
  [-74, 9.15, 165, 6, 0, 0.8],
  [-30, 13, 165, 2.5, 0, 1.4],
  [45, 17.2, 165, 8, 0, 2.1],
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [315 * sx, sz < 0 ? 55.2 : 32.2, 225 * sz, 6, 0, 1.2])),
  ...zenithMoths,
  ...gardensMoths,
  ...carnivalMoths,
  ...emberMoths,
]
const radius = 1.4
const cooldown = 12

function fly(m, phase, out) {
  out.copy(m.center).addScaledVector(m.axis, Math.sin(phase)).addScaledVector(m.side, Math.cos(phase))
  out.y += 0.32 * Math.sin(phase * 3)
}

export function createMoths(scene, boxes, paths = loops) {
  const moths = paths.map(([x, y, z, dx, dz, width]) => {
    const axis = new T.Vector3(dx, 0, dz)
    const center = new T.Vector3(x, y, z)
    const side = new T.Vector3(-dz, 0, dx).setLength(width)
    return { center, axis, side, pos: center.clone().add(side), phase: 0, speed: 4 / axis.length(), wait: 0 }
  })
  const previous = new T.Vector3()
  const path = new T.Line3(previous, new T.Vector3())
  const closest = new T.Vector3(),
    ray = new T.Vector3()
  let clock = 0
  // Promote an existing moth on a known clear path. The timer only runs
  // during moving, unoccupied Open World play, never on a race course.
  let rare = null,
    next = 90,
    platinum = false
  function rareStep(dt, position) {
    if (rare) {
      rare.remaining -= dt
      if (rare.remaining <= 0) rare = null
      return
    }
    if (position.distanceToSquared(previous) < dt * dt || (next -= dt) > 0) return
    let range = 110 ** 2
    for (const moth of moths) {
      const d = moth.pos.distanceToSquared(position)
      if (moth.wait <= 0 && d > 12 ** 2 && d < range) {
        range = d
        rare = { moth, target: moth.pos, remaining: 25 }
      }
    }
    next = rare ? 150 : 2
  }

  function reset(position, restart = false) {
    previous.copy(position)
    if (restart) {
      clock = 0
      for (const m of moths) {
        m.phase = m.wait = 0
        fly(m, 0, m.pos)
      }
    }
  }
  function step(dt, position, free = false) {
    platinum = false
    if (free) rareStep(dt, position)
    clock += dt
    path.end.copy(position)
    let caught = 0
    for (const m of moths) {
      if (m.wait > 0) {
        m.wait -= dt
        if (m.wait > 0) continue
        m.phase += Math.PI
      }
      // Dart ahead when approached, still slow enough to overtake at a sprint.
      const near = m.pos.distanceToSquared(position) < 49
      m.phase += dt * m.speed * (near ? 1.75 : 1)
      fly(m, m.phase, m.pos)
      if (position.equals(previous)) closest.copy(position)
      else path.closestPointToPoint(m.pos, true, closest)
      const gap = ray.subVectors(m.pos, closest).length()
      if (gap > radius || cast(boxes, closest, ray.normalize(), gap)) continue
      if (m === rare?.moth) {
        platinum = true
        rare = null
      }
      m.wait = cooldown
      caught++
    }
    previous.copy(position)
    return caught
  }
  function nearest(position) {
    let best,
      distance = Infinity
    for (const m of moths) {
      const d = m.pos.distanceToSquared(position)
      if (m.wait <= 0 && d < distance) {
        best = m.pos
        distance = d
      }
    }
    return best ?? null
  }

  // Faceted wings, striped bodies and drifting sparks share one draw call.
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), moths.length * 14)
  mesh.name = 'Gold moths'
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const root = new T.Object3D(),
    part = new T.Object3D(),
    point = new T.Vector3()
  const silver = new T.Color(0xd9fbff).multiplyScalar(2),
    violet = new T.Color(0xb79bff).multiplyScalar(1.5)
  const honey = new T.Color(0xffbb1d).multiplyScalar(1.8),
    mint = new T.Color(0x6affdd).multiplyScalar(1.6)
  const ink = new T.Color(0x321634),
    amber = new T.Color(0xff7338)
  function piece(tint, x, y, z, w, h = w, d = w, roll = 0) {
    part.position.set(x, y, z)
    part.rotation.z = roll
    part.scale.set(w, h, d)
    part.updateMatrix()
    mesh.setColorAt(mesh.count, tint)
    mesh.setMatrixAt(mesh.count++, part.matrix.premultiply(root.matrix))
  }

  function draw(enabled) {
    mesh.visible = enabled
    if (!enabled) return
    mesh.count = 0
    for (const [i, m] of moths.entries()) {
      const flash = (cooldown - m.wait) / 0.32
      if (m.wait > 0 && flash >= 1) continue
      const beat = clock * 32 + i
      const special = m === rare?.moth
      const gold = special ? silver : honey
      root.scale.setScalar(special ? 1.85 : 1)
      root.position.copy(m.pos)
      if (m.wait > 0) {
        root.rotation.y = 0
        root.updateMatrix()
        for (let j = 0; j < 10; j++) {
          const a = j * 2.4
          piece(
            j % 2 ? gold : mint,
            flash * Math.cos(a),
            flash * Math.sin(a),
            flash * Math.cos(j),
            0.085 * (1 - flash),
          )
        }
        continue
      }
      const flap = 0.44 + 0.74 * Math.sin(beat)
      const reach = Math.cos(flap),
        lift = Math.sin(flap)
      fly(m, m.phase + 0.02, point)
      root.rotation.y = Math.atan2(point.x - m.pos.x, point.z - m.pos.z)
      root.updateMatrix()
      piece(ink, 0, 0, 0, 0.072, 0.075, 0.21)
      piece(gold, 0, 0, -0.12, 0.067, 0.069, 0.06)
      for (const s of [-1, 1]) {
        piece(special ? violet : amber, s * 0.18 * reach, 0.18 * lift, -0.095, 0.19, 0.038, 0.14, s * flap)
        piece(gold, s * 0.28 * reach, 0.28 * lift, 0.08, 0.265, 0.04, 0.17, s * flap)
        piece(mint, s * 0.425 * reach, 0.425 * lift, 0.09, 0.05, 0.051, 0.076, s * flap)
      }
      root.matrix.identity()
      for (let j = 1; j <= 6; j++) {
        fly(m, m.phase - j * m.speed * 0.074, point)
        piece(
          j % 2 ? mint : gold,
          point.x,
          point.y + 0.07 * Math.sin(beat * 0.4 + j),
          point.z,
          0.06 - 0.007 * j,
        )
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return {
    reset,
    step,
    nearest,
    draw,
    get rare() {
      return rare
    },
    get platinum() {
      return platinum
    },
  }
}
