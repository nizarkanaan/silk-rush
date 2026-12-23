import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGamepad } from '../src/gamepad.js'

function setup(t) {
  const events = []
  const pad = {
    index: 1,
    mapping: 'standard',
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  }
  const pads = [null, pad]
  const items = ['start', 'settings'].map((id) => ({
    getClientRects: () => [1],
    closest: () => null,
    focus() {
      document.activeElement = this
    },
    click: () => events.push(id),
  }))
  globalThis.document = {
    hasFocus: () => true,
    documentElement: { classList: { add() {}, remove() {} } },
    addEventListener() {},
    getElementById: () => ({
      querySelectorAll: () => items,
      querySelector: (selector) => ({ click: () => events.push(selector) }),
    }),
  }
  navigator.getGamepads = () => pads
  t.after(() => {
    delete navigator.getGamepads
    delete globalThis.document
  })
  const action =
    (name) =>
    (...args) =>
      events.push([name, ...args])
  const state = createGamepad({
    down: action('down'),
    up: action('up'),
    look: action('look'),
    shoot: action('shoot'),
    release: action('release'),
  })
  const button = (i, value = 1) => {
    pad.buttons[i] = { value, pressed: value >= 0.5 }
  }
  return { events, state, pad, button, items }
}

test('sticks wait for a button, ignore drift, normalize diagonal sprint and turn per second', (t) => {
  const { pad, state, events, button } = setup(t)
  pad.axes = [1, -1, 1, 0]
  state.poll(1 / 60, true)
  assert.equal(state.connected, false)
  assert.deepEqual(events, [])
  button(3)
  state.poll(1 / 60, true)
  assert.ok(Math.abs(Math.hypot(state.x, state.y) - 1) < 1e-6 && state.y > 0)
  assert.equal(state.sprint, true)
  state.poll(1 / 30, true)
  assert.deepEqual(events, [
    ['look', 23, 0],
    ['down', 'KeyC'],
    ['look', 46, 0],
  ])
  pad.axes = [0.1, 0.08, -0.1, 0.1]
  state.poll(1 / 60, true)
  assert.equal(Math.hypot(state.x, state.y), 0)
  assert.equal(state.sprint, false)
  assert.equal(events.length, 3)
})

test('triggers fire once, tolerate pressure jitter, and release with timing only during play', (t) => {
  const { state, events, button, pad } = setup(t)
  button(7)
  state.poll(1 / 60, true)
  button(7, 0.31)
  state.poll(1 / 60, true)
  button(7, 0)
  button(6)
  button(4)
  state.poll(1 / 60, true)
  pad.connected = false
  state.poll(1 / 60, true)
  assert.equal(state.connected, false)
  assert.deepEqual(events, [
    ['shoot', 'swing'],
    ['release', 'swing', true],
    ['down', 'KeyQ'],
    ['shoot', 'zip'],
    ['up', 'KeyQ', true],
    ['release', 'zip', false],
  ])
})

test('menu navigation is opt-in, selecting with A never jumps, and pause cancels held actions', (t) => {
  const { state, events, button, items } = setup(t)
  state.poll(1 / 60, false)
  assert.equal(document.activeElement, undefined)
  button(13)
  state.poll(1 / 60, false)
  assert.equal(document.activeElement, items[0])
  button(13, 0)
  button(0)
  state.poll(1 / 60, false)
  state.poll(1 / 60, true)
  button(0, 0)
  state.poll(1 / 60, true)
  button(0)
  state.poll(1 / 60, true)
  state.poll(1 / 60, false)
  button(8)
  state.poll(1 / 60, false)
  assert.deepEqual(events, ['start', ['down', 'Space'], ['up', 'Space', true], '[data-action=close-map]'])
})

test('switching tabs cancels held controls and a held button never clicks on return', (t) => {
  const { state, events, button, pad } = setup(t)
  button(5)
  pad.axes[0] = 1
  state.poll(1 / 60, true)
  document.hidden = true
  state.poll(1 / 60, true)
  assert.equal(state.x, 0)
  button(0)
  document.hidden = false
  state.poll(1 / 60, false)
  assert.deepEqual(events, [
    ['down', 'KeyV'],
    ['up', 'KeyV', true],
  ])
})
