import { $, clock, courseDescription } from './screens.js'
import { icon } from './icons.js'
import { MAX_RUN, SPRINT } from './movement.js'
import { LINK_TIME } from './combo.js'

const reticle = $('#reticle'),
  marker = $('#marker'),
  feedback = $('#message'),
  timer = $('#clock')
const countdown = $('#counter'),
  streak = $('#combo'),
  record = $('#record'),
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
  'Press <kbd>N</kbd> to switch between moonlight and sunset',
  'In Open World, use <kbd>M</kbd> to launch from Zenith Row at 268 m, then hold <kbd>V</kbd> to glide',
  'Tap <kbd>G</kbd> in midair · Steer for flips and rolls',
  'Link moves to ×8 for Flow · Keep moving for double points',
]
const padHints = [
  'Left stick to move · Right stick to look',
  'Tap A to jump · Hold for extra height',
  'Push the left stick to the edge to sprint',
  'Aim high for gold · Hold RT to swing',
  'Hold LT to zip · Release to coast',
  'Hold LT to the wall to stick',
  'Hold X to wrap over edges',
  'Y Switch view · D-pad up Respawn · Start Pause',
  'Hold LB on a roof · Release to launch',
  'Hold B in midair to dive, then swing',
  'Pause for settings and moonlight',
  'Select → Zenith Row for a high launch',
  'Right stick click in midair for tricks',
  'Link moves to ×8 for Flow · Keep moving for double points',
]
const phoneHints = [
  'Left stick to move · Swipe to look',
  'Hold Jump for extra height',
  'Push the stick to the rim to sprint',
  'Aim high for gold · Hold Swing',
  'Hold Zip · Release to coast',
  'Hold Zip to the wall to stick',
  'Hold Climb to wrap over edges',
  'Tap the eye to switch view',
  'Hold Sling on a roof · Release to launch',
  'Hold Dive in midair · Catch a swing',
  'Pause for settings and moonlight',
  'Map → Zenith Row for a high launch',
  'Tap Trick in midair · Steer to roll',
  'Link moves to ×8 for Flow · Keep moving for double points',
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
  if (p.trick) return p.trick.name
  if (p.gliding) return p.v.y > 1 ? 'Pulling up' : p.v.y < -10 ? 'Diving' : 'Gliding'
  if (p.diving) return 'Diving'
  if (p.web?.kind === 'sling') return 'Slingshot'
  if (p.web) return p.web.kind === 'swing' ? 'Swinging' : 'Zipping'
  if (p.wall) return p.grounded ? 'At wall' : 'Wall slide'
  if (!p.grounded) return 'Airborne'
  if (p.carrier?.name === 'Coaster') return 'Coaster'
  if (p.carrier?.name === 'Cabin') return 'Gondola'
  if (p.carrier?.name === 'Wheel') return 'Ferris wheel'
  if (p.carrier?.name === 'Rail') return 'On the rails'
  if (p.n.y === -1) return 'Ceiling'
  if (!p.n.y) return fast ? 'Wall run' : 'Climbing'
  return fast ? 'Sprinting' : 'Crawling'
}

