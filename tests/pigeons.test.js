import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene, Vector3 } from 'three'
import { cast, contains } from '../src/collision.js'
import { destinations, outerDistricts } from '../src/map.js'
import { rooftopPigeons } from '../src/pigeons.js'
import { cityLayout } from '../src/world.js'

function flock() {
  const scene = new Scene()
  const update = rooftopPigeons(scene)
  assert.equal(scene.children.length, 1)
  const mesh = scene.children[0]
  function position(i) {
    const mat = new Matrix4()
    mesh.getMatrixAt(i, mat)
    return new Vector3().setFromMatrixPosition(mat)
  }
  return { update, mesh, position }
}

test('pigeons anticipate a fast arrival, circle while the ledge is busy, then return', () => {
  const { update, position } = flock()
  const player = new Vector3(5.16, 18.3, 6.9)
  const step = (distance) => {
    player.x = 5.16 + distance
    update(1 / 60, player)
  }
  step(24)
  const perched = position(1)
  // Approach at 60 m/s. The birds should already be in motion 8 m out.
  for (let d = 23; d >= 8; d--) step(d)
  assert.ok(position(1).y > perched.y + 0.5)
  for (let i = 0; i < 150; i++) step(i % 2 ? 5.9 : 5.1)
  assert.ok(position(1).y > perched.y + 4)
  assert.ok(position(1).distanceTo(position(15)) > 4)
  for (let i = 0; i < 200; i++) step(15)
  assert.ok(position(1).distanceTo(perched) < 1e-5)
})

test('one flock batch covers all districts, with solid perches and clear takeoff paths', () => {
  const { update, mesh, position } = flock()
  const { boxes } = cityLayout()
  const down = new Vector3(0, -1, 0)
  const empty = new Vector3(0, 290, 0)
  for (const { name, pose } of [...destinations, ...outerDistricts]) {
    update(1, empty)
    assert.ok(!mesh.visible && mesh.count === 0)
    update(0, pose.position)
    assert.ok(mesh.visible && mesh.count >= 28 && mesh.count < mesh.instanceMatrix.count, name)
    assert.equal(mesh.instanceMatrix.updateRanges[0].count, mesh.count * 16)
    const perches = []
    for (let i = 0; i < mesh.count; i += 14) {
      const home = position(i)
      assert.ok(cast(boxes, home, down, 0.08), name)
      perches.push(home)
    }
    for (const home of perches) {
      for (let step = 0; step < 100; step++) {
        update(1 / 60, home)
        for (let i = 1; i < mesh.count; i += 14) assert.ok(!contains(boxes, position(i)), name)
      }
    }
  }
})
