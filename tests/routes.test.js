import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, courses } from '../src/courses.js'
import { dailyCourse } from '../src/daily.js'
import { RADIUS, contains, support } from '../src/collision.js'
import { Crawler, STEP } from '../src/movement.js'
import { Orbit } from '../src/camera.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
const sprint = { x: 0, y: 1, sprint: true }
const stop = { x: 0, y: 0, sprint: false }
const fortnight = Array.from({ length: 14 }, (_, d) => dailyCourse('2026-12-' + (10 + d)))
const routes = courses.concat(fortnight)

test('every start and checkpoint reset is supported on a clear face in the real city', () => {
  for (const course of routes) {
    for (const { position, up, forward } of [course.start, ...course.gates.map((g) => g.respawn)]) {
      assert.ok(support(boxes, position, up), course.name)
      assert.ok(!contains(boxes, position, RADIUS), course.name)
      assert.ok(Math.abs(forward.length() - 1) < 1e-6)
      assert.equal(up.dot(forward), 0)
    }
  }
})

// Drive the actual fixed-step controller from the start. Steering simulates mouse
// yaw between legs. Neither the body nor the clock is reset at a checkpoint.
for (const course of routes)
  for (const first of [true, false]) {
    test(`${course.name} ${course.id} can be completed under gold in ${first ? 'first' : 'third'} person`, () => {
      const player = new Crawler(boxes)
      const run = new Run(course, null)
      player.reset(run.spawn)
      const orbit = new Orbit(player, { sensitivity: 1 })
      orbit.first = first
      orbit.reset()

      function tick(input) {
        player.step(STEP, input)
        orbit.update(STEP)
        assert.ok(!contains(boxes, orbit.camera.position, orbit.camera.near))
        assert.ok(!contains(boxes, player.p, RADIUS))
        assert.ok(!player.outside)
        return run.step(STEP, player.p, player.arrived)
      }

      for (const gate of course.gates) {
        if (course.type === 'Precision') {
          // Look up the wall and pitch outward. Fire through the camera's
          // actual reticle after half a second to line up each shot.
          const relative = gate.center.clone().sub(player.p)
          const tangent = relative.clone().projectOnPlane(player.n)
          const lift = relative.dot(player.n) - (first ? 0.1 : 0.82)
          player.forward.copy(tangent).normalize()
          orbit.pitch = Math.atan2(lift, tangent.length())
          for (let i = 0; i < 0.5 / STEP; i++) tick(stop)
          const hit = aimWeb(boxes, orbit.camera.position, orbit.look, player.p)
          assert.equal(player.fire('zip', hit), null)
        } else if (course.type === 'Race') {
          player.forward.copy(gate.center).sub(player.p).projectOnPlane(player.n).normalize()
        }

        let jumped = false
        let event = null
        while (!event && run.time < course.gold) {
          if ((course.id === 'skyline' || course.jumps) && !jumped) {
            const distance = gate.center.clone().sub(player.p).projectOnPlane(player.n).length()
            if (distance < 25) {
              assert.ok(player.jump())
              jumped = true
            }
          }
          const attach = course.jumps || course.id === 'skyline' || course.id === 'spire'
          event = tick(course.type === 'Precision' ? stop : { ...sprint, attach })
        }
        assert.equal(event, run.finished ? 'finish' : 'gate', `Gate at ${gate.center.toArray()}`)
        if (course.type === 'Race' && !run.finished) {
          for (let i = 0; i < 0.3 / STEP; i++) tick(stop)
        }
      }
      assert.equal(run.finished, true)
      assert.ok(run.time < course.gold)
    })
  }
