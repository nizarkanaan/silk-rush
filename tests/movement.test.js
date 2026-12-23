import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 as V } from 'three'
import { Crawler, STEP, HOME } from '../src/movement.js'
import { Orbit } from '../src/camera.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'
import { cast, contains } from '../src/collision.js'

const { boxes } = cityLayout()
const north = new V(0, 0, -1),
  up = new V(0, 1, 0),
  east = new V(1, 0, 0)
const walk = { x: 0, y: 1, sprint: false },
  idle = { x: 0, y: 0 }
const pose = (x, y, z, forward = north, normal = up) => ({ position: new V(x, y, z), forward, up: normal })

for (const first of [false, true])
  for (const reduceTilt of [false, true]) {
    test(`continuous climb, outside corner, ceiling, camera · first=${first} reduceTilt=${reduceTilt}`, () => {
      const p = new Crawler(boxes)
      const rig = new Orbit(p, { sensitivity: 1, reduceTilt })
      rig.first = first
      const go = (start, t, n) => {
        p.reset(start)
        rig.reset()
        for (let i = 0; i < t * 120; i++) {
          p.step(STEP, walk)
          rig.update(STEP)
          assert.ok(p.grounded)
          assert.ok(!contains(boxes, p.p, 0.299))
          const d = rig.camera.position.clone().sub(p.p)
          assert.ok(!cast(boxes, p.p, d.clone().normalize(), d.length(), 0.05))
          assert.ok(Math.abs(rig.look.length() - 1) < 1e-5)
        }
        assert.deepEqual(p.n.toArray(), n.toArray())
      }
      go(pose(15, 0.3, -1), 1, new V(0, 0, 1))
      go(pose(15, 40, -4.7, up, new V(0, 0, 1)), 1, up)
      go(pose(23, 15, -4.7, east, new V(0, 0, 1)), 0.8, east)
      go(pose(-25.3, 6, 15, up, new V(-1, 0, 0)), 0.8, new V(0, -1, 0))
      go(pose(15, 18.3, 11), 1.2, north)
      rig.first = !first
      rig.update(1)
      assert.equal(rig.showBody, first)
    })
  }
test('no sky, range or occluded anchors, swing/release retains velocity, zip lands or cancels', () => {
  const p = new Crawler(boxes)
  p.reset(pose(15, 18.3, 11))
  assert.ok(aimWeb(boxes, p.p, up, p.p).error)
  const target = aimWeb(boxes, p.p, north, p.p)
  assert.ok(!target.error)
  p.fire('swing', target)
  for (let i = 0; i < 45; i++) p.step(STEP, walk)
  assert.equal(p.web?.kind, 'swing')
  const before = p.v.clone()
  p.toggle()
  assert.ok(!p.web && before.distanceTo(p.v) < 0.01)
  p.fire('zip', aimWeb(boxes, p.p, north, p.p))
  p.step(STEP, walk)
  p.toggle()
  assert.ok(!p.web && !p.grounded)
  p.reset(pose(15, 18.3, 11))
  p.fire('zip', target)
  for (let i = 0; i < 100 && !p.arrived; i++) p.step(STEP, idle)
  assert.ok(p.arrived && p.grounded && !p.web)
  assert.ok(p.p.distanceTo(target.target) < 0.01)
  p.jump()
  assert.ok(p.v.z > 10 && !p.grounded)
  p.p.y = -5
  assert.ok(p.outside)
  p.reset(HOME)
  assert.ok(!p.outside)
})

test('clear floor shots work at grazing angles, distant and obscured targets are rejected', () => {
  const p = new Crawler(boxes)
  p.reset(pose(0, 0.3, 15))
  const near = aimWeb(boxes, p.p, new V(0, -0.03, -1).normalize(), p.p)
  assert.ok(!near.error)
  p.fire('zip', near)
  for (let i = 0; i < 60 && !p.arrived; i++) p.step(STEP, idle)
  assert.ok(p.arrived && p.grounded)
  assert.ok(p.p.distanceTo(near.target) < 0.01)
  const far = aimWeb(boxes, new V(0, 90, 0), new V(0, -1, 0), new V(0, 90, 0))
  assert.equal(far.error, 'Out of range')
  const blocked = aimWeb(boxes, new V(15, 18, 4), new V(0, -1, 0), HOME.position)
  assert.equal(blocked.error, 'Anchor blocked')
})

test('a diagonal sprint folds around narrow taxi ledges and stays attached', () => {
  const p = new Crawler(boxes)
  const car = boxes.find((b) => b.min.y === 0 && b.max.y === 1 && b.min.x < 0 && b.max.z < 0)
  const x = car.min.x - 0.3,
    z = (car.min.z + car.max.z) / 2
  for (const angle of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    p.reset(pose(x, 0.5, z, up, new V(-1, 0, 0)))
    p.forward.applyAxisAngle(p.n, angle)
    for (let i = 0; i < 160; i++) {
      p.step(STEP, { ...walk, sprint: true })
      assert.ok(p.grounded)
      assert.ok(!contains(boxes, p.p, 0.2999))
    }
  }
})

test('swing catches a falling body, redirects momentum and respects rope length', () => {
  const p = new Crawler(boxes)
  p.reset(pose(0, 20, 0))
  p.grounded = false
  p.v.set(0, -16, 0)
  const hit = aimWeb(boxes, p.p, new V(15, 10, -5).normalize(), p.p)
  assert.ok(!hit.error)
  p.fire('swing', hit)
  for (let i = 0; i < 60; i++) {
    p.step(STEP, idle)
    assert.equal(p.web?.kind, 'swing')
    assert.ok(p.p.distanceTo(p.web.point) <= p.web.length + 0.001)
  }
  assert.ok(p.v.x > 9)
  const speed = p.v.length()
  p.web = null
  p.step(STEP, idle)
  assert.ok(p.v.length() > speed * 0.95)
})
