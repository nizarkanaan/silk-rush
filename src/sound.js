import { createScore } from './music.js'

// Audio starts only after user interaction. The wind, percussion and silks
// share a single noise buffer. Everything else is synthesized from notes.
let ctx, noise, breeze, score
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}

export function music(state) {
  if (!ctx) return
  if (state.active && state.enabled) score ??= createScore(ctx, noise)
  score?.(state)
}

function air(type, frequency, start, duration) {
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = !duration
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  const volume = ctx.createGain()
  volume.gain.value = 0
  source.connect(filter).connect(volume).connect(ctx.destination)
  if (duration) source.start(start, Math.random(), duration)
  else source.start()
  return { gain: volume.gain, tone: filter.frequency }
}

export function wind(speed) {
  if (!ctx) return
  const amount = Math.min(1, Math.max(0, (speed - 10) / 21))
  if (!breeze) {
    if (!amount) return
    breeze = air('lowpass', 820)
  }
  breeze.gain.setTargetAtTime(amount * 0.065, ctx.currentTime, amount ? 0.15 : 0.045)
}

// Quick silk snaps, a softer footfall, then the longer sweep of open wings.
const sweeps = {
  swing: [1500, 490, 0.24, 0.17],
  zip: [880, 4600, 0.19, 0.17],
  wings: [2900, 390, 0.47, 0.22],
  launch: [2200, 310, 0.34, 0.25],
  jump: [690, 245, 0.14, 0.22],
  bound: [560, 175, 0.11, 0.21],
}
const contour = { zip: 2.7, swing: 0.42, jump: 1.75, bound: 0.58 }
const notes = {
  zip: [350],
  swing: [495],
  wings: [220, 330, 440],
  rescue: [659, 880, 1109, 1319, 1760],
  ready: [850],
  perfect: [740, 1110, 1480],
  draw: [245, 330, 415],
  launch: [180, 490, 730],
  moth: [960, 1440],
  jump: [285],
  bound: [190],
  error: [165, 110],
  gate: [660, 990],
  finish: [440, 660, 880, 1320],
  tick: [520],
  go: [1040],
  ui: [690],
}
export function sound(key, options) {
  if (!options.sound || !ctx) return
  const now = ctx.currentTime
  if (sweeps[key]) {
    const [from, to, duration, level] = sweeps[key]
    const { gain, tone } = air('bandpass', from, now, duration)
    tone.setValueAtTime(from, now)
    tone.exponentialRampToValueAtTime(to, now + duration)
    gain.setValueAtTime(0, now)
    gain.linearRampToValueAtTime(level, now + duration * 0.13)
    gain.exponentialRampToValueAtTime(0.0001, now + duration)
  }
  const sing = key === 'rescue' || key === 'wings'
  notes[key].forEach((freq, i) => {
    const t = now + i * 0.085
    const o = ctx.createOscillator(),
      gain = ctx.createGain()
    o.frequency.setValueAtTime(freq, t)
    if (!sing) o.frequency.exponentialRampToValueAtTime(freq * (contour[key] ?? 0.94), t + 0.17)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(sweeps[key] ? 0.055 : 0.085, t + 0.01)
    const end = t + (sing ? 0.55 : 0.22)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    o.connect(gain).connect(ctx.destination)
    o.start(t)
    o.stop(end + 0.02)
  })
}
