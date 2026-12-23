import { $, clock } from './screens.js'
import { icon } from './icons.js'
import { MAX_RUN, SPRINT } from './movement.js'

const reticle = $('#reticle'),
  marker = $('#marker'),
  feedback = $('#message'),
  timer = $('#clock')
const countdown = $('#counter'),
  tips = $('#onboard'),
  motion = $('#motion'),
  meter = $('#status i'),
  pace = $('#pace')
const hints = [
  '<kbd>WASD</kbd> Crawl &nbsp; <kbd>Shift</kbd> Sprint &nbsp; <kbd>Mouse</kbd> Look',
  'Tap <kbd>Space</kbd> to jump &nbsp; · &nbsp; Hold for extra height &nbsp; · &nbsp; Hold <kbd>E</kbd> to climb',
  'Hold <kbd>Shift</kbd> + <kbd>Space</kbd> while moving to chain jumps and build speed',
  'Aim high at a gold reticle &nbsp; · &nbsp; Hold <kbd>Left click</kbd> to swing',
  'Hold <kbd>Right mouse</kbd> to zip &nbsp; · &nbsp; Release to fly with your momentum',
  'Hold the zip until you arrive to grip the surface &nbsp; · &nbsp; Sprint to keep moving',
  'Sprint to vault low obstacles &nbsp; · &nbsp; Hold <kbd>E</kbd> to wrap over roof edges',
  '<kbd>C</kbd> Switch view &nbsp; <kbd>R</kbd> Reset &nbsp; <kbd>Esc</kbd> Pause',
]
let life = 0,
  elapsed = 0,
  hint = 0
export function resetHints() {
  elapsed = hint = life = 0
}
export function notify(text, time = 1.4, error = false) {
  feedback.textContent = text
  feedback.classList.toggle('error', error)
  life = time
}
export function coach(i) {
  if (i === hint) {
    hint++
    elapsed = 0
  }
}

function motionLabel(p, fast) {
  if (p.web) return p.web.kind === 'swing' ? 'Swinging' : 'Zipping'
  if (p.wall) return p.grounded ? 'At wall' : 'Wall slide'
  if (!p.grounded) return 'Airborne'
  if (p.n.y === -1) return 'Ceiling'
  if (!p.n.y) return fast ? 'Wall run' : 'Climbing'
  return fast ? 'Sprinting' : 'Crawling'
}

export function hud(dt, rig, hit, run, remaining, locked, fallback) {
  const p = rig.player
  reticle.className = p.web ? 'fired' : hit.error ? '' : 'valid'
  feedback.hidden = (life -= dt) <= 0
  countdown.hidden = remaining <= 0
  if (remaining > 0) countdown.textContent = Math.ceil(remaining)
  const speed = Math.round(p.pace)
  const state = motionLabel(p, speed >= SPRINT)
  const label = state + '  •  ' + (rig.first ? 'First person' : 'Third person')
  if (motion.textContent !== label) motion.textContent = label
  if (pace.textContent !== String(speed)) pace.textContent = speed
  meter.style.transform = 'scaleX(' + Math.min(1, p.pace / MAX_RUN) + ')'
  let tip = ''
  if (run) {
    const g = run.course.gates[run.index]
    $('#progress').textContent = run.index + ' / ' + run.course.gates.length
    timer.innerHTML = icon('timer') + clock(run.time)
    if (remaining > 0) tip = run.course.description
    else if (run.course.type === 'Precision')
      tip = 'Hold <kbd>Right mouse</kbd> until you reach the gold target'
    const point = g.center
      .clone()
      .addScaledVector(g.respawn.up, run.course.type === 'Precision' ? 0 : g.radius * 0.47)
    const distance = point.distanceTo(p.p)
    const cam = rig.camera
    point.applyMatrix4(cam.matrixWorldInverse)
    const rear = point.z >= 0
    point.z = -Math.max(0.01, Math.abs(point.z))
    point.applyMatrix4(cam.projectionMatrix)
    let x = point.x,
      y = -point.y
    if (rear && Math.abs(x) < 0.12) x = 0.35
    const outside = rear || Math.abs(x) > 0.86 || Math.abs(y) > 0.72
    if (outside) {
      const scale = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.72, 0.001)
      x /= scale
      y /= scale
    }
    marker.style.left = (1 + x) * 50 + '%'
    marker.style.top = (1 + y) * 50 + '%'
    const theta = Math.atan2(y * innerHeight, x * innerWidth)
    marker.innerHTML =
      (outside ? '<i style="transform:rotate(' + theta + 'rad)">' + icon('arrow') + '</i>' : '') +
      (run.index === run.course.gates.length - 1 ? 'Finish' : 'Gate ' + (run.index + 1)) +
      ' · ' +
      Math.ceil(distance) +
      'm'
    marker.className = outside ? 'outside' : ''
  } else if (rig.options.tips) {
    elapsed += dt
    if (elapsed > 6) coach(hint)
    tip = hints[hint] ?? ''
  }
  if (p.wall && rig.options.tips)
    tip = '<kbd>Space</kbd> Wall jump · Hold for height &nbsp; · &nbsp; <kbd>E</kbd> Climb'
  if (!locked && !fallback) tip = 'Click the city to capture the mouse &nbsp; · &nbsp; <kbd>Esc</kbd> Pause'
  if (fallback && tip === hints[0])
    tip =
      '<kbd>WASD</kbd> Crawl &nbsp; <kbd>Shift</kbd> Sprint &nbsp; <kbd>Arrows</kbd> or middle-drag to look'
  if (fallback && run && remaining > 0) tip += ' &nbsp; · &nbsp; Arrows to look'
  tips.hidden = !tip
  if (tips.innerHTML !== tip) tips.innerHTML = tip
}
