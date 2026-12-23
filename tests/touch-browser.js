import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://localhost:5173/'
const out = 'output/touch'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
})
const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
const page = await browser.newPage({
  viewport: portrait,
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const tick = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
const shot = async (name) => {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime))
        .map((a) => a.finished.catch(() => {})),
    ),
  )
  return page.screenshot({ path: out + '/' + name + '.png', scale: 'css' })
}
const tap = (id) =>
  page
    .locator('[data-action="' + id + '"]')
    .first()
    .tap()
const pad = (id) => page.locator('[data-pad="' + id + '"]')
const press = (id) => pad(id).tap()
const reset = async () => {
  await press('pause')
  await tap('reset')
  await tick(100)
}

// Use browser touch input, including simultaneous fingers, rather than
// synthesizing keyboard events or calling the game's input handlers.
const cdp = await page.context().newCDPSession(page)
const fingers = new Map()
let serial = 0
const send = async (type) => {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] })
  if (type === 'touchMove') await page.evaluate(() => new Promise(requestAnimationFrame))
}
async function down(name, x, y) {
  if (x === undefined) {
    const box = await pad(name).boundingBox()
    assert.ok(box, name + ' must be present')
    x = box.x + box.width / 2
    y = box.y + box.height / 2
  }
  fingers.set(name, { x, y, id: ++serial })
  await send('touchStart')
}
async function move(name, dx, dy) {
  const finger = fingers.get(name)
  finger.x += dx
  finger.y += dy
  await send('touchMove')
}
async function up(name) {
  const finger = fingers.get(name)
  fingers.delete(name)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] })
}
async function run() {
  await down('Move')
  await move('Move', 0, -54)
  assert.ok((await state()).touch.sprint)
}
try {
  await page.goto(url + '?manual')
  await page.waitForFunction(
    () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
    undefined,
    { timeout: 120000 },
  )
  await page.evaluate(() => document.fonts.ready)
  await shot('home')
  await tap('records')
  await shot('records')
  await tap('back')
  await tap('controls')
  await shot('controls')
  await tap('back')
  await tap('explore')
  await tick(100)
  assert.equal((await state()).locked, false)
  assert.ok((await state()).touch)
  assert.ok(
    await page.evaluate(() => {
      const c = document.querySelector('#game')
      return c.width * c.height <= 800000
    }),
  )
  await shot('open')
  await down('Jump')
  await press('Trick')
  await tick(260)
  await up('Jump')
  assert.equal((await state()).player.trick, 'Front flip')
  await tick(340)
  assert.equal((await state()).combo.label, 'Front flip')
  await reset()
  // Miss while looking up, then drag the same thumb back to the roofline.
  await down('look', 200, 390)
  await move('look', 0, -125)
  await tick(50)
  await up('look')
  assert.equal(typeof (await state()).aim, 'string')
  await down('Swing')
  await tick(50)
  assert.equal((await state()).player.web, null)
  await move('Swing', 0, 125)
  await tick(50)
  assert.equal((await state()).player.web, 'swing')
  await up('Swing')
  await tick(60)
  assert.equal((await state()).player.web, null)
  await reset()
  await down('Swing')
  await tick(1360)
  const early = await state()
  assert.ok(early.player.web === 'swing' && early.player.velocity[1] < 0 && !early.player.perfect)
  await shot('catch')
  await tick(175)
  const bottom = await state()
  assert.ok(bottom.player.perfect && bottom.player.velocity[1] > 0)
  await shot('gold')
  await up('Swing')
  const exit = await state()
  assert.equal(exit.player.web, null)
  assert.ok(exit.player.speed > bottom.player.speed + 4)
  await reset()
  await down('Zip')
  await tick(90)
  assert.equal((await state()).player.web, 'zip')
  await up('Zip')
  await tick(80)
  assert.ok((await state()).player.speed > 42 && !(await state()).player.web)
  await reset()
  await down('Sling')
  await tick(750)
  assert.equal((await state()).player.charge, 1)
  await up('Sling')
  await tick(80)
  assert.ok((await state()).player.speed > 49)
  await reset()
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
  await page.setViewportSize(landscape)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await tick(16)
  await shot('landscape')
  await run()
  await tick(240)
  await down('Jump')
  await tick(150)
  const jumping = await state()
  assert.ok(!jumping.player.grounded && jumping.player.velocity[1] > 8)
  await move('Jump', -56, -23)
  await tick(150)
  assert.ok((await state()).camera.pitch > jumping.camera.pitch + 0.06)
  await shot('sprint')
  await up('Jump')
  assert.ok((await state()).touch.sprint)
  await up('Move')
  await press('view')
  await tick(300)
  assert.ok((await state()).camera.first)
  await press('view')
  await press('map')
  await shot('map')
  await tap('travel-5')
  await press('Wings')
  await run()
  await tick(1670)
  assert.ok((await state()).player.gliding)
  await shot('glide')
  await down('Dive')
  await tick(650)
  assert.ok((await state()).player.diving)
  await up('Dive')
  await tick(100)
  assert.ok((await state()).player.gliding)
  await down('look', 360, 180)
  await move('look', 48, -33)
  await tick(350)
  await up('look')
  await up('Move')
  // Dive past the gold tower at Zenith Row, turn toward the stepped
  // spire and transfer straight onto a swing at terminal speed.
  await reset()
  await press('Wings')
  await run()
  await tick(1670)
  await down('Dive')
  await tick(630)
  await down('look', 310, 235)
  await move('look', 142, -146)
  await up('look')
  await tick(500)
  const dive = await state()
  assert.ok(Array.isArray(dive.aim) && dive.player.diving && dive.player.speed > 56)
  await shot('dive')
  await up('Dive')
  await down('Swing')
  await tick(83)
  const catchSpeed = (await state()).player
  console.log('Diving to swinging (m/s)', dive.player.speed, catchSpeed.speed)
  assert.ok(catchSpeed.web === 'swing' && catchSpeed.speed > 0.95 * dive.player.speed)
  assert.equal(Number(await page.locator('#pace').textContent()), Math.round(catchSpeed.speed))
  await shot('swing')
  await up('Swing')
  await up('Move')
  await press('pause')
  await shot('pause')
  await tap('looks')
  await tap('tab-wing')
  await tap('wing-starling')
  await shot('starling')
  assert.ok(!(await page.locator('[data-action=buy-starling]').count()))
  await tap('back')
  for (const active of [true, false, true]) {
    await tap('settings')
    assert.notEqual(await page.locator('#effects').isChecked(), active)
    await page.locator('#effects').tap()
    await tap('back')
    await tap('resume')
    await tick(50)
    assert.equal(
      await page.evaluate(() => document.querySelector('#game').getContext('webgl2').getError()),
      0,
    )
    await press('pause')
  }
  await tap('home')
  await tap('races')
  await shot('races')
  await tap('sunburst')
  await tick(3200)
  const launch = await state()
  assert.equal(launch.challenge.id, 'sunburst')
  await shot('sunburst')
  await down('look', 320, 160)
  await move('look', 0, -32)
  await tick(180)
  await up('look')
  assert.ok((await state()).camera.pitch > launch.camera.pitch + 0.1)
  await press('pause')
  await tap('races')
  await tap('race-2')
  await tick(420)
  await shot('countdown')
  await run()
  await down('Climb')
  await tick(3850)
  assert.equal((await state()).player.normal[1], 0)
  await shot('climb')
  await tick(2600)
  await up('Climb')
  await up('Move')
  assert.equal((await state()).page, 'result')
  await shot('finish')
  await tap('retry')
  await tick(50)
  assert.equal((await state()).challenge.cleared, 0)
  assert.equal((await state()).touch.sprint, false)
  await press('pause')
  await tap('home')
  await tap('flight')
  await tick(3300)
  await shot('flight')
  assert.ok((await state()).player.gliding)
  assert.equal(await pad('Swing').isVisible(), false)
  await press('pause')
  await tap('home')
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
  await page.setViewportSize({ width: 320, height: 568 })
  await shot('small')
  await tap('explore')
  await tick(20)
  await shot('smallplay')
  await run()
  await down('Jump')
  fingers.clear()
  await send('touchCancel')
  assert.equal((await state()).touch.sprint, false)
  assert.equal(await page.locator('#pad .pressed').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Passed touch controls, perfect release, rotation, multitouch, jump, glide, dive, map, graphics, climbing trial, retry, Night Flight and interrupted input.',
  )
} catch (err) {
  await shot('failure')
  console.log(errors, await state())
  throw err
} finally {
  await browser.close()
}
