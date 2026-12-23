import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { basis } from './camera.js'

const UP = new Vector3(0, 1, 0)
const rest = new Quaternion()
const { damp, smoothstep } = MathUtils

// The camera and collision body keep their own frames. Here +Z runs from the
// waist to the tail, and X/Y describe movement across the swinging line.
export function silkMotion(root) {
  const abdomen = root.getObjectByName('Abdomen')
  const tip = root.getObjectByName('SilkOrigin')
  const outlet = tip.position.clone().normalize()
  const axis = new Vector3(),
    previous = new Vector3(),
    drift = new Vector3()
  const frame = new Quaternion(),
    rotation = new Quaternion(),
    tilt = new Euler()
  let web = null,
    age = 0
  const pose = {
    weight: 0,
    zip: 0,
    side: 0,
    rise: 0,
    pull: 0,
    flick: 0,
    from: new Vector3(),
    extension: 0,
    castRate: 1,
  }

  function turn(p, target, dt) {
    const fresh = web !== p.web
    web = p.web
    const zip = web?.kind === 'zip'
    pose.weight = damp(pose.weight, web ? 1 : 0, 18, dt)
    pose.zip = damp(pose.zip, zip ? 1 : 0, 22, dt)
    pose.flick = 0
    if (!web) return
    age = fresh ? dt : age + dt
    const distance = axis.subVectors(web.point, p.p).length()
    axis.normalize()

    // Transport the same frame through the bottom of the arc. Rebuilding
    // from world up each frame would flip the legs at an overhead anchor.
    if (fresh) {
      pose.extension = 0
      // A very close zip can finish in less time than a normal turn.
      pose.castRate = zip ? Math.max(1, 10 / web.length) : 1
      pose.side = pose.rise = pose.pull = 0
      const up = drift
        .copy(Math.abs(axis.y) > 0.96 ? p.facing : UP)
        .projectOnPlane(axis)
        .normalize()
      frame.copy(basis(axis.clone().negate(), up))
    } else frame.premultiply(rotation.setFromUnitVectors(previous, axis))
    previous.copy(axis)
    drift.copy(p.v).applyQuaternion(rotation.copy(frame).invert())
    const transverse = Math.hypot(drift.x, drift.y)
    const load = zip ? 1 : smoothstep(transverse ** 2 / Math.max(1, distance), 0, 36)
    const scale = 1 / Math.max(20, transverse)
    pose.side = damp(pose.side, drift.x * scale, 12, dt)
    pose.rise = damp(pose.rise, drift.y * scale, 12, dt)
    pose.pull = damp(pose.pull, load, 13, dt)
    pose.flick = smoothstep(age, 0, 0.055) * (1 - smoothstep(age, 0.055, 0.19))

    if (web.kind === 'sling') {
      // Keep the feet planted while the abdomen lifts to draw both lines.
      drift.copy(axis).projectOnPlane(p.n)
      if (drift.lengthSq() > 0.001) target.copy(basis(drift.normalize().negate(), p.n))
      return
    }

    // Lead with the chest across the arc while the tail follows the anchor.
    tilt.set(
      -0.24 + 0.48 * pose.rise - 0.2 * pose.flick + 0.09 * pose.pull,
      -0.54 * pose.side,
      -0.37 * pose.side,
      'YXZ',
    )
    target.copy(frame).multiply(rotation.setFromEuler(tilt))
  }

  function aimAbdomen(dt) {
    rotation.identity()
    if (web) {
      // Aim in the moving thorax's frame, limiting the bend at the waist.
      abdomen.getWorldPosition(drift)
      drift.subVectors(web.point, drift).normalize()
      drift.applyQuaternion(abdomen.parent.getWorldQuaternion(rotation).invert())
      rotation.setFromUnitVectors(outlet, drift)
      const angle = rotation.angleTo(rest)
      if (angle > 0.62) rotation.slerp(rest, 1 - 0.62 / angle)
    }
    abdomen.quaternion.slerp(rotation, 1 - Math.exp(-dt * (web ? 33 : 18)))
    if (web) {
      tip.getWorldPosition(pose.from)
      // The turn and payout are visual only. Mouse-down still pulls instantly.
      const forward = drift.dot(axis.copy(outlet).applyQuaternion(abdomen.quaternion))
      const payout = smoothstep(age * pose.castRate, 0.04, 0.135)
      pose.extension = Math.max(pose.extension, payout * smoothstep(forward, 0.05, 0.55))
    } else pose.extension = 0
  }

  return { pose, turn, aimAbdomen }
}
