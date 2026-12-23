import './style.css'
import './menus-mobile.css'
import './touch.css'
import './journal.css'
import { Progress } from './progression.js'
import { loadBoard } from './board.js'
import { createGamepad } from './gamepad.js'
import { createTouch } from './touch.js'
import { buildStage } from './stage.js'
import { Crawler, HOME, STEP, UP } from './movement.js'
import { Orbit } from './camera.js'
import { aimWeb } from './web.js'
import { beginSling, launchSling } from './slingshot.js'
import { Records } from './records.js'
import { clearTrick, updateTrick } from './tricks.js'
import { Combo } from './combo.js'
import { courses, Run } from './courses.js'
import { dailyCourse } from './daily.js'
import { tideCourse } from './tide.js'
import { diveCourse, flightCourse, flightControls, launchFlight } from './flight.js'
import { Ghost } from './ghost.js'
import { earnedLooks, loadCollection, equip, items, rewardRun } from './collection.js'
import { inspect } from './wardrobe.js'
import { invitation, resultLink } from './share.js'
import { $, clock, show, tools } from './screens.js'
import { coach, hud, notify, resetHints } from './hud.js'
import { sound, unlock, wind, music } from './sound.js'
import { Rescue } from './rescue.js'
import { summit, destinations, outerDistricts, rides } from './map.js'
import { resolutionBudget } from './quality.js'

const mobile =
  matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|Macintosh/.test(navigator.userAgent))
document.documentElement.classList.toggle('touch', mobile)
if (mobile && !document.fullscreenEnabled) $('[data-action=full]').hidden = true
const options = {
  sensitivity: 1,
  sound: true,
  music: true,
  night: false,
  weather: 'auto',
  track: true,
  reduceTilt: false,
  tips: true,
  effects: !mobile,
  ghost: true,
  look: 'gold',
}
const prefsKey = 'silk-rush.options.v1'
try {
  Object.assign(options, JSON.parse(localStorage.getItem(prefsKey)))
} catch {}
const persist = () => {
  try {
    localStorage.setItem(prefsKey, JSON.stringify(options))
  } catch {}
}
const save = () => {
  persist()
  tools(options)
}
const playSound = (k) => sound(k, options)
const canvas = $('#game')
let stage,
  p,
  rig,
  run = null,
  page = 'home',
  back = 'home',
  remaining = 0,
  aim,
  acc = 0
let last = performance.now(),
  loading,
  launching = false,
  locked = false,
  fallback = false
const keys = new Set()
let trickTap = false
const combo = new Combo()
const rescue = new Rescue(options.rescued)
const invite = invitation(new URLSearchParams(location.search))
const upgraded = !options.progress && (options.look !== 'gold' || !!options.owned)
options.rescued = rescue.saved
loadCollection(options, rescue.found.length)
const records = new Records(options, persist)
const progress = new Progress(options, records)
let recapVisible = false,
  boardBack = 'home'
