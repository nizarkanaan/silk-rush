import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { Orbit } from '../src/camera.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'
import { carnivalScene, carnivalSpot } from '../src/carnival.js'

test('the wheel axle is two climbable zips from Carnival Pier in either view', () => {
  const { boxes } = cityLayout()
  for (const first of [false, true]) {
    const player = new Crawler(boxes)
    player.reset({
      position: new Vector3(...carnivalSpot.xyz),
      forward: new Vector3(...carnivalSpot.dir).normalize(),
      up: UP,
    })
    const camera = new Orbit(player, { sensitivity: 1 })
    camera.first = first
    camera.reset(carnivalSpot.pitch)
    const goal = new Vector3(80, 59.62, 378)
    let nearest = Infinity
    function step(ms, sprint = false) {
      for (let i = 0; i < Math.round((ms * 0.001) / STEP); i++) {
        player.step(STEP, { x: 0, y: Number(sprint), sprint })
        camera.update(STEP)
        nearest = Math.min(nearest, player.p.distanceTo(goal))
      }
    }
    function cross() {
      assert.equal(player.fire('zip', aimWeb(boxes, camera.camera.position, camera.look, player.p)), null)
      step(1200)
      assert.ok(player.grounded && !player.web)
    }
    cross()
    step(1450, true)
    camera.turn(-46, -56)
    step(300)
    cross()
    step(650, true)
    assert.ok(nearest < 1.4)
  }
})

test('the wheel and coaster animate with a fixed number of batches', () => {
  const scene = new Scene()
  const update = carnivalScene(scene)
  const cars = scene.getObjectByName('Gondolas and train')
  const before = cars.instanceMatrix.array.slice()
  update(0.8, new Vector3(...carnivalSpot.xyz))
  assert.notDeepEqual(cars.instanceMatrix.array.slice(0, 16), before.slice(0, 16))
  assert.notDeepEqual(cars.instanceMatrix.array.slice(-16), before.slice(-16))
  assert.ok(cars.instanceMatrix.array.every(Number.isFinite))
})
