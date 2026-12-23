import { Vector3 as V } from 'three'

export const RADIUS = 0.3
export const AXES = ['x', 'y', 'z']
const EPS = 1e-6

// Sweep a point against boxes expanded by the requested clearance. Rays on
// a face may slide tangentially or leave it without colliding with that face.
export function cast(boxes, origin, direction, limit, padding = 0) {
  // Most sweeps travel only a fraction of a metre. Reject entire blocks
  // outside the horizontal extent of this segment before the slab test.
  const endX = origin.x + direction.x * limit,
    endZ = origin.z + direction.z * limit
  const minX = Math.min(origin.x, endX) - padding - EPS,
    maxX = Math.max(origin.x, endX) + padding + EPS
  const minZ = Math.min(origin.z, endZ) - padding - EPS,
    maxZ = Math.max(origin.z, endZ) + padding + EPS
  let dist = limit,
    normalAxis,
    sign,
    box
  boxesLoop: for (const b of boxes) {
    if (b.min.x > maxX || b.max.x < minX || b.min.z > maxZ || b.max.z < minZ) continue
    let enter = -Infinity,
      exit = dist,
      a,
      s
    for (const axis of AXES) {
      const delta = direction[axis]
      const lo = b.min[axis] - padding - origin[axis]
      const hi = b.max[axis] + padding - origin[axis]
      if (Math.abs(delta) < EPS) {
        if (lo >= -EPS || hi <= EPS) continue boxesLoop
        continue
      }
      const from = (delta > 0 ? lo : hi) / delta
      const to = (delta > 0 ? hi : lo) / delta
      if (from > enter) {
        enter = from
        a = axis
        s = delta > 0 ? -1 : 1
      }
      if (to < exit) exit = to
      if (exit < enter || exit < EPS) continue boxesLoop
    }
    if (enter < -EPS || enter >= dist) continue
    dist = Math.max(enter, 0)
    box = b
    normalAxis = a
    sign = s
  }
  if (!box) return null
  const normal = new V()
  normal[normalAxis] = sign
  return { box, normal, distance: dist, point: origin.clone().addScaledVector(direction, dist) }
}

export function support(boxes, p, n) {
  return cast(boxes, p.clone().addScaledVector(n, 0.01), n.clone().negate(), 0.025, RADIUS)?.box
}

export function contains(boxes, p, padding = 0) {
  return boxes.some((b) =>
    AXES.every((k) => p[k] > b.min[k] - padding + EPS && p[k] < b.max[k] + padding - EPS),
  )
}
