import { MathUtils as M, Matrix4, Quaternion, PerspectiveCamera, Vector3 as V } from 'three'
import { cast } from './collision.js'
import { MAX_RUN, UP } from './movement.js'

export function basis(forward, up) {
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(new V().crossVectors(forward, up), up, forward.clone().negate()),
  )
}

const pitchRotation = new Quaternion(),
  yawRotation = new Quaternion(),
  right = new V(1, 0, 0)
export class Orbit {
  constructor(player, options) {
    this.player = player
    this.options = options
    this.camera = new PerspectiveCamera(70, 1, 0.035, 525)
    this.first = false
    this.frame = new Quaternion()
    this.look = new V()
    this.reset()
  }

  reset(pitch = -0.115) {
    this.settlePitch = null
    this.pitch = pitch
    this.sail = this.player.gliding ? 1 : 0
    this.distance = this.first ? 0 : 3.35 + 1.25 * this.sail
    this.blend = this.first ? 0 : 1
    this.widen = 0
    this.update(1)
  }

  turn(dx, dy) {
    if (dy) this.settlePitch = null
    const sensitivity = 0.00245 * this.options.sensitivity
    if (dx) {
      this.player.forward.applyAxisAngle(this.player.n, -dx * sensitivity)
      // Follow the thumb or mouse immediately, even during a zip. Rotating
      // in the camera's local frame keeps the surface transition independent.
      this.frame.multiply(yawRotation.setFromAxisAngle(UP, -dx * sensitivity))
    }
    this.pitch = M.clamp(this.pitch - dy * sensitivity, -1.5, 1.5)
  }

  update(dt) {
    const p = this.player,
      camera = this.camera
    const smooth = (rate) => 1 - Math.exp(-rate * dt)
    if (this.settlePitch !== null) {
      this.pitch = M.lerp(this.pitch, this.settlePitch, smooth(this.options.reduceTilt ? 6 : 12))
      if (Math.abs(this.pitch - this.settlePitch) < 0.001) this.settlePitch = null
    }
    this.blend = M.lerp(this.blend, this.first ? 0 : 1, smooth(13))
    const desired = basis(p.forward, p.n)
    // Only the change of surface needs easing. Player look is applied in turn().
    const rate = this.frame.angleTo(desired) > 0.4 ? (this.options.reduceTilt ? 7 : 11) : 28
    // A zip can cross a whole alley in 200 ms. Avoid twisting the view into
    // gravity space halfway through a wall-to-wall shot.
    if (p.web?.kind !== 'zip') this.frame.slerp(desired, smooth(rate))
    camera.quaternion.copy(this.frame).multiply(pitchRotation.setFromAxisAngle(right, this.pitch))
    camera.getWorldDirection(this.look)
    if (this.options.reduceTilt) {
      // Limit roll using a level horizon where the view isn't nearly vertical.
      const horizontal = Math.hypot(this.look.x, this.look.z)
      const flatUp = UP.clone().projectOnPlane(this.look).normalize()
      const strength = 0.82 * M.smoothstep(horizontal, 0.15, 0.68)
      camera.quaternion.slerp(basis(this.look, flatUp), strength)
    }

    const pivot = p.p.clone()
    const up = new V(0, 1, 0).applyQuaternion(this.frame)
    const raise = 0.1 + (p.carrier?.name === 'Coaster' ? 1.4 : 0.72) * this.blend
    const liftHit = cast(p.boxes, p.p, up, raise, 0.11)
    pivot.addScaledVector(up, liftHit ? Math.max(0, liftHit.distance - 0.02) : raise)
    const behind = this.look.clone().negate()
    this.sail = M.damp(this.sail, p.gliding ? 1 : 0, 7, dt)
    // In portrait the webs and outstretched wings need a wider horizontal view.
    const portrait = 1 - M.smoothstep(camera.aspect, 0.46, 1)
    const length = (3.35 + this.sail * 1.25 + portrait * 1.15) * this.blend
    const obstacle = cast(p.boxes, pivot, behind, length + 0.07, 0.115)
    const allowed = obstacle ? Math.max(0, obstacle.distance - 0.06) : length
    this.distance = Math.min(allowed, M.lerp(this.distance, allowed, smooth(10)))
    camera.position.copy(pivot).addScaledVector(behind, this.distance)
    // A second sweep from the body prevents corner-peeking through thin seams.
    const line = camera.position.clone().sub(p.p)
    const end = cast(p.boxes, p.p, line.clone().normalize(), line.length(), 0.09)
    if (end) camera.position.copy(end.point)
    this.showBody = this.blend > 0.21 && camera.position.distanceToSquared(p.p) > 2.95
    const pace = p.diving || p.diveDrop || p.gliding ? p.v.length() : p.pace
    const rush = this.options.reduceTilt ? 0 : M.smoothstep(pace, 6, MAX_RUN)
    this.widen = M.damp(this.widen, rush, 6, dt)
    camera.fov = 76 - 6 * this.blend + this.widen * (4 + 3 * this.blend) + portrait * 20
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
