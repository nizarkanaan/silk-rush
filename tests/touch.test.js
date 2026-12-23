import test from 'node:test'
import assert from 'node:assert/strict'
import { stickVector } from '../src/touch.js'

test('the thumbstick ignores wobble, steers through diagonals and sprints only near its rim', () => {
  for (const radius of [32, 45, 64]) {
    const idle = stickVector(1, -2, radius)
    assert.equal(idle.x, 0)
    assert.equal(idle.y, 0)
    assert.equal(idle.sprint, false)
    const walk = stickVector(0, radius * 0.5, radius)
    assert.equal(walk.y, -1)
    assert.equal(walk.sprint, false)
    const sprint = stickVector(1, -radius, radius)
    assert.equal(sprint.x, 0)
    assert.ok(sprint.y > 0.99 && sprint.sprint)
    const diagonal = stickVector(-radius * 2, -radius * 2, radius)
    assert.ok(diagonal.x < 0 && diagonal.y === -diagonal.x && diagonal.sprint)
    assert.ok(Math.abs(Math.hypot(diagonal.left, diagonal.top) - radius) < 1e-6)
  }
})
