import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dailyServer } from '../server/index.js'
import { Leaderboard, validReplay } from '../server/leaderboard.js'
import { dailyCourse } from '../src/daily.js'
import { Run } from '../src/courses.js'
import { Crawler, STEP } from '../src/movement.js'
import { Ghost } from '../src/ghost.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()
const day = '2026-12-10'

// Use the same course, tick order and recording format as the browser.
function race(date, idle = 0) {
  const course = dailyCourse(date)
  const run = new Run(course, null)
  const player = new Crawler(boxes)
  const ghost = new Ghost(course, null, null)
  player.reset(run.spawn)
  ghost.record(0, player)
  function tick(sprint) {
    player.step(STEP, { x: 0, y: Number(sprint), sprint, attach: sprint && course.jumps })
    const event = run.step(STEP, player.p)
    ghost.record(run.time, player)
    if (event === 'gate') ghost.checkpoint()
    return event
  }
  for (let i = 0; i < idle; i++) tick(false)
  for (const gate of course.gates) {
    player.forward.copy(gate.center).sub(player.p).projectOnPlane(player.n).normalize()
    let jumped = false
    while (run.time < course.gold + 2) {
      if (course.jumps && !jumped && gate.center.clone().sub(player.p).projectOnPlane(player.n).length() < 25) {
        jumped = player.jump()
      }
      if (tick(true)) break
    }
    if (!run.finished) for (let i = 0; i < 0.3 / STEP; i++) tick(false)
  }
  assert.ok(run.finished)
  const { id, time, frames, splits } = ghost
  return { id, time, frames, splits }
}

test('all fourteen UTC daily routes accept a real recorded finish', () => {
  for (let i = 10; i <= 23; i++) {
    const date = '2026-12-' + i
    assert.ok(validReplay(date, race(date)), date)
  }
})

test('rejects impossible times, teleports, missed gates and malformed recordings', () => {
  const replay = race(day)
  for (const corrupt of [
    (r) => r.time += STEP / 2,
    (r) => r.frames.pop(),
    (r) => r.frames[0][0] += 100,
    (r) => r.frames[12][1] = -5000,
    (r) => r.frames[24][0] += 1500,
    (r) => r.frames[12][4] = 2000,
    (r) => r.frames[30][7] = -1,
    (r) => r.splits.reverse(),
    (r) => r.splits.pop(),
    (r) => r.splits[0] = 0.5,
    (r) => r.splits[1] += 0.1,
    (r) => r.id = 'underpass',
  ]) {
    const bad = structuredClone(replay)
    corrupt(bad)
    assert.equal(validReplay(day, bad), false, corrupt.toString())
  }
})

// Exercise the actual HTTP handler without requiring a listening port.
function client(t, today = () => day) {
  const server = dailyServer({ today })
  t.after(() => server.close())
  const [handle] = server.listeners('request')
  return async (method, key, data, url = '/api/daily', origin = 'https://nizarkanaan.github.io') => {
    const headers = { origin, 'content-type': 'application/json' }
    if (key) headers['x-player-key'] = key
    const body = typeof data === 'string' ? data : JSON.stringify(data)
    const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, headers, url, complete: true })
    const response = { headers: {} }
    await handle(req, {
      setHeader: (k, v) => response.headers[k] = v,
      writeHead: (status) => response.status = status,
      end: (raw) => response.data = raw && JSON.parse(raw),
    })
    return response
  }
}

test('only personal bests count, with top ten, private rank, playable leader and UTC rollover', async (t) => {
  let current = day
  const request = client(t, () => current)
  const key = randomUUID()
  const slow = race(day, 80)
  const fast = race(day)
  await request('POST', key, slow)
  for (let i = 0; i < 10; i++) await request('POST', randomUUID(), race(day, 10 + i))
  let { data } = await request('GET', key)
  assert.equal(data.me.rank, 11)
  assert.equal(data.top.length, 10)
  assert.equal(data.total, 11)
  assert.equal((await request('GET')).data.me, null)
  await request('POST', key, { ...fast, private: key })
  data = (await request('POST', key, slow)).data
  assert.equal(data.total, 11)
  assert.equal(data.me.rank, 1)
  assert.deepEqual(data.me, data.top[0])
  assert.ok(Math.abs(data.me.time - fast.time) < 1e-7)
  assert.ok(!JSON.stringify(data).includes(key))
  const replay = (await request('GET', null, null, '/api/daily/ghost')).data
  assert.ok(!JSON.stringify(replay).includes(key))
  const ghost = new Ghost(dailyCourse(day), data.me.time, { getItem: () => JSON.stringify(replay) })
  assert.ok(ghost.available && ghost.at(data.me.time))
  current = '2026-12-11'
  assert.equal((await request('POST', key, fast)).status, 409)
  assert.equal((await request('GET', key)).data.total, 0)
  assert.equal((await request('GET', null, null, '/api/daily/ghost')).status, 404)
})

test('limits JSON requests, credentials, untrusted origins and public paths', async (t) => {
  const request = client(t)
  const key = randomUUID()
  const preflight = await request('OPTIONS')
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers['Access-Control-Allow-Origin'], 'https://nizarkanaan.github.io')
  assert.equal((await request('GET', null, null, '/api/daily', 'https://outside.example')).status, 403)
  assert.equal((await request('GET', null, null, '/server/data/daily.sqlite')).status, 404)
  assert.equal((await request('POST', null, {})).status, 400)
  assert.equal((await request('POST', 'unsafe', {})).status, 400)
  assert.equal((await request('POST', key, '{')).status, 400)
  assert.equal((await request('POST', key, { id: 'daily-' + day })).status, 422)
  assert.equal((await request('POST', key, 'x'.repeat(220001))).status, 413)
  assert.equal((await request('GET')).data.total, 0)
})

test('the daily leader survives restart and raw keys stay out of SQLite', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'silk-rush-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const file = join(dir, 'daily.sqlite')
  const key = randomUUID()
  const board = new Leaderboard(file)
  const best = board.standings(day, key, race(day))
  board.close()
  assert.equal(readFileSync(file).includes(key), false)
  const next = new Leaderboard(file)
  assert.deepEqual(next.standings(day, key), best)
  assert.equal(next.ghost(day).time, best.me.time)
  next.close()
})
