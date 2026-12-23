import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene, Vector3 } from 'three'
import { cityLayout } from '../src/world.js'
import { architectureArt } from '../src/architectureArt.js'
import { RADIUS } from '../src/collision.js'
import { destinations, outerDistricts } from '../src/map.js'

const { buildings } = cityLayout()

test('facade relief and planted roof edges leave room for the spider on each wall and roof', () => {
  const m = new Matrix4(),
    v = new Vector3()
  const districts = new Set()
  for (const block of buildings) {
    const scene = new Scene()
    architectureArt(scene, { buildings: [block] })
    const { x, z, w, h, d } = block
    let peak = 0
    for (const mesh of scene.children) {
      districts.add(block.district)
      const vertices = mesh.geometry.attributes.position
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m)
        for (let j = 0; j < vertices.count; j++) {
          v.fromBufferAttribute(vertices, j).applyMatrix4(m)
          peak = Math.max(peak, Math.abs(v.x - x) - w / 2, Math.abs(v.z - z) - d / 2, v.y - h, -v.y)
        }
      }
    }
    assert.ok(peak < RADIUS, `Relief ${peak} on ${x},${z}`)
  }
  assert.equal(districts.size, 9)
})

test('only nearby architecture batches remain active and lower graphics shortens their reach', () => {
  const scene = new Scene()
  const update = architectureArt(scene, { buildings })
  const active = () => scene.children.filter((m) => m.visible)
  for (const { pose } of destinations.concat(outerDistricts)) {
    update(pose.position)
    const normal = active()
    assert.ok(normal.length > 0 && normal.length < scene.children.length / 4)
    update(pose.position, false)
    assert.ok(active().every((m) => normal.includes(m)))
  }
  update(new Vector3(999, 0, 999))
  assert.equal(active().length, 0)
})
