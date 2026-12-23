import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Combo, LINK_TIME } from '../src/combo.js'
import { Records } from '../src/records.js'
import { equip, loadCollection } from '../src/collection.js'
import { Crawler, STEP } from '../src/movement.js'

const links = [
  'Swing',
  'Perfect release',
  'Backflip',
  'Zip',
  'Wall kick',
  'Front flip',
  'Dive',
  'Barrel roll',
]

test('the eighth link starts double scoring, movement holds Flow and stopping runs it down', () => {
  const chain = new Combo()
  const p = new Crawler([])
  for (const key of links.slice(0, -1)) chain.add(key)
  const before = chain.score
  assert.equal(chain.flow, false)
  chain.add(links.at(-1))
  assert.ok(chain.flow)
  assert.equal(chain.score - before, 1600)
  p.v.set(0, 0, 16)
  chain.step(LINK_TIME + 1, p)
  assert.ok(chain.flow)
  p.v.set(0, 0, 0)
  chain.step(2, p)
  assert.equal(chain.time, LINK_TIME - 2)
  chain.add('Wall kick')
  const restored = chain.time
  assert.ok(Math.abs(restored - (LINK_TIME - 2 + 0.1 * LINK_TIME)) < 1e-6)
  chain.add('Wall kick')
  assert.equal(chain.time, restored)
  chain.step(LINK_TIME, p)
  assert.equal(chain.flow, false)
  assert.equal(chain.score, 0)
})

test('a low pass scores once, only when gliding close to a real surface', () => {
  const p = new Crawler([{ min: new Vector3(-10, -1, -10), max: new Vector3(10, 0, 10) }])
  const combo = new Combo()
  p.detach()
  p.p.set(0, 9, 0)
  p.v.set(20, 0, 0)
  p.gliding = true
  combo.step(0.1, p)
  assert.equal(combo.score, 0)
  p.p.y = 2
  combo.step(0.1, p)
  combo.step(0.1, p)
  assert.equal(combo.label, 'Low glide')
  assert.equal(combo.multiplier, 1)
})

test('records exclude teleports, rides and breaks and preserve milestones across reloads', () => {
  const opts = { dew: 100 }
  loadCollection(opts, 0)
  assert.ok(!equip(opts, 'wing', 'starling', true))
  assert.ok(!equip(opts, 'trail', 'comet', true))
  let saves = 0
  const records = new Records(opts, () => saves++)
  const p = new Crawler([])
  const chain = new Combo()
  records.reset(p, chain)
  p.detach()
  p.gliding = true
  p.v.set(25, 0, 0)
  for (let i = 0; i < 500; i++) {
    p.p.addScaledVector(p.v, STEP)
    records.step(STEP, p, chain)
  }
  assert.ok(records.best.glide >= 104 && records.best.distance >= 104)
  assert.equal(records.best.speed, 25)
  assert.equal(records.best.air, 4.1)
  assert.ok(saves < 8)
  p.p.set(0, 0, 800)
  records.reset(p, chain)
  records.step(STEP, p, chain)
  assert.equal(records.distance, 0)
  assert.equal(records.best.distance, 104)
  p.carrier = {}
  p.v.set(60, 0, 0)
  p.p.z += 200
  records.step(STEP, p, chain)
  assert.equal(records.best.speed, 25)
  assert.equal(records.distance, 0)
  for (const perfect of [true, true, false, true]) records.release(perfect)
  assert.equal(records.best.perfect, 2)
  for (const label of links) chain.add(label)
  assert.ok(records.step(STEP, p, chain))
  assert.ok(!records.step(STEP, p, chain))
  assert.ok(records.finishLine('street', 5))
  assert.ok(!records.finishLine('street', 6))
  assert.equal(opts.dew, 107)
  const restored = structuredClone(opts)
  loadCollection(restored, 0)
  const copy = new Records(restored, () => {})
  assert.equal(copy.best.lines.street, 5)
  assert.equal(copy.best.glide, 104)
  assert.ok(equip(restored, 'wing', 'starling') && equip(restored, 'trail', 'comet'))
  assert.equal(restored.dew, 107)
})
