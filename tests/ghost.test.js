import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { courses } from '../src/courses.js'
import { createGhost, Ghost } from '../src/ghost.js'
import { Crawler, STEP } from '../src/movement.js'

const course = courses[0]
const duration = 127 * STEP

function store() {
  const data = new Map()
  return { data, getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) }
}

function race(storage, route = course, best = null) {
  const ghost = new Ghost(route, best, storage)
  const p = new Crawler([])
  p.reset(course.start)
  for (let i = 0; i <= 127; i++) {
    p.p.z = 15 - 12 * i * STEP
    if (i === 96) p.align(new Vector3(0, 0, 1))
    ghost.record(i * STEP, p)
  }
  return ghost.save()
}

test('the best run interpolates at full speed through the final partial sample', () => {
  const storage = store()
  assert.ok(race(storage))
  assert.ok([...storage.data.values()][0].length < 1000)
  const ghost = new Ghost(course, duration, storage)
  assert.ok(ghost.available)
  for (let i = 0; i <= 254; i++) {
    const t = (i * STEP) / 2
    const { p, n, facing } = ghost.at(t)
    assert.ok(p.distanceTo(new Vector3(0, 0.3, 15 - 12 * t)) < 1e-6)
    assert.ok(Math.abs(n.dot(facing)) < 1e-6)
  }
  assert.ok(ghost.at(duration).n.z > 0.999)
  assert.equal(ghost.at(duration + STEP), null)
  assert.equal(ghost.at(-STEP), null)
  assert.equal(new Ghost(course, null, storage).available, false)
  assert.equal(new Ghost(course, duration + STEP, storage).available, false)
  assert.equal(new Ghost(courses[1], duration, storage).available, false)
})

test('ties fill missing recordings and daily replays share one date-checked slot', () => {
  const storage = store()
  const first = { id: 'daily-2026-12-22' }
  const second = { id: 'daily-2026-12-23' }
  assert.ok(race(storage, first, duration))
  assert.equal(race(storage, first, duration), false)
  assert.equal(race(storage, first, duration - STEP), false)
  assert.ok(race(storage, second))
  assert.equal(storage.data.size, 1)
  assert.equal(new Ghost(first, duration, storage).available, false)
  assert.ok(new Ghost(second, duration, storage).available)
})

test('checkpoint resets cut across large gaps and the captured finish survives a player reset', () => {
  const storage = store()
  const ghost = new Ghost(course, null, storage)
  const p = new Crawler([])
  p.reset(course.start)
  for (let i = 0; i <= 12; i++) {
    if (i === 5) p.p.x = 30
    ghost.record(i * STEP, p)
  }
  p.reset(course.start)
  assert.ok(ghost.save())
  const replay = new Ghost(course, 12 * STEP, storage)
  for (let i = 0; i <= 12; i++) {
    const pose = replay.at(i * STEP)
    assert.ok(pose.p.x === 0 || pose.p.x === 30)
    assert.equal(pose.v.length(), 0)
  }
  assert.equal(replay.at(12 * STEP).p.x, 30)
})

test('damaged, inaccessible and oversized recordings never block a race', () => {
  const storage = store()
  race(storage)
  const [key, raw] = [...storage.data][0]
  const corrupt = JSON.parse(raw)
  corrupt.frames[1][0] = null
  for (const bad of ['{', '{}', JSON.stringify(corrupt), ' '.repeat(230000)]) {
    storage.setItem(key, bad)
    assert.equal(new Ghost(course, duration, storage).at(0), null)
  }
  const denied = () => {
    throw new Error('storage blocked')
  }
  assert.equal(race({ getItem: denied, setItem: denied }, course, duration), false)
  const slow = new Ghost(course, null, storage)
  const p = new Crawler([])
  for (let i = 0; i <= 36001; i++) slow.record(i * STEP, p)
  assert.equal(slow.save(), false)
})

test('the animated ghost shares geometry, leaves the player untouched and fades at overlap', async () => {
  const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
  const { scene: spider } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
  const scene = new Scene()
  const draw = createGhost(scene, spider)
  const [clone] = scene.children
  const storage = store()
  race(storage)
  const ghost = new Ghost(course, duration, storage)
  const p = new Crawler([])
  p.reset(course.start)
  draw(ghost, 0, p, STEP)
  assert.equal(clone.visible, false)
  const knee = clone.getObjectByName('Knee_L0')
  const rest = knee.quaternion.clone()
  for (let i = 1; i <= 60; i++) draw(ghost, i * STEP, p, STEP)
  assert.ok(clone.visible && knee.quaternion.angleTo(rest) > 0.01)
  assert.ok(spider.getObjectByName('Knee_L0').quaternion.equals(rest))
  assert.ok(p.p.equals(course.start.position))
  const mesh = clone.getObjectByProperty('isMesh', true)
  assert.ok(mesh.material.transparent && !mesh.castShadow)
  assert.equal(mesh.geometry, spider.getObjectByProperty('isMesh', true).geometry)
  draw(null, 0, p, STEP)
  assert.equal(clone.visible, false)
})

test('split feedback compares the same gates of the saved best without altering it', () => {
  const storage = store()
  const player = new Crawler([])
  const first = new Ghost(course, null, storage)
  for (let i = 0; i <= 120; i++) {
    first.record(i * STEP, player)
    if (i === 30 || i === 60 || i === 90) assert.equal(first.checkpoint(), null)
  }
  assert.ok(first.save())
  const replay = new Ghost(course, 1, storage)
  for (let i = 0; i <= 120; i++) {
    replay.record(i * STEP, player)
    if (i === 18) assert.equal(replay.checkpoint(), -0.1)
    if (i === 60) assert.equal(replay.checkpoint(), 0)
    if (i === 108) assert.equal(replay.checkpoint(), 0.15)
  }
  assert.equal(replay.save(), false)
})
