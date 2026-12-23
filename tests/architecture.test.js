import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { crowns, districtAt } from '../src/architecture.js'
import { cast, contains, RADIUS, support } from '../src/collision.js'
import { destinations, outerDistricts } from '../src/map.js'
import { Crawler, UP } from '../src/movement.js'
import { cityLayout } from '../src/world.js'

const city = cityLayout()
test('each district has a safe spawn, varied facades and supported rooftop landmarks', async () => {
  const file = await readFile(new URL('../public/models/crowns.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
  const spots = [...destinations, ...outerDistricts]
  for (const [i, { pose, name }] of spots.entries()) {
    assert.equal(districtAt(pose.position.x, pose.position.z), i, name)
    assert.ok(!contains(city.boxes, pose.position, RADIUS) && support(city.boxes, pose.position, UP), name)
    const buildings = city.buildings.filter((b) => b.district === i)
    assert.equal(new Set(buildings.map((b) => b.variant)).size, 2)
    const [model, tiers, sites] = crowns[i]
    const root = scene.getObjectByName(model)
    const box = new Box3().setFromObject(root)
    const height = tiers.reduce((n, [, , h]) => n + h, 0)
    assert.ok(Math.abs(box.min.y) < 0.01 && Math.abs(box.max.y - height) < 0.05, model)
    assert.equal(city.crowns[model].length, sites.length)
    for (const { x, y, z } of city.crowns[model]) {
      const above = new Vector3(x, y + height + 3, z)
      const hit = cast(city.boxes, above, new Vector3(0, -1, 0), 5)
      assert.ok(hit && Math.abs(hit.distance - 3) < 1e-5, model)
    }
  }
  assert.ok(city.additions.length > 50 && city.buildings.length > 650)
})

test('expanded limits protect the island and the spatial index agrees with full sweeps', () => {
  const p = new Crawler(city.boxes)
  for (const axis of ['x', 'z'])
    for (const sign of [-1, 1]) {
      p.p[axis] = sign * 418
      assert.ok(!p.outside)
      p.p[axis] = sign * 420
      assert.ok(p.outside)
      p.p[axis] = 0
    }
  const all = city.boxes.slice()
  for (const { x, h, z } of city.buildings) {
    const origin = new Vector3(x, h + 1, z)
    const dir = new Vector3(0.1, -1, 0.23).normalize()
    assert.equal(cast(city.boxes, origin, dir, 5, RADIUS)?.box, cast(all, origin, dir, 5, RADIUS)?.box)
  }
})
