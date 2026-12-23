import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { Orbit } from '../src/camera.js'
import { createLines, lines } from '../src/lines.js'
import { destinations, outerDistricts, rides } from '../src/map.js'
import { Crawler, STEP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'

// Start at the real map links, using only look, sprint, wings and swings.
function pilot(spot) {
  const scene = new Scene()
  const routes = createLines(scene)
  const player = new Crawler(cityLayout().boxes)
  player.reset(spot.pose)
  const rig = new Orbit(player, { sensitivity: 1 })
  rig.reset(spot.pitch)
  const events = []
  function look(x, z, pitch = 0) {
    const yaw = Math.atan2(x, z) - Math.atan2(player.forward.x, player.forward.z)
    rig.turn(-Math.atan2(Math.sin(yaw), Math.cos(yaw)) / 0.00245, (rig.pitch - pitch) / 0.00245)
    rig.update(0)
  }
  function go(ticks, glide = false, sprint = true) {
    for (let i = 0; i < ticks; i++) {
      player.step(STEP, { x: 0, y: 1, sprint, glide, pitch: rig.pitch })
      rig.update(STEP)
      assert.ok(!player.outside)
      const event = routes.step(STEP, player)
      if (event) events.push(event)
      routes.draw(true, player)
    }
  }
  function swing(x, y, z, ticks) {
    const p = player.p
    look(x - p.x, z - p.z, Math.atan2(y - p.y, Math.hypot(x - p.x, z - p.z)))
    const hit = aimWeb(player.boxes, rig.camera.position, rig.look, p)
    assert.equal(player.fire('swing', hit), null)
    go(ticks)
    assert.ok(player.release('swing', true))
  }
  return { look, go, swing, routes, events, player, scene }
}
const runs = {
  needle: [
    outerDistricts[0],
    ({ look, go }) => {
      look(1, 0.19, -0.8)
      go(550, true)
      look(0.09, 1, -0.24)
      go(250, true)
    },
  ],
  carnival: [
    rides.wheel,
    ({ look, go, swing }) => {
      swing(50, 87, 381, 90)
      look(0.19, 1, 0.1)
      go(250, true)
      look(-1, -0.09, 0.08)
      go(720, true)
    },
  ],
  underworld: [
    destinations[1],
    ({ look, go, swing }) => {
      look(0.56, -1, -0.32)
      go(218)
      look(-1, -0.42, -0.1)
      go(100, true)
      look(0, -1, 0.1)
      go(140, true)
      swing(-166, 11.5, 31, 44)
      look(0, -1, -0.1)
      go(135, true)
      swing(-166, 11.5, -12, 20)
      look(0, -1, -0.1)
      go(270, true)
    },
  ],
  cloud: [
    outerDistricts[1],
    ({ look, go }) => {
      look(1, -0.32, -0.24)
      go(350, true)
      look(1, 0, -0.42)
      go(460, true)
      look(0, 1, 0.07)
      go(200, true)
    },
  ],
  street: [
    destinations[0],
    ({ look, go }) => {
      go(81)
      look(-0.15, -1)
      go(110)
      look(0, -1)
      go(150)
      look(-1, 0)
      go(230)
      look(0, 1)
      go(660)
    },
  ],
}
for (const line of lines)
  test(line.name + ' is discoverable and finishable from the map', () => {
    const [spot, drive] = runs[line.id]
    const sim = pilot(spot)
    drive(sim)
    assert.deepEqual(
      sim.events.map((e) => e.type),
      ['start', 'finish'],
    )
    assert.equal(sim.events[1].line, line)
    assert.ok(sim.events[1].time > 1)
    assert.equal(sim.routes.active, null)
  })

test('A slow crawl cannot clear Street Racer', () => {
  const sim = pilot(destinations[0])
  sim.go(81)
  sim.look(-0.15, -1)
  sim.go(110)
  sim.look(0, -1)
  sim.go(350, false, false)
  assert.deepEqual(
    sim.events.map((e) => e.type),
    ['start', 'miss'],
  )
  assert.match(sim.events[1].reason, /14 m\/s/)
})

test('A paused invitation disappears during another activity, and a stalled line cannot keep restarting', () => {
  const sim = pilot(outerDistricts[1])
  const { routes, player, scene } = sim
  sim.look(1, -0.32, -0.24)
  sim.go(40, true)
  assert.equal(routes.nearby.line.id, 'cloud')
  routes.step(STEP, player, false)
  assert.equal(routes.nearby, null)
  sim.go(165, true)
  assert.equal(routes.active.line.id, 'cloud')
  routes.draw(false, player)
  assert.ok(scene.children.every((mesh) => !mesh.visible))
  // Leave the player in the entry zone, as if they stopped after a catch.
  assert.equal(routes.step(9, player).type, 'miss')
  assert.equal(routes.step(STEP, player), null)
  assert.equal(routes.active, null)
  routes.reset()
  assert.equal(routes.step(STEP, player).type, 'start')
})
