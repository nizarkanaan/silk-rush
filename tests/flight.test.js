import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Orbit } from '../src/camera.js'
import { contains, RADIUS, support } from '../src/collision.js'
import { Run } from '../src/courses.js'
import { flightControls, flightCourse, launchFlight } from '../src/flight.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { brood, Rescue } from '../src/rescue.js'
import { invitation, resultLink } from '../src/share.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
for (const first of [true, false]) {
  test('Night Flight is clear start to finish in ' + (first ? 'first' : 'third') + ' person', () => {
    const run = new Run(flightCourse, null)
    const p = new Crawler(boxes)
    p.reset(run.spawn)
    launchFlight(run, p)
    const rig = new Orbit(p, { sensitivity: 1 })
    rig.first = first
    rig.reset(-0.32)
    for (let i = 0; !run.finished && run.time <= flightCourse.gold; i++) {
      const delta = flightCourse.gates[run.index].center.clone().sub(p.p).setY(0)
      if (i % 60 === 0 && delta.length() > 4) p.forward.copy(delta.normalize())
      p.step(STEP, flightControls(run, p))
      rig.update(STEP)
      assert.ok(p.gliding && !p.outside && !p.grounded)
      assert.ok(!contains(boxes, rig.camera.position, rig.camera.near))
      assert.ok(!contains(boxes, p.p, RADIUS))
      assert.notEqual(run.step(STEP, p.p), 'miss')
    }
    assert.ok(run.finished && !run.failed)
    assert.ok(run.clean >= 14 && run.speed === 38)
    const invite = invitation(new URL(resultLink(run)).searchParams)
    assert.equal(invite.course, flightCourse)
    assert.equal(invite.beat, Math.floor(run.time * 100 + 1e-7))
  })
}

test('a miss does not advance a ring and a recovery resets the boost', () => {
  const run = new Run(flightCourse, null)
  const p = new Crawler(boxes)
  p.reset(run.spawn)
  launchFlight(run, p)
  assert.equal(run.step(1, flightCourse.gates[0].center), 'gate')
  assert.equal(run.chain, 1)
  assert.equal(run.step(1, flightCourse.gates[1].center.clone().addScalar(10)), 'miss')
  assert.equal(run.index, 1)
  p.reset(run.spawn)
  launchFlight(run, p)
  assert.equal(run.speed, 23)
  assert.equal(run.chain, 0)
  assert.equal(run.time, 2)
})

test('spiderlings have clear landing sites, save once, and survive map travel', () => {
  const rescue = new Rescue([])
  for (const baby of brood) {
    const spot = baby.point.clone()
    spot.y -= 0.32
    assert.ok(support(boxes, spot, UP), baby.name)
    assert.ok(!contains(boxes, spot, RADIUS))
    rescue.reset(spot)
    assert.equal(rescue.step(STEP, spot, boxes), baby)
    assert.equal(rescue.step(STEP, spot, boxes), undefined)
  }
  const save = new Rescue([...rescue.saved, 'other', 'Pip'])
  assert.deepEqual(save.saved, rescue.saved)
  assert.ok(save.complete)
  assert.equal(save.nearest(new Vector3()), undefined)
  assert.equal(new Rescue('Pip').found.length, 0)
})

test('no rescue through a wall or teleport, but a fast flyby counts', () => {
  const rescue = new Rescue()
  const pip = brood[0]
  const a = pip.point.clone().add(new Vector3(0, 0, 1.5))
  const b = pip.point.clone().add(new Vector3(0, 0, -2.5))
  const wall = {
    min: pip.point.clone().add(new Vector3(-1, -1, 0.4)),
    max: pip.point.clone().add(new Vector3(1, 1, 0.8)),
  }
  rescue.reset(a)
  assert.equal(rescue.step(STEP, a, [wall]), undefined)
  rescue.reset(b)
  assert.equal(rescue.step(STEP, b, []), undefined)
  assert.equal(rescue.step(STEP, a, []), pip)
})

test('three misses end a flight and its shared link has no fake result', () => {
  const run = new Run(flightCourse, null)
  const p = new Crawler(boxes)
  for (let i = 1; i <= 3; i++) {
    p.reset(run.spawn)
    launchFlight(run, p)
    assert.equal(run.step(1, p.p, false, true), i === 3 ? 'error' : 'miss')
    assert.equal(run.misses, i)
  }
  assert.ok(run.finished && run.failed && !run.best)
  assert.equal(new URL(resultLink(run)).search, '?race=flight')
})
