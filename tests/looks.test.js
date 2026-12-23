import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Color } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createLooks, lookBadge, looks } from '../src/looks.js'

const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
const shape = (root, name) => root.getObjectByName(name).geometry

test('each badge matches the fur and markings on the Blender spider', () => {
  const root = scene.clone()
  const apply = createLooks(root)
  const sample = new Color()
  for (const look of looks) {
    apply(look.id)
    const badge = lookBadge(look)
    for (const part of ['Mantle', 'Abdomen', 'Hip_L0', 'Knee_R3']) {
      const { color } = shape(root, part).attributes
      const shades = new Set()
      for (let i = 0; i < color.count; i++)
        shades.add('#' + sample.fromBufferAttribute(color, i).getHexString())
      for (const hex of look.colors) {
        assert.ok(badge.includes(hex))
        assert.ok(shades.has(hex), look.name + ' ' + part + ' missing ' + hex)
      }
    }
    for (const eye of ['Lenses', 'Catchlights']) assert.equal(shape(root, eye), shape(scene, eye))
  }
})

test('switching looks reuses geometry, preserves clones and restores the original paint', () => {
  const root = scene.clone()
  const apply = createLooks(root)
  const original = shape(scene, 'Abdomen')
  const gold = original.attributes.color.array.slice()
  apply('bloom')
  const bloom = shape(root, 'Abdomen')
  const ghost = root.clone()
  const pink = bloom.attributes.color.array.slice()
  assert.notDeepEqual(pink, gold)
  assert.equal(bloom.attributes.position, original.attributes.position)
  apply('volt')
  assert.notEqual(shape(root, 'Abdomen'), bloom)
  assert.deepEqual(shape(ghost, 'Abdomen').attributes.color.array, pink)
  apply('bloom')
  assert.equal(shape(root, 'Abdomen'), bloom)
  apply('gold')
  assert.equal(shape(root, 'Abdomen'), original)
  assert.deepEqual(original.attributes.color.array, gold)
  apply('riptide')
  apply('unknown')
  assert.equal(shape(root, 'Abdomen'), original)
})
