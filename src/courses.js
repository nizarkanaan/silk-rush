import { Vector3 } from 'three'

// Coordinates are body centers, 0.30 out from the supporting face.
// For each reset, face the next gate along the tangent of the current surface.
const floor = [0, 1, 0]
const tower = [0, 0, 1]
const east = [1, 0, 0]
const west = [-1, 0, 0]

export function route(radius, points) {
  const poses = points.map(([x, y, z, normal = floor]) => ({
    position: new Vector3(x, y, z),
    up: new Vector3(...normal),
  }))
  poses.forEach((pose, i) => {
    const from = poses[i + 1] ? pose : poses[i - 1]
    const to = poses[i + 1] ?? pose
    pose.forward = to.position.clone().sub(from.position).projectOnPlane(pose.up).normalize()
  })
  return {
    start: poses[0],
    gates: poses.slice(1).map((respawn) => ({ center: respawn.position, radius, respawn })),
  }
}

export const courses = [
  {
    id: 'underpass',
    name: 'Underpass Loop',
    type: 'Race',
    description: 'Sprint around the block. Turn left at the crossings and pass under the bridge.',
    gold: 12,
    ...route(3.2, [
      [0, 0.3, 15],
      [0, 0.3, 0],
      [-30, 0.3, 0],
      [-30, 0.3, 15],
      [-30, 0.3, 30],
      [0, 0.3, 30],
      [0, 0.3, 15],
    ]),
  },
  {
    id: 'skyline',
    name: 'Skyline Sprint',
    type: 'Race',
    description: 'Jump between rooftops. Hold E to climb or hold right mouse to zip.',
    gold: 22,
    ...route(3.6, [
      [45, 28.3, 15],
      [45, 22.3, 45],
      [15, 15.3, 45],
      [-15, 20.3, 45],
      [-15, 13.3, 15],
      [-15, 26.3, -15],
      [-15, 23.3, -45],
    ]),
  },
  {
    id: 'spire',
    name: 'Chime Tower',
    type: 'Vertical',
    description: 'Hold W + Shift + E to sprint up the tower and onto the roof.',
    gold: 5,
    ...route(2.8, [
      [15, 0.3, -1],
      [15, 7, -4.7, tower],
      [15, 21, -4.7, tower],
      [15, 36, -4.7, tower],
      [15, 44.3, -12],
    ]),
  },
  {
    id: 'switchback',
    name: 'Silk Switchback',
    type: 'Precision',
    description: 'Hold right mouse until you reach each target. Only zip landings count.',
    gold: 12,
    ...route(1.95, [
      [30, 0.3, -45],
      [25.3, 4, -45, east],
      [34.7, 13, -42, west],
      [25.3, 16, -46, east],
      [34.7, 24, -49, west],
      [25.3, 26.5, -44, east],
    ]),
  },
]

function browserStorage() {
  try {
    return globalThis.localStorage
  } catch {
    // A browser can block even reading the localStorage property.
    return null
  }
}

// Having a positive best also records completion, in a single atomic write.
const bestKey = (course) => `silk-rush.best.v1.${course.id}`

export function readBest(course, storage = browserStorage()) {
  try {
    const value = Number(storage?.getItem(bestKey(course)))
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

export class Run {
  constructor(course, storage = browserStorage()) {
    this.course = course
    this.storage = storage
    this.index = 0
    this.time = 0
    this.finished = false
    this.failed = false
    this.water = course.waterLevel?.(0) ?? null
    this.peak = course.start.position.y
    this.best = readBest(course, storage)
    this.newBest = false
  }

  get spawn() {
    return this.course.gates[this.index - 1]?.respawn ?? this.course.start
  }

  step(dt, position, zipArrived = false, outside = false) {
    if (this.finished || !Number.isFinite(dt) || dt <= 0) return null
    this.time += dt
    if (this.water !== null) {
      // Catching the moth holds the flood in place. The race clock keeps going.
      const surge = this.caughtAt ? Math.max(this.caughtAt, this.time - 2) : this.time
      this.water = this.course.waterLevel(surge)
      this.peak = Math.max(this.peak, position.y)
      if (outside || position.y <= this.water) {
        this.failed = this.finished = true
        this.reason = outside ? 'Out of bounds' : 'Swept away'
        return 'error'
      }
    }
    if (this.course.type === 'Precision' && !zipArrived) return null
    const gate = this.course.gates[this.index]
    if (this.course.cross) {
      const result = this.course.cross(this, position, outside)
      if (result !== 'gate') return result
    } else if (gate.center.distanceToSquared(position) > gate.radius ** 2) return null

    this.index++
    if (this.index < this.course.gates.length) return 'gate'

    this.finished = true
    this.best = readBest(this.course, this.storage) ?? this.best
    if (this.best === null || this.time < this.best) {
      this.best = this.time
      this.newBest = true
      try {
        this.storage?.setItem(bestKey(this.course), String(this.time))
      } catch {
        // A blocked or full store should never prevent finishing a run.
      }
    }
    return 'finish'
  }
}
