import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cityLayout } from '../src/world.js'
import { cabScale, createLife, routes } from '../src/life.js'
import { HALF_CITY } from '../src/bounds.js'
import { RANGE } from '../src/web.js'

test('cab loops stay on pavement and clear parked cars and other static geometry', () => {
  const { boxes, ground } = cityLayout()
  const low = boxes.filter(({ min, max }) => min.y < 1.35 && max.y > 0)
  const streets = ground.filter((g) => !g.dock)
  for (const route of routes) {
    assert.deepEqual(route.at(0, {}), route.at(route.length, {}))
    const pose = {}
    for (let step = 0; step < route.length; step += 0.25) {
      const { x, z, dx, dz } = route.at(step, pose)
      const w = cabScale * (0.89 * Math.abs(dz) + 2.02 * Math.abs(dx))
      const d = cabScale * (0.89 * Math.abs(dx) + 2.02 * Math.abs(dz))
      assert.ok(streets.some((g) => Math.abs(g.x - x) <= g.w / 2 && Math.abs(g.z - z) <= g.d / 2))
      for (const { min, max } of low)
        if (min.x < x + w && max.x > x - w && min.z < z + d && max.z > z - d)
          assert.fail(`Cab overlap at ${x}, ${z}`)
    }
  }
})

test('city traffic and trains move in fixed batches, rail stays offshore, steam follows graphics settings', async () => {
  const data = await readFile(new URL('../public/models/city.glb', import.meta.url))
  const kit = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  )
  const scene = new Scene()
  const layout = cityLayout()
  const solids = layout.boxes.length
  const update = createLife(scene, layout, kit.scene)
  const traffic = scene.getObjectByName('Evening traffic')
  const train = scene.getObjectByName('Estuary express')
  const steam = scene.getObjectByName('Rooftop steam')
  const p = new Vector3(0, 20, 0)
  update(0.1, p, true)
  assert.ok(traffic.visible && traffic.count < traffic.instanceMatrix.count)
  assert.ok(!train.visible && steam.visible)
  const before = traffic.instanceMatrix.array.slice(0, 16)
  update(0.55, p, false)
  assert.notDeepEqual(traffic.instanceMatrix.array.slice(0, 16), before)
  assert.ok(!steam.visible)
  for (const side of [1, -1]) {
    p.z = side * (HALF_CITY - 2)
    update(0.1, p, true)
    assert.ok(train.visible && train.count >= 4)
    const first = train.instanceMatrix.array[12]
    assert.ok(side * train.instanceMatrix.array[14] > HALF_CITY + RANGE)
    update(0.08, p, true)
    assert.notEqual(train.instanceMatrix.array[12], first)
  }
  assert.equal(layout.boxes.length, solids)
  assert.equal(scene.children.length, 5)
})
