import { Vector3 as V } from 'three'

export const RADIUS = 0.3
export const AXES = ['x', 'y', 'z']
const EPS = 1e-6

// Static city only. Overlap cells by a camera boom so most short sweeps
// need just one list. Insertion order preserves edge/corner tie breaking.
const cells = new WeakMap()
const span = 36,
  margin = 6
const cell = (n) => Math.floor(n / span)
export function indexCity(boxes) {
  const grid = new Map()
  for (const box of boxes) {
    for (let x = cell(box.min.x - margin); x <= cell(box.max.x + margin); x++) {
      for (let z = cell(box.min.z - margin); z <= cell(box.max.z + margin); z++) {
        const key = x * 1024 + z
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(box)
      }
    }
  }
  cells.set(boxes, grid)
}

const empty = []
function nearby(boxes, p, reach) {
  if (reach > margin) return boxes
  const grid = cells.get(boxes)
  return grid ? (grid.get(cell(p.x) * 1024 + cell(p.z)) ?? empty) : boxes
}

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
  boxesLoop: for (const b of nearby(
    boxes,
    origin,
    Math.max(Math.abs(endX - origin.x), Math.abs(endZ - origin.z)) + padding,
  )) {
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
  if (boxes.rides && maxZ >= 360) {
    const hit = boxes.rides.cast(origin, direction, dist, padding)
    if (hit) return hit
  }
  if (!box) return null
  const normal = new V()
  normal[normalAxis] = sign
  return { box, normal, distance: dist, point: origin.clone().addScaledVector(direction, dist) }
}

export function support(boxes, p, n) {
  // Include the exact lip of a roof. Movement rays can still leave it.
  return cast(boxes, p.clone().addScaledVector(n, 0.01), n.clone().negate(), 0.025, RADIUS + 0.00001)?.box
}

export function contains(boxes, p, padding = 0) {
  if (p.z >= 360 && boxes.rides?.overlap(p, padding)) return true
  return containsStatic(boxes, p, padding)
}

export function containsStatic(boxes, p, padding) {
  return nearby(boxes, p, padding).some((b) =>
    AXES.every((k) => p[k] > b.min[k] - padding + EPS && p[k] < b.max[k] + padding - EPS),
  )
}
