import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createWeather, weatherAt } from '../src/weather.js'

test('showers build gradually, leave wet streets and clear before the next event', () => {
  assert.equal(weatherAt(99).rain, 0)
  const start = weatherAt(106)
  assert.ok(start.rain > 0 && start.rain < 1 && start.wet < start.rain)
  assert.equal(weatherAt(132).rain, 1)
  assert.equal(weatherAt(132).wet, 1)
  const drying = weatherAt(179)
  assert.ok(!drying.rain && drying.wet > 0 && drying.wet < 1)
  assert.equal(weatherAt(240).wet, 0)
  assert.equal(weatherAt(492).rain, 1)
  assert.ok(weatherAt(60).sunset > 0 && weatherAt(180).sunset < 0)
})

test('meteor showers are rarer than rain and need moonlight even during overrides', () => {
  assert.ok(weatherAt(290, 'auto', 1).meteors)
  assert.ok(!weatherAt(290, 'auto', 0).meteors)
  assert.ok(!weatherAt(650, 'auto', 1).meteors)
  assert.ok(weatherAt(1010, 'auto', 1).meteors)
  assert.ok(!weatherAt(130, 'meteors', 0).meteors)
  assert.ok(!weatherAt(290, 'clear', 1).meteors)
  assert.equal(weatherAt(130, 'clear', 1).wet, 0)
  for (let time = 0; time < 720; time++) {
    const state = weatherAt(time, 'auto', 1)
    assert.ok(!(state.meteors && state.rain))
  }
})

test('overrides reuse one batch and reduce the rain budget for touch and comfort', () => {
  const scene = new Scene()
  const weather = createWeather(scene, false)
  const [batch] = scene.children
  const rig = { night: 1, options: { effects: true, weather: 'rain' } }
  weather.update(1, rig)
  const full = batch.geometry.instanceCount
  assert.ok(batch.visible && !weather.state.meteors && weather.state.wet === 1)
  for (const option of [{ reduceTilt: true }, { reduceTilt: false, effects: false }]) {
    Object.assign(rig.options, option)
    weather.update(0, rig)
    assert.ok(batch.geometry.instanceCount < full)
  }
  rig.options.effects = true
  const mobile = new Scene()
  createWeather(mobile, true).update(1, rig)
  assert.ok(mobile.children[0].geometry.instanceCount < full)
  rig.options.weather = 'meteors'
  weather.update(0, rig)
  assert.ok(batch.visible && weather.state.meteors && !weather.state.rain)
  rig.options.weather = 'clear'
  weather.update(0, rig)
  assert.ok(!batch.visible)
  assert.equal(scene.children.length, 1)
})
