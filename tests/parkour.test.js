import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 as V } from 'three'
import { Orbit } from '../src/camera.js'
import { Combo, LINK_TIME } from '../src/combo.js'
import { destinations } from '../src/map.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
const idle = { x: 0, y: 0 }

function arc(district = 0, dx = 0, dy = 0) {
  const p = new Crawler(boxes)
  const camera = new Orbit(p, { sensitivity: 1 })
  const { pose, pitch } = destinations[district]
  p.reset(pose)
  camera.reset(pitch)
  camera.turn(dx, dy)
  camera.update(1)
  assert.equal(p.fire('swing', aimWeb(boxes, camera.camera.position, camera.look, p.p)), null)
  return p
}

test('only a timed release gets lift and speed on the opening swing', () => {
  for (const [ticks, timed, bonus] of [
    [45, true, 0],
    [164, true, 0],
    [184, false, 0],
    [184, true, 4.5],
  ]) {
    const p = arc()
    for (let i = 0; i < ticks; i++) p.step(STEP, idle)
    assert.equal(p.web.perfect, ticks === 184)
    const before = p.v.clone()
    assert.ok(p.release('swing', timed))
    assert.ok(Math.abs(p.v.length() - before.length() - bonus) < 0.001)
    if (bonus) assert.ok(p.v.y > before.y)
    else assert.deepEqual(p.v, before)
    assert.equal(p.release('swing', timed), false)
  }
})

test('the cue waits for the actual low point on straight and banked swings', () => {
  for (const bank of [false, true]) {
    const p = bank ? arc(3, 85, -72) : arc()
    let preview = false
    for (let i = 0; i < 200 && !p.web.perfect; i++) {
      const fall = p.v.y
      p.step(STEP, bank ? { x: -1, y: 0 } : idle)
      if (p.web.approach > 0) preview = true
      if (p.web.perfect) assert.ok(fall <= 0 && p.v.y >= 0)
    }
    assert.ok(preview && p.web.perfect)
  }
})

test('a long uninterrupted swing has a single short release window', () => {
  // Steer around the corner in Crown Heights to stay clear of the wall.
  const p = arc(3, 85, -72)
  let ready = 0
  for (let i = 0; i < 250 && p.web; i++) {
    p.step(STEP, { x: -1, y: 0 })
    if (p.web?.perfect) ready++
  }
  assert.ok(ready * STEP > 0.25 && ready * STEP < 0.35)
  assert.ok(p.web && !p.web.perfect)
  const before = p.v.clone()
  p.release('swing', true)
  assert.deepEqual(p.v, before)
})

test('a dive builds speed for the next swing and ends at contact or on a cast', () => {
  const floor = { min: new V(-60, -1, -60), max: new V(60, 0, 60) }
  const dive = { ...idle, dive: true }
  const p = new Crawler([floor])
  p.reset({ position: new V(0, 30, 0), up: UP, forward: new V(0, 0, -1) })
  p.detach()
  p.v.set(0, 0, -12)
  for (let i = 0; i < 45; i++) p.step(STEP, dive)
  assert.ok(p.diving && p.v.y < -28 && p.diveDrop > 2)
  p.step(STEP, idle)
  assert.ok(!p.diving && p.diveDrop > 2)
  const before = p.pace
  const ceiling = { min: new V(-60, 40, -60), max: new V(60, 41, 60) }
  p.boxes.push(ceiling)
  assert.equal(p.fire('swing', aimWeb(p.boxes, p.p, UP, p.p)), null)
  assert.ok(-p.v.z > before + 6 && p.diveDrop === 0)
  p.step(STEP, dive)
  assert.ok(!p.diving && p.web)
  p.release('swing')
  for (let i = 0; i < 140; i++) p.step(STEP, dive)
  assert.ok(p.grounded && !p.diving && !p.diveDrop)
})

test('combo links reward variety, cap at eight and expire without losing the record', () => {
  const chain = new Combo()
  const p = new Crawler(boxes)
  chain.add('Swing')
  chain.step(1, p)
  chain.add('Swing')
  assert.equal(chain.time, LINK_TIME - 1)
  assert.equal(chain.score, 100)
  chain.add('Perfect release')
  assert.equal(chain.score, 500)
  for (let i = 0; i < 8; i++) chain.add('Moth caught')
  assert.equal(chain.multiplier, 8)
  const best = chain.score
  chain.step(LINK_TIME, p)
  assert.equal(chain.score, 0)
  assert.equal(chain.multiplier, 0)
  assert.equal(chain.best, best)
  assert.equal(chain.moths, 8)
})

test('a near miss needs a fast clear pass, and a single web can only score once', () => {
  const p = new Crawler([{ min: new V(1, 0, -10), max: new V(2, 10, 10) }])
  const chain = new Combo()
  p.p.set(0, 4, 0)
  p.detach()
  p.v.set(0, 0, -20)
  p.web = { kind: 'zip', travel: 2 }
  chain.step(0.06, p)
  assert.equal(chain.score, 0)
  p.web.travel = 7
  chain.step(0.06, p)
  assert.equal(chain.label, 'Zip')
  p.p.z = -11
  chain.step(0.06, p)
  chain.step(0.06, p)
  assert.equal(chain.label, 'Near miss')
  assert.equal(chain.multiplier, 2)
})