export function hud(dt, rig, hit, run, remaining, locked, fallback, combo, touch, travel) {
  const mobile = !!touch
  const p = rig.player
  const flight = run?.course.type === 'Flight'
  const freePitch = run?.course.freePitch
  const pad = document.documentElement.classList.contains('gamepad')
  reticle.hidden = flight && !freePitch
  const sling = p.web?.kind === 'sling'
  const perfect = p.web?.perfect
  const charge = p.web?.charge
  reticle.className = flight
    ? 'sight'
    : perfect || charge === 1
      ? 'ready'
      : p.web
        ? 'fired'
        : hit.error
          ? ''
          : 'valid'
  if (p.web?.approach) {
    reticle.classList.add('gather')
    reticle.style.setProperty('--catch', p.web.approach + 'turn')
  }
  cue.hidden = !sling && !perfect
  if (!cue.hidden)
    cue.textContent = perfect
      ? 'Release!'
      : charge === 1
        ? mobile || pad
          ? 'Release!'
          : 'Release Q!'
        : 'Draw · ' + Math.floor(charge * 100) + '%'
  streak.hidden = !!run || !combo.time
  if (!streak.hidden) {
    const result = combo.score + combo.label
    if (streak.dataset.score !== result) {
      streak.dataset.score = result
      streak.classList.toggle('flow', combo.flow)
      streak.querySelector('strong').textContent = combo.flow ? 'Flow' : '×' + combo.multiplier
      streak.querySelector('b').textContent =
        combo.score.toLocaleString() + (combo.flow ? ' · 2× pts' : ' pts')
      streak.querySelector('small').textContent = combo.label
    }
    streak.querySelector('i').style.transform = 'scaleX(' + combo.time / LINK_TIME + ')'
  }
  const notice = !run && rig.records.notice
  record.hidden = !notice
  if (notice) {
    const text = notice.text ?? notice.label + ' · ' + rig.records.best[notice.key] + ' ' + notice.unit
    if (!record.firstChild) record.innerHTML = icon('cup') + '<span></span><b></b>'
    const title = notice.unlock ? 'Unlocked' : 'New record'
    if (record.children[1].textContent !== title) record.children[1].textContent = title
    if (record.lastChild.textContent !== text) record.lastChild.textContent = text
  }
  if (!run) {
    const wallet = $('#wallet')
    if (wallet.dataset.dew !== String(rig.options.dew)) {
      wallet.innerHTML = icon('dew') + rig.options.dew
      wallet.dataset.dew = rig.options.dew
    }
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
  const speed = Math.round(travel)
  const state = flight && remaining > 0 ? 'Ready' : motionLabel(p, speed >= SPRINT)
  const label = mobile ? state : state + '  •  ' + (rig.first ? 'First person' : 'Third person')
  if (motion.textContent !== label) motion.textContent = label
  if (pace.textContent !== String(speed)) pace.textContent = speed
  meter.style.transform = 'scaleX(' + Math.min(1, travel / MAX_RUN) + ')'
  let tip = ''
  const rescue = rig.rescue
  const rescued = $('#rescue')
  rescued.hidden = !!run || !rescue.flash
  if (!rescued.hidden && rescued.dataset.child !== rescue.last.name) {
    rescued.dataset.child = rescue.last.name
    rescued.style.setProperty('--baby', rescue.last.color)
    rescued.innerHTML =
      icon('silk') +
      '<span><strong>' +
      rescue.last.name +
      ' rescued! +4 Dew</strong><small>' +
      (rescue.complete
        ? 'Family reunited · All 9 home'
        : rescue.found.length +
          (mobile || pad ? ' / 9 home · Check map' : ' / 9 home · M to find the others')) +
      '</small></span>'
  }
  const chase = rig.chases.active
  const rare = rig.moths.rare
  const line = rig.lines.active
  const nearby = rig.lines.nearby
  if (!run && (chase || line || rare || nearby)) {
    const objective = chase || line || rare || nearby
    const title = chase
      ? 'Gold moth · ' + Math.ceil(chase.remaining) + 's'
      : line
        ? line.index + 1 + ' / ' + line.total + ' · ' + clock(line.time).slice(0, -1)
        : rare
          ? 'Platinum · ' + Math.ceil(rare.remaining) + 's'
          : nearby.line.name
    marker.hidden = false
    placeMarker(objective.target.clone(), rig, title, !!line)
    if (line) marker.classList.add('diamond')
    else if (nearby && !chase && !rare) marker.classList.add('entry')
    // Don't cover the moth, or the sight line through a gate.
    marker.classList.add('pursuit')
  } else if (!run) {
    const child = rig.options.track && !rescue.flash && rescue.nearest(p.p)
    marker.hidden = !child || child.point.distanceTo(p.p) > 160
    if (!marker.hidden) {
      placeMarker(child.point.clone(), rig, icon('silk') + ' Rescue ' + child.name)
      marker.classList.add('lost')
      // A short toast takes priority over a nearby rescue label.
      if (
        !feedback.hidden &&
        Math.abs(parseFloat(marker.style.left) - 50) < (mobile ? 34 : 15) &&
        Math.abs(parseFloat(marker.style.top) - (mobile ? 32 : 25)) < 10
      )
        marker.hidden = true
      // Leave the bottom of the viewport free for the movement coach.
      if (parseFloat(marker.style.top) > 78) marker.style.top = '78%'
      marker.style.setProperty('--baby', child.color)
    }
  }
  if (run) {
    marker.hidden = remaining > 0
    const g = run.course.gates[run.index]
    $('#progress').textContent = run.index + ' / ' + run.course.gates.length
    if (flight)
      $('#progress').textContent += ' · ' + (3 - (run.misses ?? 0)) + (run.misses === 2 ? ' life' : ' lives')
    const flood = run.water !== null
    const clearance = p.p.y - run.water
    const target = run.target
      ? 'Beat ' + clock(run.target / 100)
      : run.targetHeight
        ? 'Beat ' + run.targetHeight + ' m'
        : run.rival
          ? 'Leader ' + clock(run.rival.best)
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
      (flight && run.clean
        ? '<small>' + run.clean + ' bullseye' + (run.clean > 1 ? 's' : '') + '</small>'
        : '') +
      (target ? '<small>' + target + '</small>' : '') +
      icon('timer') +
      clock(run.time)
    if (remaining > 0) tip = courseDescription(run.course)
    else if (freePitch && rig.options.tips) {
      if (run.index < 2)
        tip =
          (pad ? 'Right stick' : mobile ? 'Swipe' : 'Mouse or WASD') + ' to steer · Aim for the mint center'
      if (run.index === 2) tip = 'Bank right after ring 3'
      if (run.index === 7 || run.index === 8) tip = 'Dive under the bridge'
      if (run.index === 9) tip = 'Pull up!'
    } else if (flight && rig.options.tips && run.index < 3)
      tip = mobile
        ? 'Swipe to steer · Mint center boosts speed'
        : 'Mouse or <kbd>A / D</kbd> to steer &nbsp; · &nbsp; Hit the mint center to boost'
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
      .addScaledVector(g.respawn.up, flight || run.course.type === 'Precision' ? 0 : g.radius * 0.47)
    const title =
      run.index === run.course.gates.length - 1 ? 'Finish' : (flight ? 'Ring ' : 'Gate ') + (run.index + 1)
    placeMarker(point, rig, title, flight)
  } else if (rig.options.tips) {
    elapsed += dt
    if (elapsed > 6) coach(hint)
    tip = (pad ? padHints : mobile ? phoneHints : hints)[hint] ?? ''
    if (!mobile && !pad && hint === 0 && !rescue.found.length && p.grounded)
      tip += ' &nbsp; · &nbsp; <kbd>Right mouse</kbd> Zip'
    if (p.web?.kind === 'zip' && !rescue.found.length)
      tip = 'Hold through arrival, then <kbd>W</kbd> to climb'
    if (p.grounded && !p.n.y && !rescue.found.length) tip = 'Hold <kbd>W</kbd> to climb over the roof'
    if (mobile && p.diving) tip = touch.wings ? 'Release Dive to glide' : 'Aim high and hold Swing'
    else if (p.gliding)
      tip = mobile
        ? 'Look down for speed, up for lift'
        : '<kbd>WASD</kbd> Steer &nbsp; · &nbsp; Look down for speed, pull up for height'
    else if (touch?.wings) tip = p.grounded ? 'Wings ready · Sprint off the edge' : 'Wings ready'
    else if (!p.grounded && !p.web && !p.wall && hint < 5)
      tip = mobile ? 'Tap Wings to glide' : 'Hold <kbd>V</kbd> to spread silk wings'
  }
  if (rig.options.tips && p.web?.kind === 'swing')
    tip = mobile
      ? 'Release Swing on gold for a boost'
      : 'Release <kbd>Left mouse</kbd> on the gold flash for a boost'
  if (rig.options.tips && sling)
    tip = mobile
      ? 'Release Sling to launch'
      : 'Release <kbd>Q</kbd> to launch &nbsp; · &nbsp; <kbd>E</kbd> Cancel'
  if (p.wall && rig.options.tips)
    tip = mobile
      ? 'Jump to kick off · Hold Climb to stick'
      : '<kbd>Space</kbd> Wall jump · Hold for height &nbsp; · &nbsp; <kbd>E</kbd> Climb'
  if (pad && rig.options.tips && !freePitch && remaining <= 0) {
    if (flight && run.index < 3) tip = 'Steer with either stick · Mint center boosts speed'
    else if (p.gliding && !run) tip = 'Look down for speed, up for lift'
    else if (!run && !p.grounded && !p.web) tip = 'Hold RB to glide'
    if (p.web?.kind === 'swing') tip = 'Release RT on gold for a boost'
    if (sling) tip = 'Release LB to launch · X to cancel'
    if (p.wall) tip = 'A to wall jump · Hold X to climb'
  }
  if ((mobile || pad) && tip.includes('<kbd>'))
    tip = tip
      .replace('<kbd>W + Shift + E</kbd>', pad ? 'forward + X' : 'forward + Climb')
      .replace('<kbd>E</kbd>', pad ? 'X' : 'Climb')
      .replace('<kbd>W</kbd>', 'forward')
      .replace('<kbd>Right mouse</kbd>', pad ? 'LT' : 'Zip')
  if (!run && rig.options.tips && !perfect && !sling && !p.wall) {
    if (line) tip = line.line.goal + (line.line.swings ? ' · ' + line.swings + '/' + line.line.swings : '')
    else if (chase) tip = 'Catch the golden moth · +5 Dew'
    else if (rare) tip = 'Catch the platinum moth · +15 Dew'
    else if (nearby && !p.web) tip = 'Secret line · ' + (nearby.line.approach ?? nearby.line.goal)
  }
  if (!mobile && !pad && !locked && !fallback)
    tip = 'Click the city to capture the mouse &nbsp; · &nbsp; <kbd>Esc</kbd> Pause'
  if (!pad && fallback && tip.includes(hints[0]))
    tip = tip.replace('<kbd>Mouse</kbd> Look', '<kbd>Arrows</kbd> Look')
  if (!pad && fallback && run && remaining > 0) tip += ' &nbsp; · &nbsp; Arrows to look'
  tips.hidden = !tip
  if (tips.innerHTML !== tip) tips.innerHTML = tip
}

function placeMarker(point, rig, title, flight = false) {
  const distance = point.distanceTo(rig.player.p)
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
  marker.style.top = flight && !outside ? '13%' : (1 + y) * 50 + '%'
  marker.style.setProperty('--mark-x', marker.style.left)
  marker.style.setProperty('--mark-y', marker.style.top)
  const theta = Math.atan2(y * innerHeight, x * innerWidth)
  const content =
    (outside ? '<i style="transform:rotate(' + theta + 'rad)">' + icon('arrow') + '</i>' : '') +
    title +
    ' · ' +
    Math.ceil(distance) +
    'm'
  if (marker.dataset.content !== content) {
    marker.innerHTML = content
    marker.dataset.content = content
  }
  marker.className = outside ? 'outside' : flight ? 'air' : ''
}
