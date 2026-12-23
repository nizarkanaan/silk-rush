import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { Orbit } from '../src/camera.js'
import { cast } from '../src/collision.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'
import { emberScene, emberSpot } from '../src/ember.js'

test('default zip and sprint reach the amber arch rescue in both views', () => {
  const { boxes } = cityLayout()
  for (const first of [false, true]) {
    const player = new Crawler(boxes)
    player.reset({
      position: new Vector3(...emberSpot.xyz),
      forward: new Vector3(...emberSpot.dir).normalize(),
      up: UP,
    })
    const camera = new Orbit(player, { sensitivity: 1 })
    camera.first = first
    camera.reset(emberSpot.pitch)
    assert.equal(player.fire('zip', aimWeb(boxes, camera.camera.position, camera.look, player.p)), null)
    for (let i = 0; i < 232; i++) {
      const sprint = i >= 144
      player.step(STEP, { x: 0, y: Number(sprint), sprint })
      camera.update(STEP)
    }
    assert.ok(player.grounded && !player.web && player.n.equals(UP))
    assert.ok(player.p.distanceTo(new Vector3(-315, 74.62, 45)) < 1.4)
  }
})

test('the canal has an unobstructed flight lane with a web target above every gate', () => {
  const { boxes } = cityLayout()
  for (const x of [-320, -315, -310]) {
    assert.equal(cast(boxes, new Vector3(x, 14, -209), new Vector3(0, 0, 1), 418, 0.3), null)
  }
  for (const z of [-165, -105, -45, 45, 105, 165]) {
    assert.ok(cast(boxes, new Vector3(-315, 14, z), UP, 100))
  }
})

test('chimney steam drifts in one batch', () => {
  const scene = new Scene()
  const update = emberScene(scene)
  const steam = scene.getObjectByName('Chimney steam')
  const before = steam.instanceMatrix.array.slice()
  update(0.75, new Vector3(...emberSpot.xyz))
  assert.notDeepEqual(steam.instanceMatrix.array, before)
  assert.ok(steam.instanceMatrix.array.every(Number.isFinite))
})
