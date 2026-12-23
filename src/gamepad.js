// Browser standard layout. Held actions share the keyboard and web handlers.
const actions = [
  'Space',
  'KeyX',
  'KeyE',
  'KeyC',
  'KeyQ',
  'KeyV',
  'zip',
  'swing',
  'KeyM',
  'Escape',
  null,
  'KeyG',
  'KeyR',
  'KeyT',
]
const standard = (pad) => pad?.mapping === 'standard' && pad.connected !== false
const inUse = (pad) => standard(pad) && pad.buttons.some((b) => b.pressed)

// Remap the whole stick outside a circular deadzone, including diagonals.
function gain(length, curve = 1) {
  return length <= 0.18 ? 0 : Math.min(1, (length - 0.18) / 0.82) ** curve / length
}

function menu(button) {
  const screen = document.getElementById('screen')
  if (button === 1 || button === 8 || button === 9) {
    const selector =
      button === 8
        ? '[data-action=close-map]'
        : button === 9
          ? '[data-action=resume]'
          : '[data-action=back],[data-action=close-map],[data-action=resume],[data-action=home]'
    screen.querySelector(selector)?.click()
    return
  }
  if (button !== 0 && button < 12) return
  const items = [...screen.querySelectorAll('button:enabled, input:enabled')].filter(
    (el) => el.getClientRects().length && !el.closest('.chart'),
  )
  if (!items.length) return
  const i = items.indexOf(document.activeElement)
  if (button === 0) return (items[i] || items[0]).click()
  const step = button === 12 || button === 14 ? -1 : 1
  if (button >= 14 && items[i]?.type === 'range') {
    items[i].stepUp(step)
    items[i].dispatchEvent(new Event('input', { bubbles: true }))
  } else {
    const next = i < 0 ? (step > 0 ? 0 : items.length - 1) : (i + step + items.length) % items.length
    items[next].focus()
  }
}

export function createGamepad(input) {
  const state = { x: 0, y: 0, sprint: false, connected: false, poll }
  let index = -1,
    previous = 0,
    held = 0
  let allowed = !!navigator.getGamepads
  const classes = document.documentElement.classList
  const pointer = () => classes.remove('gamepad')
  document.addEventListener('pointerdown', pointer)
  document.addEventListener('keydown', pointer)

  function poll(dt, active) {
    if (!allowed) return
    const focused = !document.hidden && document.hasFocus()
    let pads
    try {
      if (focused) pads = navigator.getGamepads()
    } catch {
      // Some embedded pages disallow the Gamepad API.
      allowed = false
    }
    // Wait for a button before accepting stick input. Don't assume slot 0.
    const candidate = index < 0 ? pads?.find(inUse) : pads?.[index]
    const pad = standard(candidate) ? candidate : null
    if (!pad && index < 0) {
      previous = focused ? 0 : 0xffff
      return
    }
    state.connected = !!pad
    index = pad?.index ?? -1
    state.x = state.y = 0
    state.sprint = false
    let buttons = 0
    if (pad) {
      for (let i = 0; i < 16; i++) {
        const bit = 1 << i
        const b = pad.buttons[i]
        if (b?.pressed || ((i === 6 || i === 7) && b?.value > (previous & bit ? 0.24 : 0.4))) buttons |= bit
      }
    } else pointer()
    const pressed = buttons & ~previous
    previous = focused ? buttons : 0xffff
    if (pressed) classes.add('gamepad')
    // Only release actions started during play. Menu A must never jump.
    for (let i = 0; i < actions.length; i++) {
      const bit = 1 << i
      if (!(held & bit) || (active && buttons & bit)) continue
      held &= ~bit
      if (i === 6 || i === 7) input.release(actions[i], !!pad && active)
      else input.up(actions[i], !pad || !active)
    }
    if (!pad) return
    if (!active) {
      if (pressed) menu(31 - Math.clz32(pressed))
      return
    }
    const [x, y, rx, ry] = pad.axes
    const tilt = Math.hypot(x, y)
    const move = gain(tilt)
    if (move) {
      state.x = x * move
      state.y = -y * move
    }
    state.sprint = tilt >= 0.78
    const look = gain(Math.hypot(rx, ry), 1.65) * dt
    if (look) input.look(rx * look * 1380, ry * look * 1020)
    for (let i = 0; i < actions.length; i++) {
      const bit = 1 << i
      if (!(pressed & bit) || !actions[i]) continue
      if (i === 6 || i === 7) {
        if (!input.shoot(actions[i])) continue
      } else input.down(actions[i])
      held |= bit
    }
  }
  return state
}
