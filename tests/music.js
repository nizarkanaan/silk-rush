import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

// Exercise the real Web Audio graph without changing the user's volume or
// requiring a sound device. The first two bars share the same harmony.
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const source = await readFile(new URL('../src/music.js', import.meta.url), 'base64')
  const levels = await page.evaluate(async (url) => {
    const { createScore } = await import(url)
    const rate = 24000
    const ctx = new OfflineAudioContext(2, 9 * rate, rate)
    const noise = ctx.createBuffer(1, 2 * rate, rate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const play = createScore(ctx, noise)
    play({ active: true, enabled: true })
    for (let i = 1; i < 90; i++) {
      ctx.suspend(i / 10).then(() => {
        play({
          speed: i < 20 ? 0 : 29,
          combo: i < 20 ? 0 : 6,
          flow: i >= 30 && i < 41,
          night: i < 20 ? 0 : 1,
          enabled: i < 41 || i >= 55,
          active: i < 73,
        })
        return ctx.resume()
      })
    }
    const rendered = await ctx.startRendering()
    const data = rendered.getChannelData(0)
    const rms = (a, b) => {
      let sum = 0
      const part = data.subarray(a * rate, b * rate)
      for (const s of part) sum += s * s
      return Math.sqrt(sum / part.length)
    }
    return {
      idle: rms(0, 2),
      moving: rms(2.1, 4.1),
      muted: rms(4.6, 5.5),
      resumed: rms(5.6, 7.3),
      paused: rms(7.8, 9),
      peak: data.reduce((max, s) => Math.max(max, Math.abs(s)), 0),
    }
  }, 'data:text/javascript;base64,' + source)
  assert.ok(levels.idle > 0.001 && levels.moving > levels.idle * 1.25)
  assert.ok(levels.muted < 0.00001 && levels.paused < 0.00001)
  assert.ok(levels.resumed > 0.001 && levels.peak < 0.65)
  console.log('Adaptive score passed', levels)
} finally {
  await browser.close()
}
