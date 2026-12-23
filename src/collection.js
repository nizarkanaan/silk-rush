import { looks } from './looks.js'
import { brood } from './rescue.js'

// Keep ownership and the balance in the same local save as the equipped items.
export const items = {
  look: looks,
  wing: [
    { id: 'silk', name: 'Silk', colors: ['#29dcef', '#ffdc84'], price: 0 },
    { id: 'monarch', name: 'Monarch', colors: ['#ff6233', '#ffe779'], price: 8 },
    { id: 'aurora', name: 'Aurora', colors: ['#be65ff', '#53ffff'], price: 12 },
    { id: 'dragon', name: 'Dragon', colors: ['#be144a', '#ff8036'], price: 18 },
    { id: 'starling', name: 'Starling', colors: ['#ed2457', '#ffd167'], goal: 'Glide 100 m' },
  ],
  trail: [
    { id: 'silk', name: 'Silk', colors: ['#67dfff', '#ffcd69'], price: 0 },
    { id: 'nova', name: 'Nova', colors: ['#8047ff', '#ffc6ff'], price: 5 },
    { id: 'blaze', name: 'Blaze', colors: ['#e5362d', '#ffda3b'], price: 10 },
    { id: 'prism', name: 'Prism', colors: ['#58fff0', '#ff76cc'], price: 15 },
    { id: 'comet', name: 'Comet', colors: ['#1c71e0', '#58ffe3'], goal: 'Reach Flow' },
  ],
}
export function earnedLooks(options, best, rescued) {
  const unlocked = {
    gold: true,
    bloom: options.raced,
    volt: best >= 1000,
    riptide: options.escaped,
    eclipse: options.flew,
    frost: rescued >= 5,
    orb: rescued === brood.length,
    peacock: options.fastGlide,
    tarantula: options.moths >= 10,
  }
  return looks.filter(({ id }) => unlocked[id])
}

export function owns(options, item) {
  return item.price === 0 || options.owned.includes(item.id)
}

export function loadCollection(options, rescued) {
  // Credit existing rescue saves, once. A zero balance means the player spent it.
  if (!Number.isSafeInteger(options.dew) || options.dew < 0) options.dew = 4 * rescued
  if (!Number.isSafeInteger(options.moths) || options.moths < 0) options.moths = 0
  if (!Array.isArray(options.owned)) options.owned = []
  for (const slot of ['wing', 'trail']) {
    const equipped = items[slot].find((item) => item.id === options[slot])
    if (!equipped || !owns(options, equipped)) options[slot] = 'silk'
  }
}

export function equip(options, slot, id, buy = false) {
  if (slot !== 'wing' && slot !== 'trail') return false
  const item = items[slot].find((i) => i.id === id)
  if (!item) return false
  if (!owns(options, item)) {
    if (item.goal || !buy || options.dew < item.price) return false
    options.dew -= item.price
    options.owned.push(item.id)
  }
  options[slot] = id
  return true
}

export function rewardRun(options, run) {
  if (!run.finished || run.failed || run.reward) return
  run.reward = run.newBest ? 8 : 5
  if (run.course?.freePitch) run.reward += Math.floor((run.clean ?? 0) / 3)
  options.dew += run.reward
}
