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
    // Round a deliberate dive into the swing instead of losing all the
    // downward speed when a nearly vertical line catches.
    if (player.diveDrop >= 2 && v.y < -10) {
      const speed = v.length()
      v.addScaledVector(player.facing, Math.min(11, -v.y * 0.55)).setLength(speed)
    }
    v.addScaledVector(hit.point.clone().sub(p).normalize(), 4)
  }
  player.detach()
  player.web = { kind, ...hit, entrySpeed: v.length(), travel: 0, elapsed: 0 }
  return null
}

// Lift the exit out of the dive without taking away earned speed.
export function perfectRelease(v) {
  const speed = v.length()
  v.y += 2.5 + Math.max(0, -v.y) * 0.7
  v.setLength(Math.max(speed, Math.min(44, speed + 4.5)))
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
  const limit = Math.min(44, Math.max(36, web.entrySpeed))
  v.multiplyScalar(1 - 0.13 * dt).clampLength(0, limit)
  // Ratchet excess slack as the spider swings in, so a high-speed approach
  // still catches the rope at the bottom of the arc.
  const reel = Math.min(10, 2.5 + distance * 0.4)
  web.length = Math.max(1.2, Math.min(distance, web.length) - reel * dt)
  const next = new V().copy(p).addScaledVector(v, dt).sub(web.point)
  if (next.lengthSq() > web.length * web.length) {
    next.setLength(web.length).add(web.point)
    v.subVectors(next, p).multiplyScalar(1 / dt)
  }
  // One short timing window as the web catches a descent and starts
  // redirecting it. Include wide, banked arcs where the line stays oblique.
  web.fastestFall = Math.min(web.fastestFall ?? 0, v.y)
  const across = Math.sqrt(Math.max(0, v.lengthSq() - v.dot(outward) ** 2))
  if (
    web.fastestFall < -4 &&
    v.y > web.fastestFall + 0.8 &&
    web.elapsed > 0.22 &&
    !web.windowEnd &&
    outward.y < -0.55 &&
    across > 11 &&
    v.y > -0.4 * across
  ) {
    web.windowEnd = web.elapsed + 0.34
  }
  web.perfect = web.elapsed < web.windowEnd && across > 10 && outward.y < -0.5
}
