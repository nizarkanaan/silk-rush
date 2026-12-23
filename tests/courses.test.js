import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, courses, readBest } from '../src/courses.js'

function memoryStore() {
  const data = new Map()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
  }
}

function finish(course, storage, secondsPerGate) {
  const run = new Run(course, storage)
  for (const gate of course.gates) run.step(secondsPerGate, gate.center, true)
  assert.equal(run.finished, true)
  return run
}

test('only the next gate counts, with an additional zip requirement for precision', () => {
  for (const course of courses) {
    const run = new Run(course, null)
    const [first, second] = course.gates
    assert.equal(run.spawn, course.start)
    assert.equal(run.step(1, second.center, true), null)
    if (course.type === 'Precision') assert.equal(run.step(1, first.center), null)
    assert.equal(run.index, 0)
    assert.equal(run.step(1, first.center, true), 'gate')
    assert.equal(run.spawn, first.respawn)
    assert.equal(run.step(1, first.center, true), null)
    assert.equal(run.index, 1)
    assert.equal(run.time, course.type === 'Precision' ? 4 : 3)
  }
})

test('completed courses keep separate best times across runs and freeze on finish', () => {
  const storage = memoryStore()
  for (const course of courses) {
    const n = course.gates.length
    assert.equal(readBest(course, storage), null)
    const run = finish(course, storage, 2)
    assert.equal(run.newBest, true)
    assert.equal(run.step(1, course.start.position), null)
    assert.equal(run.time, 2 * n)
    assert.equal(finish(course, storage, 2).newBest, false)
    assert.equal(finish(course, storage, 3).best, 2 * n)
    assert.equal(finish(course, storage, 1).newBest, true)
    assert.equal(new Run(course, storage).best, n)
  }
})

test('storage denied, full or malformed never prevents a finish', () => {
  const fail = () => {
    throw new Error('Storage unavailable')
  }
  for (const storage of [null, { getItem: fail, setItem: fail }, { getItem: () => 'NaN', setItem: fail }]) {
    const course = courses[0]
    assert.equal(readBest(course, storage), null)
    assert.equal(finish(course, storage, 1).best, course.gates.length)
  }
})
