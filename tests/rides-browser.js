import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'output/ride-qa'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
  const step = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
  const click = (id) =>
    page
      .locator('[data-action=' + id + ']')
      .first()
      .click()
  const press = (key) => page.keyboard.press(key)
  const shot = (name) => page.screenshot({ path: out + '/' + name + '.png' })
  const zip = async (ms) => {
    await page.mouse.down({ button: 'right' })
    await step(ms)
    await page.mouse.up({ button: 'right' })
  }
  for (const view of ['third', 'first']) {
    await page.goto((process.env.GAME_URL || 'http://localhost:5173/') + '?manual')
    await page.waitForFunction(
      () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
      undefined,
      { timeout: 90000 },
    )
    await click('explore')
    if (view === 'first') await press('c')
    await step(140)
    assert.equal((await state()).camera.first, view === 'first')
    await press('m')
    await shot('map')
    await click('travel-wheel')
    await step(100)
    await shot(view + '-wheel')
    await page.mouse.down()
    await step(130)
    const one = (await state()).player
    assert.equal(one.anchoredTo, 'rim')
    await step(190)
    const two = (await state()).player
    assert.ok(two.anchor[1] > one.anchor[1])
    await page.mouse.up()
    assert.equal((await state()).player.web, null)
    await press('r')
    await step(150)
    await zip(1350)
    assert.equal((await state()).player.riding, 'Wheel')
    await step(3000)
    await shot(view + '-rim')
    await press('Space')
    await step(120)
    assert.ok(!(await state()).player.grounded)
    await press('m')
    await click('travel-coaster')
    await step(100)
    await shot(view + '-coaster')
    await zip(1400)
    assert.equal((await state()).player.riding, 'Rail')
    await shot(view + '-rails')
    // Board without input, stay aboard over the first hairpin, then jump.
    await step(9200)
    let current = await state()
    console.log(view, current.player.riding, current.player.position)
    assert.equal(current.player.riding, 'Coaster')
    await shot(view + '-ride')
    await step(7200)
    assert.equal((await state()).player.riding, 'Coaster')
    await shot(view + '-turn')
    await press('Space')
    await step(95)
    current = await state()
    assert.ok(!current.player.grounded && current.player.speed > 12)
    await press('r')
    await step(60)
    assert.equal((await state()).player.riding, null)
    assert.deepEqual((await state()).player.position, [-15, 54.3, 355.3])
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
