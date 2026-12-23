import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

// Run the actual traversal graph on a clock without speakers. Include a
// second catch 30 ms after the first to exercise duplicate input protection.
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const source = await readFile(new URL('../src/sound.js', import.meta.url), 'utf8')
  const score = await readFile(new URL('../src/music.js', import.meta.url), 'base64')
  const code = source.replace('./music.js', 'data:text/javascript;base64,' + score)
  await page.setContent('<button>Start</button>')
  await page.evaluate(
    async (url) => {
      const rate = 24000
      const ctx = new OfflineAudioContext(2, rate * 9, rate)
      window.AudioContext = function () {
        return ctx
      }
      const { sound, wind, unlock, music } = await import(url)
      const options = { sound: true }
      const fx = (key) => sound(key, options)
      const at = (time, action) =>
        ctx.suspend(time).then(() => {
          action()
          return ctx.resume()
        })
      document.querySelector('button').onclick = () => {
        unlock()
        wind(16)
        at(1, () => wind(34))
        at(2, () => wind(67))
        at(3, () => wind(0))
        const keys = ['catch', 'release', 'skim', 'kick', 'ready', 'perfect']
        let catches = 0
        const bufferSource = ctx.createBufferSource.bind(ctx)
        ctx.createBufferSource = () => {
          if (ctx.currentTime < 4) catches++
          return bufferSource()
        }
        keys.forEach((key, i) => at(3.5 + i / 2, () => fx(key)))
        at(3.53, () => fx('catch'))
        at(6.5, () => {
          options.sound = false
          keys.forEach(fx)
        })
        at(7, () => {
          options.sound = true
          wind(67)
          music({ active: true, sound: true, enabled: true, speed: 67, combo: 8 })
          keys.forEach(fx)
        })
        at(8, () => {
          wind(0)
          music({ active: false })
        })
        window.done = ctx.startRendering().then((buffer) => {
          const data = buffer.getChannelData(0)
          const rms = (a, b) => {
            const range = data.subarray(a * rate, b * rate)
            return Math.sqrt(range.reduce((sum, s) => sum + s * s, 0) / range.length)
          }
          return {
            catches,
            wind: [0, 1, 2].map((i) => rms(i + 0.6, i + 1)),
            cues: keys.map((_, i) => rms(3.5 + i / 2, 3.73 + i / 2)),
            muted: rms(6.55, 7),
            resumed: rms(7, 7.4),
            paused: rms(8.5, 9),
            peak: data.reduce((max, s) => Math.max(max, Math.abs(s)), 0),
          }
        })
      }
    },
    'data:text/javascript;base64,' + Buffer.from(code).toString('base64'),
  )
  await page.locator('button').click()
  const levels = await page.evaluate(() => window.done)
  assert.equal(levels.catches, 1)
  assert.ok(levels.wind[0] > 0.001 && levels.wind[2] > levels.wind[1] && levels.wind[1] > levels.wind[0])
  assert.ok(levels.cues.every((level) => level > 0.002))
  assert.ok(levels.muted < 0.00001 && levels.paused < 0.00001)
  assert.ok(levels.resumed > 0.01 && levels.peak < 0.75)
  console.log('Traversal audio passed', levels)
} finally {
  await browser.close()
}
