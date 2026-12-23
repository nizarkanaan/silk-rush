import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Scene, Vector3 as V } from 'three'
import { Orbit } from '../src/camera.js'
import { contains } from '../src/collision.js'
import { destinations } from '../src/map.js'
import { createMoths } from '../src/moths.js'
import { Crawler, HOME, STEP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'

const { boxes } = cityLayout()

test('the opening moth is catchable on foot and on both default web paths', () => {
  for (const method of ['run', 'swing', 'zip']) {
    const p = new Crawler(boxes)
    const moths = createMoths(new Scene(), boxes)
    moths.reset(p.p)
    if (method !== 'run') {
      const rig = new Orbit(p, { sensitivity: 1 })
      rig.reset(destinations[0].pitch)
      assert.equal(p.fire(method, aimWeb(boxes, rig.camera.position, rig.look, p.p)), null)
    }
    let caught = 0
    for (let i = 0; i < 48; i++) {
      p.step(STEP, { x: 0, y: method === 'run' ? 1 : 0, sprint: method === 'run' })
      caught += moths.step(STEP, p.p)
    }
    assert.equal(caught, 1, method)
  }
})

test('sweep catches once at speed, ignores teleports and walls, then the moth returns', () => {
  const walls = []
  const moths = createMoths(new Scene(), walls)
  const pos = moths.nearest(HOME.position).clone()
  const from = pos.clone().add(new V(-3, 0, 0))
  const to = pos.clone().add(new V(3, 0, 0))
  moths.reset(from)
  moths.reset(to)
  assert.equal(moths.step(STEP, to), 0)
  walls.push(new Box3(pos.clone().add(new V(0.35, -2, -2)), pos.clone().add(new V(0.45, 2, 2))))
  assert.equal(moths.step(STEP, pos.clone().add(new V(0.8, 0, 0))), 0)
  walls.pop()
  assert.equal(moths.step(STEP, from), 1)
  assert.equal(moths.step(STEP, to), 0)
  assert.ok(moths.nearest(pos).distanceTo(pos) > 6)
  moths.reset(HOME.position)
  for (let i = 0; i < 12 / STEP + 2; i++) moths.step(STEP, HOME.position)
  assert.ok(moths.nearest(pos).distanceTo(pos) < 6)
})

test('each district has a nearby moth and the flight paths avoid solid geometry', () => {
  const scene = new Scene()
  const moths = createMoths(scene, boxes)
  for (const { pose, name } of destinations)
    assert.ok(moths.nearest(pose.position).distanceTo(pose.position) < 25, name)
  const far = new V(0, 120, 0)
  moths.reset(far)
  const matrix = new Matrix4(),
    pos = new V()
  const [mesh] = scene.children
  for (let i = 0; i < 110; i++) {
    moths.step(0.25, far)
    moths.draw(true)
    for (let j = 0; j < mesh.count; j++) {
      mesh.getMatrixAt(j, matrix)
      pos.setFromMatrixPosition(matrix)
      assert.ok(!contains(boxes, pos, 0.12), pos.toArray().join(','))
    }
  }
  moths.draw(false)
  assert.equal(mesh.visible, false)
})
