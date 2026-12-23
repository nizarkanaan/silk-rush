import assert from 'node:assert/strict'
import test from 'node:test'
import { earnedLooks, equip, loadCollection, rewardRun } from '../src/collection.js'

test('existing rescue credit is applied once and owned gear can be re-equipped for free', () => {
  const opts = { look: 'frost' }
  loadCollection(opts, 5)
  assert.equal(opts.dew, 20)
  assert.equal(opts.wing, 'silk')
  assert.equal(equip(opts, 'wing', 'aurora'), false)
  assert.equal(equip(opts, 'wing', 'aurora', true), true)
  assert.equal(equip(opts, 'trail', 'blaze', true), false)
  assert.equal(equip(opts, 'wing', 'monarch', true), true)
  const restored = structuredClone(opts)
  loadCollection(restored, 5)
  assert.ok(equip(restored, 'wing', 'aurora'))
  assert.equal(restored.dew, 0)
  assert.equal(equip(restored, 'wing', 'blaze', true), false)
  assert.ok(earnedLooks(restored, 0, 5).some(({ id }) => id === 'frost'))
})

test('spider types are earned independently from the Dew balance', () => {
  const ids = (opts, n = 0) => earnedLooks(opts, 0, n).map((i) => i.id)
  assert.deepEqual(ids({ dew: 200, moths: 9 }), ['gold'])
  assert.deepEqual(ids({ moths: 10 }), ['gold', 'tarantula'])
  assert.deepEqual(ids({ fastGlide: true }), ['gold', 'peacock'])
  assert.deepEqual(ids({}, 9), ['gold', 'frost', 'orb'])
})

test('only clean finishes and personal bests grant the appropriate reward once', () => {
  const opts = { dew: 0 }
  const run = { finished: false }
  rewardRun(opts, run)
  rewardRun(opts, { finished: true, failed: true })
  assert.equal(opts.dew, 0)
  run.finished = true
  rewardRun(opts, run)
  rewardRun(opts, run)
  assert.equal(opts.dew, 5)
  rewardRun(opts, { finished: true, newBest: true })
  assert.equal(opts.dew, 13)
})