const availableLooks = () => earnedLooks(options)
window.addEventListener('pagehide', () => records.flush())
function refreshDate() {
  const previous = progress.data.day
  progress.checkDay()
  if (previous !== progress.data.day && ['home', 'missions'].includes(page)) menu()
}
window.addEventListener('focus', refreshDate)
setInterval(refreshDate, 15000)
let view
function selectTab(slot = 'look') {
  view = { slot, upgraded, angle: 0, look: options.look, wing: options.wing, trail: options.trail }
}
if (!availableLooks().some((look) => look.id === options.look)) options.look = 'gold'
const active = () => page === 'countdown' || page === 'playing'
const precision = () => run?.course.type === 'Precision'
const survival = () => run?.course.type === 'Survival'
const flight = () => run?.course.type === 'Flight'
const nightFlight = () => run?.course === flightCourse
const usingPad = () => document.documentElement.classList.contains('gamepad')
const actions = {
  down: (key) => press(key),
  up: releaseKey,
  look: (x, y) => rig.turn(x, y),
  shoot: fireWeb,
  release: releaseWeb,
}
const touch = mobile ? createTouch(actions) : null
const pad = createGamepad(actions)
let district = destinations[0]
function menu() {
  progress.checkDay()
  show(page, run, options, back, {
    map: stage?.map,
    position: p?.p,
    combo,
    rescue,
    progress,
    recapVisible,
    available: availableLooks(),
    view,
    invite,
  })
}
function change(name) {
  if (name === 'leaders') boardBack = page
  if (
    page !== 'leaders' &&
    ['settings', 'controls', 'looks', 'races', 'map', 'records', 'missions'].includes(name)
  )
    back = page
  if (name === 'home') {
    recapVisible = page === 'pause' && !run && (progress.session.distance > 1 || progress.session.xp > 0)
    run = null
  }
  if (name === 'looks') selectTab()
  const leaveStudio = page === 'looks'
  page = name
  touch?.show(active(), run?.course.type)
  if (!active()) {
    records.flush()
    if (p?.web) p.release(p.web.kind)
    if (['pause', 'map', 'result'].includes(name) && options.effects) stage?.pause(rig)
    wind(0)
    music({ active: false })
    keys.clear()
    trickTap = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  menu()
  if (leaveStudio && name === 'pause') redrawMenu()
}
change(invite ? 'invite' : 'home')

function capture() {
  if (mobile || usingPad() || document.pointerLockElement) return
  fallback = !canvas.requestPointerLock
  if (fallback) return
  try {
    canvas.requestPointerLock()?.catch(() => {
      fallback = true
    })
  } catch {
    fallback = true
  }
}
document.addEventListener('pointerlockchange', () => {
  const was = locked
  locked = document.pointerLockElement === canvas
  if (locked) fallback = false
  if (locked && !active() && !launching) document.exitPointerLock()
  if (!locked && was && active()) pause()
})
document.addEventListener('pointerlockerror', () => {
  fallback = true
})
window.addEventListener('blur', () => {
  if (active()) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active()) pause()
})
function pause() {
  change('pause')
}
function closeMap() {
  if (back === 'pause') change('pause')
  else resume()
}
function resume(needCapture = true) {
  change(remaining > 0 ? 'countdown' : 'playing')
  if (needCapture) capture()
  last = performance.now()
}

function reset() {
  touch?.fold()
  if (touch) touch.pending = null
  p.reset(run?.spawn ?? district.pose)
  combo.reset()
  trickTap = false
  clearTrick(p)
  records.reset(p, combo)
  rig.flow = false
  rescue.reset(p.p)
  stage.moths.reset(p.p)
  stage.chases.reset()
  stage.lines.reset()
  if (survival()) stage.tideMoth.reset(p.p, run.time === 0)
  if (!run && district.pose === HOME) p.facing.applyAxisAngle(UP, 0.55)
  let pitch = run ? -0.11 : district.pitch
  if (precision()) pitch = run.index ? 0.995 : 0.57
  if (run?.course.id === 'spire' || survival()) pitch = -0.06
  if (flight()) pitch = launchFlight(run, p)
  rig.reset(pitch)
  refreshAim()
}
function start(course, instant = false, rival = null) {
  progress.begin()
  recapVisible = false
  combo.moths = 0
  district = destinations[0]
  run = course ? new Run(course) : null
  rig.night = Number(nightFlight() || options.night)
  remaining = course && !instant ? 3 : 0
  acc = 0
  resetHints()
  reset()
  if (run) {
    run.ghost = new Ghost(course, run.best)
    if (rival?.id === course.id) run.rival = rival
    run.ghost.record(0, p)
    if (course.id === invite?.course.id) {
      run.target = invite.beat
      run.targetHeight = invite.height
    }
  }
  resume(instant)
  if (course) playSound(instant ? 'go' : 'tick')
  draw(1 / 60)
}

