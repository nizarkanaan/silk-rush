import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Scene, Vector3 as V } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RADIUS } from '../src/collision.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { rigSpider } from '../src/spider.js'
import { aimWeb } from '../src/web.js'
import { createWings } from '../src/wings.js'

const north = new V(0, 0, -1)
const idle = { x: 0, y: 0 }
const glide = { ...idle, glide: true }
function airborne(boxes = []) {
  const p = new Crawler(boxes)
  p.reset({ position: new V(0, 65, 0), forward: north, up: UP })
  p.detach()
  p.v.set(0, 0, -18)
  return p
}
function step(p, ticks, input = glide) {
  for (let i = 0; i < ticks; i++) p.step(STEP, input)
}

test('a held glide preserves jump height then carries the spider across an extra roof', () => {
  const start = { min: new V(-5, 0, -4), max: new V(5, 20, 4) }
  const roof = { min: new V(-5, 0, -42), max: new V(5, 20, -25) }
  for (const wings of [false, true]) {
    const p = new Crawler([start, roof])
    p.reset({ position: new V(0, 20 + RADIUS, 0), forward: north, up: UP })
    p.v.copy(north).multiplyScalar(16)
    assert.ok(p.jump())
    const input = { x: 0, y: 1, jump: true, glide: wings, sprint: true }
    step(p, 63, input)
    assert.ok(!p.gliding && p.p.y > 23.5)
    step(p, 60, input)
    assert.equal(p.gliding, wings)
    step(p, 105, { ...input, jump: false })
    assert.equal(p.grounded, wings)
    assert.ok(!p.gliding)
    if (wings) assert.ok(p.p.z < -25 && p.p.y === 20 + RADIUS)
    else assert.ok(p.p.y < 20)
  }
})

test('wings coast through free look, bank both ways and turn without leaking speed', () => {
  for (const sign of [-1, 1]) {
    const p = airborne()
    p.forward.set(sign, 0, 0)
    step(p, 120)
    assert.ok(p.p.z < -17.9 && p.p.x === 0 && p.p.y > 62 && p.p.y < 63)
    step(p, 20, { ...glide, y: 1 })
    assert.equal(p.glideBank, -sign)
    assert.ok(p.v.x * sign > 8 && p.v.z < -10)
    step(p, 80, { ...glide, y: 1 })
    assert.ok(p.v.x * sign > 17.9 && p.pace <= 18.01)
    step(p, 150, { ...glide, y: -1 })
    assert.ok(p.v.x * sign < -17.9 && p.forward.x === sign)
    step(p, 30, idle)
    assert.ok(!p.gliding && p.v.y < -8)
  }
})

test('a dive folds the wings and the flare trades altitude for forward momentum', () => {
  const p = airborne()
  step(p, 45)
  step(p, 50, { ...glide, dive: true })
  assert.ok(p.diving && !p.gliding && p.diveDrop > 5)
  const bottom = p.p.y
  step(p, 45)
  assert.ok(!p.diving && p.gliding && p.diveDrop === 0)
  assert.ok(p.p.y < bottom && p.p.y > bottom - 4 && p.v.y > -3)
  assert.ok(p.pace > 28 && p.pace < 35)
  step(p, 90, { ...glide, dive: true })
  const diveSpeed = p.v.length()
  step(p, 30)
  assert.ok(p.pace <= diveSpeed && p.pace > diveSpeed * 0.9)
  const pace = p.pace
  step(p, 1, idle)
  assert.ok(!p.gliding && p.pace > pace - 0.1)
})

test('a web interrupts flight and the same held key opens the wings on release', () => {
  const wall = { min: new V(-10, 0, -25), max: new V(10, 80, -24) }
  for (const kind of ['swing', 'zip']) {
    const p = airborne([wall])
    step(p, 15)
    assert.equal(p.fire(kind, { error: 'Aim at a surface' }), 'Aim at a surface')
    assert.ok(p.gliding)
    assert.equal(p.fire(kind, aimWeb(p.boxes, p.p, north, p.p)), null)
    step(p, 10)
    assert.ok(!p.gliding && p.web.kind === kind)
    assert.ok(p.release(kind))
    const before = p.pace
    step(p, 1)
    assert.ok(p.gliding && p.pace > before - 0.1)
    for (let i = 0; i < 150 && !p.wall; i++) p.step(STEP, glide)
    assert.ok(p.wall && !p.gliding && !p.grounded)
    assert.equal(p.p.z, -24 + RADIUS)
    assert.ok(p.jump())
    step(p, 5)
    assert.ok(!p.wall && !p.gliding && p.v.z > 10)
    step(p, 90)
    assert.ok(p.gliding)
    p.reset({ position: new V(0, 0, 0), forward: north, up: UP })
    assert.ok(!p.gliding && p.grounded)
  }
})

test('Night Flight currents allow an updraft while preserving steering', () => {
  const p = airborne()
  step(p, 60, { ...glide, x: 1, flight: { sink: -7, speed: 31 } })
  assert.ok(p.gliding && p.v.x > 28 && p.v.y === 7 && p.p.y > 68)
  step(p, 60, { ...glide, flight: { sink: 9, speed: 23 } })
  assert.ok(p.gliding && Math.abs(p.pace - 23) < 0.001 && p.v.y === -9)
})

test('both sails track all eight toes on the banked Blender rig, then hide in first person', async () => {
  const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
  const { scene: root } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
  const spider = rigSpider(root)
  const scene = new Scene()
  scene.add(root)
  const draw = createWings(scene, root)
  const wings = scene.getObjectByName('Silk wings')
  const p = airborne()
  step(p, 14, { ...glide, x: 1 })
  spider.animate(0.4, p)
  draw(p, { showBody: true }, 0.4)
  assert.ok(wings.visible)
  assert.ok(new V(1, 0, 0).applyQuaternion(root.quaternion).y < -0.4)
  const { position, uv } = wings.geometry.attributes
  let sides = 0
  for (let i = 0; i < position.count; i++) {
    if (uv.getX(i) !== 0 || !Number.isInteger(uv.getY(i))) continue
    const leg = (sides++ < 4 ? 'L' : 'R') + uv.getY(i)
    const toe = root.getObjectByName('Toe_' + leg).getWorldPosition(new V())
    assert.ok(wings.localToWorld(new V().fromBufferAttribute(position, i)).distanceTo(toe) < 1e-5)
  }
  assert.equal(sides, 8)
  draw(p, { showBody: false }, 0.1)
  assert.equal(wings.visible, false)
  step(p, 1, idle)
  draw(p, { showBody: true }, 0.3)
  assert.equal(wings.visible, false)
})

test('a long dive builds airspeed and pays for a climb, then the wings settle into a descent', () => {
  const p = airborne()
  p.p.y = 265
  step(p, 360, { ...glide, pitch: -0.9 })
  const low = p.p.y,
    fast = p.v.length()
  assert.ok(fast > 40 && low < 215 && p.v.y < -25)
  step(p, 180, { ...glide, pitch: 1 })
  assert.ok(p.gliding && p.v.y > 5 && p.p.y > low + 18 && p.v.length() < fast - 15)
  step(p, 480, { ...glide, pitch: 1 })
  assert.ok(p.gliding && p.v.y < 0 && p.v.length() > 10 && p.p.y < 240)
  const height = p.p.y
  for (let i = 0; i < 16; i++) {
    step(p, 33, glide)
    step(p, 60, { ...glide, pitch: 1 })
  }
  assert.ok(p.p.y < height, 'cannot ratchet upward by alternating level and climb')
})
