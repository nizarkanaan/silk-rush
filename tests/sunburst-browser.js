import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL || 'http://localhost:5173/'
const dest = 'output/sunburst'
await mkdir(dest, { recursive: true })
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const tick = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
const click = (id) =>
  page
    .locator('[data-action=' + id + ']')
    .first()
    .click()
const shot = async (name) => {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations === 1)
        .map((a) => a.finished.catch(() => {})),
    ),
  )
  await page.screenshot({ path: dest + '/' + name + '.png' })
}
async function open(query = '') {
  await page.goto(base + '?manual' + query)
  await page.waitForFunction(
    () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
    undefined,
    { timeout: 100000 },
  )
  await page.evaluate(() => document.fonts.ready)
}
const key = page.keyboard
const look = (dx, dy = 0) =>
  page.locator('canvas').dispatchEvent('mousemove', { movementX: dx, movementY: dy, buttons: 4 })
try {
  await open()
  await click('races')
  await shot('selector')
  await click('sunburst')
  await tick(200)
  assert.equal((await state()).challenge.gates, 11)
  await shot('countdown')
  await tick(45000)
  const lost = await state()
  assert.ok(lost.challenge.failed && lost.challenge.misses === 3)
  assert.equal(lost.collection.dew, 0)
  await key.press('t')
  await tick(16)
  // Re-aim every 300 ms through the same mouse path used in the game.
  const snaps = new Map([
    [0, 'launch'],
    [4, 'bank'],
    [8, 'arch'],
    [9, 'lift'],
  ])
  for (let i = 0; i < 100; i++) {
    const { player, camera, challenge: c } = await state()
    if (c.finished) break
    if (snaps.has(c.cleared)) {
      await shot(snaps.get(c.cleared))
      snaps.delete(c.cleared)
    }
    if ((c.cleared === 3 && !camera.first) || (c.cleared === 6 && camera.first)) await key.press('c')
    const [x, y, z] = c.next.map((v, j) => v - player.position[j])
    if (Math.hypot(x, y, z) > 5) {
      const delta = Math.atan2(x, z) - Math.atan2(player.forward[0], player.forward[2])
      const pitch = Math.atan2(y, Math.hypot(x, z))
      await look(
        Math.round(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00245),
        Math.round((camera.pitch - pitch) / 0.00245),
      )
    }
    await tick(300)
  }
  const done = await state()
  console.log('Sunburst Dive', done.challenge, done.collection.dew, 'Dew')
  assert.ok(done.page === 'result' && done.challenge.cleared === 11 && done.challenge.time <= 17)
  assert.equal(done.collection.dew, 8 + Math.floor(done.challenge.clean / 3))
  assert.ok(!done.unlocked.includes('eclipse'))
  await shot('result')
  await open('&race=sunburst')
  await click('accept')
  await tick(3150)
  const replay = await state()
  assert.equal(replay.challenge.best, done.challenge.time)
  assert.equal(replay.collection.dew, done.collection.dew)
  assert.ok(replay.challenge.ghost)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
