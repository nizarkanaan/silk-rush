import { createScore } from './music.js'

// Audio starts only after user interaction. The wind, percussion and silks
// share a single noise buffer. Everything else is synthesized from notes.
let ctx, noise, breeze, score, tires, wheels, steam
let streetActive = false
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
  streetActive = !!(state.active && state.sound)
  if (!streetActive)
    for (const source of [tires, wheels, steam]) source?.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
  if (state.active && state.enabled) score ??= createScore(ctx, noise)
  score?.(state)
}

// Each bed shares the wind buffer. Move its level and cutoff together so
// nearby traffic swells and recedes, with no constant city-wide noise floor.
export function streetSounds(car, train, vent) {
  if (!ctx || !streetActive) return
  const t = ctx.currentTime
  const pass = Math.max(0, 1 - car / 31) ** 2
  const rumble = Math.max(0, 1 - (train - 60) / 116) ** 2
  const hiss = Math.max(0, 1 - vent / 13) ** 2
  if (pass) tires ??= air('lowpass', 440)
  if (rumble) wheels ??= air('bandpass', 165)
  if (hiss) steam ??= air('bandpass', 1950)
  tires?.gain.setTargetAtTime(pass * 0.045, t, 0.18)
  tires?.tone.setTargetAtTime(270 + 920 * pass, t, 0.16)
  wheels?.gain.setTargetAtTime(rumble * 0.092, t, 0.42)
  wheels?.tone.setTargetAtTime(142 + 82 * rumble, t, 0.41)
  steam?.gain.setTargetAtTime(hiss * 0.009, t, 0.3)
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
  // Let the wind open up beyond sprint speed. Lift its cutoff more than its
  // level so the player can still hear the release cue at full dive speed.
  const rounded = Math.round(speed * 2) / 2
  const amount = Math.min(1, Math.max(0, (rounded - 10) / 60))
  if (!breeze) {
    if (!amount) return
    breeze = air('lowpass', 580)
  }
  if (amount === breeze.amount) return
  breeze.amount = amount
  breeze.tone.setTargetAtTime(580 + amount * 1020, ctx.currentTime, 0.12)
  breeze.gain.setTargetAtTime(Math.sqrt(amount) * 0.068, ctx.currentTime, amount ? 0.14 : 0.045)
}

// Quick silk snaps, a softer footfall, then the longer sweep of open wings.
const sweeps = {
  swing: [1500, 490, 0.24, 0.17],
  zip: [880, 4600, 0.19, 0.17],
  wings: [2900, 390, 0.47, 0.22],
  launch: [2200, 310, 0.34, 0.25],
  jump: [690, 245, 0.14, 0.22],
  bound: [560, 175, 0.11, 0.21],
  kick: [1550, 265, 0.145, 0.23],
  catch: [3100, 620, 0.095, 0.14],
  release: [2200, 4300, 0.105, 0.095],
  skim: [2200, 310, 0.26, 0.19],
}
const contour = { zip: 2.7, swing: 0.42, jump: 1.75, bound: 0.58, kick: 0.42, catch: 0.72, ready: 1.12 }
const notes = {
  zip: [350],
  swing: [495],
  wings: [220, 330, 440],
  rescue: [659, 880, 1109, 1319, 1760],
  ready: [880],
  perfect: [740, 1110, 1480],
  draw: [245, 330, 415],
  launch: [180, 490, 730],
  moth: [960, 1440],
  jump: [285],
  bound: [190],
  kick: [225],
  catch: [392],
  error: [165, 110],
  gate: [660, 990],
  flow: [554, 659, 988, 1319],
  trick: [880, 1109],
  finish: [440, 660, 880, 1320],
  tick: [520],
  go: [1040],
  ui: [690],
}
const lastSweep = {}
export function sound(key, options) {
  if (!options.sound || !ctx) return
  const now = ctx.currentTime
  let pitch = 1
  if (sweeps[key]) {
    // Keep one physical accent when rapid inputs share a frame. Timing and
    // score chimes stay at a consistent pitch and are never suppressed.
    if (now - lastSweep[key] < 0.055) return
    lastSweep[key] = now
    if (key !== 'wings') pitch = 0.955 + Math.random() * 0.09
    const [from, to, duration, level] = sweeps[key]
    const { gain, tone } = air('bandpass', from, now, duration)
    tone.setValueAtTime(from * pitch, now)
    tone.exponentialRampToValueAtTime(to * pitch, now + duration)
    gain.setValueAtTime(0, now)
    gain.linearRampToValueAtTime(
      level * (0.93 + Math.random() * 0.14),
      now + duration * (key === 'skim' ? 0.32 : 0.13),
    )
    gain.exponentialRampToValueAtTime(0.0001, now + duration)
  }
  const sing = key === 'rescue' || key === 'wings'
  notes[key]?.forEach((note, i) => {
    const freq = note * pitch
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
