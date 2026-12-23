import { $, clock } from './screens.js'
import { icon } from './icons.js'
import { MAX_RUN, SPRINT } from './movement.js'
import { LINK_TIME } from './combo.js'

const reticle = $('#reticle'),
  marker = $('#marker'),
  feedback = $('#message'),
  timer = $('#clock')
const countdown = $('#counter'),
  streak = $('#combo'),
  cue = $('#cue'),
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
  'Hold <kbd>Q</kbd> on a roof to draw two webs &nbsp; · &nbsp; Release to slingshot',
  'Hold <kbd>X</kbd> or <kbd>Ctrl</kbd> in the air to dive, then swing',
  'Catch gold moths and link different moves before the combo bar runs out',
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
  if (p.diving) return 'Diving'
  if (p.web?.kind === 'sling') return 'Slingshot'
  if (p.web) return p.web.kind === 'swing' ? 'Swinging' : 'Zipping'
  if (p.wall) return p.grounded ? 'At wall' : 'Wall slide'
  if (!p.grounded) return 'Airborne'
  if (p.n.y === -1) return 'Ceiling'
  if (!p.n.y) return fast ? 'Wall run' : 'Climbing'
  return fast ? 'Sprinting' : 'Crawling'
}

export function hud(dt, rig, hit, run, remaining, locked, fallback, combo) {
  const p = rig.player
  const sling = p.web?.kind === 'sling'
  const perfect = p.web?.perfect
  const charge = p.web?.charge
  reticle.className = perfect || charge === 1 ? 'ready' : p.web ? 'fired' : hit.error ? '' : 'valid'
  cue.hidden = !sling && !perfect
  if (!cue.hidden)
    cue.textContent = perfect
      ? 'Release!'
      : charge === 1
        ? 'Release Q!'
        : 'Draw · ' + Math.floor(charge * 100) + '%'
  streak.hidden = !!run || !combo.time
  if (!streak.hidden) {
    const result = combo.score + combo.label + combo.unlocked
    if (streak.dataset.score !== result) {
      streak.dataset.score = result
      streak.querySelector('strong').textContent = '×' + combo.multiplier
      streak.querySelector('b').textContent = combo.score.toLocaleString() + ' pts'
      streak.querySelector('small').textContent = combo.label + (combo.unlocked ? ' · Volt unlocked!' : '')
    }
    streak.querySelector('i').style.transform = 'scaleX(' + combo.time / LINK_TIME + ')'
  }
  if (!run && combo.moths) {
    const tally = $('#caught')
    const label = combo.moths + (combo.moths === 1 ? ' moth' : ' moths')
    tally.hidden = false
    if (tally.textContent !== label) tally.textContent = label
  }
  feedback.hidden = (life -= dt) <= 0
  countdown.hidden = remaining <= 0
  if (remaining > 0) countdown.textContent = Math.ceil(remaining)
  const travel = p.diving ? p.v.length() : p.pace
  const speed = Math.round(travel)
  const state = motionLabel(p, speed >= SPRINT)
  const label = state + '  •  ' + (rig.first ? 'First person' : 'Third person')
  if (motion.textContent !== label) motion.textContent = label
  if (pace.textContent !== String(speed)) pace.textContent = speed
  meter.style.transform = 'scaleX(' + Math.min(1, travel / MAX_RUN) + ')'
  let tip = ''
  if (run) {
    marker.hidden = remaining > 0
    const g = run.course.gates[run.index]
    $('#progress').textContent = run.index + ' / ' + run.course.gates.length
    const flood = run.water !== null
    const clearance = p.p.y - run.water
    const target = run.target
      ? 'Beat ' + clock(run.target / 100)
      : run.targetHeight
        ? 'Beat ' + run.targetHeight + ' m'
        : rig.options.ghost && run.ghost.available
          ? 'Ghost ' + clock(run.best)
          : ''
    timer.innerHTML =
      (flood
        ? '<small class="' +
          (clearance < 3 && run.time > 3 ? 'danger' : '') +
          '">Water ' +
          Math.max(0, clearance).toFixed(1) +
          ' m below</small>'
        : '') +
      (target ? '<small>' + target + '</small>' : '') +
      icon('timer') +
      clock(run.time)
    if (remaining > 0) tip = run.course.description
    else if (flood && rig.options.tips) {
      if (run.index < 2) tip = 'Outrun the flood · Hold <kbd>W + Shift + E</kbd> to climb'
      else if (run.index < 4 && !run.caughtAt) tip = 'Catch the gold moth to pause the flood'
      else if (run.index === 3) tip = 'Turn left at the far roof · Jump or zip across'
      else if (run.index === 4) tip = 'Cross to the amber tower · Hold <kbd>E</kbd> to climb'
      else if (run.index === 5)
        tip =
          run.course.gates.length === 6
            ? 'Hold <kbd>W + Shift + E</kbd> to the summit'
            : 'Climb to the crown · Release <kbd>E</kbd> at the top'
      else if (run.index === 6) tip = 'Zip straight across to the teal tower'
      else if (run.index < 9) tip = 'Cross the narrow bridge · Turn left at gate 9'
      else if (run.index === 9) tip = 'Jump or zip left to the amber wall'
      else if (run.index === 10) tip = 'Turn right at the roof · Aim for the lower landing'
      else if (run.index === 11) tip = 'Sprint and jump to the lower roof'
      else if (run.index === 12) tip = 'Aim high · Zip to the pink beacon'
      else tip = 'Hold <kbd>W + Shift + E</kbd> to the summit'
    } else if (run.course.type === 'Precision')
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
    if (hint === 0 && !combo.moths && p.grounded && !p.web) tip = 'Chase gold moths &nbsp; · &nbsp; ' + tip
  }
  if (rig.options.tips && p.web?.kind === 'swing')
    tip = 'Release <kbd>Left mouse</kbd> on the gold flash for a boost'
  if (rig.options.tips && sling) tip = 'Release <kbd>Q</kbd> to launch &nbsp; · &nbsp; <kbd>E</kbd> Cancel'
  if (p.wall && rig.options.tips)
    tip = '<kbd>Space</kbd> Wall jump · Hold for height &nbsp; · &nbsp; <kbd>E</kbd> Climb'
  if (!locked && !fallback) tip = 'Click the city to capture the mouse &nbsp; · &nbsp; <kbd>Esc</kbd> Pause'
  if (fallback && tip.includes(hints[0])) tip = tip.replace('<kbd>Mouse</kbd> Look', '<kbd>Arrows</kbd> Look')
  if (fallback && run && remaining > 0) tip += ' &nbsp; · &nbsp; Arrows to look'
  tips.hidden = !tip
  if (tips.innerHTML !== tip) tips.innerHTML = tip
}
