import { icon } from './icons.js'

// A captured pointer keeps its job until that finger lifts. This lets a player
// steer, swing and drag the camera at the same time without hitting other pads.
export function stickVector(dx, dy, radius) {
  const length = Math.hypot(dx, dy)
  const distance = Math.min(1, length / radius)
  const scale = Math.min(1, radius / (length || 1))
  const axis = (n) => (distance < 0.16 || Math.abs(n) < 0.075 * length ? 0 : n / (length || 1))
  return { x: axis(dx), y: axis(-dy), sprint: distance >= 0.74, left: dx * scale, top: dy * scale }
}

const symbols = {
  map: '<path d="m2 5 6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8-14v17"/>',
  view: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="4"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  Swing:
    '<path d="M21 3q-2 19-12 16-6-2-5-10m0 0-2 4m2-4 3 3M10 19 21 3m-4 0h5v5"/><circle cx="10" cy="19" r="2" fill="currentColor"/>',
  Zip: '<path d="m10 4 11-1-1 11m1-11L8 16m-4 4 1-1M3 14l3-3m4 10 3-3"/>',
  Jump: '<path d="M12 17V4M5 11l7-7 7 7M4 20h16" stroke-width="2.7"/>',
  Climb: '<path d="m4 18 6-6 6 6M4 10l6-6 6 6m5-13v26"/>',
  Trick: '<path d="M6 5a9 9 0 1 0 6-2H8m3-2L8 3l3 4M7 13l4-1 2-4 1 4 4 1-4 1-2 4-1-4z"/>',
  Dive: '<path d="M12 3v17m-7-7 7 7 7-7M5 3v4m14-4v4"/>',
  Sling: '<path d="M3 3v4l7 7v7h4v-7l7-7V3M3 4l9 4 9-4M12 8v5"/>',
}
function pad(name, label) {
  const glyph =
    name === 'Wings'
      ? icon('wings')
      : `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${symbols[name]}</svg>`
  return `<button type="button" data-pad="${name}" aria-label="${label || name}">${glyph}${label ? '' : '<span>' + name + '</span>'}</button>`
}
const keyFor = {
  Climb: 'KeyE',
  Jump: 'Space',
  Dive: 'KeyX',
  Trick: 'KeyG',
  Sling: 'KeyQ',
  map: 'KeyM',
  pause: 'Escape',
  view: 'KeyC',
}

export function createTouch(input) {
  const root = document.createElement('div')
  root.id = 'pad'
  root.hidden = true
  root.innerHTML = `<div class="pad-tools">${pad('map', 'Map')}${pad('view', 'Switch view')}${pad('pause', 'Pause')}</div>
    <div id="stick" data-pad="Move" aria-label="Movement stick"><i></i></div>
    ${['Sling', 'Trick', 'Climb', 'Dive', 'Jump', 'Swing', 'Zip', 'Wings'].map((name) => pad(name)).join('')}`
  document.body.append(root)
  const stick = root.querySelector('#stick')
  const knob = stick.querySelector('i')
  const wingsButton = root.querySelector('[data-pad=Wings]')
  const pointers = new Map()
  const control = {
    x: 0,
    y: 0,
    sprint: false,
    wings: false,
    pending: null,
    show,
    clear,
    fold: () => wings(false),
  }

  function wings(state) {
    control.wings = state
    wingsButton.setAttribute('aria-pressed', String(state))
  }
  wings(false)
  function steer(dx = 0, dy = 0, radius = 1) {
    const { x, y, sprint, left, top } = stickVector(dx, dy, radius)
    Object.assign(control, { x, y, sprint })
    knob.style.transform = `translate(${left}px,${top}px)`
    stick.classList.toggle('sprinting', sprint)
  }
  function finish(id, cancelled) {
    const pointer = pointers.get(id)
    if (!pointer) return
    pointers.delete(id)
    if (control.pending === pointer) control.pending = null
    const { action, target } = pointer
    target?.classList.remove('pressed')
    if (action === 'Move') steer()
    else if (action === 'Swing' || action === 'Zip') input.release(action.toLowerCase(), !cancelled)
    else if (action === 'map' || action === 'pause') {
      if (!cancelled) input.down(keyFor[action])
    } else if (keyFor[action]) input.up(keyFor[action], cancelled)
    if (root.hasPointerCapture(id)) root.releasePointerCapture(id)
  }
  function clear() {
    for (const id of pointers.keys()) finish(id, true)
  }
  function show(active, type) {
    if (!active) clear()
    root.hidden = !active
    root.dataset.mode = type || 'free'
  }
  // A menu may open under the finger before touchend. Don't let WebKit
  // synthesize a second click on the newly revealed control.
  root.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  root.addEventListener('pointerdown', (e) => {
    if (root.hidden || e.button !== 0) return
    e.preventDefault()
    const target = e.target.closest('[data-pad]')
    const action = target?.dataset.pad
    for (const held of pointers.values()) if (held.action === action) return
    const pointer = { action, target, x: e.clientX, y: e.clientY }
    pointers.set(e.pointerId, pointer)
    root.setPointerCapture(e.pointerId)
    target?.classList.add('pressed')
    if (action === 'Move') {
      const box = stick.getBoundingClientRect()
      pointer.x = box.left + box.width / 2
      pointer.y = box.top + box.height / 2
      pointer.radius = box.width * 0.36
      steer(e.clientX - pointer.x, e.clientY - pointer.y, pointer.radius)
    } else if (action === 'Swing' || action === 'Zip') {
      // If the first shot missed, let this thumb drag onto an anchor once.
      control.pending = null
      const shot = input.shoot(action.toLowerCase())
      if (shot) wings(false)
      else if (shot === false) control.pending = pointer
    } else if (action === 'Wings') {
      wings(!control.wings)
    } else if (keyFor[action] && action !== 'pause' && action !== 'map') input.down(keyFor[action])
  })
  root.addEventListener('pointermove', (e) => {
    const pointer = pointers.get(e.pointerId)
    if (!pointer) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (pointer.action === 'Move') return steer(dx, dy, pointer.radius)
    if (['map', 'view', 'pause'].includes(pointer.action)) return
    pointer.x = e.clientX
    pointer.y = e.clientY
    // CSS pixels, independent of the render resolution. A short thumb sweep
    // turns a corner. Ignore the initial wobble when holding a button.
    if (pointer.action && !pointer.drag) {
      pointer.distance = (pointer.distance || 0) + Math.hypot(dx, dy)
      if (pointer.distance < 6) return
      pointer.drag = true
    }
    input.look(dx * 3.1, dy * 2.6)
  })
  root.addEventListener('pointerup', (e) => finish(e.pointerId, false))
  root.addEventListener('pointercancel', (e) => finish(e.pointerId, true))
  root.addEventListener('lostpointercapture', (e) => finish(e.pointerId, true))
  window.addEventListener('orientationchange', clear)
  return control
}
