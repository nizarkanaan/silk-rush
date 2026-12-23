import { Vector3 as V } from 'three'
import { cast, RADIUS, contains } from './collision.js'

export const RANGE = 56

export function aimWeb(boxes, eye, dir, p) {
  const hit = cast(boxes, eye, dir, RANGE + 8)
  if (!hit) return { error: cast(boxes, eye, dir, 400) ? 'Out of range' : 'Aim at a surface' }
  const line = hit.point.clone().sub(p)
  const length = line.length()
  if (length > RANGE) return { error: 'Out of range' }
  if (length < 1.1) return { error: 'Too close' }
  // The camera can peek over a ledge. Require a clear shot from the body too.
  const target = hit.point.clone().addScaledVector(hit.normal, RADIUS)
  const travel = target.clone().sub(p)
  const reach = travel.length()
  if (
    contains(boxes, target, RADIUS) ||
    cast(boxes, p, line.normalize(), length - 0.01) ||
    cast(boxes, p, travel.normalize(), reach - 0.01, RADIUS)
  )
    return { error: 'Anchor blocked' }
  return { ...hit, target, length }
}

export function beginWeb(player, kind, hit) {
  if (!hit || hit.error) return hit?.error ?? 'Aim at a surface'
  const { v, n, p } = player
  if (kind === 'swing') {
    if (player.grounded) {
      v.addScaledVector(n, 8.5)
      v.addScaledVector(player.forward, 7)
    }
    v.addScaledVector(hit.point.clone().sub(p).normalize(), 4)
  }
  player.detach()
  player.web = { kind, ...hit, entrySpeed: v.length() }
  return null
}

// A slack rope only pulls. Reel gently to gain altitude and direct steering
// along the tangent so a player can pump an arc without a running start.
export function swing(player, wish, dt) {
  const { web, v, p } = player
  const outward = p.clone().sub(web.point)
  const distance = outward.length()
  outward.normalize()
  v.y -= 25 * dt
  v.addScaledVector(wish.clone().projectOnPlane(outward), 25 * dt)
  v.addScaledVector(outward, -5 * dt)
  v.multiplyScalar(1 - 0.13 * dt).clampLength(0, 36)
  // Ratchet excess slack as the spider swings in, so a high-speed approach
  // still catches the rope at the bottom of the arc.
  const reel = Math.min(10, 2.5 + distance * 0.4)
  web.length = Math.max(1.2, Math.min(distance, web.length) - reel * dt)
  const next = new V().copy(p).addScaledVector(v, dt).sub(web.point)
  if (next.lengthSq() > web.length * web.length) {
    next.setLength(web.length).add(web.point)
    v.subVectors(next, p).multiplyScalar(1 / dt)
  }
}
