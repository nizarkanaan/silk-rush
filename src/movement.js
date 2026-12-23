import { Vector3 as V, Quaternion } from 'three'
import { cast, AXES, RADIUS, support } from './collision.js'
import { beginWeb, perfectRelease, swing } from './web.js'
import { chargeSling } from './slingshot.js'

export const UP = new V(0, 1, 0)
export const HOME = { position: new V(11, 18.3, 7.8), forward: new V(-0.61, 0, -0.792).normalize(), up: UP }
export const STEP = 1 / 120
export const SPRINT = 16
export const MAX_RUN = 31
const ZIP_SPEED = 44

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
    this.diving = false
    this.gliding = false
    this.glideBank = 0
    this.diveDrop = 0
    this.arrived = false
    this.grace = 0
    this.edgeTime = 0
    this.queuedJump = 0
    this.wall = null
    this.leap = null
    this.earlyKick = 0
    this.contactTime = 0
    this.action = null
  }

  // Parallel transport of the local frame preserves WASD around inside and
  // outside corners, including the transition from a vertical wall to a roof.
  align(normal, carryVelocity = true) {
    if (normal.equals(this.n)) return
    this.wall = null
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
    this.gliding = false
    this.diving = false
    this.diveDrop = 0
    this.web = null
    this.wall = null
    this.leap = null
    this.earlyKick = this.queuedJump = this.edgeTime = 0
    this.launchNormal = this.n.clone()
    this.grace = 0.18
    this.align(UP, false)
  }

  jump() {
    if (this.web?.kind === 'sling') this.release('sling')
    if (this.wall) {
      const { normal, impact } = this.wall
      // Keep the lateral component and reflect the incoming run away from
      // the wall. Only the spider turns. The player's aim stays put.
      this.v.y = 0
      this.v.projectOnPlane(normal).addScaledVector(normal, Math.max(14, impact))
      this.v.clampLength(0, MAX_RUN)
      this.v.y = 15
      this.detach()
      this.launchNormal = normal
      this.leap = { age: 0, held: true }
      return true
    }
    if (!this.grounded && !this.web && this.edgeTime <= 0) {
      this.queuedJump = 0.16
      return false
    }
    const fromFloor = this.grounded && this.n.y === 1
    const jumping = !this.web && this.n.y !== -1
    if (!this.web) {
      // A late press after a running takeoff has the same arc as a normal jump.
      if (!this.grounded) this.v.y = 0
      this.v.addScaledVector(this.n, 12)
      if (!this.n.y) this.v.y += 5
    } else {
      this.v.clampLength(0, MAX_RUN)
      this.v.y += 4
    }
    this.detach()
    if (jumping) this.leap = { age: 0, held: true }
    if (fromFloor) this.earlyKick = 0.15
    return true
  }

  release(kind, timed = false) {
    if (!this.web || this.web.kind !== kind) return false
    if (timed && kind === 'swing' && this.web.perfect) perfectRelease(this.v)
    this.web = null
    return true
  }

  toggle() {
    if (this.release(this.web?.kind)) return 'Web released'
    if (this.wall) {
      const grab = cast(this.boxes, this.p, this.wall.normal.clone().negate(), 1.35, RADIUS)
      if (grab) {
        this.land(grab)
        return 'Attached'
      }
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

  land(hit, input) {
    this.gliding = false
    this.diving = false
    this.diveDrop = 0
    this.wall = null
    this.leap = null
    this.earlyKick = 0
    const running = input?.sprint && (input.x || input.y)
    const zip = this.web?.kind === 'zip'
    const speed = this.v.length()
    this.p.copy(hit.point)
    this.align(hit.normal, false)
    this.v.projectOnPlane(this.n)
    if (running) {
      // Roll part of an impact into the next stride. In particular, a head-on
      // wall catch should lead straight into a climb instead of killing speed.
      const carry = zip
        ? Math.min(ZIP_SPEED, Math.max(21, this.web.entrySpeed))
        : Math.max(this.v.length(), Math.min(MAX_RUN, speed * 0.87))
      this.v.copy(this.direction(input)).multiplyScalar(carry)
    } else if (zip) this.v.set(0, 0, 0)
    else this.v.clampLength(0, MAX_RUN)
    if (speed > 8) this.action = 'land'
    this.web = null
    this.grounded = true
    this.contactTime = this.edgeTime = 0
    this.grace = 0
  }

  // Keep the camera upright and sweep the unused part of the tick along
  // the wall so glancing hits slide.
  slide(hit, dt, input) {
    this.gliding = false
    this.diving = false
    this.diveDrop = 0
    const { normal } = hit
    const remaining = Math.max(0, dt - hit.distance / this.v.length())
    this.p.copy(hit.point)
    this.web = null
    this.leap = null
    const previous = this.wall?.normal.equals(normal) ? this.wall.impact : 0
    this.wall = { normal, time: 0.23, impact: Math.max(previous, -this.v.dot(normal)) }
    this.v.projectOnPlane(normal)
    if (this.queuedJump > 0 || this.earlyKick > 0) {
      this.jump()
      this.action = 'kick'
      return
    }
    this.v.y = Math.max(-8, this.v.y)
    if (!this.v.lengthSq() || !remaining) return
    const dir = this.v.clone().normalize()
    const next = cast(this.boxes, this.p, dir, remaining * this.v.length() + 1e-7, RADIUS)
    if (next) {
      this.p.copy(next.point)
      if (next.normal.y === 1) this.land(next, input)
      else this.v.projectOnPlane(next.normal)
    } else this.p.addScaledVector(this.v, remaining)
    if (this.grounded && !support(this.boxes, this.p, this.n)) this.detach()
  }

  crawl(wish, input, dt) {
    const { sprint } = input
    const pace = this.v.length()
    const running = sprint && this.v.dot(wish) > 0
    // Keep earned speed around bends. Releasing movement or reversing brakes.
    const speed = sprint ? Math.max(SPRINT, running ? pace - dt * (pace > MAX_RUN ? 4 : 0.8) : 0) : 7.5
    const acceleration = wish.lengthSq() ? 79 : 130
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
    const parkour = running && pace >= 12 && this.n.y === 1
    const hit = cast(this.boxes, this.p, dir, parkour ? pace * 0.24 : distance + 1e-7, RADIUS)
    // Start an actual short jump in front of low obstacles, never teleport
    // across them. Grip input allows deliberate climbs even on low obstacles.
    if (
      parkour &&
      !input.attach &&
      hit &&
      hit.distance > pace * 0.19 &&
      hit.box.max.y + RADIUS - this.p.y <= 1.7 &&
      !cast(this.boxes, this.p, UP, 2.5, RADIUS)
    ) {
      this.detach()
      this.v.y = 11
      this.action = 'vault'
      return this.fly(wish, dt, input)
    }
    if (hit && hit.distance <= distance + 1e-7) {
      if (this.n.y === 1 && !hit.normal.y && !input.attach) return this.slide(hit, dt, input)
      this.wall = null
      this.p.copy(hit.point)
      this.align(hit.normal)
      return
    }
    this.p.addScaledVector(this.v, dt)
    if (support(this.boxes, this.p, this.n)) return
    if (this.n.y === 1 && !input.attach) {
      this.detach()
      this.edgeTime = 0.15
      return
    }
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
        // Sprint past the side of a post instead of orbiting it several times
        // a second. Slow crawling still wraps around every face.
        if (running && !this.n.y && k !== 'y' && old.max.x - old.min.x < 2 && old.max.z - old.min.z < 2)
          return this.detach()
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
        this.contactTime = 0
        return
      }
    }
    this.detach()
  }

  glide(wish, dt, flight) {
    this.diving = false
    this.diveDrop = 0
    this.leap = null
    const heading = new V(this.v.x, 0, this.v.z)
    const speed = heading.length()
    if (!speed) heading.copy(wish.lengthSq() ? wish : this.forward)
    // With no steering, coast straight and let the player look anywhere.
    // Rotate the velocity vector through a tight bank, even for a U-turn.
    const turn = wish.lengthSq() ? Math.atan2(heading.z * wish.x - heading.x * wish.z, heading.dot(wish)) : 0
    this.glideBank = Math.max(-1, Math.min(1, turn * 1.85))
    heading.applyAxisAngle(UP, this.glideBank * 3.9 * dt)

    // Opening the sail rounds a dive into forward speed. Only the vertical
    // energy actually shed this tick can be converted, so tapping can't pump it.
    const drop = this.v.y
    this.v.y = flight ? -flight.sink : drop + (-2.8 - drop) * (1 - Math.exp(-15 * dt))
    const saved = Math.max(0, drop * drop - this.v.y * this.v.y) * 0.55
    const cruise = speed < 18 ? Math.min(18, speed + 35 * dt) : Math.max(18, speed - 1.1 * dt)
    const pace = flight ? flight.speed : Math.min(Math.max(42, cruise), Math.sqrt(cruise * cruise + saved))
    heading.setLength(pace)
    this.v.x = heading.x
    this.v.z = heading.z
  }

  fly(wish, dt, input) {
    const zip = this.web?.kind === 'zip'
    // Keep the entire upward arc of jumps and launches before deploying.
    this.gliding =
      !!input.glide && !input.dive && !this.web && !this.wall && (!!input.flight || this.v.y <= 0)
    if (this.web) this.web.elapsed += dt
    let distance
    if (zip) {
      const delta = this.web.target.clone().sub(this.p)
      distance = delta.length()
      this.v.copy(delta).setLength(Math.min(ZIP_SPEED, distance / dt))
    } else if (this.web) swing(this, wish, dt)
    else if (this.gliding) this.glide(wish, dt, input.flight)
    else {
      this.diving = !!input.dive && !this.wall
      if (this.diving) {
        this.leap = null
        this.v.y = Math.min(-4, this.v.y)
      }
      // Launch immediately. A short tap gets the original arc, then holding
      // briefly eases gravity. Once released, this jump cannot gain lift again.
      const leap = this.leap
      if (leap && (!input.jump || this.v.y <= 0)) leap.held = false
      const lift = leap?.held && leap.age > 0.05 && leap.age < 0.19
      const terminal = this.diving || this.diveDrop ? -56 : -42
      const gravity = this.diving ? 68 : lift ? 15.5 : 25
      this.v.y = Math.max(terminal, this.v.y - gravity * dt)
      if (this.diving) this.diveDrop -= this.v.y * dt
      // Give the kick time to separate from the wall even with W held.
      if (this.grace > 0 && !this.launchNormal.y && wish.dot(this.launchNormal) < -0.1) wish.set(0, 0, 0)
      const horizontal = new V(this.v.x, 0, this.v.z)
      const speed = horizontal.length()
      if (input.sprint && wish.lengthSq()) {
        // Steer the existing velocity rather than adding speed by strafing.
        // Released silk can carry more horizontal speed than a running jump.
        const next =
          speed > MAX_RUN
            ? Math.max(MAX_RUN, speed - 3.5 * dt)
            : Math.min(MAX_RUN, speed + (speed < SPRINT ? 30 : 3.6) * dt)
        if (speed && horizontal.dot(wish) > 0) {
          horizontal.lerp(wish.clone().multiplyScalar(speed), 3.7 * dt).setLength(next)
        } else horizontal.addScaledVector(wish, 30 * dt).clampLength(0, next)
      } else {
        if (horizontal.dot(wish) < 18) horizontal.addScaledVector(wish, 22 * dt)
        horizontal.multiplyScalar(1 - 0.08 * dt)
      }
      this.v.x = horizontal.x
      this.v.z = horizontal.z
    }
    const travel = this.v.length() * dt
    if (this.web) this.web.travel += travel
    const hit = cast(this.boxes, this.p, this.v.clone().normalize(), travel + 1e-7, RADIUS)
    if (hit) {
      this.p.copy(hit.point)
      if (zip) {
        this.arrived = hit.point.distanceTo(this.web.target) < 0.4
      } else if (!hit.normal.y && !input.attach) {
        return this.slide(hit, dt, input)
      } else if (hit.normal.y === -1 && !input.attach) {
        this.v.y = 0
        this.leap = null
        this.web = null
        return
      } else if (this.grace > 0 && hit.normal.y !== 1 && hit.normal.equals(this.launchNormal)) {
        this.v.projectOnPlane(hit.normal)
        return
      }
      this.land(hit, input)
    } else if (zip && distance <= travel + 1e-5) {
      this.arrived = true
      this.land({ point: this.web.target, normal: this.web.normal }, input)
    } else this.p.addScaledVector(this.v, dt)
  }

  direction(input) {
    return this.forward
      .clone()
      .multiplyScalar(input.y)
      .addScaledVector(new V().crossVectors(this.forward, this.n), input.x)
      .normalize()
  }

  step(dt, input) {
    this.action = null
    this.arrived = false
    if (this.web?.kind === 'sling') {
      chargeSling(this, dt)
      return null
    }
    this.grace -= dt
    this.earlyKick -= dt
    if (this.wall && (this.wall.time -= dt) <= 0) this.wall = null
    this.edgeTime -= dt
    this.queuedJump -= dt
    this.contactTime += dt
    const repeat =
      input.jump && input.sprint && (input.x || input.y) && this.n.y === 1 && this.contactTime > 0.1
    if (this.grounded && (repeat || this.queuedJump > 0)) {
      this.jump()
      this.action = 'jump'
    }
    const wish = this.direction(input)
    if (this.grounded) this.crawl(wish, input, dt)
    else this.fly(wish, dt, input)
    if (this.leap) this.leap.age += dt
    if (this.v.lengthSq() > 0.1) {
      const direction = this.v.clone().projectOnPlane(this.n)
      if (direction.lengthSq() > 0.05) this.facing.copy(direction.normalize())
    }
    return this.action
  }

  // Keep the meter steady through a jump's arc. Falling alone earns no pace.
  get pace() {
    return this.grounded || this.web ? this.v.length() : Math.hypot(this.v.x, this.v.z)
  }

  get outside() {
    return !(Math.abs(this.p.x) < 209 && Math.abs(this.p.z) < 209 && this.p.y > -1.25 && this.p.y < 210)
  }
}