async function init() {
  stage = await buildStage(canvas)
  stage.setLook(options.look)
  p = new Crawler(stage.boxes)
  rig = new Orbit(p, options)
  rig.rescue = rescue
  rig.records = records
  rig.lines = stage.lines
  rig.chases = stage.chases
  rig.moths = stage.moths
  rig.night = Number(options.night)
  stage.resize(rig.camera)
  reset()
  stage.draw(p, rig, null, 1)
}
loading = init().catch((e) => {
  console.error(e)
  $('#screen').innerHTML =
    '<div class="panel"><h1>City unavailable</h1><p>Check WebGL 2 support and reload to try again.</p></div>'
})
function redrawMenu() {
  if (!rig || !$('#screen').classList.contains('overlay')) return
  stage.draw(p, rig, run, 0)
  if (options.effects) stage.pause(rig)
  $('#screen').classList.toggle('focused', options.effects)
}
window.addEventListener('resize', () => {
  if (!rig) return
  stage.resize(rig.camera)
  if (active()) draw(0)
  else redrawMenu()
})
function full() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
document.addEventListener('fullscreenchange', () => tools(options))
document.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]')
  if (!button) return
  unlock()
  const id = button.dataset.action
  if (id === 'sound') {
    options.sound = !options.sound
    const checkbox = $('#sound')
    if (checkbox) checkbox.checked = options.sound
    save()
  }
  playSound('ui')
  if (id === 'full') return full()
  if (id === 'leaders' || id === 'post') {
    change('leaders')
    return loadBoard($('#board'), clock, id === 'post' ? run : null)
  }
  if (id === 'weather') {
    const list = ['auto', 'clear', 'rain', 'meteors']
    options.weather = list[(list.indexOf(options.weather) + 1) % list.length]
    if (options.weather === 'meteors') {
      options.night = true
      $('#night').checked = true
      if (rig) rig.night = 1
    }
    button.firstChild.textContent = options.weather + ' '
    save()
    return redrawMenu()
  }
  if (
    id === 'explore' ||
    id.startsWith('race-') ||
    ['flight', 'sunburst', 'tide', 'daily', 'accept', 'leader'].includes(id)
  ) {
    // Both requests need the original click. Fullscreen consumes activation,
    // so capture first, even when the city is still loading.
    launching = true
    capture()
    if (!document.fullscreenElement && !usingPad()) full()
    if (!rig) {
      button.disabled = true
      const label = button.querySelector('span')
      if (label) label.textContent = 'Loading city…'
      await loading
    }
    launching = false
    if (!rig || !button.isConnected) {
      if (document.pointerLockElement) document.exitPointerLock()
      return
    }
    if (id === 'accept') return start(invite.course)
    if (id === 'daily') return start(dailyCourse())
    if (id === 'leader') return start(dailyCourse(), false, $('#board').rival)
    if (id === 'sunburst') return start(diveCourse)
    if (id === 'flight') return start(flightCourse)
    if (id === 'tide') return start(tideCourse)
    return start(id === 'explore' ? null : courses[Number(id.slice(5))])
  }
  if (['home', 'races', 'settings', 'controls', 'looks', 'records', 'missions'].includes(id)) change(id)
  if (page === 'looks' && id.startsWith('look-')) {
    view.look = id.slice(5)
    if (!availableLooks().some((l) => l.id === view.look)) return inspect(options, availableLooks(), view)
    options.look = view.look
    stage?.setLook(options.look)
    save()
    menu()
    $('[data-action=' + id + ']').focus()
  }
  if (page === 'looks' && id.startsWith('tab-')) {
    selectTab(id.slice(4))
    menu()
  }
  if (page === 'looks' && /^(trail|wing|buy)-/.test(id)) {
    const [action, key] = id.split('-')
    const item = items[view.slot].find((i) => i.id === key)
    if (!item) return
    view[view.slot] = key
    if (equip(options, view.slot, key, action === 'buy')) {
      save()
      if (action === 'buy') playSound('perfect')
      menu()
      $('[data-action=' + view.slot + '-' + key + ']').focus()
    } else inspect(options, availableLooks(), view)
  }
  if (id === 'share') {
    const link = resultLink(run)
    try {
      await navigator.clipboard.writeText(link)
      button.querySelector('span').textContent = 'Link copied!'
    } catch {
      const field = $('#shareLink')
      if (!field) return
      field.hidden = false
      field.value = link
      field.select()
    }
  }
  if (id === 'map' && !run) change('map')
  if (id === 'close-map') closeMap()
  if (id.startsWith('travel-') && page === 'map') {
    const ride = rides[id.slice(7)]
    district =
      ride ?? (id === 'travel-peak' ? summit : destinations.concat(outerDistricts)[Number(id.slice(7))])
    reset()
    resume()
    notify(
      ride
        ? mobile
          ? ride.description.replace('right mouse', 'Zip')
          : ride.description
        : district === summit || district === outerDistricts[0]
          ? mobile
            ? 'Tap Wings and sprint off the edge'
            : usingPad()
              ? 'Run off the edge · Hold RB to glide'
              : 'Run off the edge · Hold V to glide'
          : district.name,
    )
    draw(1 / 60)
  }
  if (id === 'back') change(page === 'leaders' ? boardBack : back)
  if (id === 'resume') resume()
  if (id === 'reset') {
    reset()
    resume()
  }
  if (id === 'retry') start(run.course, true, run.rival)
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'sens') {
    options.sensitivity = +el.value
    $('#sval').textContent = options.sensitivity.toFixed(1) + '×'
  } else if (el.type === 'checkbox') options[el.id] = el.checked
  if (el.id === 'night' && !options.night && options.weather === 'meteors') {
    options.weather = 'auto'
    $('[data-action=weather]').firstChild.textContent = 'auto '
  }
  if (el.id === 'night' && rig && !nightFlight()) rig.night = Number(options.night)
  if (el.id === 'effects' || el.id === 'night') redrawMenu()
  save()
})

