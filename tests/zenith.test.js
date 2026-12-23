import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Crawler, STEP, UP } from '../src/movement.js'
import { cityLayout } from '../src/world.js'
import { RADIUS, cast, contains } from '../src/collision.js'
import { outerDistricts } from '../src/map.js'
import { zenithSpot } from '../src/zenith.js'

const { boxes } = cityLayout()
const sprint = { x: 0, y: 1, sprint: true }

test('Zenith Row has a clear launch and two open passages through the exchanges', () => {
  const { pose, pitch } = outerDistricts.find((spot) => spot.name === zenithSpot.name)
  const p = new Crawler(boxes)
  p.reset(pose)
  assert.equal(p.p.y, 268.3)
  for (let i = 0; i < 600; i++) {
    p.step(STEP, { ...sprint, glide: true, pitch })
    assert.ok(!p.outside && !contains(boxes, p.p, RADIUS))
  }
  assert.ok(p.gliding && p.p.distanceTo(pose.position) > 90)
  for (const [x, y] of [
    [-135, 145],
    [105, 164],
  ]) {
    const opening = new Vector3(x, y, -315)
    assert.ok(cast(boxes, opening, UP, 50))
    for (const direction of [-1, 1]) {
      assert.ok(!cast(boxes, opening, new Vector3(0, 0, direction), 62, 4))
    }
  }
})

test('six sprint jumps link the staggered roofs along the south edge of Zenith Row', () => {
  const p = new Crawler(boxes)
  p.reset({ position: new Vector3(-204, 48.3, -225), forward: new Vector3(1, 0, 0), up: UP })
  const heights = []
  let jumps = 0
  for (let i = 0; i < 1100 && p.p.x < -15; i++) {
    if (p.grounded && jumps < 6 && p.p.x > -186 + 30 * jumps) {
      assert.ok(p.jump())
      jumps++
    }
    if (p.step(STEP, sprint) === 'land') heights.push(p.p.y)
  }
  assert.deepEqual(heights, [50.3, 52.3, 54.3, 56.3, 58.3, 60.3])
  assert.ok(p.pace > 25)
})
