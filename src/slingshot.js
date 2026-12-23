import { Vector3 as V } from 'three'
import { cast, RADIUS, support } from './collision.js'
import { RANGE } from './web.js'

const UP = new V(0, 1, 0)
const CHARGE_TIME = 0.7
const DRAW = 1.2

function visible(boxes, from, point, frame) {
  const ray = point.clone().sub(from)
  const distance = ray.length()
  if (distance > RANGE || distance < 1.1) return false
  const hit = cast(boxes, from, ray.normalize(), distance + 0.001)
  return hit && hit.box.frame === frame && Math.abs(hit.distance - distance) < 0.001
}

// Try a wide fork first, then narrower gaps or a vertical pair on a post.
// Both ends must be real first hits. A gold aim point alone isn't enough.
function fork(p, hit) {
  const side = new V().crossVectors(UP, hit.normal)
  if (!side.lengthSq()) side.crossVectors(UP, hit.point.clone().sub(p.p))
  if (!side.lengthSq()) side.set(1, 0, 0)
  side.normalize()
  for (const axis of [side, new V().crossVectors(hit.normal, side)]) {
    for (const spread of [5, 3, 1.5, 0.7]) {
      const pair = [-spread, spread].map((d) => hit.point.clone().addScaledVector(axis, d))
      if (pair.every((a) => visible(p.boxes, p.p, a, hit.box?.frame))) return pair
    }
  }
}

function direction(p, point) {
  const dir = point.clone().sub(p.p).normalize()
  // Lift the launch above the anchors. A wall launch also needs to peel off
  // the surface before air steering takes over.
  dir.y = Math.max(0, dir.y) + 0.56
  if (p.n.y === 0) dir.addScaledVector(p.n, Math.max(0, 0.3 - dir.dot(p.n)))
  return dir.normalize()
}

export function beginSling(p, hit) {
  if (!p.grounded || p.n.y < 0) return 'Brace on the ground or a wall'
  if (hit?.error || !hit?.point || !hit.normal) return hit?.error ?? 'Aim at a surface'
  if (!visible(p.boxes, p.p, hit.point, hit.box?.frame)) return 'Anchor blocked'
  const anchors = fork(p, hit)
  if (!anchors) return 'Aim at a wider surface'
  if (cast(p.boxes, p.p, direction(p, hit.point), 2.5, RADIUS)) return 'Launch path blocked'
  const point = hit.point.clone()
  const back = p.p.clone().sub(point).projectOnPlane(p.n).normalize()
  p.web = {
    kind: 'sling',
    box: hit.box,
    point,
    anchors,
    length: point.distanceTo(p.p),
    charge: 0,
    back,
    entrySpeed: p.pace,
  }
  p.wall = null
  p.v.set(0, 0, 0)
  return null
}

export function chargeSling(p, dt) {
  const { web } = p
  if (web?.kind !== 'sling' || web.charge >= 1) return
  const charge = web.charge + dt / CHARGE_TIME
  const nextCharge = charge > 1 - 1e-8 ? 1 : charge
  const distance = DRAW * (nextCharge - web.charge)
  web.charge = nextCharge
  // On a narrow ledge we can finish tensioning the silk in place.
  const next = p.p.clone().addScaledVector(web.back, distance)
  if (
    cast(p.boxes, p.p, web.back, distance, RADIUS) ||
    !support(p.boxes, next, p.n) ||
    !web.anchors.every((a) => visible(p.boxes, next, a, web.box?.frame))
  )
    return
  p.p.copy(next)
  web.length = next.distanceTo(web.point)
}

export function launchSling(p) {
  const { web } = p
  if (web?.kind !== 'sling') return false
  const speed = Math.max(web.entrySpeed, 20 + 35 * web.charge)
  p.v.copy(direction(p, web.point)).multiplyScalar(speed)
  p.detach()
  return true
}