document.addEventListener('pointerover', (e) => {
  if (page !== 'looks' || view.slot !== 'look') return
  const tile = e.target.closest('[data-preview]')
  if (tile && tile.dataset.preview !== view.look) {
    view.look = tile.dataset.preview
    inspect(options, availableLooks(), view)
  }
})
document.addEventListener('pointerdown', (e) => {
  if (e.target.id === 'turntable') e.target.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove', (e) => {
  if (page === 'looks' && e.target.id === 'turntable' && e.buttons === 1) view.angle += e.movementX * 0.014
})

document.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('mousemove', (e) => {
  if (active()) {
    if (locked || (fallback && e.buttons & 4)) rig.turn(e.movementX, e.movementY)
  } else if (page === 'home') {
    $('#art').style.setProperty('--dx', (0.5 - e.clientX / innerWidth) * 0.9 + '%')
    $('#art').style.setProperty('--dy', (0.5 - e.clientY / innerHeight) * 0.9 + '%')
  }
})
canvas.addEventListener('mousedown', (e) => {
  if (mobile || !active()) return
  e.preventDefault()
  if (!locked && !fallback) {
    capture()
    return
  }
  if (e.button === 0 || e.button === 2) fireWeb(e.button === 0 ? 'swing' : 'zip')
})
function fireWeb(kind) {
  if (page !== 'playing' || flight()) return null
  const error = p.fire(kind, aim)
  if (error) {
    playSound('error')
    notify(error, 1, true)
    return false
  }
  p.trick = null
  trickTap = false
  playSound(kind)
  coach(kind === 'swing' ? 3 : 4)
  return true
}
function releaseWeb(kind, timed = true) {
  const perfect = kind === 'swing' && p?.web?.perfect
  if (!p?.release(kind, timed) || !timed) return
  if (!run && kind === 'swing') records.release(perfect)
  if (perfect) {
    if (!run) {
      combo.add('Perfect release')
      progress.event('perfect')
    }
    notify('Perfect release!', 0.7)
    playSound('perfect')
  } else playSound('release')
}
window.addEventListener('mouseup', (e) => {
  if (!mobile && (e.button === 0 || e.button === 2)) releaseWeb(e.button === 0 ? 'swing' : 'zip')
})
function releaseKey(key, cancelled = false) {
  keys.delete(key)
  if (key === 'KeyQ' && page === 'playing' && p.web?.kind === 'sling') {
    if (cancelled) return p.release('sling')
    const charged = p.web.charge > 0.3
    launchSling(p)
    if (!run && charged) combo.add('Slingshot')
    playSound('launch')
  }
}
document.addEventListener('keyup', (e) => releaseKey(e.code))
document.addEventListener('keydown', (e) => {
  if (e.repeat) return
  press(e.code, e)
})
function press(key, e = {}) {
  if (
    key === 'KeyT' &&
    !e.metaKey &&
    !e.ctrlKey &&
    run &&
    (active() || page === 'result' || page === 'pause')
  ) {
    e.preventDefault?.()
    return start(run.course, true, run.rival)
  }
  if (key === 'KeyF') full()
  if (page === 'map' && (key === 'Escape' || key === 'KeyM')) return closeMap()
  if (key === 'KeyM' && !run && (page === 'playing' || page === 'pause')) return change('map')
  if (key === 'Escape') {
    if (active()) pause()
    else if (page === 'pause') resume()
    else if (page === 'result') change('home')
    else if (page !== 'home') change(page === 'leaders' ? boardBack : back)
    return
  }
  if (!active()) return
  keys.add(key)
  if (key === 'KeyG' && !run) trickTap = true
  if (key === 'KeyC') {
    rig.first = !rig.first
    coach(7)
  }
  if (key === 'KeyN' && !nightFlight() && !e.ctrlKey && !e.metaKey) {
    options.night = !options.night
    if (!options.night && options.weather === 'meteors') options.weather = 'auto'
    notify(options.night ? 'Moonlight' : 'Sunset', 1)
    save()
  }
  if (page === 'countdown') return
  if (key === 'KeyQ' && !flight()) {
    const error = beginSling(p, aim)
    if (error) notify(error, 1, true)
    playSound(error ? 'error' : 'draw')
  }
  if (key === 'KeyR') {
    if (survival() && run.spawn.position.y <= run.water)
      return notify(
        usingPad()
          ? 'Checkpoint flooded · D-pad down to restart'
          : mobile
            ? 'Checkpoint flooded · Pause to restart'
            : 'Checkpoint flooded · T to restart',
        1,
        true,
      )
    reset()
    notify(run ? 'Checkpoint reset' : district.name, 0.75)
  }
  if (flight()) return
  if (key === 'KeyE') {
    const approaching =
      touch?.x || touch?.y || pad.x || pad.y || ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((k) => keys.has(k))
    // Climb and the stick can land in either order on the same frame.
    if ((mobile || usingPad()) && p.grounded && !p.wall && !p.web && (approaching || p.n.y === 1)) return
    if (p.wall || p.web || !approaching || p.n.y !== 1) notify(p.toggle())
  }
  const kicking = !!p.wall
  if (key === 'Space' && p.jump()) {
    if (!run && kicking) {
      combo.add('Wall kick')
      progress.event('kick')
    }
    playSound(kicking ? 'kick' : 'jump')
    coach(1)
  }
}

