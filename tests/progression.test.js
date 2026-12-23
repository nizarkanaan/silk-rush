import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { Progress, mastery, milestones, dailyBonus } from '../src/progression.js'
import { Records } from '../src/records.js'
import { earnedLooks, loadCollection, equip } from '../src/collection.js'
import { brood } from '../src/rescue.js'
import { createMoths } from '../src/moths.js'

function player(options = {}, day) {
  loadCollection(options, options.rescued?.length ?? 0)
  return new Progress(options, new Records(options, () => {}), day)
}
const bodies = (p) => earnedLooks(p.options).map((l) => l.id)
const finish = (p, id, info = {}) => p.finish({ course: { id, gold: 20 }, finished: true, time: 18, ...info })
const all = (p) => {
  for (const [key, n] of p.tasks) p.count(key, n)
}
const monday = Date.parse('2026-12-14') / 86400000

test('old skins relock exactly once without losing rescue, purchases, records or other rewards', () => {
  const p = player({
    look: 'frost',
    moths: 95,
    owned: ['comet', 'nova', 'frost'],
    trail: 'nova',
    raced: true,
    flew: true,
    escaped: true,
    fastGlide: true,
    rescued: brood.map((b) => b.name),
    dew: 38,
    records: { glide: 530, chases: 6, lines: { cloud: 15, street: 9, needle: 7 } },
  })
  assert.deepEqual(bodies(p), ['gold'])
  assert.equal(p.options.look, 'gold')
  assert.equal(p.options.records.glide, 530)
  assert.equal(p.options.records.chases, 6)
  assert.equal(p.options.trail, 'nova')
  assert.equal(p.options.moths, 95)
  assert.equal(p.options.dew, 38)
  assert.equal(p.options.rescued.length, 9)
  assert.deepEqual(p.options.owned, ['comet', 'nova'])
  for (let i = 0; i < 9; i++) p.event('perfect')
  p.event('line', 'cloud')
  p.event('line', 'cloud')
  p.event('line', 'needle')
  assert.deepEqual(bodies(p), ['gold'])
  p.event('line', 'street')
  p.event('perfect')
  assert.deepEqual(bodies(p), ['gold', 'frost', 'orb'])
  p.options.look = 'orb'
  const restored = player(structuredClone(p.options))
  assert.equal(restored.options.look, 'orb')
  assert.deepEqual(bodies(restored), bodies(p))
})

test('a high combo, a continuous glide and both hunting goals are measured anew', () => {
  const p = player()
  p.records.travel = 1
  const tick = (score, glide) => {
    p.records.glide = glide
    p.step(1 / 120, { gliding: true }, { score, best: 30000 })
  }
  tick(14999, 299.99)
  tick(1100, 2)
  p.event('moth', 74)
  for (let i = 0; i < 5; i++) p.event('chase')
  assert.deepEqual(bodies(p), ['gold'])
  tick(15000, 300)
  p.event('moth')
  assert.deepEqual(bodies(p), ['gold', 'volt', 'peacock', 'tarantula'])
})

test('Bloom needs different courses, Riptide and Eclipse need gold and the side objective in one run', () => {
  const p = player()
  finish(p, 'underpass')
  finish(p, 'underpass')
  finish(p, 'skyline', { failed: true })
  finish(p, 'tide-peak')
  assert.deepEqual(bodies(p), ['gold'])
  finish(p, 'tide-peak', { time: 21, caughtAt: 5 })
  finish(p, 'flight', { clean: 11 })
  finish(p, 'flight', { clean: 16, time: 22 })
  assert.deepEqual(bodies(p), ['gold', 'bloom'])
  finish(p, 'flight', { clean: 12 })
  finish(p, 'tide-peak', { caughtAt: 6 })
  assert.deepEqual(bodies(p), ['gold', 'bloom', 'eclipse', 'riptide'])
})

