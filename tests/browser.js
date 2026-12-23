import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const url = process.env.GAME_URL || 'http://localhost:5173/'
const out = 'output/browser'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const wait = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
const shot = async (name) => {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
  return page.screenshot({ path: out + '/' + name + '.png' })
}
const click = (action) => page.locator('[data-action=' + action + ']').click()
const key = (name) => page.keyboard.press(name)
const load = async (query = '') => {
  await page.goto(url + '?manual' + (query ? '&' + query : ''))
  await page.waitForFunction(
    () => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready,
    undefined,
    { timeout: 120000 }, // Software WebGL can take a while to compile the initial scene.
  )
  await page.evaluate(() => document.fonts.ready)
}
const enter = async (action) => {
  await click(action)
  await page.waitForFunction(() => {
    const s = JSON.parse(window.render_game_to_text())
    return s.locked || s.fallback
  })
  const s = await state()
  console.log(action, s.page, s.locked ? 'pointer lock' : 'fallback', s.aim)
}
const sprint = async (on) => {
  for (const k of ['Shift', 'w']) await page.keyboard[on ? 'down' : 'up'](k)
}
const look = async (dx, dy = 0) => {
  // Supply movement deltas even when headless Chrome denies pointer capture.
  await page.locator('canvas').dispatchEvent('mousemove', { movementX: dx, movementY: dy, buttons: 4 })
  await wait(350)
}
const zip = async (ms) => {
  await page.mouse.down({ button: 'right' })
  await wait(ms)
  await page.mouse.up({ button: 'right' })
}

async function explore() {
  await enter('explore')
  await wait(100)
  await shot('open')
  assert.ok(Array.isArray((await state()).aim))
  await page.mouse.down()
  await wait(350)
  assert.equal((await state()).player.web, 'swing')
  await shot('swing')
  const line = (await state()).player.anchor
  for (const first of [true, false]) {
    await key('c')
    await wait(240)
    const s = await state()
    assert.equal(s.camera.first, first)
    assert.deepEqual(s.player.anchor, line)
    if (first) await shot('swing-first')
  }
  await wait(530)
  const bottom = await state()
  assert.ok(bottom.player.perfect && bottom.combo.moths >= 1)
  await shot('perfect')
  await page.mouse.up()
  const boost = await state()
  assert.equal(boost.player.web, null)
  assert.ok(!boost.player.grounded && boost.player.speed > bottom.player.speed + 4)
  assert.ok(boost.combo.multiplier >= 3 && boost.combo.label === 'Perfect release')
  await key('r')
  await page.keyboard.down('q')
  await wait(720)
  const draw = (await state()).player
  assert.equal(draw.charge, 1)
  assert.equal(draw.anchors.length, 2)
  assert.notDeepEqual(...draw.anchors)
  await shot('slingshot')
  await page.keyboard.up('q')
  const launched = await state()
  assert.ok(!launched.player.grounded && launched.player.speed > 50)
  assert.equal(launched.combo.label, 'Slingshot')
  await wait(850)
  await page.keyboard.down('x')
  await wait(390)
  const dive = await state()
  assert.ok(dive.player.diving && dive.player.velocity[1] < -20)
  assert.equal(dive.combo.label, 'Dive')
  await shot('dive')
  await page.keyboard.up('x')
  await key('r')
  await page.keyboard.down('q')
  await wait(440)
  await key('Escape')
  await page.keyboard.up('q')
  await enter('resume')
  await wait(100)
  const cancelled = (await state()).player
  assert.ok(!cancelled.web && cancelled.grounded && !cancelled.speed)
  await key('r')
  await page.mouse.down({ button: 'right' })
  await wait(200)
  assert.equal((await state()).player.web, 'zip')
  await shot('zipping')
  const launch = (await state()).player
  await page.mouse.up({ button: 'right' })
  const free = (await state()).player
  assert.equal(free.web, null)
  assert.deepEqual(free.velocity, launch.velocity)
  await wait(60)
  assert.ok((await state()).player.speed > 42)
  await shot('zip-release')
  await key('r')
  await zip(900)
  assert.equal((await state()).player.normal[0], 1)
  await shot('wall')
  await key('c')
  await wait(450)
  await shot('wall-first')
  assert.equal((await state()).camera.first, true)
  await key('Space')
  await wait(200)
  assert.ok(!(await state()).player.grounded)
  await key('r')
  await look(0, -600)
  await zip(90)
  assert.equal((await state()).player.web, null)
  assert.match((await state()).message, /Aim at a surface|Out of range/)
  await shot('sky')
  await key('r')
  await key('e')
  await wait(80)
  assert.ok(!(await state()).player.grounded)
  await key('e')
  assert.ok((await state()).player.grounded)
  await key('c')
  await wait(350)
  await key('r')
  const roof = (await state()).player.position[1]
  await key('Space')
  await wait(500)
  const tapHeight = (await state()).player.position[1] - roof
  await key('r')
  await page.keyboard.down('Space')
  await wait(500)
  await page.keyboard.up('Space')
  const holdHeight = (await state()).player.position[1] - roof
  assert.ok(tapHeight > 2.8 && holdHeight > tapHeight + 0.35 && holdHeight < tapHeight + 0.65)
  await key('r')
  await sprint(true)
  await wait(240)
  await page.keyboard.down('Space')
  await wait(590)
  const leap = (await state()).player
  assert.ok(!leap.grounded && leap.pace > 16)
  assert.equal(Number(await page.locator('#pace').textContent()), Math.round(leap.pace))
  await shot('parkour')
  const aimBefore = (await state()).camera.look
  await page.keyboard.up('Space')
  await wait(900)
  const slide = await state()
  assert.deepEqual(slide.camera.look, aimBefore)
  assert.deepEqual(slide.player.normal, [0, 1, 0])
  assert.deepEqual(slide.player.wall, [1, 0, 0])
  await shot('wall-slide')
  await key('Space')
  await wait(150)
  const kick = await state()
  assert.deepEqual(kick.camera.look, aimBefore)
  assert.ok(kick.player.velocity[0] > 0 && kick.player.velocity[1] > 0 && !kick.player.grounded)
  await shot('kick')
  await key('r')
  await wait(240)
  await key('Space')
  await page.keyboard.down('e')
  await wait(1490)
  await page.keyboard.up('e')
  const wall = (await state()).player
  assert.ok(wall.grounded && wall.normal[0] === 1 && wall.pace > leap.pace)
  await shot('wall-run')
  await sprint(false)
  await wait(300)
  assert.equal((await state()).player.pace, 0)
  await key('r')
  await page.mouse.down({ button: 'right' })
  await wait(125)
  await key('m')
  await page.mouse.up({ button: 'right' })
  assert.equal((await state()).player.web, null)
  assert.equal((await state()).page, 'map')
  await shot('map')
  for (const [i, name] of ['bridge', 'harbor', 'heights', 'park', 'downtown'].entries()) {
    if (i) await key('m')
    const target = (i + 1) % 5
    const parent = i % 2 ? '.chart' : '.atlas .panel'
    await page.locator(parent + ' [data-action=travel-' + target + ']').click()
    await wait(1500)
    const spawn = await state()
    assert.equal(spawn.page, 'playing')
    assert.ok(spawn.player.grounded && Array.isArray(spawn.aim), name)
    await shot(name)
    await zip(1500)
    assert.ok((await state()).player.grounded)
    await key('r')
    assert.deepEqual((await state()).player.position, spawn.player.position)
  }
  await key('Escape')
  await shot('pause')
  assert.equal((await state()).page, 'pause')
  await click('settings')
  await page.locator('#effects').uncheck()
  await click('back')
  await enter('resume')
  await wait(100)
  await shot('basic')
  await key('Escape')
  await click('settings')
  assert.equal(await page.locator('#effects').isChecked(), false)
  await page.locator('#effects').check()
  await click('back')
  await enter('resume')
  await wait(100)
  assert.equal(await page.evaluate(() => document.getElementById('game').getContext('webgl2').getError()), 0)
  await key('Escape')
  await click('home')
}

