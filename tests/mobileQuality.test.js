import test from 'node:test'
import assert from 'node:assert/strict'
import { CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene, Texture } from 'three'
import { compactCityArt, renderRatio } from '../src/quality.js'

test('dense phones can lower their render scale in either orientation', () => {
  const scales = [1, 0.85, 0.72]
  const ratios = scales.map((scale) => renderRatio(390, 844, 3, scale, true))
  assert.deepEqual(
    ratios,
    scales.map((scale) => renderRatio(844, 390, 3, scale, true)),
  )
  assert.equal(ratios[0], 1.5)
  assert.ok(ratios[0] > ratios[1] && ratios[1] > ratios[2])
  assert.equal(renderRatio(320, 568, 1, 0.72, true), 1)
  assert.equal(renderRatio(1280, 800, 2, 1, true), Math.sqrt(800000 / (1280 * 800)))
})

test('desktop display density and limits are unchanged', () => {
  assert.equal(renderRatio(1280, 720, 2, 1, false), 1.6)
  assert.equal(renderRatio(800, 600, 1, 0.72, false), 1)
  assert.equal(renderRatio(3840, 2160, 2, 1, false), Math.sqrt(2400000 / (3840 * 2160)))
})

test('city art is compacted once per large wall or roof, leaving signs and relief intact', (t) => {
  const drawn = []
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ drawImage: (...args) => drawn.push(args) }) }),
  }
  const scene = new Scene()
  const image = { width: 768, height: 1536 }
  const wall = new CanvasTexture(image)
  const sign = new CanvasTexture(image)
  const relief = new Texture(image)
  const tile = new CanvasTexture({ width: 384, height: 768 })
  for (const map of [wall, wall.clone(), tile]) {
    scene.add(new Mesh(undefined, new MeshStandardMaterial({ map, normalMap: relief })))
  }
  scene.add(new Mesh(undefined, new MeshBasicMaterial({ map: sign })))
  compactCityArt(scene)
  assert.deepEqual(drawn, [[image, 0, 0, 384, 768]])
  assert.equal(wall.image.width, 384)
  assert.equal(wall.image.height, 768)
  assert.equal(relief.image, image)
  assert.equal(sign.image, image)
  assert.equal(tile.image.width, 384)
})
