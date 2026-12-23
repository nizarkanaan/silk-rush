import './style.css'
import { buildStage } from './stage.js'
import { Crawler, HOME, STEP, UP } from './movement.js'
import { Orbit } from './camera.js'
import { aimWeb } from './web.js'
import { beginSling, launchSling } from './slingshot.js'
import { Combo } from './combo.js'
import { courses, readBest, Run } from './courses.js'
import { dailyCourse } from './daily.js'
import { tideCourse, classicTide } from './tide.js'
import { Ghost } from './ghost.js'
import { looks } from './looks.js'
import { invitation, resultLink } from './share.js'
import { $, show, tools } from './screens.js'
import { coach, hud, notify, resetHints } from './hud.js'
import { sound, unlock, wind } from './sound.js'
import { destinations } from './map.js'

const options = {
  sensitivity: 1,
  sound: true,
  reduceTilt: false,
  tips: true,
  effects: true,
  ghost: true,
  look: 'gold',
}
const prefsKey = 'silk-rush.options.v1'
try {
  Object.assign(options, JSON.parse(localStorage.getItem(prefsKey)))
} catch {}
const save = () => {
  try {
    localStorage.setItem(prefsKey, JSON.stringify(options))
  } catch {}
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
const combo = new Combo()
const invite = invitation(new URLSearchParams(location.search))
options.escaped ||= !!readBest(tideCourse) || !!readBest(classicTide)
options.raced ||= options.escaped || courses.some((c) => readBest(c))
function availableLooks() {
  return looks.filter(
    ({ id }) =>
      id === 'gold' ||
      (id === 'bloom' && options.raced) ||
      (id === 'volt' && combo.best >= 1000) ||
      (id === 'riptide' && options.escaped),
  )
}
if (!availableLooks().some((look) => look.id === options.look)) options.look = 'gold'
const active = () => page === 'countdown' || page === 'playing'
const precision = () => run?.course.type === 'Precision'
const survival = () => run?.course.type === 'Survival'
let district = destinations[0]
function menu() {
  show(page, run, options, back, {
    map: stage?.map,
    position: p?.p,
    combo,
    available: availableLooks(),
    invite,
  })
}
function change(name) {
  if (['settings', 'controls', 'looks', 'races', 'map'].includes(name)) back = page
  if (name === 'home') run = null
  page = name
  if (!active()) {
    if (p?.web) p.release(p.web.kind)
    if (['pause', 'map', 'result'].includes(name) && options.effects) stage?.pause(rig)
    wind(0)
    keys.clear()
    if (document.pointerLockElement) document.exitPointerLock()
  }
  menu()
}
change(invite ? 'invite' : 'home')

function capture() {
  if (document.pointerLockElement) return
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
  p.reset(run?.spawn ?? district.pose)
  combo.reset()
  stage.moths.reset(p.p)
  if (survival()) stage.tideMoth.reset(p.p, run.time === 0)
  if (!run && district.pose === HOME) p.facing.applyAxisAngle(UP, 0.55)
  let pitch = run ? -0.11 : district.pitch
  if (precision()) pitch = run.index ? 0.995 : 0.57
  if (run?.course.id === 'spire' || survival()) pitch = -0.06
  rig.reset(pitch)
  refreshAim()
}
function start(course, instant = false) {
  combo.moths = 0
  district = destinations[0]
  run = course ? new Run(course) : null
  remaining = course && !instant ? 3 : 0
  acc = 0
  resetHints()
  reset()
  if (run) {
    run.ghost = new Ghost(course, run.best)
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
  redrawMenu()
})
function full() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
document.addEventListener('fullscreenchange', () => tools(options))
document.addEventListener('click', async (e) => {
  const button = e.target.closest('button')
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
  if (id === 'explore' || id.startsWith('race-') || ['tide', 'daily', 'accept'].includes(id)) {
    // Both requests need the original click. Fullscreen consumes activation,
    // so capture first, even when the city is still loading.
    launching = true
    capture()
    if (!document.fullscreenElement) full()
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
    if (id === 'tide') return start(tideCourse)
    return start(id === 'explore' ? null : courses[Number(id.slice(5))])
  }
  if (['home', 'races', 'settings', 'controls', 'looks'].includes(id)) change(id)
  if (id.startsWith('look-') && availableLooks().some((l) => l.id === id.slice(5))) {
    options.look = id.slice(5)
    stage?.setLook(options.look)
    save()
    menu()
    $('[data-action=' + id + ']').focus()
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
    district = destinations[Number(id.slice(7))]
    reset()
    resume()
    notify(district.name)
    draw(1 / 60)
  }
  if (id === 'back') change(back)
  if (id === 'resume') resume()
  if (id === 'reset') {
    reset()
    resume()
  }
  if (id === 'retry') start(run.course, true)
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'sens') {
    options.sensitivity = +el.value
    $('#sval').textContent = options.sensitivity.toFixed(1) + '×'
  } else if (el.type === 'checkbox') options[el.id] = el.checked
  if (el.id === 'effects') redrawMenu()
  save()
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
  if (!active()) return
  e.preventDefault()
  if (!locked && !fallback) {
    capture()
    return
  }
  if (page !== 'playing' || (e.button !== 0 && e.button !== 2)) return
  const kind = e.button === 0 ? 'swing' : 'zip'
  const error = p.fire(kind, aim)
  if (error) {
    playSound('error')
    notify(error, 1, true)
    return
  }
  playSound(kind)
  coach(kind === 'swing' ? 3 : 4)
})
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    const perfect = p?.web?.perfect
    if (p?.release('swing', true) && perfect) {
      if (!run) combo.add('Perfect release')
      notify('Perfect release!', 0.7)
      playSound('perfect')
    }
  }
  if (e.button === 2) p?.release('zip')
})
document.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (e.code === 'KeyQ' && page === 'playing' && p.web?.kind === 'sling') {
    const charged = p.web.charge > 0.3
    launchSling(p)
    if (!run && charged) combo.add('Slingshot')
    playSound('launch')
  }
})
document.addEventListener('keydown', (e) => {
  const key = e.code
  if (e.repeat) return
  if (
    key === 'KeyT' &&
    !e.metaKey &&
    !e.ctrlKey &&
    run &&
    (active() || page === 'result' || page === 'pause')
  ) {
    e.preventDefault()
    return start(run.course, true)
  }
  if (key === 'KeyF') full()
  if (page === 'map' && (key === 'Escape' || key === 'KeyM')) return closeMap()
  if (key === 'KeyM' && !run && (page === 'playing' || page === 'pause')) return change('map')
  if (key === 'Escape') {
    if (active()) pause()
    else if (page === 'pause') resume()
    else if (page === 'result') change('home')
    else if (page !== 'home') change(back)
    return
  }
  if (!active()) return
  keys.add(key)
  if (key === 'KeyC') {
    rig.first = !rig.first
    coach(7)
  }
  if (page === 'countdown') return
  if (key === 'KeyQ') {
    const error = beginSling(p, aim)
    if (error) notify(error, 1, true)
    playSound(error ? 'error' : 'draw')
  }
  if (key === 'KeyR') {
    if (survival() && run.spawn.position.y <= run.water)
      return notify('Checkpoint flooded · T to restart', 1, true)
    reset()
    notify(run ? 'Checkpoint reset' : district.name, 0.75)
  }
  if (key === 'KeyE') {
    const approaching = ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((k) => keys.has(k))
    if (p.wall || p.web || !approaching || p.n.y !== 1) notify(p.toggle())
  }
  const kicking = !!p.wall
  if (key === 'Space' && p.jump()) {
    if (!run && kicking) combo.add('Wall kick')
    playSound('jump')
    coach(1)
  }
})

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
  const x = down('KeyD') - down('KeyA')
  if (keys.size) {
    const turn = 8 / options.sensitivity
    rig.turn(turn * (down('ArrowRight') - down('ArrowLeft')), turn * (down('ArrowDown') - down('ArrowUp')))
  }
  const y = down('KeyW') - down('KeyS')
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
  if (sprint && (x || y)) coach(0)
  if (sprint && keys.has('Space') && (x || y)) coach(2)
  const dive = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyX')
  const ready = p.web?.perfect
  const action = p.step(STEP, { x, y, sprint, dive, jump: keys.has('Space'), attach: keys.has('KeyE') })
  if (p.web?.perfect && !ready) playSound('ready')
  if (action === 'kick') playSound('jump')
  if (action === 'jump' || action === 'vault') playSound('bound')
  if (p.outside && !survival()) {
    const water = p.p.y < 0
    reset()
    notify(water ? 'Back on dry land' : 'City edge · Returned to safety')
  }
  if (!run) {
    combo.step(STEP, p, action)
    const catches = stage.moths.step(STEP, p.p)
    for (let i = 0; i < catches; i++) combo.add('Moth caught')
    if (catches) playSound('moth')
  } else if (survival() && stage.tideMoth.step(STEP, p.p) && !run.caughtAt) {
    run.caughtAt = run.time
    playSound('moth')
    notify('Gold moth · Flood paused for 2s')
  }
  if (p.arrived && !precision() && rig.pitch > 0.36) rig.settlePitch = 0.12
  const event = run?.step(STEP, p.p, p.arrived, p.outside)
  if (run) run.ghost.record(run.time, p)
  if (event) {
    playSound(event)
    if (run.finished) {
      if (!run.failed) {
        if (run.time === run.best) run.ghost.save()
        const previous = availableLooks()
        options.raced = true
        if (survival()) options.escaped = true
        run.unlocked = availableLooks()
          .filter((l) => !previous.includes(l))
          .map((l) => l.name)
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
    const delta = run.ghost.checkpoint()
    let detail = ' cleared'
    if (options.ghost && delta !== null)
      detail =
        delta === 0
          ? ' · Level with ghost'
          : ' · ' + Math.abs(delta).toFixed(2) + 's ' + (delta < 0 ? 'ahead' : 'behind')
    notify('Gate ' + run.index + detail, 0.8)
  } else if (precision() && p.arrived) notify('Missed target · R to retry', 1, true)
}

function refreshAim() {
  aim = aimWeb(stage.boxes, rig.camera.position, rig.look, p.p)
}
function draw(dt) {
  refreshAim()
  wind(options.sound ? (p.diving ? p.v.length() : p.pace) : 0)
  hud(dt, rig, aim, run, remaining, locked, fallback, combo)
  stage.draw(p, rig, run, dt)
}
function advance(seconds) {
  if (!active()) return
  acc += seconds
  while (acc + 1e-9 >= STEP && active()) {
    step()
    rig.update(STEP)
    acc -= STEP
  }
  if (active()) draw(seconds)
  else acc = 0
}
function frame(now) {
  const delta = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (!manual) advance(delta)
  requestAnimationFrame(frame)
}
const manual = new URLSearchParams(location.search).has('manual')
requestAnimationFrame(frame)
window.advanceTime = (ms) => {
  advance(ms / 1000)
  last = performance.now()
}
const coords = (v) => v?.toArray().map((n) => +n.toFixed(3))
window.render_game_to_text = () =>
  JSON.stringify({
    ready: !!rig,
    page,
    look: options.look,
    unlocked: availableLooks().map((l) => l.id),
    locked,
    fullscreen: !!document.fullscreenElement,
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
      anchor: coords(p.web?.point),
      anchors: p.web?.anchors?.map(coords),
      charge: p.web?.charge,
      perfect: !!p.web?.perfect,
      diving: p.diving,
    },
    camera: rig && {
      first: rig.first,
      position: coords(rig.camera.position),
      look: coords(rig.look),
      pitch: rig.pitch,
    },
    aim: aim?.error ?? coords(aim?.point),
    countdown: remaining,
    combo:
      !run && p
        ? {
            label: combo.label,
            score: combo.score,
            multiplier: combo.multiplier,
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
      ghost: options.ghost && run.ghost.available,
      ghostPosition: options.ghost ? coords(run.ghost.at(run.time)?.p) : null,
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