// Give the current objective exclusive use of the navigation marker.
function encounters() {
  const gate = stage.lines.active?.index
  const line = stage.lines.step(STEP, p)
  if (stage.lines.active?.index > gate) playSound('gate')
  const chase = stage.chases.step(STEP, p, !stage.lines.active && !line)
  if (line?.type === 'finish') {
    const pb = records.finishLine(line.line.id, line.time)
    combo.add('Secret line')
    progress.session.dew += pb ? 5 : 2
    progress.event('line', line.line.id)
    notify(line.line.name + ' · ' + clock(line.time) + (pb ? ' · New best! +5 Dew' : ' · +2 Dew'), 2.5)
    playSound('finish')
  } else if (line?.type === 'miss') {
    notify(line.reason || 'Line missed · Return to the start', 1.4, true)
  } else if (line?.type === 'start') {
    notify(line.line.name, 1)
    playSound('go')
  }
  if (chase?.type === 'catch') {
    combo.add('Golden chase')
    progress.dew(5)
    records.best.chases++
    progress.event('chase')
    records.flush()
    notify('Golden moth caught! +5 Dew', 1.8)
    playSound('finish')
  } else if (chase?.type === 'start') {
    playSound('moth')
  } else if (chase?.type === 'miss') notify('Moth escaped', 0.9)
}

