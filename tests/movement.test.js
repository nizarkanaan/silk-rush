import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 as V } from 'three'
import { Crawler, STEP, HOME, SPRINT, MAX_RUN } from '../src/movement.js'
import { Orbit } from '../src/camera.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'
import { cast, contains } from '../src/collision.js'

const { boxes } = cityLayout()
const north = new V(0, 0, -1),
  up = new V(0, 1, 0),
  east = new V(1, 0, 0)
const walk = { x: 0, y: 1, sprint: false },
  sprint = { ...walk, sprint: true },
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
          p.step(STEP, { ...walk, attach: true })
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
  assert.equal(p.pace, 0)
  assert.ok(p.p.distanceTo(target.target) < 0.01)
  p.jump()
  assert.ok(p.v.z > 10 && !p.grounded)
  p.p.y = -5
  assert.ok(p.outside)
  p.reset(HOME)
  assert.ok(!p.outside)
})

test('releasing a held zip preserves its velocity, even while steering at a sprint', () => {
  for (const input of [idle, sprint]) {
    const p = new Crawler(boxes)
    p.reset(pose(15, 18.3, 11))
    p.fire('zip', aimWeb(boxes, p.p, north, p.p))
    for (let i = 0; i < 18; i++) p.step(STEP, input)
    assert.equal(p.release('swing'), false)
    assert.equal(p.web.kind, 'zip')
    const launch = p.v.clone()
    assert.equal(p.release('zip'), true)
    assert.equal(p.web, null)
    assert.ok(launch.equals(p.v) && launch.length() > 43)
    for (let i = 0; i < 8; i++) p.step(STEP, input)
    assert.ok(!p.arrived && !p.grounded && p.pace > 42)
    assert.ok(p.v.y < 0)
  }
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
      p.step(STEP, { ...sprint, attach: true })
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

test('holding sprint and jump builds speed over five landings, then brakes on release', () => {
  const p = new Crawler(boxes)
  p.reset(pose(0, 0.3, 75))
  const speeds = []
  for (let i = 0; i < 720 && speeds.length < 5; i++) {
    if (p.step(STEP, { ...sprint, jump: true }) === 'land') speeds.push(p.pace)
    assert.ok(!contains(boxes, p.p, 0.2999))
  }
  assert.equal(speeds.length, 5)
  assert.ok(speeds.every((s, i) => s > (speeds[i - 1] ?? SPRINT)))
  assert.equal(p.pace, MAX_RUN)
  for (let i = 0; i < 32; i++) p.step(STEP, idle)
  assert.equal(p.pace, 0)
})

test('late roof jumps and slightly early landing jumps work, but no midair jump', () => {
  const p = new Crawler(boxes)
  p.reset(pose(15, 18.3, 11))
  for (let i = 0; i < 70; i++) p.step(STEP, sprint)
  assert.ok(!p.grounded && p.p.z < 4.7 && p.jump())
  assert.equal(p.v.y, 12)
  assert.ok(!p.jump())
  p.reset(pose(0, 0.3, 15))
  p.jump()
  for (let i = 0; i < 103; i++) p.step(STEP, idle)
  assert.ok(!p.jump() && p.v.y < 0)
  for (let i = 0; i < 16; i++) p.step(STEP, idle)
  assert.ok(!p.grounded && p.v.y > 10)
})

test('sprinting vaults a taxi in a clear arc and keeps going on the street', () => {
  const p = new Crawler(boxes)
  p.reset(pose(-2.2, 0.3, 17))
  let vaults = 0,
    peak = 0
  for (let i = 0; i < 140; i++) {
    if (p.step(STEP, sprint) === 'vault') vaults++
    assert.ok(!contains(boxes, p.p, 0.2999))
    peak = Math.max(peak, p.p.y)
  }
  assert.equal(vaults, 1)
  assert.ok(peak > 2 && p.grounded && p.p.z < 0 && p.pace > SPRINT)
})

test('a sideways sprint clears a lamp post while a crawl stays attached', () => {
  const post = boxes.find((box) => box.max.y === 5.32)
  const p = new Crawler(boxes)
  const start = pose((post.min.x + post.max.x) / 2, 3, post.max.z + 0.3, east, new V(0, 0, 1))
  for (const input of [walk, sprint]) {
    p.reset(start)
    for (let i = 0; i < 16; i++) p.step(STEP, input)
    assert.equal(p.grounded, !input.sprint)
    if (input.sprint) assert.ok(p.p.x > post.max.x + 0.3 && p.v.x > 0)
  }
})

test('a sprint zip or deliberate grab after a close jump starts a wall run', () => {
  const p = new Crawler(boxes)
  for (const speed of [0, 26]) {
    p.reset(pose(15, 18.3, 11))
    p.v.copy(north).multiplyScalar(speed)
    p.fire('zip', aimWeb(boxes, p.p, north, p.p))
    for (let i = 0; i < 60 && !p.arrived; i++) p.step(STEP, sprint)
    assert.ok(p.arrived && p.grounded && p.v.y > SPRINT && p.v.y >= speed)
  }
  p.reset(pose(15, 0.3, -4.5))
  p.v.copy(north).multiplyScalar(SPRINT)
  p.jump()
  for (let i = 0; i < 8; i++) p.step(STEP, { ...sprint, attach: true })
  assert.ok(p.grounded && p.n.z === 1 && p.v.y >= SPRINT)
})

for (const first of [false, true]) {
  test(`wall hits and kickoffs keep the camera level · first=${first}`, () => {
    const p = new Crawler(boxes)
    const rig = new Orbit(p, { sensitivity: 1, reduceTilt: false })
    rig.first = first
    for (const air of [false, true]) {
      p.reset(pose(15, air ? 8 : 0.3, -3.5))
      if (air) p.detach()
      p.v.copy(north).multiplyScalar(SPRINT)
      rig.reset(0)
      for (let i = 0; i < 30; i++) {
        if (i === 12) {
          assert.ok(Math.abs(p.p.z + 4.7) < 0.01)
          assert.equal(p.grounded, !air)
        }
        if (i === 18) assert.ok(p.jump())
        p.step(STEP, i < 12 ? sprint : idle)
        rig.update(STEP)
        assert.ok(p.n.equals(up) && p.forward.equals(north))
        assert.ok(rig.look.dot(north) > 0.999)
        assert.ok(up.clone().applyQuaternion(rig.camera.quaternion).y > 0.999)
        assert.ok(!contains(boxes, p.p, 0.2999))
      }
      assert.ok(!p.grounded && p.v.z > 0 && p.v.y > 0 && p.p.z > -4.7)
    }
  })
}

test('an early airborne jump buffers a kick without climbing', () => {
  const p = new Crawler(boxes)
  p.reset(pose(15, 8, -3.5))
  p.detach()
  p.v.copy(north).multiplyScalar(SPRINT)
  assert.ok(!p.jump())
  for (let i = 0; i < 18; i++) {
    p.step(STEP, sprint)
    assert.ok(!p.grounded && p.n.equals(up))
  }
  assert.ok(!p.grounded && p.v.z > 0 && p.v.y > 0 && p.p.z > -4.7)
})

test('walking over a roof edge keeps the horizon unless grip is held', () => {
  const p = new Crawler(boxes)
  p.reset(pose(15, 18.3, 11))
  for (let i = 0; i < 120; i++) p.step(STEP, walk)
  assert.ok(!p.grounded && p.n.equals(up) && p.forward.equals(north))
})

test('the starting gap supports a wall jump without releasing forward', () => {
  const p = new Crawler(boxes)
  for (let i = 0; i < 207; i++) {
    if (i === 28) p.jump()
    p.step(STEP, sprint)
  }
  assert.ok(p.wall && p.jump())
  const launch = p.p.clone()
  for (let i = 0; i < 28; i++) p.step(STEP, sprint)
  assert.ok(p.p.x > launch.x + 2.5 && p.p.y > launch.y + 2.5)
  assert.ok(p.n.equals(up) && p.forward.equals(HOME.forward))
})

test('a glancing sprint slides along the wall until an explicit grab', () => {
  const p = new Crawler(boxes)
  p.reset(pose(15, 0.3, -4.5))
  p.v.set(12, 0, -12)
  for (let i = 0; i < 24; i++) p.step(STEP, { ...sprint, x: 1 })
  assert.ok(p.p.x > 16 && p.n.equals(up) && p.v.x > 0)
  p.toggle()
  assert.ok(p.grounded && p.n.z === 1)
})

test('the speed effect eases in, ignores vertical falls and respects reduced tilt in both views', () => {
  for (const first of [true, false]) {
    const p = new Crawler(boxes)
    const rig = new Orbit(p, { sensitivity: 1, reduceTilt: false })
    rig.first = first
    rig.reset()
    const base = rig.camera.fov
    p.detach()
    p.v.set(0, -40, 0)
    rig.update(1)
    assert.equal(rig.camera.fov, base)
    p.v.set(0, 0, -MAX_RUN)
    rig.update(STEP)
    assert.ok(rig.camera.fov > base && rig.camera.fov < base + 1)
    rig.update(1)
    assert.ok(rig.camera.fov > base + 3 && rig.camera.fov <= base + 7)
    rig.options.reduceTilt = true
    rig.update(2)
    assert.ok(Math.abs(rig.camera.fov - base) < 0.001)
  }
})