test('missions rotate, resume after reload and award once per day on three nonconsecutive days', () => {
  let p = player({}, monday)
  const { reward } = p.data.week
  const first = p.tasks
  const [key, n] = first[0]
  p.count(key, n / 2)
  p = player(structuredClone(p.options), monday)
  assert.equal(p.data.counts[key], n / 2)
  all(p)
  assert.equal(p.done, 3)
  const xp = p.data.xp
  p = player(structuredClone(p.options), monday)
  all(p)
  assert.equal(p.data.xp, xp)
  assert.equal(p.options.dew, dailyBonus)
  p.checkDay(monday + 2)
  assert.notDeepEqual(p.tasks, first)
  assert.equal(p.done, 0)
  all(p)
  assert.ok(!p.options.owned.includes(reward))
  p.checkDay(monday + 5)
  all(p)
  assert.deepEqual(p.data.week.days, [monday, monday + 2, monday + 5])
  assert.ok(p.options.owned.includes(reward))
  p.checkDay(monday + 6)
  all(p)
  assert.equal(p.options.owned.filter((id) => id === reward).length, 1)
  assert.equal(p.options.dew, 4 * dailyBonus)
  p.checkDay(monday + 7)
  assert.equal(p.data.week.days.length, 0)
  assert.notEqual(p.data.week.reward, reward)
  assert.equal(p.done, 0)
})

test('weekly rotation gives every item before repeat weeks pay Dew', () => {
  const p = player({}, monday)
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 3; day++) {
      p.checkDay(monday + 7 * week + day)
      all(p)
    }
  }
  for (const id of ['owl', 'ripple', 'koi']) assert.ok(p.options.owned.includes(id))
  assert.equal(p.options.dew, 12 * dailyBonus + 30)
})

test('XP milestones grant cosmetic rewards, including when one award crosses several levels', () => {
  const p = player()
  p.xp(959)
  assert.equal(p.level, 4)
  assert.ok(!p.options.owned.includes('pulse'))
  p.xp(1)
  assert.equal(p.level, 5)
  assert.ok(equip(p.options, 'trail', 'pulse'))
  p.xp(14400)
  assert.equal(p.level, 25)
  assert.equal(mastery(p.data.xp).goal, 0)
  assert.deepEqual(p.options.owned, milestones)
  assert.ok(equip(p.options, 'wing', 'luna'))
  assert.deepEqual(bodies(p), ['gold', 'widow', 'neon', 'regent'])
  p.xp(20)
  assert.equal(p.data.xp, 15360)
})

test('session totals ignore transport and resets, consolidate improving records and clear on new play', () => {
  const p = player()
  const body = { p: new Vector3(), v: new Vector3(25, 0, 0), grounded: true }
  const combo = { score: 0, best: 0 }
  const tick = () => {
    p.records.step(1 / 120, body, combo)
    p.step(1 / 120, body, combo)
  }
  p.records.reset(body, combo)
  body.p.x = 40
  tick()
  body.v.x = 27
  body.p.x = 80
  tick()
  body.p.x = 400
  p.records.reset(body, combo)
  tick()
  body.carrier = {}
  body.p.z = 100
  tick()
  p.event('trick')
  p.dew(15)
  assert.deepEqual(p.summary, { distance: 80, tricks: 1, records: 1, dew: 15, xp: 2 })
  p.begin()
  assert.deepEqual(p.summary, { distance: 0, tricks: 0, records: 0, dew: 0, xp: 0 })
  assert.equal(p.data.xp, 2)
})

test('platinum uses an existing flight path, skips idle time, expires and only pays on one catch', () => {
  const moths = createMoths(new Scene(), [], [[35, 2, 0, 5, 0, 1]])
  const pt = new Vector3()
  moths.reset(pt)
  moths.step(100, pt, true)
  assert.equal(moths.rare, null)
  function roam(n) {
    for (let i = 0; i < n; i++) {
      pt.x = pt.x === 0 ? 2 : 0
      moths.step(1, pt, true)
    }
  }
  roam(90)
  assert.equal(moths.rare.remaining, 25)
  moths.draw(true)
  roam(26)
  assert.equal(moths.rare, null)
  roam(150)
  pt.copy(moths.rare.target)
  assert.equal(moths.step(1 / 120, pt, true), 1)
  assert.equal(moths.platinum, true)
  assert.equal(moths.rare, null)
  assert.equal(moths.step(1 / 120, pt, true), 0)
  assert.equal(moths.platinum, false)
})
