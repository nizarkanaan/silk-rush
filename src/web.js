import { Vector3 as V } from 'three'
import { cast, RADIUS, contains } from './collision.js'

export const RANGE = 56
// Safety ceiling for chaining powered moves. A full dive already reaches
// 56 m/s vertically before counting horizontal speed carried from a launch.
export const MAX_CARRY = 76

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
    const incoming = v.length()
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
    // The cast gives a little pull, but aiming back against a dive must
    // not brake it before the web even takes tension.
    v.addScaledVector(hit.point.clone().sub(p).normalize(), 4).clampLength(incoming, MAX_CARRY)
  }
  player.detach()
  player.web = { kind, ...hit, entrySpeed: v.length(), travel: 0, elapsed: 0 }
  return null
}

// Lift the exit out of the dive without taking away earned speed.
export function perfectRelease(v) {
  const speed = v.length()
  v.y += 2.5 + Math.max(0, -v.y) * 0.7
  v.setLength(Math.max(speed, Math.min(MAX_CARRY, speed + 4.5)))
}

// A slack rope only pulls. Reel gently to gain altitude and direct steering
// along the tangent so a player can pump an arc without a running start.
export function swing(player, wish, dt) {
  const { web, v, p } = player
  const outward = p.clone().sub(web.point)
  const distance = outward.length()
  outward.normalize()
  const fall = v.y
  v.y -= 25 * dt
  v.addScaledVector(wish.clone().projectOnPlane(outward), 25 * dt)
  v.addScaledVector(outward, -5 * dt)
  const limit = Math.min(MAX_CARRY, Math.max(36, web.entrySpeed))
  v.multiplyScalar(1 - 0.13 * dt).clampLength(0, limit)
  // Ratchet excess slack as the spider swings in, so a high-speed approach
  // still catches the rope at the bottom of the arc.
  const reel = Math.min(10, 2.5 + distance * 0.4)
  web.length = Math.max(1.2, Math.min(distance, web.length) - reel * dt)
  // Keep the step's travel distance as well as the rope length. Projecting
  // the endpoint onto the sphere would throw away the radial speed of a dive.
  // Solve |outward * distance + v * dt|² = length² for the radial component.
  const speedSq = v.lengthSq()
  const radial = (web.length ** 2 - distance ** 2 - speedSq * dt * dt) / (2 * distance * dt)
  const taut = v.dot(outward) > radial
  if (taut) {
    if (web.firstTension == null) web.firstTension = web.elapsed
    v.projectOnPlane(outward)
    // Directly below the anchor there may be no lateral motion to steer by.
    if (v.lengthSq() < 1e-8) v.copy(player.forward).projectOnPlane(outward)
    if (v.lengthSq() < 1e-8) v.set(0, 1, 0).projectOnPlane(outward)
    if (radial < 0 && radial * radial >= speedSq) {
      // Reeling can pull a stationary spider faster than its current speed.
      v.copy(outward).multiplyScalar((web.length - distance) / dt)
    } else {
      v.setLength(Math.sqrt(Math.max(0, speedSq - radial ** 2))).addScaledVector(outward, radial)
    }
  }
  // The bottom is where the spider stops falling. An angle alone gives an
  // early cue on fast or banked arcs, especially as the line reels in.
  web.fastestFall = Math.min(web.fastestFall ?? 0, fall, v.y)
  const across = Math.sqrt(Math.max(0, v.lengthSq() - v.dot(outward) ** 2))
  const catching = taut && web.fastestFall < -4 && outward.y < -0.5 && across > 11
  web.approach = 0
  if (catching && !web.windowEnd) {
    if (fall <= 0 && v.y >= 0) web.windowEnd = web.elapsed + 0.34
    else if (fall < v.y && v.y < 0) {
      // Preview the catch in mint so a short swing still has an aiming cue.
      const untilBottom = (-v.y * dt) / (v.y - fall)
      web.approach = Math.max(0, 1 - untilBottom / 0.24)
    }
  }
  web.perfect = web.elapsed < web.windowEnd && across > 10 && outward.y < -0.35 && v.y >= 0
}
