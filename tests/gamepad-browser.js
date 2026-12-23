import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'output/gamepad'
await mkdir(out, { recursive: true })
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
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
// Simulate a standard controller in the second slot. All actions go through
// the game's regular polling path, including menu clicks and disconnection.
await page.addInitScript(() => {
  navigator.getGamepads = () => [null, window.pad ?? null]
})
const frame = (buttons = [], ms = 20, axes = [0, 0, 0, 0]) =>
  page.evaluate(
    ({ buttons, ms, axes }) => {
      window.pad = buttons && {
        index: 1,
        mapping: 'standard',
        connected: true,
        axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({
          pressed: buttons.includes(i),
          value: Number(buttons.includes(i)),
        })),
      }
      window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },
    { buttons, ms, axes },
  )
const tap = async (i) => {
  await frame([i])
  return frame()
}
const shot = (name) => page.screenshot({ path: out + '/' + name + '.png' })
try {
  await page.goto((process.env.GAME_URL || 'http://localhost:5173/') + '?manual')
  await page.waitForFunction(
    () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
    undefined,
    { timeout: 120000 },
  )
  await tap(13)
  assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'explore')
  await shot('menu')
  const start = await tap(0)
  assert.equal(start.page, 'playing')
  assert.ok(start.player.grounded)
  const sprint = await frame([], 240, [0, -1, 0, 0])
  assert.ok(sprint.player.speed > 12)
  const leap = await frame([0], 100, [0, -1, 0.7, -0.7])
  assert.ok(!leap.player.grounded && leap.player.velocity[1] > 8)
  assert.ok(leap.camera.pitch > sprint.camera.pitch + 0.05)
  assert.notDeepEqual(leap.player.forward, sprint.player.forward)
  const flip = await frame([11], 100, [0, 0, 0, 0])
  assert.equal(flip.player.trick, 'Front flip')
  assert.equal((await tap(9)).page, 'pause')
  assert.equal((await tap(9)).page, 'playing')
  assert.equal((await tap(8)).page, 'map')
  assert.equal((await tap(8)).page, 'playing')
  await tap(12)
  assert.equal((await frame([7], 250)).player.web, 'swing')
  assert.match(await page.locator('#onboard').textContent(), /\bRT\b/)
  await shot('swing')
  assert.equal((await frame()).player.web, null)
  await tap(12)
  assert.equal((await frame([6], 95)).player.web, 'zip')
  const zip = await frame()
  assert.ok(!zip.player.web && zip.player.speed > 42)
  await tap(12)
  assert.equal((await frame([7], 150)).player.web, 'swing')
  assert.equal((await frame(null)).player.web, null)
  assert.deepEqual(errors, [])
  console.log('Passed simulated controller menu, sprint, jump, look, pause, map, swing, zip and disconnect.')
} catch (err) {
  await shot('failure')
  console.log(errors, await page.evaluate(() => window.render_game_to_text?.()))
  throw err
} finally {
  await browser.close()
}