async function tower() {
  await enter('race-2')
  assert.equal((await state()).combo, null)
  await key('m')
  assert.equal((await state()).page, 'countdown')
  await wait(420)
  await shot('countdown')
  await sprint(true)
  await page.keyboard.down('e')
  await wait(3850)
  await shot('climb')
  await key('c')
  await wait(500)
  await shot('climb-first')
  await wait(2100)
  await page.keyboard.up('e')
  await sprint(false)
  await shot('finish')
  assert.equal((await state()).page, 'result')
  await enter('retry')
  assert.equal((await state()).challenge.cleared, 0)
  assert.equal((await state()).page, 'playing')
  await wait(290)
  const ghost = (await state()).challenge
  assert.ok(ghost.ghost && ghost.ghostPosition[2] < -2)
  await shot('ghost')
  await key('Escape')
  await click('races')
}

async function events() {
  await click('looks')
  await shot('looks')
  assert.ok(await page.locator('[data-action=look-riptide]').isDisabled())
  await click('back')
  await enter('daily')
  assert.match((await state()).challenge.id, /^daily-/)
  await wait(500)
  await shot('daily')
  await key('t')
  assert.equal((await state()).page, 'playing')
  await wait(100)
  await key('Escape')
  await click('home')

  await enter('tide')
  await wait(200)
  await shot('flood')
  await wait(7100)
  const loss = await state()
  assert.ok(loss.challenge.failed && loss.page === 'result' && !loss.challenge.best)
  assert.ok(!loss.unlocked.includes('riptide'))
  await shot('drowned')
  await key('t')
  assert.equal((await state()).countdown, 0)
  await sprint(true)
  await page.keyboard.down('e')
  await wait(5250)
  await shot('skywalk')
  await wait(2300)
  assert.ok((await state()).challenge.caughtAt > 0)
  assert.equal((await state()).challenge.cleared, 4)
  await page.keyboard.up('w')
  await look(-Math.PI / (2 * 0.00245), -220)
  await shot('crossing')
  await page.keyboard.down('w')
  await zip(3500)
  await page.keyboard.up('e')
  await sprint(false)
  const escape = await state()
  assert.ok(escape.page === 'result' && escape.challenge.best && !escape.challenge.failed)
  assert.ok(escape.unlocked.includes('riptide'))
  await shot('escaped')
  // Simulate a browser denying clipboard access without changing the user's clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await click('share')
  const link = new URL(await page.locator('#shareLink').inputValue())
  assert.equal(link.searchParams.get('race'), 'tide')
  await click('home')
  await click('looks')
  await click('look-riptide')
  await shot('equipped')
  await load(link.searchParams.toString())
  assert.equal((await state()).look, 'riptide')
  assert.equal((await state()).page, 'invite')
  await shot('invite')
  await enter('accept')
  await wait(3400)
  const challenge = (await state()).challenge
  assert.ok(challenge.ghost && challenge.target === Math.floor(escape.challenge.time * 100 + 1e-7))
  await shot('shared')
  await key('Escape')
  await click('settings')
  await page.locator('#ghost').uncheck()
  await click('back')
  await enter('resume')
  await wait(80)
  assert.ok(!(await state()).challenge.ghost)
  await key('Escape')
  await click('home')

  // A dated link should stay playable even after the daily changes.
  await load('race=daily-2026-12-13&beat=1500')
  await enter('accept')
  await sprint(true)
  await wait(15000)
  await sprint(false)
  assert.ok((await state()).challenge.best < 15 && (await state()).page === 'result')
  await shot('daily-result')
}

