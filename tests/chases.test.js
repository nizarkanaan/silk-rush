import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Scene, Vector3 } from 'three'
import { createChases } from '../src/chases.js'
import { contains } from '../src/collision.js'
import { destinations, outerDistricts } from '../src/map.js'
import { Crawler, STEP } from '../src/movement.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
const sites = [destinations[0], destinations[2], destinations[4], outerDistricts[3]]
const sprint = { x: 0, y: 1, sprint: true }
for (const site of sites) {
  test(site.name + ' golden chase is catchable from the map launch', () => {
    const p = new Crawler(boxes)
    p.reset(site.pose)
    const chase = createChases(new Scene(), boxes)
    const park = site === destinations[4]
    const input = { ...sprint, glide: !park, pitch: 0 }
    let jumps = 0
    for (let tick = 0; tick < 21 / STEP; tick++) {
      // Jump the marked gaps at the park. Elsewhere steer wings toward the
      // moth about twice a second, adjusting pitch for the glider's lift.
      if (park && p.grounded && jumps < 5 && p.p.x > -66 + 30 * jumps) {
        p.jump()
        jumps++
      }
      if (chase.active && !park && tick % 55 === 0) {
        const aim = chase.active.target.clone().sub(p.p)
        const angle = Math.atan2(aim.y, Math.hypot(aim.x, aim.z))
        input.pitch = Math.sign(angle) * Math.sqrt(Math.abs(angle)) * 0.72
        p.forward.copy(aim).setY(0).normalize()
      }
      p.step(STEP, input)
      assert.ok(!p.outside)
      const event = chase.step(STEP, p)
      if (event?.type === 'catch') {
        assert.ok(tick * STEP > 2)
        assert.equal(chase.active, null)
        return
      }
    }
    assert.fail('No catch on ' + site.name)
  })
}

test('all four escape paths stay clear and expire after twenty seconds', () => {
  for (const site of sites) {
    const p = new Crawler(boxes)
    p.reset(site.pose)
    const chase = createChases(new Scene(), boxes)
    for (let i = 0; i < 240 && !chase.active; i++) {
      p.step(STEP, sprint)
      chase.step(STEP, p)
    }
    assert.equal(chase.active.remaining, 20)
    p.v.set(0, 0, 0)
    const prev = chase.active.target.clone()
    for (let i = 0; i < 2400; i++) {
      const event = chase.step(STEP, p)
      if (i === 2399) assert.equal(event.type, 'miss')
      else {
        const { target } = chase.active
        assert.ok(!contains(boxes, target, 1))
        assert.ok(prev.distanceTo(target) < 0.45)
        prev.copy(target)
      }
    }
    assert.equal(chase.active, null)
  }
})

test('a chase yields to a line, ignores a blocked catch and avoids instant restarts', () => {
  const scene = new Scene()
  const obstacles = []
  const chase = createChases(scene, obstacles)
  const p = new Crawler(boxes)
  p.reset(destinations[4].pose)
  for (let i = 0; i < 60; i++) p.step(STEP, sprint)
  const gate = p.p.clone()
  assert.equal(chase.step(STEP, p, false), undefined)
  assert.equal(chase.step(STEP, p).type, 'start')
  chase.draw(true, p)
  assert.ok(scene.children[0].visible)
  chase.step(STEP, p, false)
  assert.equal(chase.active, null)
  assert.equal(chase.step(STEP, p).type, 'start')
  chase.step(1, p)
  const target = chase.active.target.clone()
  p.p.copy(target)
  p.p.y += 1.6
  const barrier = target.clone()
  barrier.y += 0.8
  obstacles.push(new Box3().setFromCenterAndSize(barrier, new Vector3(5, 0.1, 5)))
  assert.equal(chase.step(STEP, p), undefined)
  obstacles.length = 0
  assert.equal(chase.step(STEP, p).type, 'catch')
  p.p.copy(gate)
  assert.equal(chase.step(STEP, p), undefined)
  chase.reset()
  chase.draw(true, p)
  assert.ok(!scene.children[0].visible)
})
