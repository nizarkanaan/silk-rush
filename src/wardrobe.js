import { icon } from './icons.js'
import { lookBadge } from './looks.js'
import { items, owns } from './collection.js'

const labels = { look: 'Spiders', wing: 'Wings', trail: 'Trails' }
const dew = icon('dew')
export function badge(slot, item) {
  if (slot === 'look') return lookBadge(item)
  const {
    id,
    colors: [a, b],
  } = item
  const wing = `<path d="M42 31 Q32 14 3 10 Q11 19 9 30 Q21 29 19 44 Q34 40 36 54 L42 40Z" fill="url(#${id})" stroke="${b}" stroke-width="2"/>
  <path d="M42 36 4 11 M42 36 9 30 M42 36 19 44 M42 36 36 54 M24 18Q28 26 25 33Q32 34 31 45" stroke="#141127" stroke-opacity=".76" stroke-width="2"/>`
  return `<svg class="lookBadge" aria-hidden="true" viewBox="0 0 84 64" fill="none">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
    ${
      slot === 'wing'
        ? wing + '<g transform="translate(84 0) scale(-1 1)">' + wing + '</g>'
        : (id === 'prism' ? ['#fc5b81', '#ffd461', '#69fced', '#cf6afa'] : [a, b, '#ffffff'])
            .map(
              (c, i) =>
                `<path fill="${c}" d="M3 ${55 - i * 7} Q24 ${17 - i * 7} 55 ${39 - i * 7} T82 ${31 - i * 7} Q78 ${57 - i * 7} 48 ${41 - i * 7} T3 ${55 - i * 7}"/>`,
            )
            .join('')
    }
    </svg>`
}
export function wardrobe(options, available, view, back) {
  const { slot } = view
  const tabs = Object.entries(labels)
    .map(([id, label]) => `<button data-action="tab-${id}" aria-pressed="${slot === id}">${label}</button>`)
    .join('')
  const help =
    slot === 'trail' && (!options.effects || options.reduceTilt)
      ? 'Trails need enhanced graphics and full camera tilt'
      : slot === 'trail'
        ? 'Trails appear at speed in third person'
        : slot === 'look'
          ? 'Select a spider to see its new goals'
          : 'Earn Dew from moths, rescues and races'
  const tiles = items[slot]
    .map((item) => {
      const open = slot === 'look' ? available.includes(item) : owns(options, item)
      const selected = options[slot] === item.id
      const action = slot + '-' + item.id
      const caption = open
        ? selected
          ? icon('check') + ' Equipped'
          : 'Equip'
        : item.goal
          ? icon('lock') + item.goal
          : dew + item.price + ' Dew'
      return `<div data-preview="${item.id}">
    <button class="look" style="--accent:${item.colors[1]}" data-action="${action}" aria-pressed="${selected}" data-owned="${open}">
      ${badge(slot, item)}<strong>${item.name}</strong><small>${caption}</small>
    </button></div>`
    })
    .join('')
  return `<div class="panel collection">
      <header><h1>Your spider</h1><b>${dew} ${options.dew} Dew</b></header>
      <nav>${tabs}</nav>
      <div class="looks ${slot}Grid">${tiles}</div>
      <footer>${back}<small>${help}</small></footer>
    </div>
    <div id="turntable" aria-label="Drag to rotate spider"></div>
    <div id="inspect"></div>`
}

export function inspect(options, available, view) {
  const { slot } = view
  const item = items[slot].find((i) => i.id === view[slot])
  const unlocked = slot === 'look' ? available.includes(item) : owns(options, item)
  const selected = item.id === options[slot]
  const owned = selected ? 'Equipped' : 'Select to equip'
  let status = unlocked ? owned : item.goal
  if (view.upgraded && item.id === 'gold') status = 'New spider goals · Gear and records kept'
  if (!unlocked && item.goal) {
    const { progress } = options
    const n = options.rescued?.length ?? 0
    const detail = {
      bloom: 'Finish different courses · ' + progress.courses.length + ' / 3',
      volt: 'Single combo · ' + progress.combo.toLocaleString() + ' / 15,000 pts',
      tarantula: progress.moths + ' / 75 moths · ' + progress.chases + ' / 5 golden chases',
      orb: n + ' / 9 rescues · ' + progress.lines.length + ' / 3 secret lines',
      frost: n + ' / 8 rescues · ' + progress.perfect + ' / 10 perfect releases',
      peacock: 'One glide · ' + progress.glide + ' / 300 m',
      riptide: 'Catch the gold moth and beat High Tide in 26 s',
      eclipse: 'Night Flight in 21 s · ' + progress.centers + ' / 12 bullseyes on gold runs',
    }
    if (detail[item.id]) status = detail[item.id]
    if (item.goal === 'Weekly reward')
      status =
        progress.week.reward === item.id
          ? 'This week · Finish all missions on 3 days'
          : 'Rotating weekly reward'
  }
  const forSale = !unlocked && !item.goal
  if (forSale)
    status =
      options.dew < item.price
        ? 'Earn ' + (item.price - options.dew) + ' more Dew'
        : 'Unlock & equip · ' + item.price + ' Dew'
  const button = forSale && options.dew >= item.price
  const el = document.querySelector('#inspect')
  el.style.setProperty('--accent', item.colors[1])
  el.innerHTML = `<small>Drag to rotate</small><h2>${item.name}</h2>${button ? `<button data-action="buy-${item.id}">${dew} ${status}</button>` : `<strong>${unlocked && selected ? icon('check') : unlocked ? '' : icon('lock')}${status}</strong>`}`
  view.color = item.colors[1]
}
