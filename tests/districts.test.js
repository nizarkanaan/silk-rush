import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Crawler, STEP, UP } from '../src/movement.js'
import { cityLayout } from '../src/world.js'
import { destinations } from '../src/map.js'
import { contains, support, RADIUS, cast } from '../src/collision.js'
import { Orbit } from '../src/camera.js'
import { aimWeb } from '../src/web.js'

const { boxes } = cityLayout()
const sprint = { x: 0, y: 1, sprint: true }
const north = new Vector3(0, 0, -1),
  east = new Vector3(1, 0, 0)

for (const first of [false, true]) {
  test('all five map arrivals have a usable zip in ' + (first ? 'first' : 'third') + ' person', () => {
    const p = new Crawler(boxes)
    const camera = new Orbit(p, { sensitivity: 1 })
    camera.first = first
    for (const { pose, pitch, name } of destinations) {
      p.reset(pose)
      camera.reset(pitch)
      assert.ok(!p.outside && !contains(boxes, p.p, RADIUS) && support(boxes, p.p, p.n), name)
      const hit = aimWeb(boxes, camera.camera.position, camera.look, p.p)
      assert.equal(p.fire('zip', hit), null, name)
      for (let i = 0; i < 170 && !p.arrived; i++) {
        p.step(STEP, { x: 0, y: 0 })
        camera.update(STEP)
        assert.ok(!contains(boxes, p.p, RADIUS) && !contains(boxes, camera.camera.position, 0.035), name)
      }
      assert.ok(p.arrived && p.grounded && !p.web, name)
    }
  })
}

test('the deck, garden walk and crane boom support long sprints', () => {
  for (const [x, y, z, forward, distance] of [
    [-165, 14.3, 99, north, 195],
    [45, 44.3, -136, north, 58],
    [45, 44.3, -165, east.clone().negate(), 58],
    [158, 32.3, 28, east, 33],
  ]) {
    const p = new Crawler(boxes)
    const position = new Vector3(x, y, z)
    p.reset({ position, forward, up: UP })
    for (let i = 0; i < 1600 && p.p.distanceTo(position) < distance; i++) {
      p.step(STEP, sprint)
      assert.ok(p.grounded && !p.outside && !contains(boxes, p.p, RADIUS))
    }
    assert.ok(p.p.distanceTo(position) >= distance)
  }
})

test('all six terraces link with sprint jumps at the gold takeoff marks', () => {
  const p = new Crawler(boxes)
  p.reset(destinations[4].pose)
  const heights = [p.p.y]
  let jumps = 0
  for (let i = 0; i < 1100 && p.p.x < 78; i++) {
    if (p.grounded && jumps < 5 && p.p.x > -66 + 30 * jumps) {
      assert.ok(p.jump())
      jumps++
    }
    if (p.step(STEP, sprint) === 'land') heights.push(p.p.y)
    assert.ok(!contains(boxes, p.p, RADIUS))
  }
  assert.deepEqual(heights, [8.3, 10.3, 12.3, 14.3, 16.3, 18.3])
  assert.ok(p.pace > 25)
})

test('water has no invisible anchors and falling into it requests recovery', () => {
  const p = new Crawler(boxes)
  for (const x of [-185, 191]) {
    p.reset({ position: new Vector3(x, 7, 15), forward: north, up: UP })
    assert.equal(cast(boxes, p.p, new Vector3(0, -1, 0), 56), null)
    p.detach()
    for (let i = 0; i < 120 && !p.outside; i++) p.step(STEP, { x: 0, y: 0 })
    assert.ok(p.outside)
  }
})
