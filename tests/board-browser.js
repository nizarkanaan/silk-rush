import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { dailyServer } from '../server/index.js'

// Both players run Bay Crossing. Only the date is fixed. The clock, course,
// browser saves, HTTP service and ghost playback all use the real game.
const day = '2026-12-13'
const server = dailyServer({ file: ':memory:', today: () => day })
const calls = []
server.on('request', (req) => {
  if (req.url.startsWith('/api/')) calls.push(req.method + ' ' + req.url)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/?manual'
const errors = []
let browser

async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'))
  await page.goto(url)
  await page.waitForFunction(
    () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
    undefined,
    { timeout: 120000 },
  )
  return page
}

const click = (page, action) => page.locator('[data-action=' + action + ']').first().click()
const state = (page) => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const tick = (page, ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
async function enter(page, action) {
  await click(page, action)
  await page.waitForFunction(() => {
    const s = JSON.parse(window.render_game_to_text())
    return s.locked || s.fallback
  })
  const s = await state(page)
  assert.equal(s.challenge.id, 'daily-' + day)
  await tick(page, s.countdown * 1000)
}

async function finish(page) {
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await tick(page, 14500)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  const { challenge, page: screen } = await state(page)
  assert.equal(screen, 'result')
  assert.equal(challenge.cleared, challenge.gates)
  assert.equal(challenge.best, challenge.time)
}

async function board(page, action, summary) {
  await click(page, action)
  await page.locator('#board [data-action=leader], #board p').first().waitFor()
  assert.equal(await page.locator('#board p').count(), 0, await page.locator('#board').innerText())
  assert.match(await page.locator('#board strong').innerText(), summary)
}

try {
  browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  const first = await open()
  await enter(first, 'daily')
  await finish(first)
  assert.deepEqual(calls, [], 'Playing and finishing must stay local until the player opts in')
  await board(first, 'post', /Your rank.*1 \/ 1/i)
  assert.deepEqual(calls, ['POST /api/daily', 'GET /api/daily/ghost'])
  await first.screenshot({ path: 'output/board/posted.png', animations: 'disabled' })
  await first.close()

  const second = await open()
  await click(second, 'missions')
  await board(second, 'leaders', /Top times.*1 racer/i)
  assert.equal(await second.locator('#board .mine').count(), 0)
  await enter(second, 'leader')
  await tick(second, 1100)
  const { challenge } = await state(second)
  assert.ok(challenge.rival && challenge.ghostPosition[2] > -75)
  assert.equal(challenge.best, null, 'A downloaded rival cannot take over a local best')
  await second.screenshot({ path: 'output/board/rival.png' })
  await finish(second)
  assert.deepEqual(calls.slice(2), ['GET /api/daily', 'GET /api/daily/ghost'])
  await board(second, 'post', /Your rank.*2 \/ 2/i)
  assert.equal(await second.locator('#board .mine').count(), 1)
  await click(second, 'back')
  assert.equal((await state(second)).page, 'result')
  assert.deepEqual(errors, [])
  console.log('Passed opt-in daily posting, independent players, leader playback, local best and ranks.')
} finally {
  await browser?.close()
  server.close()
}