function step() {
  if (page === 'countdown') {
    const prev = Math.ceil(remaining)
    remaining = Math.max(0, remaining - STEP)
    if (remaining < 1e-6) {
      remaining = 0
      change('playing')
      playSound('go')
      notify('Go!', 0.55)
    } else if (Math.ceil(remaining) !== prev) playSound('tick')
    return
  }
  const down = (code) => Number(keys.has(code))
  const x = touch?.x || pad.x || down('KeyD') - down('KeyA')
  if (keys.size) {
    const turn = 8 / options.sensitivity
    rig.turn(turn * (down('ArrowRight') - down('ArrowLeft')), turn * (down('ArrowDown') - down('ArrowUp')))
  }
  const y = touch?.y || pad.y || down('KeyW') - down('KeyS')
  const sprint = touch?.sprint || pad.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight')
  if (sprint && (x || y)) coach(0)
  if (sprint && keys.has('Space') && (x || y)) coach(2)
  const dive = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyX')
  const ready = p.web?.perfect
  const soaring = p.gliding
  const airborne = !p.grounded
  if (flight() && x) rig.turn((x * 5.4) / options.sensitivity, 0)
  if (run?.course.freePitch && y) rig.turn(0, (-y * 4.4) / options.sensitivity)
  const action = p.step(
    STEP,
    flight()
      ? flightControls(run, p, rig.pitch)
      : {
          x,
          y,
          sprint,
          dive,
          jump: keys.has('Space'),
          attach: keys.has('KeyE'),
          glide: !run && (keys.has('KeyV') || !!touch?.wings),
          pitch: rig.pitch,
        },
  )
  if (airborne && p.grounded && touch?.wings) touch.fold()
  if (p.gliding && !soaring) playSound('wings')
  if (p.web?.perfect && !ready) playSound('ready')
  else if (p.web?.kind === 'swing' && p.web.firstTension === p.web.elapsed && p.v.lengthSq() > 20 ** 2)
    playSound('catch')
  if (action === 'kick') {
    if (!run) progress.event('kick')
    playSound('kick')
  }
  if (action === 'board') {
    rig.settlePitch = -0.08
    notify(
      usingPad()
        ? 'On board · A to jump off'
        : mobile
          ? 'On board · Tap Jump to get off'
          : 'On board · Space to jump off',
      1.6,
    )
    playSound('gate')
  }
  if (action === 'jump' || action === 'vault') playSound('bound')
  if (p.outside && !survival() && !flight()) {
    const water = p.p.y < 0
    reset()
    notify(water ? 'Back on dry land' : 'Returned to safety')
  }
  if (!run) {
    const trick = updateTrick(p, STEP, trickTap || keys.has('KeyG'), x, y)
    trickTap = false
    if (trick) {
      combo.add(trick)
      progress.event('trick')
      playSound('trick')
    }
    const lastScore = combo.score
    combo.step(STEP, p, action)
    if (combo.label === 'Near miss' && combo.score > lastScore) playSound('skim')
    const catches = stage.moths.step(STEP, p.p, !p.carrier && !stage.chases.active && !stage.lines.active)
    for (let i = 0; i < catches; i++) combo.add('Moth caught')
    if (catches) {
      progress.dew(catches)
      progress.event('moth', catches)
      options.moths += catches
      if (stage.moths.platinum) {
        progress.dew(14)
        progress.event('platinum')
        notify('Platinum moth! +15 Dew', 2)
      }
      records.flush()
      playSound('moth')
    }
    if (rescue.step(STEP, p.p, stage.boxes)) {
      progress.dew(4)
      options.rescued = rescue.saved
      progress.event('rescue')
      records.flush()
      playSound('rescue')
      combo.add('Spiderling saved')
    }
    encounters()
    if (records.step(STEP, p, combo)) {
      progress.event('flowStart')
      playSound('flow')
    }
    progress.step(STEP, p, combo)
    if ((progress.news || progress.unlocks.length) && !records.notice?.unlock) {
      notify(progress.unlocks.length ? progress.unlocks.join(' + ') + ' unlocked!' : progress.news, 2)
      progress.unlocks.length = 0
      progress.news = ''
    }
  } else if (survival() && stage.tideMoth.step(STEP, p.p) && !run.caughtAt) {
    run.caughtAt = run.time
    playSound('moth')
    notify('Gold moth · Flood paused for 2s')
  }
  if (p.arrived && !precision() && action !== 'board' && rig.pitch > 0.36) rig.settlePitch = 0.12
  const crash = flight() && (p.grounded || !!p.wall)
  const event = run?.step(STEP, p.p, p.arrived, p.outside || crash)
  if (run) run.ghost.record(run.time, p)
  if (event === 'miss') {
    reset()
    notify(run.misses === 1 ? 'Missed · Two chances left' : 'Last chance!', 1, true)
    playSound('error')
    return
  }
  if (event) {
    playSound(event === 'gate' && run.centered ? 'perfect' : event)
    if (run.finished) {
      if (!run.failed) {
        if (run.time === run.best) run.ghost.save()
        rewardRun(options, run)
        progress.finish(run)
        run.unlocked = progress.unlocks
        save()
      }
      stage.draw(p, rig, run, 0)
      return change('result')
    }
    if (precision()) {
      p.forward.copy(UP)
      p.facing.copy(UP)
      rig.settlePitch = 0.995
    }
    let delta = run.ghost.checkpoint()
    if (run.rival) {
      const leader = run.rival.previous?.[run.index - 1]
      delta = Number.isFinite(leader) ? Math.round((run.time - leader) * 100) / 100 : null
    }
    let detail = flight() ? '' : ' cleared'
    if ((run.rival || options.ghost) && delta !== null)
      detail =
        delta === 0
          ? ' · Level with ghost'
          : ' · ' + Math.abs(delta).toFixed(2) + 's ' + (delta < 0 ? 'ahead' : 'behind')
    const label = flight()
      ? run.centered
        ? 'Bullseye! · ' + (run.course.freePitch ? Math.round(p.v.length()) : run.speed) + ' m/s'
        : 'Ring ' + run.index
      : 'Gate ' + run.index
    notify(label + detail, 0.8)
  } else if (precision() && p.arrived)
    notify(
      usingPad()
        ? 'Missed target · D-pad up to retry'
        : mobile
          ? 'Missed target · Pause to reset'
          : 'Missed target · R to retry',
      1,
      true,
    )
}

