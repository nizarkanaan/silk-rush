import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { Orbit } from '../src/camera.js'
import { RADIUS, contains, support } from '../src/collision.js'
import { Run } from '../src/courses.js'
import { Crawler, STEP } from '../src/movement.js'
import { createTide, tideCourse, waterLevel } from '../src/tide.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()

test('High Tide starts and recovers on clear, supported surfaces', () => {
  for (const { position, up, forward } of [tideCourse.start, ...tideCourse.gates.map((g) => g.respawn)]) {
    assert.ok(support(boxes, position, up))
    assert.ok(!contains(boxes, position, RADIUS))
    assert.equal(up.dot(forward), 0)
    assert.ok(Math.abs(forward.length() - 1) < 1e-6)
  }
})

test('water gives a short head start, floods the crossings, then overtakes the summit', () => {
  assert.ok(waterLevel(3) < tideCourse.start.position.y)
  assert.ok(waterLevel(4) > tideCourse.start.position.y)
  assert.ok(waterLevel(11) < tideCourse.gates[3].center.y)
  assert.ok(waterLevel(13) > tideCourse.gates[3].center.y)
  assert.ok(waterLevel(20) > tideCourse.gates.at(-1).center.y)
})

test('drowning and leaving the city end the run without saving a time or advancing gates', () => {
  const writes = []
  const storage = { getItem: () => '14', setItem: (...args) => writes.push(args) }
  const { start, gates } = tideCourse
  for (const outside of [false, true]) {
    const run = new Run(tideCourse, storage)
    assert.equal(run.step(1, gates[0].center), 'gate')
    assert.equal(run.step(outside ? 1 : 4, gates[0].center, false, outside), 'error')
    assert.ok(run.finished && run.failed)
    const water = run.water
    assert.equal(run.step(1, gates[1].center), null)
    assert.equal(run.water, water)
    assert.equal(run.index, 1)
    assert.equal(run.best, 14)
  }
  assert.deepEqual(writes, [])
  const retry = new Run(tideCourse, storage)
  assert.equal(retry.spawn, start)
  assert.equal(retry.water, waterLevel(0))
  assert.equal(retry.index, 0)
})

test('the surface tracks the gameplay waterline, including retry and leaving survival', () => {
  const scene = new Scene()
  const draw = createTide(scene)
  const [surface] = scene.children
  assert.equal(surface.visible, false)
  for (const time of [0, 3, 9, 14, 0]) {
    draw(waterLevel(time), time)
    assert.equal(surface.visible, true)
    assert.equal(surface.position.y, waterLevel(time))
  }
  draw(null, 0)
  assert.equal(surface.visible, false)
})

for (const first of [false, true]) {
  for (const crossing of ['jump', 'zip']) {
    test(`High Tide can be beaten by ${crossing} in ${first ? 'first' : 'third'} person`, () => {
      const run = new Run(tideCourse, null)
      const spider = new Crawler(boxes)
      spider.reset(run.spawn)
      const orbit = new Orbit(spider, { sensitivity: 1 })
      orbit.first = first
      orbit.reset(-0.06)
      const climb = { x: 0, y: 1, sprint: true, attach: true }
      const idle = { x: 0, y: 0 }
      function move(seconds, controls) {
        for (let i = 0; i < Math.round(seconds / STEP) && !run.finished; i++) {
          spider.step(STEP, controls)
          orbit.update(STEP)
          run.step(STEP, spider.p, spider.arrived)
          assert.ok(spider.p.y > run.water)
          assert.ok(!contains(boxes, spider.p, RADIUS))
          assert.ok(!contains(boxes, orbit.camera.position, orbit.camera.near))
          assert.ok(!spider.outside)
        }
      }
      move(7.55, climb)
      assert.equal(run.index, 4)
      // Look left and, for the zip, aim up toward the ring on the tower.
      orbit.turn(-Math.PI / (2 * 0.00245), crossing === 'zip' ? -220 : 0)
      move(0.35, idle)
      if (crossing === 'jump') {
        move(0.4, climb)
        assert.ok(spider.jump())
        move(0.2, { ...climb, jump: true })
      } else {
        const hit = aimWeb(boxes, orbit.camera.position, orbit.look, spider.p)
        assert.equal(spider.fire('zip', hit), null)
      }
      move(5, climb)
      assert.ok(run.finished && !run.failed)
      assert.equal(run.index, tideCourse.gates.length)
      assert.ok(run.time < tideCourse.gold)
    })
  }
}

test('the moth buys two seconds of safety without reducing the race time', () => {
  const run = new Run(tideCourse, null)
  const roof = tideCourse.gates[3].center
  run.step(6, roof)
  run.caughtAt = run.time
  const start = run.water
  run.step(1, roof)
  assert.equal(run.water, start)
  run.step(6, roof)
  assert.equal(run.time, 13)
  assert.equal(run.water, waterLevel(11))
  assert.ok(!run.failed)
  assert.equal(run.step(2, roof), 'error')
  assert.ok(run.failed)
})
