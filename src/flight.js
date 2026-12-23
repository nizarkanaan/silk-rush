import { MathUtils, Vector3 } from 'three'
import { route } from './courses.js'

// Launch just beyond the beacon lip. Bank over Chime Tower, curl back
// above Lantern Park, then skim through both arches of Sunburst Bridge.
export const flightCourse = {
  id: 'flight',
  name: 'Night Flight',
  type: 'Flight',
  description: 'Steer with the mouse or A / D. Hit the center for a speed boost. Three misses end the run.',
  gold: 21,
  cross: flightGate,
  ...route(9, [
    [-105, 143, -153],
    [-105, 131, -115],
    [-92, 116, -77],
    [-58, 100, -50],
    [-17, 86, -40],
    [19, 74, -16],
    [33, 64, 19],
    [18, 57, 56],
    [-15, 53, 83],
    [-56, 53, 101],
    [-100, 54, 117],
    [-140, 45, 112],
    [-165, 32, 84],
    [-165, 23, 45],
    [-165, 22, 0],
    [-165, 23, -45],
    [-165, 23, -86],
  ]),
}
for (const [i, gate] of flightCourse.gates.entries()) {
  const previous = flightCourse.gates[i - 1]?.center ?? flightCourse.start.position
  gate.direction = gate.center.clone().sub(previous).setY(0).normalize()
  if (i >= 12) gate.radius = 6.5
}

export function launchFlight(run, player) {
  player.detach()
  player.gliding = true
  player.v.copy(player.forward).multiplyScalar(23)
  run.speed = 23
  run.centered = false
  run.chain = 0
}

// The current sets altitude. The player flies the entire horizontal line.
// Closing speed accounts for a diagonal approach without snapping to a gate.
const toRing = new Vector3()
export function flightControls(run, player) {
  const gate = run.course.gates[run.index]
  toRing.subVectors(gate.center, player.p)
  const along = Math.max(1, toRing.dot(gate.direction))
  const closing = Math.max(5, player.v.dot(gate.direction))
  const sink = MathUtils.clamp((-toRing.y * closing) / along, -13, 20)
  return { x: 0, y: 1, glide: true, flight: { speed: run.speed, sink } }
}

// Test the plane of the hoop, not its enclosing sphere. Award extra
// airspeed on a clean line, and relaunch a miss with the clock running.
export function flightGate(run, position, collision = false) {
  const gate = run.course.gates[run.index]
  toRing.subVectors(position, gate.center)
  const along = toRing.dot(gate.direction)
  if (!collision && along < 0 && toRing.lengthSq() < 75 * 75) return null
  if (collision || toRing.lengthSq() > gate.radius ** 2) {
    run.misses = (run.misses ?? 0) + 1
    if (run.misses < 3) return 'miss'
    run.finished = run.failed = true
    run.reason = 'Three misses'
    return 'error'
  }
  run.centered = toRing.lengthSq() < 3.6 ** 2
  run.chain = run.centered ? run.chain + 1 : 0
  if (run.centered) run.clean = (run.clean ?? 0) + 1
  run.speed = MathUtils.clamp(run.speed + (run.centered ? 3 : -2), 23, 38)
  return 'gate'
}
