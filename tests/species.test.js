import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createLooks } from '../src/looks.js'

const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')

test('species change the silhouette without changing joints, silk origin or draw count', () => {
  const model = scene.clone()
  const apply = createLooks(model)
  const abdomen = model.getObjectByName('Abdomen')
  const leg = model.getObjectByName('Hip_L0')
  const pivots = (root) =>
    root
      .getObjectsByProperty('isObject3D', true)
      .map((object) => [object.name, ...object.position, ...object.quaternion, ...object.scale])
  const original = pivots(model)
  const width = (mesh) => {
    mesh.geometry.computeBoundingBox()
    const { min, max } = mesh.geometry.boundingBox
    return max.x - min.x
  }
  const base = width(abdomen)
  const legWidth = width(leg)
  apply('orb')
  const orb = width(abdomen)
  apply('peacock')
  const peacock = width(abdomen)
  apply('tarantula')
  assert.ok(orb > peacock && peacock > width(abdomen) && width(abdomen) > base)
  assert.ok(width(leg) > legWidth)
  assert.deepEqual(pivots(model), original)
  assert.equal(width(scene.getObjectByName('Hip_L0')), legWidth)
})

test('a preview can cycle every species without repainting the player or a ghost', () => {
  const model = scene.clone()
  const apply = createLooks(model)
  const saved = new Map()
  for (const id of ['orb', 'peacock', 'tarantula', 'frost', 'gold']) {
    apply(id)
    const parts = model.getObjectsByProperty('isMesh', true).map((m) => m.geometry)
    saved.set(id, parts)
    for (const g of parts) {
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      assert.ok(g.attributes.color.array.every(Number.isFinite))
    }
  }
  for (const [id, parts] of saved) {
    apply(id)
    model.getObjectsByProperty('isMesh', true).forEach((m, i) => assert.equal(m.geometry, parts[i]))
  }
  assert.equal(model.getObjectByName('Abdomen').geometry, scene.getObjectByName('Abdomen').geometry)
})