function refreshAim() {
  aim = flight() ? null : aimWeb(stage.boxes, rig.camera.position, rig.look, p.p)
}
function draw(dt) {
  refreshAim()
  if (touch?.pending?.drag && aim && !aim.error && !p.web && page === 'playing') {
    if (fireWeb(touch.pending.action.toLowerCase())) {
      touch.fold()
      notify('Web caught', 0.45)
    }
    touch.pending = null
  }
  const target = Number(nightFlight() || options.night)
  rig.night += Math.sign(target - rig.night) * Math.min(Math.abs(target - rig.night), dt / 1.8)
  const speed = page === 'countdown' ? 0 : !p.grounded && !nightFlight() ? p.v.length() : p.travelSpeed
  rig.flow = !run && combo.flow
  wind(options.sound ? speed : 0)
  music({
    active: true,
    sound: options.sound,
    enabled: options.sound && options.music,
    speed,
    combo: run ? 0 : combo.multiplier,
    flow: rig.flow,
    night: rig.night,
  })
  hud(dt, rig, aim, run, remaining, locked, fallback, combo, touch, speed)
  stage.draw(p, rig, run, dt)
}
function advance(seconds) {
  if (!active()) return
  if (!run) progress.checkDay()
  acc += seconds
  while (acc + 1e-9 >= STEP && active()) {
    step()
    rig.update(STEP)
    acc -= STEP
  }
  if (active()) draw(seconds)
  else acc = 0
}
const resolution = resolutionBudget()
function frame(now) {
  const elapsed = (now - last) / 1000
  const delta = Math.max(0, Math.min(0.1, elapsed))
  last = now
  if (!manual) pad.poll(delta, active())
  if (page === 'looks') stage?.preview(delta, view)
  else if (!manual && active()) {
    const scale = resolution(elapsed)
    if (scale) stage.resize(rig.camera, scale)
    advance(delta)
  }
  requestAnimationFrame(frame)
}
const manual = new URLSearchParams(location.search).has('manual')
requestAnimationFrame(frame)
window.advanceTime = (ms) => {
  if (manual) pad.poll(Math.min(ms / 1000, 0.1), active())
  advance(ms / 1000)
  last = performance.now()
}
const coords = (v) => v?.toArray().map((n) => +n.toFixed(3))
window.render_game_to_text = () =>
  JSON.stringify({
    ready: !!rig,
    page,
    look: options.look,
    collection: {
      wing: options.wing,
      trail: options.trail,
      owned: options.owned,
      dew: options.dew,
      moths: options.moths,
      preview: page === 'looks' ? view : undefined,
    },
    unlocked: availableLooks().map((l) => l.id),
    locked,
    touch: touch ? { x: touch.x, y: touch.y, sprint: touch.sprint, wings: touch.wings } : null,
    fullscreen: !!document.fullscreenElement,
    night: rig?.night,
    fallback,
    mode: run?.course.name ?? 'Open World',
    axes: 'Y up, X east, -Z north, metres. Origin at downtown crossroads.',
    player: p && {
      position: coords(p.p),
      velocity: coords(p.v),
      speed: +p.v.length().toFixed(2),
      pace: +p.pace.toFixed(2),
      normal: coords(p.n),
      forward: coords(p.forward),
      grounded: p.grounded,
      wall: coords(p.wall?.normal) ?? null,
      web: p.web?.kind ?? null,
      riding: p.carrier?.name ?? null,
      travelSpeed: +p.travelSpeed.toFixed(2),
      anchoredTo: p.web?.box?.kind ?? null,
      anchor: coords(p.web?.point),
      anchors: p.web?.anchors?.map(coords),
      charge: p.web?.charge,
      perfect: !!p.web?.perfect,
      diving: p.diving,
      gliding: p.gliding,
      trick: p.trick?.name ?? null,
      trickProgress: p.trick?.progress,
    },
    camera: rig && {
      first: rig.first,
      position: coords(rig.camera.position),
      look: coords(rig.look),
      pitch: rig.pitch,
    },
    aim: aim?.error ?? coords(aim?.point),
    countdown: remaining,
    records: records.best,
    weather: stage?.weather,
    mastery: {
      level: progress.level,
      xp: progress.data.xp,
      missions: progress.tasks,
      done: progress.done,
      counts: progress.data.counts,
      week: progress.data.week,
      session: progress.summary,
    },
    platinum:
      !run && stage?.moths.rare
        ? { remaining: stage.moths.rare.remaining, target: coords(stage.moths.rare.target) }
        : null,
    chase:
      !run && stage?.chases.active
        ? { remaining: stage.chases.active.remaining, target: coords(stage.chases.active.target) }
        : null,
    line:
      !run && stage?.lines.active
        ? {
            id: stage.lines.active.line.id,
            time: stage.lines.active.time,
            index: stage.lines.active.index,
            total: stage.lines.active.total,
            target: coords(stage.lines.active.target),
          }
        : null,
    nearbyLine: !run ? stage?.lines.nearby?.line.id : undefined,
    rescue:
      !run && p
        ? {
            saved: rescue.saved,
            nearest: rescue.nearest(p.p)?.name,
            position: coords(rescue.nearest(p.p)?.point),
          }
        : null,
    combo:
      !run && p
        ? {
            label: combo.label,
            score: combo.score,
            multiplier: combo.multiplier,
            flow: combo.flow,
            time: combo.time,
            best: combo.best,
            moths: combo.moths,
            nearest: coords(stage.moths.nearest(p.p)),
          }
        : null,
    challenge: run && {
      id: run.course.id,
      water: run.water,
      caughtAt: run.caughtAt,
      peak: run.peak,
      failed: run.failed,
      clean: run.clean,
      chain: run.chain,
      misses: run.misses,
      rival: !!run.rival,
      ghost: !!run.rival || (options.ghost && run.ghost.available),
      ghostPosition: run.rival || options.ghost ? coords((run.rival ?? run.ghost).at(run.time)?.p) : null,
      target: run.target,
      next: coords(run.course.gates[run.index]?.center),
      gates: run.course.gates.length,
      cleared: run.index,
      time: run.time,
      best: run.best,
      finished: run.finished,
    },
    message: $('#message').hidden ? '' : $('#message').textContent,
  })
