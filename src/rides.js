import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 as V } from 'three'

const TAU = 2 * Math.PI
const Y = new V(0, 1, 0),
  Z = new V(0, 0, 1)
const axes = ['x', 'y', 'z']

function rail(t) {
  return new V(
    -105 + 80 * Math.cos(t),
    23 + 12 * Math.cos(3 * t) + 6 * Math.sin(5 * t),
    384 + 17 * Math.sin(t),
  )
}
export const platforms = Array.from({ length: 18 }, (_, i) => rail((i * TAU) / 18).toArray())
const path = new CatmullRomCurve3(
  Array.from({ length: 180 }, (_, i) => rail((i * TAU) / 180)),
  true,
)
path.arcLengthDivisions = 1024
const length = path.getLength()
const right = new V(),
  up = new V(),
  basis = new Matrix4()
function face(q, forward) {
  right.crossVectors(Y, forward).normalize()
  up.crossVectors(forward, right)
  return q.setFromRotationMatrix(basis.makeBasis(right, up, forward))
}

// Parts are authored in parent space. Even when hundreds of wheel members
// rotate together a ray needs just one change into the wheel's coordinates.
class Assembly {
  constructor(name, radius, x = 0, y = 0, z = 0) {
    this.name = name
    this.radius = radius
    this.center = new V(x, y, z)
    this.rotation = new Quaternion()
    this.inverse = new Quaternion()
    this.previous = this.center.clone()
    this.delta = new Quaternion()
    this.parts = []
  }
  add(kind, center, size, rotation = new Quaternion()) {
    const half = size.multiplyScalar(0.5)
    const part = {
      kind,
      frame: this,
      center,
      half,
      rotation,
      inverse: rotation.clone().invert(),
      reach: half.length(),
    }
    this.parts.push(part)
    return part
  }
  beam(kind, a, b, w, h = w) {
    const d = b.clone().sub(a)
    const size = new V(w, h, d.length() + 0.035)
    // Keep the depth axis of in-plane wheel members facing the boardwalk.
    d.normalize()
    const q =
      kind === 'track'
        ? face(new Quaternion(), d)
        : Math.abs(d.z) > 0.999
          ? new Quaternion()
          : new Quaternion().setFromRotationMatrix(basis.makeBasis(right.crossVectors(Z, d), Z, d))
    return this.add(kind, a.clone().lerp(b, 0.5), size, q)
  }
  move(position, q) {
    this.previous.copy(this.center)
    this.center.copy(position)
    this.delta.multiplyQuaternions(q, this.inverse)
    this.rotation.copy(q)
    this.inverse.copy(q).invert()
  }
  carry(point) {
    return point.sub(this.previous).applyQuaternion(this.delta).add(this.center)
  }
}

function buildWheel(wheel, bases) {
  const rim = (t, r, z) => new V(Math.sin(t) * r, Math.cos(t) * r, z)
  for (const s of [-1, 1]) {
    const z = s * 3.25
    for (const side of [-1, 1]) {
      bases.beam('leg', new V(25 * side, -52, 7 * s), new V(0, -1, 7 * s), 2.9)
    }
    for (let i = 0; i < 72; i++) {
      const a = (TAU * i) / 72,
        b = (TAU * (i + 1)) / 72
      for (const [kind, r, width] of [
        ['rim', 45, 0.92],
        ['inner', 41, 0.54],
        ['ring', 15, 0.64],
      ]) {
        wheel.beam(kind, rim(a, r, z), rim(b, r, z), width)
      }
      wheel.beam('brace', rim(a, i % 2 ? 45 : 41, z), rim(b, i % 2 ? 41 : 45, z), 0.34)
      if (i % 4 === 0) {
        wheel.beam('spoke', rim(a, 0, z), rim(a, 45, z), 0.6)
        if (s > 0) wheel.beam('axle', rim(a, 43, -3.4), rim(a, 43, 3.4), 0.66)
      }
    }
  }
}

// Clip in the individual member's coordinates. A ray starting on a face
// may travel along or away from it, matching the static city sweep.
const o = new V(),
  d = new V(),
  local = new V(),
  ray = new V()
