import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 as V } from 'three'
import { Orbit } from '../src/camera.js'
import { cast, contains, support } from '../src/collision.js'
import { destinations } from '../src/map.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { beginSling, launchSling } from '../src/slingshot.js'
import { aimWeb, RANGE } from '../src/web.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
const idle = { x: 0, y: 0 }
const north = new V(0, 0, -1)

test('both cameras can slingshot from every district with two clear, in-range strands', () => {
  const p = new Crawler(boxes)
  const camera = new Orbit(p, {})
  for (const { pose, pitch } of destinations)
    for (const first of [true, false]) {
      p.reset(pose)
      camera.first = first
      camera.reset(pitch)
      const hit = aimWeb(boxes, camera.camera.position, camera.look, p.p)
      assert.equal(beginSling(p, hit), null)
      const [left, right] = p.web.anchors
      assert.ok(left.distanceTo(right) > 1)
      for (let i = 0; i < 84; i++) p.step(STEP, idle)
      assert.equal(p.web.charge, 1)
      assert.ok(p.grounded && support(boxes, p.p, p.n) && p.p.distanceTo(pose.position) > 0.3)
      assert.ok(p.forward.dot(pose.forward) > 0.999 && p.n.equals(UP))
      for (const a of [left, right]) {
        const dir = a.clone().sub(p.p).normalize()
        const firstHit = cast(boxes, p.p, dir, RANGE)
        assert.ok(firstHit && firstHit.point.distanceTo(a) < 0.001)
      }
      assert.ok(launchSling(p))
      assert.ok(!p.web && !p.grounded && p.pace > 31 && p.v.y > 15)
      for (let i = 0; i < 75; i++) {
        p.step(STEP, idle)
        assert.ok(!p.grounded && !p.wall && !contains(boxes, p.p, 0.299))
      }
      assert.ok(p.p.y > pose.position.y + 10)
    }
})

test('the draw stops at a ledge, cancellation stays grounded and a short charge launches more slowly', () => {
  const ledge = { min: new V(-5, -1, -3), max: new V(5, 0, 0) }
  const wall = { min: new V(-8, 0, -11), max: new V(8, 10, -10) }
  const p = new Crawler([ledge, wall])
  p.reset({ position: new V(0, 0.3, -0.1), up: UP, forward: north })
  const draw = () => beginSling(p, aimWeb(p.boxes, p.p, new V(0, 0.3, -1).normalize(), p.p))
  assert.equal(draw(), null)
  for (let i = 0; i < 120; i++) p.step(STEP, idle)
  assert.ok(support(p.boxes, p.p, p.n) && p.web.charge === 1)
  assert.ok(p.release('sling') && !launchSling(p) && p.grounded && !p.v.length())
  assert.equal(draw(), null)
  for (let i = 0; i < 21; i++) p.step(STEP, idle)
  assert.ok(launchSling(p) && p.v.length() > 20 && p.v.length() < 31)
  assert.ok(!launchSling(p))
})

test('a wall brace launches away from the wall and refuses empty sky or an airborne charge', () => {
  const p = new Crawler(boxes)
  p.reset({ position: new V(15, 5, -4.7), up: new V(0, 0, 1), forward: UP })
  assert.equal(beginSling(p, aimWeb(boxes, p.p, UP, p.p)), 'Aim at a surface')
  const hit = aimWeb(boxes, p.p, new V(0, 0.4, 1).normalize(), p.p)
  assert.equal(beginSling(p, hit), null)
  for (let i = 0; i < 84; i++) p.step(STEP, idle)
  assert.ok(support(boxes, p.p, p.n) && p.n.z === 1)
  assert.ok(launchSling(p) && p.v.z > 0 && p.v.y > 0)
  assert.ok(beginSling(p, hit) && !p.web)
})

test('a lone pin, an occluded wall and an out-of-range anchor cannot supply a slingshot', () => {
  const pin = { min: new V(-0.2, 1.8, -6), max: new V(0.2, 2.2, -5) }
  const wall = { min: new V(-5, 0, -12), max: new V(5, 10, -11) }
  const p = new Crawler([pin])
  p.reset({ position: new V(0, 2, 0), up: UP, forward: north })
  const aim = (scene) => aimWeb(scene, p.p, north, p.p)
  assert.ok(beginSling(p, aim(p.boxes)) && !p.web)
  p.boxes.push(wall)
  assert.ok(beginSling(p, aim([wall])) && !p.web)
  p.boxes = [{ min: new V(-8, 0, -60), max: new V(8, 12, -59) }]
  assert.equal(beginSling(p, aim(p.boxes)), 'Out of range')
  assert.ok(!p.web)
})
