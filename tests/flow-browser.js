import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL || 'http://localhost:5173/'
const dest = 'output/flow/run'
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
async function travel(id) {
  await key.press('m')
  await click('travel-' + id)
  await tick(40)
}
async function stunt(direction, shotName) {
  if (direction) await key.down(direction)
  await key.down('g')
  await tick(30)
  await key.up('g')
  if (direction) await key.up(direction)
  await tick(260)
  const s = await state()
  assert.ok(s.player.trick)
  if (shotName) await shot(shotName)
  await tick(310)
  assert.equal((await state()).player.trick, null)
}
try {
  await open()
  await shot('home')
  await click('explore')
  await tick(50)
  await key.down('Space')
  await stunt('d', 'roll')
  await key.up('Space')
  assert.equal((await state()).combo.label, 'Barrel roll')
  await key.press('r')
  await tick(70)
  await key.down('Space')
  await key.down('g')
  await tick(180)
  await key.up('Space')
  await key.up('g')
  assert.ok((await state()).player.trick)
  await page.mouse.down()
  await tick(32)
  assert.equal((await state()).player.web, 'swing')
  assert.equal((await state()).player.trick, null)
  await page.mouse.up()
  await travel(5)
  for (const k of ['Shift', 'w', 'v']) await key.down(k)
  await tick(1200)
  await key.up('Shift')
  await key.up('w')
  assert.ok((await state()).player.gliding)
  await stunt('', 'flip')
  await stunt('d')
  await stunt('s')
  await stunt('a')
  await stunt('')
  await stunt('s')
  await stunt('d')
  await tick(1800)
  const flow = await state()
  console.log('Sustained glide', flow.combo, flow.records, flow.collection)
  assert.ok(flow.combo.flow)
  assert.ok(flow.collection.owned.includes('comet') && flow.collection.owned.includes('starling'))
  await shot('flow')
  await key.up('v')
  await key.press('Escape')
  await click('records')
  await shot('records')
  await click('back')
  await click('looks')
  for (const [slot, item] of [
    ['wing', 'starling'],
    ['trail', 'comet'],
  ]) {
    await click('tab-' + slot)
    await click(slot + '-' + item)
    await page.waitForTimeout(480)
    await shot(item)
  }
  await open()
  assert.equal((await state()).collection.wing, 'starling')
  assert.equal((await state()).collection.trail, 'comet')
  assert.equal((await state()).records.glide, flow.records.glide)
  await click('explore')
  await travel(4)
  const dew = (await state()).collection.dew
  await key.down('Shift')
  await key.down('w')
  let jumps = 0
  let seen = false
  for (let i = 0; i < 145; i++) {
    const player = (await state()).player
    if (jumps < 2 && player.grounded && player.position[0] > -66 + jumps * 30) {
      await key.press('Space')
      jumps++
    }
    await tick(40)
    const chase = (await state()).chase
    if (chase && !seen) {
      seen = true
      await shot('park')
      await key.press('Escape')
      await key.up('Shift')
      await key.up('w')
      await tick(800)
      assert.equal((await state()).chase.remaining, chase.remaining)
      await click('resume')
      await key.down('Shift')
      await key.down('w')
    }
    if (i === 45) await shot('chase')
    if ((await state()).records.chases) break
  }
  await key.up('w')
  await key.up('Shift')
  await shot('caught')
  assert.ok(seen && (await state()).records.chases === 1)
  assert.ok((await state()).collection.dew >= dew + 5)
  await travel(6)
  const steer = async (x, z, pitch, ticks) => {
    const { player, camera } = await state()
    const delta = Math.atan2(x, z) - Math.atan2(player.forward[0], player.forward[2])
    await look(
      Math.round(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00245),
      Math.round((camera.pitch - pitch) / 0.00245),
    )
    await tick((ticks * 1000) / 120)
  }
  for (const k of ['Shift', 'w', 'v']) await key.down(k)
  await steer(1, -0.32, -0.24, 35)
  await shot('diamonds')
  await tick((315 * 1000) / 120)
  await shot('falls')
  assert.equal((await state()).line?.id, 'cloud')
  await steer(1, 0, -0.42, 460)
  await steer(0, 1, 0.07, 200)
  for (const k of ['Shift', 'w', 'v']) await key.up(k)
  await shot('cloud-finish')
  const best = (await state()).records.lines.cloud
  assert.ok(best > 0)
  console.log('Cloud Nine', best, 's')
  await open()
  assert.equal((await state()).records.lines.cloud, best)
  assert.equal((await state()).records.chases, 1)
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors, await state())
  await shot('fail')
  throw e
} finally {
  await browser.close()
}
