// Original score in A major. Each voicing starts with its bass note, then
// four close harmony voices. The second half doubles the harmonic rhythm.
const chords = [
  [38, 57, 61, 64, 66], // Dmaj9
  [40, 56, 59, 61, 66], // E6/9
  [42, 57, 61, 64, 68], // F#m9
  [37, 57, 59, 64, 69], // A/C#
  [35, 54, 57, 61, 64], // Bm11
  [37, 56, 59, 64, 68], // C#m7
  [33, 56, 59, 61, 64], // Amaj9
]
const changes = [
  0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 0, 0, 6, 6, 1, 1, 0, 1, 2, 5, 0, 1, 2, 6, 4, 5, 0, 1, 2, 3, 0, 1,
]
// Call and response. The empty beats leave room for the player's sounds.
const phrases = [
  { 2: 69, 5: 73, 10: 76 },
  { 4: 73, 7: 71, 10: 69, 14: 66 },
  { 0: 68, 6: 71, 12: 76 },
  { 3: 73 },
  { 2: 76, 5: 78, 8: 73, 14: 69 },
  { 5: 71, 10: 73 },
  { 0: 69, 3: 68, 6: 64, 12: 66 },
  {},
  { 2: 78, 6: 76, 10: 73 },
  { 0: 71, 10: 68, 14: 69 },
  { 4: 73, 9: 76 },
  { 2: 71, 6: 73 },
  { 2: 69, 4: 73, 7: 76, 12: 78 },
  { 3: 76, 7: 71 },
  { 0: 73, 6: 68, 11: 69 },
  { 5: 64 },
]
const sixteenth = 60 / 116 / 4
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
const unit = (v) => Math.min(1, Math.max(0, v))

export function createScore(ctx, noise) {
  function bus(to, level) {
    const node = ctx.createGain()
    node.gain.value = level
    node.connect(to)
    return node
  }
  const mix = bus(ctx.destination, 0)
  const rhythm = bus(mix, 0)
  const sparkle = bus(mix, 0)
  const keys = bus(mix, 1)
  // Two diminishing, dotted eighth echoes cross from left to right.
  for (const beat of [3, 6]) {
    const echo = ctx.createDelay()
    echo.delayTime.value = beat * sixteenth
    const pan = ctx.createStereoPanner()
    pan.pan.value = beat === 3 ? -0.68 : 0.68
    keys
      .connect(echo)
      .connect(pan)
      .connect(bus(mix, beat === 3 ? 0.29 : 0.11))
  }
  const wave = (partials) =>
    ctx.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials))
  const warm = wave([0, 1, 0.34, 0.16, 0.08, 0.06, 0.04])
  const glass = wave([0, 1, 0.19, 0.07, 0, 0.13, 0, 0, 0.035])
  const sub = wave([0, 1, 0.43, 0.21, 0.1])
  const sides = [-0.52, 0.48, 0.22, -0.25].map((x) => {
    const pan = ctx.createStereoPanner()
    pan.pan.value = x
    pan.connect(mix)
    return pan
  })

  function shape(source, target, t, level, attack, length) {
    const env = bus(target, 0)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(level, t + attack)
    if (attack > 0.3) env.gain.linearRampToValueAtTime(level * 0.55, t + 1.72)
    env.gain.exponentialRampToValueAtTime(0.0001, t + length)
    source.connect(env)
  }
  function note(target, voice, pitch, t, level, length, attack = 0.009) {
    const src = ctx.createOscillator()
    src.setPeriodicWave(voice)
    src.frequency.value = hz(pitch)
    shape(src, target, t, level, attack, length)
    src.start(t)
    src.stop(t + length)
  }
  function hit(t, cutoff, level, length) {
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = cutoff > 5000 ? 'highpass' : 'bandpass'
    filter.frequency.value = cutoff
    src.connect(filter)
    shape(filter, rhythm, t, level, 0.002, length)
    src.start(t, Math.random(), length)
  }
  function beat(index, t, night, flow) {
    const bar = Math.floor(index / 16)
    const i = index % 16
    const chord = chords[changes[bar]]
    if (!i) {
      for (let v = 1; v < 5; v++) {
        // Fan the voices out in stereo, with a slightly brighter upper line at night.
        const color = v === 4 && night > 0.5 ? glass : warm
        note(sides[v - 1], color, chord[v] + (v % 2 ? 0.035 : -0.035), t, 0.033, 3.6, 0.52)
      }
    }
    const lead = phrases[(bar % 8) + (bar >= 16 ? 8 : 0)][i]
    if (lead) note(keys, glass, lead, t, 0.052, 1.62, bar >= 16 ? 0.066 : 0.024)
    if (i === 0 || i === 6 || i === 10 || (bar % 2 && i === 14)) {
      note(mix, sub, chord[0] + (i === 6 || i === 14 ? 12 : 0), t, 0.088, i === 0 ? 1.28 : 0.68, 0.035)
    }
    if (i % 2 === 0) {
      const v = [1, 3, 2, 4, 3, 2, 1, 4][i / 2]
      note(sparkle, warm, chord[v] + 12, t, 0.042, 0.65)
      hit(t, 7100, i % 4 ? 0.095 : 0.045, i === 14 ? 0.23 : 0.1)
    }
    // The offbeat answer leaves the main melody and the web cue clear.
    if (flow && i % 4 === 3) {
      const voice = [3, 1, 2, 4][(i - 3) / 4]
      note(keys, glass, chord[voice] + 12, t, 0.058, 0.32)
    }
    if (i === 4 || i === 12) {
      hit(t, 1850, 0.23, 0.24)
      hit(t + 0.012, 3200, 0.14, 0.18)
      note(rhythm, sub, 54, t, 0.057, 0.18)
    }
    if (i === 0 || i === 8 || i === (bar % 2 ? 11 : 6) || (bar % 4 === 3 && i === 14)) {
      const kick = ctx.createOscillator()
      kick.frequency.setValueAtTime(155, t)
      kick.frequency.exponentialRampToValueAtTime(49, t + 0.065)
      shape(kick, rhythm, t, 0.24, 0.003, 0.44)
      kick.start(t)
      kick.stop(t + 0.44)
    }
  }

  // Schedule just ahead on the audio clock. A paused tab cannot pile up
  // timers, and a late frame never tries to play the entire missed passage.
  const total = changes.length * 16
  let next = -1,
    index = 0,
    running = false,
    drive = -1
  return ({ active, enabled, speed = 0, combo = 0, night = 0, flow = false }) => {
    const now = ctx.currentTime
    if (!active || !enabled) {
      if (running) mix.gain.setTargetAtTime(0, now, 0.034)
      running = false
      return
    }
    if (!running) {
      if (next < now) {
        index = (Math.ceil(index / 16) * 16) % total
        next = now + 0.012
      }
      mix.gain.setTargetAtTime(0.52, now, 0.09)
      running = true
    }
    const intensity = Math.round(unit(speed / 31 + combo * 0.07) * 20) / 20
    if (drive !== intensity) {
      const fade = intensity > drive ? 0.1 : 0.8
      rhythm.gain.setTargetAtTime(unit(intensity * 1.65), now, fade)
      sparkle.gain.setTargetAtTime(unit((intensity - 0.32) * 1.65), now, fade)
      drive = intensity
    }
    if (next < now) {
      const skipped = Math.ceil((now - next) / sixteenth)
      index = (index + skipped) % total
      next += skipped * sixteenth
    }
    while (next < now + 0.22) {
      beat(index, next + (index % 2 ? 0.014 : 0), night, flow)
      next += sixteenth
      index = (index + 1) % total
    }
  }
}
