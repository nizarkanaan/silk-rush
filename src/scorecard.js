import { icon } from './icons.js'

export function scorecard(options, combo, lines, clock) {
  const best = options.records
  const stats = [
    ['Top speed', best.speed.toFixed(1), 'm/s'],
    ['Unbroken run', best.distance, 'm'],
    ['Longest glide', best.glide, 'm'],
    ['Airtime', best.air.toFixed(1), 's'],
    ['Perfect streak', best.perfect, 'in a row'],
    ['Best combo', combo.best.toLocaleString(), 'pts'],
  ]
  const count = lines.filter((line) => best.lines[line.id]).length
  const milestone = (id, name, goal) => {
    const earned = options.owned.includes(id)
    return `<span class="${earned ? 'earned' : ''}">${icon(earned ? 'check' : 'lock')}<b>${name}</b> ${earned ? 'Unlocked' : goal}</span>`
  }
  return `<section class="scorecard">
    <header>Open World <span>${icon('wings')} ${best.chases} golden ${best.chases === 1 ? 'chase' : 'chases'} won</span></header>
    <div class="numbers">${stats.map(([name, value, unit]) => `<div><small>${name}</small><strong>${value}</strong> ${unit}</div>`).join('')}</div>
    <div class="milestones">${milestone('starling', 'Starling wings', 'Glide 100 m')}${milestone('comet', 'Comet trail', 'Reach ×8 Flow')}</div>
    <header>Secret lines <span>${count} / ${lines.length}</span></header>
    <div class="findLines">${lines
      .map((line) => {
        const time = best.lines[line.id]
        return `<div><i>${time ? icon('check') : ''}</i><span><strong>${line.name}</strong>${line.hint}</span><b>${time ? clock(time) : '—'}</b></div>`
      })
      .join('')}</div>
  </section>`
}
