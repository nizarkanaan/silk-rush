import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 as V } from 'three'
import { Crawler, STEP, UP } from '../src/movement.js'
import { aimWeb, MAX_CARRY } from '../src/web.js'
import { beginSling, launchSling } from '../src/slingshot.js'

const north = new V(0, 0, -1)
const idle = { x: 0, y: 0 }
const sprint = { x: 0, y: 1, sprint: true }
const roof = { min: new V(-200, -1, -200), max: new V(200, 0, 200) }
const wall = { min: new V(-90, 0, -26), max: new V(90, 200, -25) }
const ceiling = { min: new V(-150, 115, -150), max: new V(150, 116, 150) }

function inAir(boxes = []) {
  const p = new Crawler(boxes)
  p.reset({ position: new V(0, 100, 0), forward: north, up: UP })
  p.detach()
  return p
}

function cast(p, kind, direction) {
  const hit = aimWeb(p.boxes, p.p, direction.clone().normalize(), p.p)
  assert.equal(p.fire(kind, hit), null)
}

test('terminal dive carries into overhead, diagonal and side swings without stretching the web', () => {
  for (const direction of [UP, new V(0, 1, -0.7), new V(-0.5, 1, 0)]) {
    const p = inAir([ceiling])
    p.v.copy(north).multiplyScalar(18)
    for (let i = 0; i < 100; i++) p.step(STEP, { ...idle, dive: true })
    const entry = p.v.length()
    assert.ok(p.diving && entry > 56)
    cast(p, 'swing', direction)
    assert.ok(p.v.length() >= entry - 1e-6)
    for (let i = 0; i < 18; i++) {
      p.step(STEP, idle)
      assert.ok(p.v.length() >= entry * 0.95)
      assert.ok(p.p.distanceTo(p.web.point) <= p.web.length + 1e-6)
    }
    assert.ok(p.v.z < -35)
    const exit = p.v.clone()
    assert.ok(p.release('swing') && p.v.equals(exit))
    p.step(STEP, sprint)
    assert.ok(p.v.length() >= exit.length() * 0.99)
  }
})

test('a straight fall on a vertical line takes the forward tangent, including on a short rope', () => {
  for (const range of [1.5, 12]) {
    const p = inAir([ceiling])
    p.p.y = ceiling.min.y - range
    p.v.set(0, -40, 0)
    cast(p, 'swing', UP)
    p.step(STEP, idle)
    assert.ok(p.v.z < -36 && p.v.y > 0)
    for (let i = 0; i < 90; i++) {
      p.step(STEP, idle)
      if (!p.web) break
      assert.ok(p.v.length() <= MAX_CARRY + 1e-6)
      assert.ok(p.p.distanceTo(p.web.point) <= p.web.length + 1e-6)
    }
  }
})

test('a fast dive through zip, jump, wings and dive keeps speed while changing heading', () => {
  const p = inAir([wall])
  p.v.set(0, -54, -27)
  const entry = p.v.length()
  cast(p, 'zip', north)
  p.step(STEP, idle)
  assert.ok(-p.v.z > entry - 0.01)
  assert.ok(p.jump() && p.v.length() >= entry && p.v.y > 0)
  p.step(STEP, { ...idle, dive: true })
  assert.ok(p.diving && p.v.length() > 59)
  p.step(STEP, { ...idle, glide: true, pitch: -0.6 })
  assert.ok(p.gliding && p.v.length() > 59)
  cast(p, 'swing', north)
  p.step(STEP, idle)
  assert.ok(p.v.length() > 59)
})

test('high-speed zips carry into a sprint, stop on deliberate grip and coast after early release', () => {
  const fresh = inAir([wall])
  cast(fresh, 'zip', north)
  for (let i = 0; i < 100 && !fresh.arrived; i++) fresh.step(STEP, sprint)
  assert.ok(fresh.arrived && fresh.v.y >= 44 - 1e-6)
  for (const input of [sprint, idle]) {
    const p = inAir([wall])
    p.v.set(0, -55, -24)
    const entry = p.v.length()
    cast(p, 'zip', north)
    for (let i = 0; i < 100 && !p.arrived; i++) p.step(STEP, input)
    assert.ok(p.arrived && p.grounded && p.n.z === 1)
    assert.ok(input.sprint ? p.v.y > entry - 0.01 : p.v.length() === 0)
  }
  const p = inAir([roof])
  p.p.y = 40
  p.v.set(0, 0, -60)
  cast(p, 'zip', new V(0, -1, 0))
  p.step(STEP, idle)
  assert.ok(p.release('zip'))
  p.step(STEP, idle)
  assert.ok(p.v.y < -59, 'free fall should settle toward terminal speed gradually')
})

test('timed wall kicks rebound fast arrivals and running landings carry into slingshots', () => {
  const p = inAir([wall])
  p.p.z = -24.6
  p.v.set(17, -18, -50)
  const entry = p.v.length()
  p.step(STEP, idle)
  assert.ok(p.wall && p.jump())
  assert.ok(p.v.z > 40 && p.v.x > 10 && p.v.y === 15 && p.v.length() > entry - 0.1)

  const runner = inAir([roof, wall])
  runner.p.y = 0.5
  runner.v.set(0, -56, -24)
  runner.step(STEP, sprint)
  assert.ok(runner.grounded && runner.pace > 56)
  const pace = runner.pace
  assert.equal(beginSling(runner, aimWeb(runner.boxes, runner.p, north, runner.p)), null)
  assert.ok(launchSling(runner) && runner.v.length() >= pace - 1e-6)
})

test('repeated powered transitions stay bounded', () => {
  const p = inAir([wall])
  p.v.set(0, 0, -65)
  for (let i = 0; i < 16; i++) {
    cast(p, 'swing', north)
    assert.ok(p.jump())
    p.step(STEP, { ...sprint, dive: true })
    assert.ok(p.v.length() <= MAX_CARRY + 1e-6)
    assert.ok(p.v.length() > 64)
  }
})