function query(frames, origin, direction, limit, padding) {
  const mid = limit * 0.5
  const x = origin.x + (direction?.x ?? 0) * mid,
    y = origin.y + (direction?.y ?? 0) * mid,
    z = origin.z + (direction?.z ?? 0) * mid
  let box,
    axis,
    sign,
    depth = 0
  for (const frame of frames) {
    const extent = frame.radius + mid + padding * 2
    if (
      Math.abs(x - frame.center.x) > extent ||
      Math.abs(z - frame.center.z) > extent ||
      Math.abs(y - frame.center.y) > extent
    )
      continue
    o.copy(origin).sub(frame.center).applyQuaternion(frame.inverse)
    if (direction) d.copy(direction).applyQuaternion(frame.inverse)
    else d.set(0, 0, 0)
    const cx = o.x + d.x * mid,
      cy = o.y + d.y * mid,
      cz = o.z + d.z * mid
    parts: for (const part of frame.parts) {
      const r = part.reach + padding * 2 + mid,
        c = part.center
      if (Math.abs(c.x - cx) > r || Math.abs(c.y - cy) > r || Math.abs(c.z - cz) > r) continue
      local.copy(o).sub(c).applyQuaternion(part.inverse)
      if (!direction) {
        let penetration = Infinity,
          face
        for (const k of axes) {
          const overlap = part.half[k] + padding - Math.abs(local[k])
          if (overlap <= 1e-6) continue parts
          if (overlap < penetration) {
            penetration = overlap
            face = k
          }
        }
        if (penetration > depth) {
          depth = penetration
          box = part
          axis = face
          sign = Math.sign(local[face]) || 1
        }
        continue
      }
      ray.copy(d).applyQuaternion(part.inverse)
      let enter = -Infinity,
        exit = limit,
        face
      for (const k of axes) {
        const h = part.half[k] + padding,
          v = ray[k],
          p = local[k]
        if (Math.abs(v) < 1e-6) {
          if (Math.abs(p) >= h - 1e-6) continue parts
          continue
        }
        const near = (-Math.sign(v) * h - p) / v
        if (near > enter) {
          enter = near
          face = k
        }
        exit = Math.min(exit, (Math.sign(v) * h - p) / v)
        if (exit < enter || exit < 1e-6) continue parts
      }
      if (enter < -1e-6 || enter >= limit) continue
      limit = Math.max(0, enter)
      box = part
      axis = face
      sign = -Math.sign(ray[face])
    }
  }
  if (!box) return null
  const normal = new V()
  normal[axis] = sign
  normal.applyQuaternion(box.rotation).applyQuaternion(box.frame.rotation)
  return direction
    ? { box, normal, distance: limit, point: origin.clone().addScaledVector(direction, limit) }
    : { box, normal, depth }
}

export function createRides() {
  const wheel = new Assembly('Wheel', 46, 80, 57, 385)
  const bases = new Assembly('Supports', 57, 80, 57, 385)
  buildWheel(wheel, bases)
  const bed = new Assembly('Rail', 85, -105, 23, 384)
  const count = Math.ceil(length / 1.85)
  const ties = Array.from({ length: count }, (_, i) => path.getPointAt(i / count).sub(bed.center))
  for (const [i, a] of ties.entries()) {
    const b = ties[(i + 1) % count]
    const section = bed.beam('track', a, b, 2.7, 1.18)
    section.center.addScaledVector(up, -0.59)
    // Overlap the inside edges of successive sleepers on the hairpins.
    section.half.z += 0.12
  }
  const cabins = Array.from({ length: 18 }, () => {
    const car = new Assembly('Cabin', 4)
    car.add('cabin', new V(), new V(4.74, 3.4, 3.68))
    for (const s of [-1, 1]) car.beam('yoke', new V(0.94 * s, 1.64, 0), new V(0.14 * s, 2.64, 0), 0.2)
    return car
  })
  const train = Array.from({ length: 6 }, () => {
    const car = new Assembly('Coaster', 3)
    car.add('car', new V(0, -0.325, 0), new V(2.6, 1.3, 3.1))
    car.add('seat', new V(0, 0.65, -0.84), new V(2.05, 0.65, 0.48))
    return car
  })
  const moving = [wheel, ...cabins, ...train]
  const frames = [bed, bases, ...moving]
  const position = new V(),
    q = new Quaternion(),
    tangent = new V()
  let time = 0
  function step(dt) {
    time += dt
    const angle = time * 0.115
    wheel.move(wheel.center, q.setFromAxisAngle(Z, -angle))
    for (const [i, car] of cabins.entries()) {
      const a = (i * TAU) / 18 + angle
      car.move(position.set(80 + 43 * Math.sin(a), 57 + 43 * Math.cos(a) - 2.64, 385), q.identity())
    }
    for (const [i, car] of train.entries()) {
      const u = (1 + (25 * time - 3.35 * i) / length) % 1
      path.getPointAt(u, position)
      face(q, path.getTangentAt(u, tangent))
      car.move(position.addScaledVector(up, 0.975), q)
    }
  }
  step(0)
  return {
    wheel,
    bases,
    bed,
    cabins,
    train,
    step,
    cast: (p, d, limit, pad) => query(frames, p, d, limit, pad),
    overlap: (p, pad, movingOnly = false) => query(movingOnly ? moving : frames, p, null, 0, pad),
  }
}
