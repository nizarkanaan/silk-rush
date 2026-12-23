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

// Fly the full drop from Zenith Row. A straight opening teaches pitch,
// then the line banks over the clock district and through the south arch.
export const diveCourse = {
  id: 'sunburst',
  name: 'Sunburst Dive',
  type: 'Flight',
  freePitch: true,
  description:
    'Fly where you look. Dive for speed, pull up for height. Every 3 bullseyes earn 1 extra Dew on finish.',
  gold: 17,
  cross: flightGate,
  ...route(11, [
    [0, 268, -370],
    [0, 241, -320],
    [0, 207, -265],
    [0, 172, -211],
    [-36, 155, -177],
    [-79, 125, -132],
    [-124, 99, -93],
    [-159, 74, -60],
    [-165, 44, -10],
    [-165, 23, 45],
    [-165, 38, 90],
    [-165, 33, 135],
  ]),
}
for (const [i, gate] of diveCourse.gates.entries()) {
  const previous = diveCourse.gates[i - 1]?.center ?? diveCourse.start.position
  gate.direction = gate.center.clone().sub(previous).normalize()
  if (i === 8) gate.radius = 6.6
}

export function launchFlight(run, player) {
  player.detach()
  player.gliding = true
  run.speed = 23
  run.centered = false
  run.chain = 0
  if (run.course.freePitch) {
    // The climb out of the bridge needs the energy of the preceding dive,
    // even when restarting from the arch itself.
    if (run.index === 9) run.speed = 39
    if (run.index === 8) run.speed = 34
    const heading = run.course.gates[run.index].direction
    player.v.copy(heading).multiplyScalar(run.speed)
    return Math.asin(heading.y)
  }
  player.v.copy(player.forward).multiplyScalar(run.speed)
  return run.index < 7 ? -0.32 : -0.17
}

// In Night Flight the current sets altitude. The player flies the entire horizontal line.
// Closing speed accounts for a diagonal approach without snapping to a gate.
const toRing = new Vector3()
export function flightControls(run, player, pitch) {
  if (run.course.freePitch) return { x: 0, y: 1, glide: true, pitch, sight: true }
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
  if (!run.course.freePitch) run.speed = MathUtils.clamp(run.speed + (run.centered ? 3 : -2), 23, 38)
  return 'gate'
}
