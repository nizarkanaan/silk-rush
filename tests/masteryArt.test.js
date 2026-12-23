import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createLooks } from '../src/looks.js'
import { createWings } from '../src/wings.js'
import { createWake } from '../src/wake.js'

const bytes = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene: original } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')

test('mastery and weekly shells fit the existing rig and share its draw count', () => {
  const model = original.clone()
  const change = createLooks(model)
  const meshes = model.getObjectsByProperty('isMesh', true)
  const abdomen = model.getObjectByName('Abdomen')
  const shapes = new Set([abdomen.geometry])
  const outlet = model.getObjectByName('SilkOrigin')
  const start = outlet.getWorldPosition(new Vector3())
  for (const look of ['widow', 'regent', 'koi', 'neon']) {
    change(look)
    shapes.add(abdomen.geometry)
    assert.equal(model.getObjectsByProperty('isMesh', true).length, meshes.length)
    assert.deepEqual(outlet.getWorldPosition(new Vector3()), start)
    for (const { array } of Object.values(abdomen.geometry.attributes))
      assert.ok(array.every(Number.isFinite))
  }
  assert.equal(shapes.size, 5)
  change('gold')
  assert.equal(abdomen.geometry, original.getObjectByName('Abdomen').geometry)
})

test('Neon Current animates just the bands, independently of the preview and equipped skin', () => {
  const model = original.clone()
  const preview = original.clone()
  const equip = createLooks(model)
  equip('neon')
  createLooks(preview)('neon')
  const colors = model.getObjectByName('Abdomen').geometry.attributes.color
  const initial = colors.array.slice()
  const positions = model.getObjectByName('Abdomen').geometry.attributes.position
  equip.update(0.1)
  assert.notDeepEqual(colors.array, initial)
  assert.equal(colors.updateRanges.length, 1)
  const { start, count } = colors.updateRanges[0]
  assert.ok(start > 0 && start + count === colors.array.length)
  assert.deepEqual(colors.array.subarray(0, start), initial.subarray(0, start))
  assert.equal(positions.version, 0)
  assert.deepEqual(preview.getObjectByName('Abdomen').geometry.attributes.color.array, initial)
  const paused = colors.version
  equip('regent')
  equip.update(0.1)
  assert.equal(colors.version, paused)
})

test('new wings and trails retain the same moving mesh buffers and distinct shader styles', () => {
  const model = original.clone()
  const scene = new Scene()
  scene.add(model)
  const spread = createWings(scene, model),
    draw = createWake(scene, model)
  const wings = scene.getObjectByName('Silk wings')
  const wake = scene.getObjectByName('Silk wake')
  const positions = wings.geometry.attributes.position
  const rig = {
    options: { effects: true },
    camera: { position: new Vector3(0, 1, 3) },
    showBody: true,
    preview: true,
  }
  const player = { gliding: true, p: model.position, v: new Vector3(0, 0, -22) }
  const shapes = new Set()
  for (const [wing, trail, style] of [
    ['silk', 'silk', 0],
    ['luna', 'pulse', 5],
    ['owl', 'ripple', 6],
  ]) {
    Object.assign(rig.options, { wing, trail })
    for (let i = 0; i < 40; i++) {
      spread(player, rig, 1 / 60)
      draw(player, rig, 1 / 60)
    }
    assert.ok(wings.visible && wake.visible)
    assert.equal(wings.geometry.attributes.position, positions)
    assert.equal(wings.material.uniforms.wing.value, style)
    assert.equal(wake.material.uniforms.trail.value, style)
    assert.ok(positions.array.every(Number.isFinite))
    const edge = []
    for (let i = 0; i < positions.count; i++)
      if (wings.geometry.attributes.uv.getX(i) === 1)
        edge.push(positions.getX(i).toFixed(2), positions.getZ(i).toFixed(2))
    shapes.add(edge.join())
  }
  assert.equal(shapes.size, 3)
})
