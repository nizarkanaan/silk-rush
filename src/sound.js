// Short synthesized plucks. Audio starts only after user interaction.
let ctx, breeze
export function unlock() {
  if (!window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}

// A single, quiet air layer fades in as traversal gets faster.
export function wind(speed) {
  if (!ctx) return
  const amount = Math.min(1, Math.max(0, (speed - 10) / 21))
  if (!breeze) {
    if (!amount) return
    const source = ctx.createBufferSource()
    source.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = source.buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 820
    breeze = ctx.createGain()
    breeze.gain.value = 0
    source.connect(filter).connect(breeze).connect(ctx.destination)
    source.start()
  }
  breeze.gain.setTargetAtTime(amount * 0.12, ctx.currentTime, amount ? 0.15 : 0.045)
}
const notes = {
  zip: [350, 1080],
  swing: [540, 330],
  ready: [850],
  perfect: [740, 1110, 1480],
  draw: [245, 330, 415],
  launch: [180, 490, 730],
  moth: [960, 1440],
  jump: [320, 520],
  bound: [260],
  error: [165, 110],
  gate: [660, 990],
  finish: [440, 660, 880, 1320],
  tick: [520],
  go: [1040],
  ui: [690],
}
export function sound(key, options) {
  if (!options.sound || !ctx) return
  notes[key].forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.085
    const o = ctx.createOscillator(),
      gain = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.17)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.085, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    o.connect(gain).connect(ctx.destination)
    o.start(t)
    o.stop(t + 0.24)
  })
}
