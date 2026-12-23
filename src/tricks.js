// The flight controller owns velocity and steering. This clock drives the
// character alone so rolls work even during a full-speed glide.
const duration = 0.56

export function clearTrick(p) {
  p.trick = null
  p.trickHeld = false
  p.swingExit = 0
}

export function updateTrick(p, dt, held, x, y) {
  if (!held) p.trickHeld = false
  if (p.grounded || p.wall || p.web) {
    p.swingExit = p.web?.kind === 'swing' ? 0.35 : 0
    p.trick = null
    return null
  }
  if (p.swingExit > 0) p.swingExit -= dt
  // A press can be prepared on a roof or on a web. Once airborne, commit
  // to one spin and sample the direction only at takeoff.
  if (held && !p.trickHeld && !p.trick) {
    const roll = Math.abs(x) > 0.3 && Math.abs(x) >= Math.abs(y)
    const back = y < -0.3 || (Math.abs(y) < 0.3 && p.swingExit > 0)
    p.trick = {
      name: roll ? 'Barrel roll' : back ? 'Backflip' : 'Front flip',
      roll,
      sign: roll ? -Math.sign(x) : back ? 1 : -1,
      progress: 0,
    }
    p.trickHeld = true
  }
  const trick = p.trick
  if (!trick) return null
  trick.progress += dt / duration
  if (trick.progress < 1) return null
  p.trick = null
  return trick.name
}
