// Short synthesized plucks. Audio starts only after user interaction.
let ctx
export function unlock() {
  if (!window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
const notes = {
  zip: [350, 1080],
  swing: [540, 330],
  jump: [320, 520],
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
