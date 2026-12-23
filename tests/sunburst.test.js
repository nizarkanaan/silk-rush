import assert from 'node:assert/strict'
import test from 'node:test'
import { Orbit } from '../src/camera.js'
import { rewardRun } from '../src/collection.js'
import { contains, RADIUS } from '../src/collision.js'
import { Run } from '../src/courses.js'
import { diveCourse, flightControls, launchFlight } from '../src/flight.js'
import { Crawler, STEP } from '../src/movement.js'
import { invitation, resultLink } from '../src/share.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
function fly(index, first, interval) {
  const player = new Crawler(boxes)
  const rig = new Orbit(player, { sensitivity: 1 })
  const run = new Run(diveCourse, null)
  run.index = index
  player.reset(run.spawn)
  rig.first = first
  rig.reset(launchFlight(run, player))
  for (let tick = 0; !run.finished && run.time < 25; tick++) {
    // A few mouse turns per second, no position or velocity corrections.
    const line = diveCourse.gates[run.index].center.clone().sub(player.p)
    if (tick % interval === 0 && line.length() > 5) {
      const pitch = Math.atan2(line.y, Math.hypot(line.x, line.z))
      const delta = Math.atan2(line.x, line.z) - Math.atan2(player.forward.x, player.forward.z)
      rig.turn(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00245, (rig.pitch - pitch) / 0.00245)
    }
    player.step(STEP, flightControls(run, player, rig.pitch))
    rig.update(STEP)
    assert.ok(player.gliding && !player.outside && !player.wall && !player.grounded)
    assert.ok(!contains(boxes, rig.camera.position, rig.camera.near))
    assert.ok(!contains(boxes, player.p, RADIUS))
    assert.notEqual(run.step(STEP, player.p), 'miss', 'Miss on ring ' + (run.index + 1))
  }
  assert.ok(run.finished && !run.failed)
  return run
}

for (const first of [true, false]) {
  test('Gold on Sunburst Dive in ' + (first ? 'first' : 'third') + ' person', () => {
    const run = fly(0, first, first ? 72 : 42)
    assert.ok(run.time < diveCourse.gold)
    assert.ok(run.clean >= 9)
    assert.equal(invitation(new URL(resultLink(run)).searchParams).course, diveCourse)
    const wallet = { dew: 0 }
    rewardRun(wallet, run)
    rewardRun(wallet, run)
    assert.equal(wallet.dew, 11)
  })
}
test('Every Sunburst reset, including the low arch, has enough speed to finish', () => {
  for (let index = 1; index < diveCourse.gates.length; index++) fly(index, false, 36)
})
test('Looking around during a zip takes effect on the next simulation step', () => {
  const player = new Crawler(boxes)
  player.reset(diveCourse.start)
  const rig = new Orbit(player, { sensitivity: 1 })
  rig.reset(0)
  player.web = { kind: 'zip' }
  const initial = rig.look.clone()
  rig.turn(Math.PI / 2 / 0.00245, 0)
  rig.update(STEP)
  assert.ok(Math.abs(rig.look.dot(initial)) < 0.0001)
  assert.ok(rig.look.dot(player.forward) > 0.999)
})
