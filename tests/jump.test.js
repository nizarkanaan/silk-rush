import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 as V } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RADIUS } from '../src/collision.js'
import { Crawler, STEP } from '../src/movement.js'
import { rigSpider } from '../src/spider.js'

const up = new V(0, 1, 0)
const forward = new V(0, 0, -1)
const idle = { x: 0, y: 0 }

// Reach the side wall with a diagonal jump, then measure the kick from contact.
function arc(side, holdTicks, pressAgain = false) {
  const boxes = [{ min: new V(-100, -1, -100), max: new V(100, 0, 100) }]
  if (side) boxes.push({ min: new V(side * 5 - 0.5, 0, -100), max: new V(side * 5 + 0.5, 20, 100) })
  const p = new Crawler(boxes)
  p.reset({ position: new V(0, RADIUS, 0), forward, up })
  p.v.set(7 * side, 0, -13)
  if (side) {
    p.jump()
    for (let i = 0; i < 120 && !p.wall; i++) p.step(STEP, idle)
    assert.equal(p.wall?.normal.x, -side)
  }
  const start = p.p.y
  assert.ok(p.jump())
  let peak = 0
  for (let i = 0; i < 100; i++) {
    if (pressAgain && i === holdTicks + 3) assert.equal(p.jump(), false)
    p.step(STEP, { ...idle, jump: i < holdTicks || (pressAgain && i >= holdTicks + 3) })
    peak = Math.max(peak, p.p.y - start)
  }
  assert.ok(p.v.y < 0 && !p.grounded)
  assert.ok(p.n.equals(up) && p.forward.equals(forward))
  assert.ok(p.v.z < -10)
  if (side) assert.ok(p.v.x * side < -10)
  return { peak, horizontal: new V(p.v.x, 0, p.v.z) }
}

for (const [name, side] of [
  ['ground', 0],
  ['left wall', -1],
  ['right wall', 1],
]) {
  test(`${name} jump gains a little height while held without changing horizontal momentum`, () => {
    const tap = arc(side, 5)
    const partial = arc(side, 12)
    const held = arc(side, 100)
    assert.equal(tap.peak, arc(side, 0).peak)
    assert.ok(Math.abs(tap.peak - (side ? 4.44 : 2.83)) < 0.05)
    assert.ok(tap.peak < partial.peak && partial.peak < held.peak)
    assert.ok(held.peak > tap.peak * 1.05 && held.peak < tap.peak * 1.35)
    assert.ok(held.horizontal.distanceTo(tap.horizontal) < 0.01)
    assert.equal(arc(side, 12, true).peak, partial.peak)
  })
}

test('the Blender rig braces on either side, then turns away without rotating the player frame', async () => {
  const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
  for (const side of [-1, 1]) {
    const { root, animate } = rigSpider(scene.clone())
    const p = new Crawler([{ min: new V(side * 5 - 0.5, 0, -100), max: new V(side * 5 + 0.5, 20, 100) }])
    p.reset({ position: new V(side * 3, 10, 0), forward, up })
    p.detach()
    p.v.set(10 * side, 0, -16)
    const frame = () => {
      p.step(STEP, idle)
      p.step(STEP, idle)
      animate(2 * STEP, p)
      assert.ok(p.n.equals(up) && p.forward.equals(forward))
    }
    for (let i = 0; i < 15; i++) frame()
    assert.ok(up.clone().applyQuaternion(root.quaternion).dot(p.wall.normal) > 0.98)
    const feet = []
    root.traverse((o) => {
      if (o.name.startsWith('Toe_')) feet.push(4.5 - side * o.getWorldPosition(new V()).x)
    })
    assert.equal(feet.length, 8)
    assert.ok(feet.every((gap) => gap >= 0 && gap < 0.1))
    assert.ok(p.jump())
    for (let i = 0; i < 6; i++) frame()
    const inside = side < 0 ? 'L' : 'R'
    const outside = side < 0 ? 'R' : 'L'
    const height = (leg) =>
      root.worldToLocal(root.getObjectByName('Toe_' + leg + '2').getWorldPosition(new V())).y
    assert.ok(height(inside) < height(outside) - 0.08)
    for (let i = 0; i < 16; i++) frame()
    assert.ok(up.clone().applyQuaternion(root.quaternion).y > 0.95)
    assert.ok(forward.clone().applyQuaternion(root.quaternion).x * side < -0.4)
  }
})
