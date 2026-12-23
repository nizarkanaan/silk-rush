import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, PerspectiveCamera } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { kitVisibility } from '../src/visibility.js'
import { packFinish } from '../src/environment.js'
import { resolutionBudget } from '../src/quality.js'

test('exported kits keep independent metal and glass response through batching', async () => {
  for (const name of ['city', 'harbor', 'rides', 'crowns']) {
    const file = await readFile(new URL('../public/models/' + name + '.glb', import.meta.url))
    const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
    let metal = false,
      pane = false
    scene.traverse((part) => {
      if (!part.isMesh) return
      const m = part.material,
        g = part.geometry
      packFinish(g, m)
      const attr = g.getAttribute('finish')
      assert.equal(attr.count, g.attributes.position.count)
      assert.ok(Math.abs(attr.getX(0) - m.roughness) < 0.002)
      assert.ok(Math.abs(attr.getY(0) - m.metalness) < 0.002)
      if (m.name.toLowerCase() === 'glass') pane = attr.getX(0) < 0.18
      if (attr.getY(0) > 0.5) metal = true
    })
    assert.ok(pane && metal, name)
  }
})

test('compact visible instances without losing full shadow bake or bay reflection', () => {
  const batch = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 50)
  const transform = new Matrix4()
  for (let i = 0; i < 50; i++)
    batch.setMatrixAt(i, transform.makeTranslation(0, i === 49 ? 8 : 0, i === 49 ? -12 : 10))
  const update = kitVisibility([batch])
  const camera = new PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, -10, -12)
  camera.updateMatrixWorld()
  update(camera, false)
  assert.equal(batch.count, 0)
  update(camera, true)
  assert.equal(batch.count, 1)
  batch.getMatrixAt(0, transform)
  assert.equal(transform.elements[13], 8)
  camera.lookAt(0, 0, 12)
  camera.updateMatrixWorld()
  update(camera, false)
  assert.equal(batch.count, 49)
  update(null, true)
  assert.equal(batch.count, 50)
  batch.getMatrixAt(0, transform)
  assert.equal(transform.elements[13], 0)
})

test('adaptive resolution ignores hitches, steps down for sustained load, and recovers slowly', () => {
  const scale = resolutionBudget()
  const run = (frames, dt) => Array.from({ length: frames }, () => scale(dt)).filter(Boolean)
  assert.deepEqual(run(350, 1 / 60), [])
  assert.deepEqual(run(15, 0.5), [])
  assert.deepEqual(run(15, 1 / 30), [])
  assert.deepEqual(run(200, 1 / 30), [0.85, 0.72])
  assert.deepEqual(run(300, 1 / 60), [])
  assert.deepEqual(run(1800, 1 / 60), [0.85, 1])
})
