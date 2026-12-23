import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, Vector3 as V } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Orbit } from '../src/camera.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { rigSpider } from '../src/spider.js'
import { clearTrick, updateTrick } from '../src/tricks.js'

const data = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(data).buffer, '')
const north = new V(0, 0, -1)
const floor = { min: new V(-100, -1, -100), max: new V(100, 0, 100) }
const idle = { x: 0, y: 0 }

function airborne() {
  const p = new Crawler([floor])
  p.reset({ position: new V(0, 60, 0), forward: north, up: UP })
  p.detach()
  p.v.set(0, 0, -18)
  return p
}

test('Each trick goes all the way around once and leaves glide physics and view untouched', () => {
  for (const [x, y, name] of [
    [0, 1, 'Front flip'],
    [0, -1, 'Backflip'],
    [-1, 0, 'Barrel roll'],
    [1, 0, 'Barrel roll'],
  ]) {
    const p = airborne()
    const normal = airborne()
    const rig = new Orbit(p, { sensitivity: 1 })
    const { root, animate } = rigSpider(scene.clone())
    animate(1, p)
    const results = []
    for (let i = 1; i <= 160; i++) {
      p.step(STEP, { ...idle, glide: true })
      normal.step(STEP, { ...idle, glide: true })
      const label = updateTrick(p, STEP, true, x, y)
      if (label) results.push(label)
      const q = root.quaternion.clone()
      animate(STEP, p)
      rig.update(STEP)
      assert.ok(root.quaternion.angleTo(q) < 0.2)
      const up = UP.clone().applyQuaternion(root.quaternion)
      if (i === 21) assert.ok(x ? up.x * x > 0.65 : up.z * y < -0.65)
      if (i === 37) assert.ok(up.y < -0.9)
      if (i === 83) assert.ok(up.y > 0.9)
      assert.ok(p.p.equals(normal.p) && p.v.equals(normal.v) && p.facing.equals(normal.facing))
      assert.ok(rig.camera.up.clone().applyQuaternion(rig.camera.quaternion).y > 0.95)
    }
    assert.deepEqual(results, [name])
    assert.equal(p.trick, null)
  }
})

test('A web takes over mid-roll and a fresh press after the swing defaults to a backflip', () => {
  const p = airborne()
  const spider = rigSpider(scene.clone())
  for (let i = 0; i < 30; i++) {
    updateTrick(p, STEP, true, 1, 0)
    spider.animate(STEP, p)
  }
  assert.equal(p.trick.name, 'Barrel roll')
  const point = p.p.clone().addScaledVector(UP, 22)
  p.fire('swing', { point, length: 22 })
  for (let i = 0; i < 70; i++) {
    p.step(STEP, idle)
    assert.equal(updateTrick(p, STEP, false, 0, 0), null)
    spider.animate(STEP, p)
  }
  assert.equal(p.trick, null)
  assert.equal(spider.thread.extension, 1)
  p.release('swing')
  updateTrick(p, STEP, true, 0, 0)
  assert.equal(p.trick.name, 'Backflip')
  clearTrick(p)
  assert.equal(p.trick, null)
  updateTrick(p, STEP, true, 0, 0)
  assert.equal(p.trick.name, 'Front flip')
})

test('Landing interrupts a late trick without awarding it and the dive stance settles', () => {
  const p = airborne()
  const { root, animate } = rigSpider(scene.clone())
  const mantle = root.getObjectByName('Mantle')
  const rest = mantle.position.y
  while (!p.grounded) {
    p.step(STEP, { ...idle, dive: true })
    assert.equal(updateTrick(p, STEP, p.p.y < 9, 0, 1), null)
    animate(STEP, p)
  }
  assert.equal(p.trick, null)
  assert.ok(mantle.position.y < rest - 0.025)
  for (let i = 0; i < 50; i++) {
    p.step(STEP, idle)
    animate(STEP, p)
  }
  assert.ok(Math.abs(mantle.position.y - rest) < 0.01)
  assert.ok(UP.clone().applyQuaternion(root.quaternion).y > 0.999)
})

test('The knees clear the roof when a late roll would touch down upside down', () => {
  const p = airborne()
  const { root, animate } = rigSpider(scene.clone())
  const bounds = new Box3()
  for (let frame = 0; frame < 180 && !p.grounded; frame++) {
    for (let i = 0; i < 2; i++) {
      p.step(STEP, idle)
      updateTrick(p, STEP, p.p.y < 13, 1, 0)
    }
    animate(STEP * 2, p)
    if (p.p.y < 1) assert.ok(bounds.setFromObject(root, true).min.y >= 0)
  }
  assert.ok(p.grounded && !p.trick)
})
