import { journal, journalButton, recap } from './journal.js'
import { boardUrl } from './board.js'
import { lines } from './lines.js'
import { scorecard } from './scorecard.js'
import { asset } from './assets.js'
import { icon } from './icons.js'
import { courses, readBest } from './courses.js'
import { diveCourse } from './flight.js'
import { dailyCourse } from './daily.js'
import { wardrobe, inspect } from './wardrobe.js'
import { cityMap } from './map.js'

export const $ = (selector) => document.querySelector(selector)
export function clock(n) {
  const centis = Math.floor(n * 100 + 1e-7)
  const pad = (num) => String(num).padStart(2, '0')
  return pad(Math.floor(centis / 6000)) + ':' + pad(Math.floor(centis / 100) % 60) + '.' + pad(centis % 100)
}
function button(id, graphic, label, primary = false) {
  return `<button class="modeBtn ${primary ? 'primary' : ''}" data-action="${id}">${icon(graphic)}<span>${label}</span>${icon('arrow')}</button>`
}
const small = (id, graphic, label) =>
  `<button class="link" data-action="${id}">${icon(graphic)}${label}</button>`
const links = `<div class="links">${small('controls', 'keyboard', 'Controls')}<i></i>${small('looks', 'silk', 'Spider')}<i></i>${small('records', 'cup', 'Records')}<i></i>${small('settings', 'gear', 'Settings')}</div>`
const dayLabel = (c) => (c.day ? 'Daily · ' + c.day : c.type)
function dailyButton(progress) {
  const daily = dailyCourse()
  const best = readBest(daily)
  return `<div class="dailyRow"><button class="today" data-action="daily"><span><small>Daily challenge</small>${daily.name}</span>
    <b>${best ? clock(best) : icon('arrow')}</b></button>${journalButton(progress)}</div>`
}
const back = small('back', 'back', 'Back')
const home = button('home', 'home', 'Main menu')
const restart = button('retry', 'reset', 'Restart')
const touchControls = [
  ['Left stick', 'Move or steer. Push to the edge to sprint.'],
  ['Swipe', 'Look around and aim. Gold means a web can attach.'],
  ['Jump', 'Tap to leap or kick off a wall. Hold for height.'],
  ['Swing', 'Hold to swing. Release on the gold flash for a boost.'],
  ['Zip', 'Hold to pull in. Let go early to coast.'],
  ['Climb', 'Hold while moving to grip a wall or round an edge.'],
  ['Sling', 'Hold on a roof to draw two webs. Release to launch.'],
  ['Wings', 'Tap to glide in Open World. Look down to gain speed or up to climb. Tap again to fold.'],
  ['Trick', 'Tap in the air. Steer sideways to roll or back to flip.'],
  ['Dive', 'Hold in midair for a steep drop.'],
  ['Top bar', 'Tap the eye to switch views or the map to travel in Open World.'],
  ['Pause', 'Respawn, restart a race or turn on Moonlight in Settings.'],
]
export function courseDescription(course) {
  const pad = document.documentElement.classList.contains('gamepad')
  if (course.freePitch && pad)
    return 'Right stick to steer. Dive for speed, pull up for height. Earn extra Dew for bullseyes.'
  if (course.freePitch && document.documentElement.classList.contains('touch'))
    return 'Swipe to fly. Dive for speed, pull up for height. Every 3 bullseyes earn 1 extra Dew on finish.'
  if (pad)
    return course.description
      .replace('W + Shift + E', 'forward + X')
      .replace('the mouse or A / D', 'either stick')
      .replace('right mouse', 'LT')
      .replace(/\bE\b/g, 'X')
  if (!document.documentElement.classList.contains('touch')) return course.description
  if (course.type === 'Flight')
    return 'Swipe or steer through the rings. Aim for the center to speed up. Three misses end the run.'
  if (course.type === 'Survival') return 'Push forward and hold Climb. At gate 4, jump or zip left.'
  if (course.id === 'spire') return 'Push the stick all the way up and hold Climb to reach the roof.'
  if (course.id === 'skyline') return 'Jump between rooftops. Hold Climb to catch an edge or Zip to pull up.'
  return course.description.replace('right mouse', 'Zip').replace(/([Hh]old) E\b/, '$1 Climb')
}
const padControls = [
  ['Left stick', 'Move · Push to the edge to sprint'],
  ['Right stick', 'Look or steer a flight'],
  ['RT / LT', 'Hold to swing / zip · Release to coast'],
  ['A', 'Jump or wall kick · Hold for height'],
  ['X', 'Climb or detach'],
  ['B', 'Dive · Back in menus'],
  ['LB / RB', 'Hold for slingshot / silk wings'],
  ['Right stick click', 'Trick in midair · steer to choose'],
  ['Y', 'Switch camera'],
  ['D-pad ↑ / ↓', 'Respawn / retry race'],
  ['Select / Start', 'Map / pause and resume'],
  ['D-pad / A', 'Navigate menus / select'],
]
const controls = [
  ['W A S D', 'Crawl or steer in air'],
  ['Mouse or arrows', 'Look around'],
  ['Shift', 'Sprint, vault and run off edges'],
  ['Space', 'Jump or wall kick · Hold for height'],
  ['Shift + Space', 'Hold while moving to chain jumps'],
  ['E', 'Hold to climb · Tap to grab or detach'],
  ['Left mouse', 'Hold to swing, release to fly'],
  ['Right mouse', 'Hold to zip, release to coast'],
  ['Q', 'Hold on a surface, release to slingshot'],
  ['X or Ctrl', 'Hold in free fall to dive'],
  ['G', 'Air trick · A / D to roll, S to backflip'],
  ['V', 'Glide · look down to speed up, up to climb'],
  ['N', 'Switch sunset and moonlight'],
  ['C', 'Switch camera'],
  ['M', 'Open World map and quick travel'],
  ['R', 'Return to a safe point'],
  ['T', 'Instant retry in a timed event'],
  ['Esc', 'Pause or resume'],
  ['F', 'Toggle fullscreen'],
]

