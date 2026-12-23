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
  assert.deepEqual(
    earnedLooks(restored).map((i) => i.id),
    ['gold'],
  )
})

test('Dew cannot buy spider skins or mastery gear', () => {
  const opts = { dew: 1000, owned: [] }
  assert.equal(equip(opts, 'trail', 'pulse', true), false)
  assert.equal(equip(opts, 'look', 'neon', true), false)
  assert.deepEqual(
    earnedLooks(opts).map((i) => i.id),
    ['gold'],
  )
  assert.equal(opts.dew, 1000)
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