async function switchback() {
  await enter('race-3')
  await wait(3200)
  await shot('precision')
  for (let i = 0; i < 5; i++) {
    if (i === 1) {
      await key('r')
      await wait(370)
      assert.equal((await state()).challenge.cleared, 1)
    }
    if (i === 2) {
      await key('c')
      await wait(420)
      await shot('precision-third')
    }
    if (i) {
      const { player, camera, challenge } = await state()
      const dy = challenge.next[1] - player.position[1]
      const dz = challenge.next[2] - player.position[2]
      const yaw = Math.atan2(-dz * player.normal[0], dy)
      const pitch = Math.atan2(camera.first ? 9.3 : 8.58, Math.hypot(dy, dz))
      const heading = Math.atan2(-player.forward[2] * player.normal[0], player.forward[1])
      await look(Math.round((yaw - heading) / 0.00245), Math.round((camera.pitch - pitch) / 0.00245))
    }
    await zip(820)
    assert.equal((await state()).challenge.cleared, i + 1)
  }
  assert.equal((await state()).page, 'result')
  await click('races')
}

async function race(rooftops) {
  await enter(rooftops ? 'race-1' : 'race-0')
  await wait(3100)
  const gates = (await state()).challenge.gates
  for (let i = 0; i < gates; i++) {
    const { player, challenge } = await state()
    const dx = challenge.next[0] - player.position[0],
      dz = challenge.next[2] - player.position[2]
    const heading = Math.atan2(player.forward[0], -player.forward[2])
    let yaw = Math.atan2(dx, -dz) - heading
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
    await look(Math.round(yaw / 0.00245))
    const distance = Math.hypot(dx, dz)
    if (i === 2) await key('c')
    if (i === 0) await shot(rooftops ? 'roofs' : 'street')
    await sprint(true)
    if (rooftops) {
      await page.keyboard.down('e')
      await wait(1000 * ((distance - 25) / 16 + 0.105))
      await key('Space')
      await wait(1180)
      if (i === 0) await shot('landing')
    } else await wait(1000 * ((distance - 3) / 16 + 0.105))
    for (let j = 0; j < 20 && (await state()).challenge.cleared === i; j++) await wait(90)
    if (rooftops) await page.keyboard.up('e')
    await sprint(false)
    await wait(350)
    assert.equal((await state()).challenge.cleared, i + 1)
  }
  assert.equal((await state()).page, 'result')
  await click('races')
}

try {
  await load()
  await shot('menu')
  await click('controls')
  await shot('controls')
  await key('Escape')
  await click('settings')
  await shot('settings')
  await page.locator('#reduceTilt').check()
  await page.locator('#reduceTilt').uncheck()
  await click('back')
  await explore()
  await click('races')
  await shot('selector')
  await tower()
  await switchback()
  await race(false)
  await race(true)
  await load()
  assert.ok((await state()).combo.best >= 1050)
  await click('races')
  await shot('saved')
  assert.equal(await page.locator('.course b svg').count(), 4)
  await click('back')
  await events()
  assert.deepEqual(errors, [])
  console.log('Passed Open World, 4 classic courses, daily, High Tide, ghosts, unlocks, invites and reloads.')
} catch (error) {
  await shot('failure')
  console.error(await state(), errors)
  throw error
} finally {
  await browser.close()
}
