import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL || 'http://localhost:5173/'
const dest = 'output/flight-qa'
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
const hold = async (ms, ...keys) => {
  for (const k of keys) await key.down(k)
  await tick(ms)
  for (const k of keys) await key.up(k)
}
async function zip(ms) {
  await page.mouse.down({ button: 'right' })
  await tick(ms)
  await page.mouse.up({ button: 'right' })
}
async function travel(i) {
  await key.press('m')
  await click('travel-' + i)
}
const rescued = async (name) => {
  console.log(name, (await state()).rescue.saved)
  assert.ok((await state()).rescue.saved.includes(name))
}
try {
  await open()
  await shot('home')
  await click('explore')
  await tick(120)
  await shot('open')
  await key.press('n')
  await tick(2000)
  assert.equal((await state()).night, 1)
  await shot('night')
  await zip(900)
  await hold(625, 'Shift', 'w')
  await shot('pip')
  await hold(285, 'Shift', 'w')
  await rescued('Pip')
  await shot('rescue')
  await key.press('m')
  await shot('map')
  await click('travel-1')
  await hold(1280, 'Shift', 'w')
  await look(0, -157)
  await tick(350)
  await zip(1200)
  await hold(740, 'Shift', 'w')
  await rescued('Skipper')
  await travel(2)
  await look(219, 106)
  await tick(250)
  await hold(340, 'Shift', 'w')
  await hold(1540, 'Space', 'w', 'v')
  assert.ok((await state()).player.gliding)
  await shot('harbor')
  await look(-350)
  await hold(880, 'w', 'v')
  await hold(380, 'Shift', 'w', 'e')
  await rescued('Dot')
  await travel('peak')
  await hold(500, 's', 'Shift')
  await look(-641, -135)
  await tick(380)
  await hold(2020, 'Shift', 'w', 'v')
  await shot('summit')
  await hold(1940, 'w')
  await rescued('Nova')
  await travel(4)
  for (const ms of [1000, 800, 600, 500, 300]) {
    await hold(ms, 'w', 'Shift', 'e')
    await hold(865, 'w', 'Shift', 'e', 'Space')
  }
  await rescued('Clover')
  assert.ok(!(await state()).unlocked.includes('frost'))
  // Carry the same glide through a dive and a climb in both views.
  for (const first of [false, true]) {
    await travel(5)
    if (first) await key.press('c')
    await look(0, 135)
    await hold(3050, 'Shift', 'w', 'v')
    const dive = (await state()).player
    await shot('crown-dive-' + first)
    await look(0, -785)
    await hold(1550, 'w', 'v')
    const up = (await state()).player
    assert.ok(
      dive.gliding &&
        dive.speed > 38 &&
        up.gliding &&
        up.position[1] > dive.position[1] + 18 &&
        up.speed < dive.speed,
    )
    assert.equal((await state()).camera.first, first)
    await key.press('r')
    assert.equal((await state()).player.position[1], 268.3)
  }
  await key.press('c')
  assert.ok(!(await state()).unlocked.includes('peacock'))
  await travel(5)
  await look(-138, -38)
  await hold(5800, 'Shift', 'w', 'v')
  await rescued('Halo')
  await travel(6)
  await look(49)
  await hold(2525, 'Shift', 'w', 'x')
  await rescued('Fern')
  await travel(7)
  await zip(1200)
  await hold(1450, 'Shift', 'w')
  await look(-46, -56)
  await tick(300)
  await zip(1200)
  await hold(650, 'Shift', 'w')
  await rescued('Peach')
  await shot('frost')
  assert.ok(!(await state()).unlocked.includes('frost'))
  await travel(8)
  await zip(1200)
  await hold(730, 'Shift', 'w')
  await rescued('Cinder')
  assert.ok(!(await state()).unlocked.includes('orb'))
  await travel(0)
  await look(-560, 255)
  await tick(950)
  await shot('nest')
  await key.press('Escape')
  await click('home')
  await click('looks')
  await click('look-orb')
  const before = (await state()).collection.dew
  assert.ok(before >= 36)
  await click('tab-trail')
  await click('trail-nova')
  assert.equal((await state()).collection.dew, before)
  await click('buy-nova')
  await click('tab-wing')
  await click('wing-aurora')
  await click('buy-aurora')
  await shot('equipped')
  assert.equal((await state()).collection.dew, before - 17)
  await click('tab-look')
  await click('look-frost')
  assert.match(await page.locator('#inspect').textContent(), /perfect releases/)
  await shot('looks')
  await click('back')
  await click('settings')
  await page.locator('#music').uncheck()
  await shot('settings')
  await click('back')
  await click('flight')
  await tick(3620)
  await shot('launch')
  await hold(500, 'a')
  await tick(32000)
  const loss = await state()
  assert.equal(loss.challenge.misses, 3)
  assert.ok(loss.challenge.failed && !loss.challenge.best)
  await shot('miss')
  await key.press('t')
  await tick(520)
  assert.equal((await state()).challenge.cleared, 0)
  await key.press('c')
  await tick(500)
  await shot('first')
  await key.press('c')
  await key.press('r')
  // Follow the same heading a player sees. Only steer at intervals,
  // without warping the spider or assigning any internal state.
  const cuts = [1, 5, 11, 12, 14]
  for (let k = 0; k < 72; k++) {
    const { page: screen, challenge: c, player: p } = await state()
    if (screen === 'result') break
    if (cuts[0] === c.cleared) await shot('turn-' + cuts.shift())
    const x = c.next[0] - p.position[0],
      z = c.next[2] - p.position[2]
    if (Math.hypot(x, z) > 4) {
      const yaw = Math.atan2(x, -z) - Math.atan2(p.forward[0], -p.forward[2])
      await look(Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) / 0.00245))
    }
    await tick(350)
  }
  const finish = await state()
  console.log('Flight', finish.challenge)
  assert.ok(finish.page === 'result' && finish.challenge.best && finish.challenge.cleared === 16)
  assert.ok(finish.unlocked.includes('eclipse'))
  await shot('result')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await click('share')
  const link = new URL(await page.locator('#shareLink').inputValue())
  console.log(link.href)
  assert.equal(link.searchParams.get('race'), 'flight')
  await open('&' + link.searchParams)
  await click('accept')
  assert.ok((await state()).challenge.ghost)
  await tick(4100)
  await key.press('Escape')
  await click('home')
  await click('explore')
  await tick(80)
  assert.equal((await state()).night, 1)
  assert.equal((await state()).look, 'gold')
  assert.equal((await state()).rescue.saved.length, 9)
  const collection = (await state()).collection
  assert.equal(collection.dew, before - 17 + 8)
  assert.equal(collection.wing, 'aurora')
  assert.equal(collection.trail, 'nova')
  assert.ok((await state()).unlocked.includes('eclipse'))
  await key.press('Escape')
  await click('settings')
  assert.equal(await page.locator('#music').isChecked(), false)
  assert.deepEqual(errors, [])
  console.log(
    'Passed nine rescues, wingsuit climbs in both views, purchases, unlocks, Night Flight, retry, persistence, and night.',
  )
} catch (e) {
  console.error(await state(), errors)
  await shot('error')
  throw e
} finally {
  await browser.close()
}
