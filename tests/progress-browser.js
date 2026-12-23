import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL || 'http://localhost:5173/'
const dest = 'output/mastery/run'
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
async function travel(id) {
  await key.press('m')
  await click('travel-' + id)
  await tick(40)
}
try {
  await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'))
  // Upgrade a player with every legacy unlock and an existing daily ghost.
  await page.addInitScript(() => {
    if (localStorage.getItem('silk-rush.options.v1')) return
    localStorage.setItem(
      'silk-rush.options.v1',
      JSON.stringify({
        flew: true,
        raced: true,
        escaped: true,
        moths: 83,
        dew: 65,
        fastGlide: true,
        look: 'volt',
        owned: ['comet', 'starling', 'nova'],
        wing: 'starling',
        trail: 'nova',
        rescued: ['Pip', 'Dot', 'Clover', 'Cinder', 'Skipper', 'Fern', 'Peach', 'Halo', 'Nova'],
        records: { glide: 515, chases: 5, lines: { cloud: 7, street: 4, needle: 6 } },
      }),
    )
    localStorage.setItem('silk-rush.combo.v1', '34500')
    localStorage.setItem('silk-rush.best.v1.flight', '19')
    localStorage.setItem('silk-rush.ghost.v1.daily', 'prior recording')
  })
  await open()
  const saved = await state()
  assert.deepEqual(saved.unlocked, ['gold'])
  assert.equal(saved.look, 'gold')
  assert.equal(saved.collection.trail, 'nova')
  assert.equal(saved.rescue.saved.length, 9)
  assert.equal(saved.combo.best, 34500)
  assert.equal(saved.collection.dew, 65)
  assert.equal(saved.records.glide, 515)
  assert.equal(await page.evaluate(() => localStorage.getItem('silk-rush.ghost.v1.daily')), 'prior recording')
  await click('missions')
  await shot('missions')
  assert.equal(await page.locator('.task').count(), 3)
  await click('back')
  await click('looks')
  for (const id of ['volt', 'riptide', 'peacock', 'regent']) {
    await click('look-' + id)
    assert.equal((await state()).collection.preview.look, id)
    assert.equal((await state()).look, 'gold')
  }
  await shot('locked')
  await click('back')
  // Start just before the last trick of the third day. The actual trick,
  // completion, awards, equip and reload use only game input.
  await page.evaluate(() => {
    const id = 'silk-rush.options.v1'
    const o = JSON.parse(localStorage.getItem(id))
    o.progress.week.days = [o.progress.day - 2, o.progress.day - 1]
    o.progress.counts = { air: 75, trick: 11, moth: 12 }
    o.progress.xp = 945
    localStorage.setItem(id, JSON.stringify(o))
  })
  await open()
  const reward = (await state()).mastery.week.reward
  await click('settings')
  await click('weather')
  await click('weather')
  await click('back')
  await click('explore')
  await tick(40)
  assert.equal((await state()).weather.rain, 1)
  await shot('rain')
  await travel(5)
  assert.ok((await state()).mastery.session.distance < 1)
  for (const k of ['Shift', 'w', 'v']) await key.down(k)
  await tick(1200)
  for (const k of ['Shift', 'w']) await key.up(k)
  await key.press('g')
  await tick(650)
  const earned = await state()
  assert.equal(earned.mastery.done, 3)
  assert.equal(earned.mastery.level, 5)
  assert.equal(earned.mastery.session.tricks, 1)
  assert.equal(earned.mastery.week.days.length, 3)
  assert.ok(earned.collection.owned.includes('pulse'))
  assert.ok(earned.collection.owned.includes(reward))
  assert.ok(earned.collection.dew >= 73)
  await shot('reward')
  await tick(8000)
  const glide = await state()
  console.log('Zenith glide', glide.player.position, glide.mastery.session, glide.unlocked)
  assert.ok(glide.unlocked.includes('peacock'))
  await key.up('v')
  await key.press('Escape')
  await shot('pause')
  await click('missions')
  await shot('complete')
  await click('back')
  await click('settings')
  await click('weather')
  await click('back')
  await click('resume')
  await tick(50)
  assert.ok((await state()).weather.meteors)
  await key.press('Escape')
  await click('home')
  await shot('summary')
  await click('looks')
  await click('look-peacock')
  await click('tab-trail')
  await click('trail-pulse')
  await open()
  const again = await state()
  assert.equal(again.collection.trail, 'pulse')
  assert.equal(again.look, 'peacock')
  assert.equal(again.mastery.done, 3)
  assert.equal(again.mastery.session.distance, 0)
  assert.equal(again.collection.dew, glide.collection.dew)
  assert.deepEqual(again.mastery.week, earned.mastery.week)
  await page.clock.setFixedTime(new Date('2026-12-24T00:00:01Z'))
  await click('missions')
  const next = await state()
  assert.equal(next.mastery.done, 0)
  assert.equal(next.mastery.week.days.length, 3)
  assert.deepEqual(errors, [])
  console.log(
    'Passed existing save upgrade, trick mission, XP, weekly reward, weather, recap, re-earn, equip and rollover.',
  )
} catch (e) {
  await shot('failure')
  console.log(errors, (await state()).mastery)
  throw e
} finally {
  await browser.close()
}
