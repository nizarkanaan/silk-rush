import { asset } from './assets.js'
import { icon } from './icons.js'
import { courses, readBest } from './courses.js'
import { dailyCourse } from './daily.js'
import { looks, lookBadge } from './looks.js'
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
const links = `<div class="links">${small('controls', 'keyboard', 'Controls')}<i></i>${small('settings', 'gear', 'Settings')}</div>`
const dayLabel = (c) => (c.day ? 'Daily · ' + c.day : c.type)
function dailyButton() {
  const daily = dailyCourse()
  const best = readBest(daily)
  return `<button class="today" data-action="daily">${icon('day')}<span><small>Daily challenge</small>${daily.name}</span>
    <b>${best ? icon('check') + clock(best) : 'Play' + icon('arrow')}</b></button>`
}
const back = small('back', 'back', 'Back')
const home = button('home', 'home', 'Main menu')
const restart = button('retry', 'reset', 'Restart')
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
  ['V', 'Hold to glide in Open World'],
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

export function show(page, run, options, previous, { map, position, combo, rescue, available, invite }) {
  const screen = $('#screen')
  const game = ['playing', 'countdown'].includes(page)
  const backdrop =
    ['pause', 'result', 'map'].includes(page) ||
    (previous === 'pause' && ['settings', 'controls'].includes(page))
  $('#art').hidden = game || backdrop
  $('#hud').hidden = !game
  $('#tools').hidden = game
  screen.hidden = game
  screen.className = backdrop ? 'overlay' : page === 'home' ? '' : 'shade'
  if (backdrop && options.effects) screen.classList.add('focused')
  if (game) {
    screen.innerHTML = ''
    $('#mode').innerHTML = run
      ? `${icon('flag')}<span>${run.course.day ? 'Daily · ' : ''}${run.course.name}</span><b id="progress"></b>`
      : icon('globe') + 'Open World <b>M · Map</b><b id="caught" hidden></b>'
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
    ${dailyButton()}
    <div class="links">${small('controls', 'keyboard', 'Controls')}<i></i>${small('looks', 'silk', 'Spider')}<i></i>${small('settings', 'gear', 'Settings')}</div></div>`
  if (page === 'invite') {
    const { course, beat, height } = invite
    screen.innerHTML = panel(
      course.name,
      `<h2>${dayLabel(course)}</h2>
      ${beat ? '<p class="target">Time to beat</p><div class="result">' + clock(beat / 100) + '</div>' : height ? '<h2>Can you climb past ' + height + ' m?</h2>' : ''}
      <p>${course.description}</p>
      <div class="stack">${button('accept', 'play', 'Take challenge', true)}${home}</div>`,
    )
  }
  if (page === 'looks')
    screen.innerHTML = panel(
      'Your spider',
      `<div class="looks">${looks
        .map((l) => {
          const open = available.includes(l)
          const selected = l.id === options.look
          return `<button class="look" data-action="look-${l.id}" style="--accent:${l.colors[1]}" aria-pressed="${selected}" ${open ? '' : 'disabled'}>
        ${lookBadge(l)}<strong>${l.name}</strong><small>${open ? (selected ? icon('check') + ' Equipped' : 'Equip') : icon('lock') + l.goal}</small>
      </button>`
        })
        .join('')}</div><p>Colors only. Every spider moves at the same speed.</p>${back}`,
    )
  if (page === 'races')
    screen.innerHTML = panel(
      'Races &amp; Challenges',
      `<div class="courses">${courses
        .map((c, i) => {
          const best = readBest(c)
          return `<button class="course" data-action="race-${i}">
      <strong>${c.name}</strong><b>${best ? icon('check') + clock(best) : c.type}</b>
      <span>${c.description}</span>
      <small>${c.gates.length} gates &nbsp; / &nbsp; Gold ${clock(c.gold)}</small>${icon('arrow')}</button>`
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
    </div>` + back,
    )
  if (page === 'controls')
    screen.innerHTML = panel(
      'Controls',
      `<div class="controls">${controls
        .map(([key, label]) => `<div><kbd>${key}</kbd>${label}</div>`)
        .join('')}</div>
    <p>Aim at a gold reticle to fire. Release a swing on the gold flash for extra speed. E cancels a web. Open World · Fly close to rescue spiderlings and unlock Frost. Use M to launch from the beacon. Middle-drag also turns the camera.</p>` +
        back,
    )
  if (page === 'pause')
    screen.innerHTML = panel(
      'Paused',
      `${!run && combo.best ? `<h2>Best combo · ${combo.best.toLocaleString()} pts</h2>` : ''}
      <div class="stack">
    ${button('resume', 'play', 'Resume', true)}
    ${run ? restart + button('races', 'flag', 'Change course') : button('map', 'globe', 'City map') + button('reset', 'reset', 'Respawn')}
    ${home}${links}</div>`,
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
      ${run.unlocked?.length ? '<br><strong class="unlock">Unlocked · ' + run.unlocked.join(' + ') + '</strong>' : ''}
    </p>
    <div class="stack">${button('retry', 'reset', 'Retry · T', true)}${button('share', 'share', 'Copy challenge link')}
      <input id="shareLink" aria-label="Copy this challenge link" hidden readonly>
      <div class="eventLinks">${small('races', 'flag', 'Change course')}${small('home', 'home', 'Main menu')}</div></div>`,
    )
  }
  tools(options)
}
