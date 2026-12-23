import { Vector3 as V, Quaternion } from 'three'
import { cast, AXES, RADIUS, support } from './collision.js'
import { beginWeb, swing } from './web.js'

export const UP = new V(0, 1, 0)
export const HOME = { position: new V(11, 18.3, 7.8), forward: new V(-0.61, 0, -0.792).normalize(), up: UP }
export const STEP = 1 / 120

export class Crawler {
  constructor(boxes) {
    this.boxes = boxes
    this.reset(HOME)
  }

  reset({ position, forward, up }) {
    this.p = position.clone()
    this.n = up.clone()
    this.v = new V()
    this.forward = forward.clone().projectOnPlane(up).normalize()
    this.facing = this.forward.clone()
    this.grounded = true
    this.web = null
    this.arrived = false
    this.grace = 0
  }

  // Parallel transport of the local frame preserves WASD around inside and
  // outside corners, including the transition from a vertical wall to a roof.
  align(normal, carryVelocity = true) {
    if (normal.equals(this.n)) return
    const q =
      this.n.dot(normal) < -0.999
        ? new Quaternion().setFromAxisAngle(this.forward, Math.PI)
        : new Quaternion().setFromUnitVectors(this.n, normal)
    this.forward.applyQuaternion(q).projectOnPlane(normal).normalize()
    this.facing.applyQuaternion(q).projectOnPlane(normal).normalize()
    if (carryVelocity) this.v.applyQuaternion(q).projectOnPlane(normal)
    this.n.copy(normal)
  }

  detach() {
    this.grounded = false
    this.web = null
    this.grace = 0.18
    this.align(UP, false)
  }

  jump() {
    if (!this.grounded && !this.web) return false
    if (this.grounded) {
      this.v.addScaledVector(this.n, 12)
      if (!this.n.y) this.v.y += 5
    } else {
      this.v.clampLength(0, 28)
      this.v.y += 4
    }
    this.detach()
    return true
  }

  toggle() {
    if (this.web) {
      this.web = null
      this.v.clampLength(0, 23)
      return 'Web released'
    }
    if (this.grounded) {
      this.v.addScaledVector(this.n, 4)
      this.detach()
      return 'Detached'
    }
    let best
    for (const axis of AXES)
      for (const s of [1, -1]) {
        const d = new V()
        d[axis] = s
        const hit = cast(this.boxes, this.p, d, best?.distance ?? 1.35, RADIUS)
        if (hit) best = hit
      }
    if (!best) return 'Move closer to a surface'
    this.land(best)
    return 'Attached'
  }

  fire(kind, hit) {
    return beginWeb(this, kind, hit)
  }

  land(hit) {
    this.p.copy(hit.point)
    this.align(hit.normal, false)
    this.v.projectOnPlane(this.n).clampLength(0, 18)
    this.web = null
    this.grounded = true
    this.grace = 0
  }

  crawl(wish, speed, dt) {
    const acceleration = wish.lengthSq() ? 79 : 95
    this.v.add(
      wish
        .clone()
        .multiplyScalar(speed)
        .sub(this.v)
        .clampLength(0, acceleration * dt),
    )
    if (this.v.lengthSq() < 1e-8) return
    const old = support(this.boxes, this.p, this.n)
    const dir = this.v.clone().normalize()
    const distance = this.v.length() * dt
    const hit = cast(this.boxes, this.p, dir, distance + 1e-7, RADIUS)
    if (hit) {
      this.p.copy(hit.point)
      this.align(hit.normal)
      return
    }
    this.p.addScaledVector(this.v, dt)
    if (support(this.boxes, this.p, this.n)) return
    if (old) {
      // At a vertex two coordinates can leave the face in the same tick.
      // Fold onto the first crossed face and bias inside its finite bounds.
      let first,
        remaining = -Infinity
      for (const k of AXES) {
        const s = Math.sign(this.v[k])
        if (Math.abs(this.v[k]) < 1e-6) continue
        const edge = (s > 0 ? old.max[k] : old.min[k]) + s * RADIUS
        const after = (this.p[k] - edge) / this.v[k]
        if (after < -1e-6 || after < remaining) continue
        remaining = after
        first = { k, s, edge }
      }
      if (first) {
        const { k, s, edge } = first
        this.p.addScaledVector(this.v, -remaining)
        for (const a of AXES) {
          if (a !== k && !this.n[a])
            this.p[a] = Math.min(
              old.max[a] + RADIUS - 0.001,
              Math.max(old.min[a] - RADIUS + 0.001, this.p[a]),
            )
        }
        this.p[k] = edge
        const inward = this.n.clone().negate()
        const roll = Math.max(0.001, Math.abs(this.v[k]) * remaining)
        // Narrow ledges (e.g. the step from a car hood to the cabin) can be
        // shorter than the remainder of this tick. Stop flush at the riser.
        const barrier = cast(this.boxes, this.p, inward, roll, RADIUS)
        this.p.addScaledVector(inward, barrier?.distance ?? roll)
        const normal = new V()
        normal[k] = s
        this.align(normal)
        return
      }
    }
    this.detach()
  }

  fly(wish, dt) {
    const zip = this.web?.kind === 'zip'
    let distance
    if (zip) {
      const delta = this.web.target.clone().sub(this.p)
      distance = delta.length()
      this.v.copy(delta).setLength(Math.min(44, distance / dt))
    } else if (this.web) swing(this, wish, dt)
    else {
      this.v.y = Math.max(-42, this.v.y - 25 * dt)
      const horizontal = new V(this.v.x, 0, this.v.z)
      if (horizontal.dot(wish) < 18) this.v.addScaledVector(wish, 22 * dt)
      this.v.x *= 1 - 0.16 * dt
      this.v.z *= 1 - 0.16 * dt
    }
    const travel = this.v.length() * dt
    const hit = cast(this.boxes, this.p, this.v.clone().normalize(), travel + 1e-7, RADIUS)
    if (hit) {
      this.p.copy(hit.point)
      if (zip) {
        this.arrived = hit.point.distanceTo(this.web.target) < 0.4
        this.v.set(0, 0, 0)
      } else if (this.grace > 0 && hit.normal.y !== 1) {
        this.v.projectOnPlane(hit.normal)
        return
      }
      this.land(hit)
    } else if (zip && distance <= travel + 1e-5) {
      this.arrived = true
      this.v.set(0, 0, 0)
      this.land({ point: this.web.target, normal: this.web.normal })
    } else this.p.addScaledVector(this.v, dt)
  }

  step(dt, input) {
    this.arrived = false
    this.grace -= dt
    const wish = this.forward
      .clone()
      .multiplyScalar(input.y)
      .addScaledVector(new V().crossVectors(this.forward, this.n), input.x)
      .normalize()
    if (this.grounded) this.crawl(wish, input.sprint ? 16 : 7.5, dt)
    else this.fly(wish, dt)
    if (this.v.lengthSq() > 0.1) {
      const direction = this.v.clone().projectOnPlane(this.n)
      if (direction.lengthSq() > 0.05) this.facing.copy(direction.normalize())
    }
  }

  get outside() {
    return !(Math.abs(this.p.x) < 118 && Math.abs(this.p.z) < 118 && this.p.y > -4 && this.p.y < 125)
  }
}