export function tools(options) {
  const tool = (id, label, graphic) => {
    const b = $('[data-action=' + id + ']')
    b.title = label
    b.setAttribute('aria-label', label)
    b.innerHTML = icon(graphic)
  }
  tool('sound', options.sound ? 'Mute sound' : 'Enable sound', options.sound ? 'audio' : 'muted')
  tool(
    'full',
    document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
    document.fullscreenElement ? 'exit' : 'full',
  )
}

export function show(
  page,
  run,
  options,
  previous,
  { map, position, combo, rescue, available, invite, view, progress, recapVisible },
) {
  const screen = $('#screen')
  const pad = document.documentElement.classList.contains('gamepad')
  const touch = document.documentElement.classList.contains('touch')
  if (screen.dataset.page !== page) screen.scrollTop = 0
  screen.dataset.page = page
  const game = ['playing', 'countdown'].includes(page)
  const backdrop =
    ['pause', 'result', 'map'].includes(page) ||
    (previous === 'pause' && ['settings', 'controls', 'records', 'missions'].includes(page))
  $('#art').hidden = game || backdrop || page === 'looks'
  $('#hud').hidden = !game
  $('#tools').hidden = game
  screen.hidden = game
  screen.className = backdrop ? 'overlay' : page === 'home' ? '' : 'shade'
  if (backdrop && options.effects) screen.classList.add('focused')
  if (game) {
    screen.innerHTML = ''
    $('#mode').innerHTML = run
      ? `${icon('flag')}<span>${run.course.day ? 'Daily · ' : ''}${run.course.name}</span><b id="progress"></b>`
      : icon('globe') +
        'Open World' +
        (touch ? '' : pad ? ' <b>Select · Map</b>' : ' <b>M · Map</b>') +
        '<b id="caught" hidden></b><b id="wallet"></b>'
    $('#clock').hidden = !run
    $('#marker').hidden = !run
    return
  }
  const panel = (heading, html) => `<div class="panel"><h1>${heading}</h1>${html}</div>`
  if (page === 'map') screen.innerHTML = cityMap(map, position, rescue)
  if (page === 'home')
    screen.innerHTML = `<div class="mainMenu">
    <img class="logo" src="${asset('silk-rush.svg')}" alt="Silk Rush">
    ${button('explore', 'globe', 'Open World', true)}
    ${button('races', 'cup', 'Races &amp; Challenges')}
    <div class="featured">${button('tide', 'tide', 'High Tide')}${button('flight', 'wings', 'Night Flight')}</div>
    ${dailyButton(progress)}
    ${links}</div>${recapVisible ? '<aside class="wrapup">' + recap(progress, 'Session recap') + '</aside>' : ''}`
  if (page === 'invite') {
    const { course, beat, height } = invite
    screen.innerHTML = panel(
      course.name,
      `<h2>${dayLabel(course)}</h2>
      ${beat ? '<p class="target">Time to beat</p><div class="result">' + clock(beat / 100) + '</div>' : height ? '<h2>Can you climb past ' + height + ' m?</h2>' : ''}
      <p>${courseDescription(course)}</p>
      <div class="stack">${button('accept', 'play', 'Take challenge', true)}${home}</div>`,
    )
  }
  if (page === 'looks') {
    screen.className = 'studio'
    screen.innerHTML = wardrobe(options, available, view, back)
    inspect(options, available, view)
  }
  if (page === 'missions')
    screen.innerHTML = panel(
      'Daily missions',
      journal(progress) +
        '<div class="eventLinks">' +
        back +
        (boardUrl && previous !== 'pause' ? small('leaders', 'cup', 'Daily leaderboard') : '') +
        '</div>',
    )
  if (page === 'leaders')
    screen.innerHTML = panel(
      'Daily leaderboard',
      '<h2>' +
        dailyCourse().name +
        ' · ' +
        dailyCourse().day +
        '</h2><div id="board" aria-live="polite"></div><div class="eventLinks">' +
        back +
        small('daily', 'day', 'Play daily') +
        '</div>',
    )
  if (page === 'records')
    screen.innerHTML = panel('Personal records', scorecard(options, combo, lines, clock) + back)
  if (page === 'races')
    screen.innerHTML = panel(
      'Races &amp; Challenges',
      `<div class="courses">${[diveCourse, ...courses]
        .map((c, i) => {
          const best = readBest(c)
          return `<button class="course" data-action="${c === diveCourse ? c.id : 'race-' + (i - 1)}">
      <strong>${c.name}</strong><b>${best ? icon('check') + clock(best) : c.type}</b>
      <span>${c === diveCourse ? 'Dive from 268 m and skim under the bridge.' : courseDescription(c)}</span>
      <small>${c.gates.length} ${c.freePitch ? 'rings' : 'gates'} &nbsp; / &nbsp; Gold ${clock(c.gold)}</small>${icon('arrow')}</button>`
        })
        .join(
          '',
        )}</div><div class="eventLinks">${small('daily', 'day', 'Daily challenge')}${small('tide', 'tide', 'High Tide')}${small('flight', 'wings', 'Night Flight')}</div>` +
        back,
    )
  if (page === 'settings')
    screen.innerHTML = panel(
      'Settings',
      `
    <div class="prefs">
    <label for="sens">Look sensitivity <b id="sval">${options.sensitivity.toFixed(1)}×</b></label>
    <input type="range" id="sens" min=".3" max="2.5" step=".1" value="${options.sensitivity}">
    ${[
      ['ghost', 'Show personal best ghost'],
      ['reduceTilt', 'Reduce camera tilt'],
      ['effects', 'Enhanced graphics'],
      ['sound', 'Game audio'],
      ['music', 'Music'],
      ['tips', 'Movement tips'],
      ['night', 'Moonlight'],
      ['track', 'Spiderling markers'],
    ]
      .map(
        ([id, text]) =>
          `<label>${text}<input type="checkbox" id="${id}" ${options[id] ? 'checked' : ''}></label>`,
      )
      .join('')}
      <div class="weatherPick">Weather <button class="link" data-action="weather">${options.weather} ${icon('arrow')}</button></div>
    </div>` + back,
    )
  if (page === 'controls')
    screen.innerHTML = panel(
      'Controls',
      `<div class="controls">${(pad ? padControls : touch ? touchControls : controls)
        .map(([key, label]) => `<div><kbd>${key}</kbd>${label}</div>`)
        .join('')}</div>
    <p>${pad ? 'Use either stick to steer through Sunburst Dive. In Open World, hold RB and look down for speed or up to climb.' : touch ? 'Hold Swing or Zip and drag toward a gold target to catch it. For a first glide, open the map and launch from Zenith Row.' : 'Aim at a gold reticle to fire. Release a swing on the gold flash for extra speed. E cancels a web. Open World · Rescue eight spiderlings and time ten perfect releases for Frost. Use M to launch from Zenith Row. Press a gamepad button to use a controller.'}</p>` +
        back,
    )
  if (page === 'pause')
    screen.innerHTML = panel(
      'Paused',
      `${!run ? recap(progress, 'This session') : ''}
      <div class="stack">
    ${button('resume', 'play', 'Resume', true)}
    ${touch && run && (run.water === null || run.spawn.position.y > run.water) ? button('reset', 'flag', 'Last checkpoint') : ''}
    ${run ? restart + button('races', 'flag', 'Change course') : button('map', 'globe', 'City map') + button('reset', 'reset', 'Respawn')}
    ${home}${!run ? journalButton(progress) : ''}${links}</div>`,
    )
  if (page === 'result') {
    const tide = run.water !== null
    const title = run.failed
      ? run.reason
      : tide
        ? 'Escaped!'
        : run.time <= run.course.gold
          ? 'Gold finish!'
          : 'Course complete'
    let verdict = ''
    if (run.target && !run.failed)
      verdict =
        Math.floor(run.time * 100 + 1e-7) < run.target
          ? 'Target beaten!'
          : 'Target ' + clock(run.target / 100)
    if (run.targetHeight)
      verdict =
        Math.floor(run.peak) > run.targetHeight ? 'Height beaten!' : 'Target ' + run.targetHeight + ' m'
    screen.innerHTML = panel(
      title,
      `
    <h2>${run.course.name}${run.course.day ? ' · ' + run.course.day : ''}</h2>
    <div class="result">${clock(run.time)}</div>
    <p>${tide ? 'Peak ' + Math.floor(run.peak) + ' m &nbsp; / &nbsp; ' : ''}
      ${run.failed ? 'Gate ' + run.index + ' of ' + run.course.gates.length : (run.newBest ? 'New personal best!' : 'Best ' + clock(run.best)) + ' &nbsp; / &nbsp; Gold ' + clock(run.course.gold)}
      ${run.course.type === 'Flight' ? '<br>' + (run.clean ?? 0) + ' / ' + run.course.gates.length + ' bullseyes' : ''}
      ${verdict ? '<br>' + verdict : ''}
      ${run.reward ? '<br><strong class="unlock">+' + run.reward + ' Dew · ' + options.dew + ' saved' + (run.xp ? ' · +' + run.xp + ' XP' : '') + '</strong>' : ''}
      ${run.unlocked?.length ? '<br><strong class="unlock">Unlocked · ' + run.unlocked.join(' + ') + '</strong>' : ''}
    </p>
    <div class="stack">${button('retry', 'reset', pad ? 'Retry · D-pad ↓' : touch ? 'Retry' : 'Retry · T', true)}${button('share', 'share', 'Copy challenge link')}
      ${boardUrl && !run.failed && run.course.day && run.course.day === dailyCourse().day ? '<div class="post">' + small('post', 'cup', 'Post time & ghost') + small('leaders', 'flag', 'Top 10') + '<small>Public replay · Random alias</small></div>' : ''}
      <input id="shareLink" aria-label="Copy this challenge link" hidden readonly>
      <div class="eventLinks">${small('races', 'flag', 'Change course')}${small('home', 'home', 'Main menu')}</div></div>`,
    )
  }
  if (touch) {
    // Keep Back within thumb reach while a long list scrolls independently.
    const nav = screen.querySelector('[data-action=back], [data-action=close-map]')
    if (nav) screen.prepend(nav)
  }
  tools(options)
}
