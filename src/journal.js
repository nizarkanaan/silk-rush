import { items } from './collection.js'
import { badge } from './wardrobe.js'
import { icon } from './icons.js'
import { mastery, milestones, dailyBonus, rewardName } from './progression.js'

function rewardBadge(id) {
  for (const [slot, list] of Object.entries(items)) {
    const item = list.find((i) => i.id === id)
    if (item) return badge(slot, item)
  }
  return icon('dew')
}
function meter(value, max) {
  return `<i class="track"><i style="width:${max ? (value * 100) / max : 100}%"></i></i>`
}

export function journalButton(progress) {
  return `<button class="today missions" data-action="missions"><span><small>Lv ${progress.level} · ${progress.done}/3</small>Missions</span>${icon(progress.done === 3 ? 'check' : 'arrow')}</button>`
}

function xpBar(progress) {
  const { level, xp, goal } = mastery(progress.data.xp)
  return `<header><strong>Level ${level}</strong>${goal ? xp + ' / ' + goal + ' XP' : 'Max mastery'}</header>${meter(xp, goal)}`
}

export function journal(progress) {
  const { counts, week } = progress.data
  const days = week.days.length
  const goals = progress.tasks
    .map(([key, goal, label]) => {
      const n = counts[key] ?? 0
      return `<div class="task ${n === goal ? 'complete' : ''}"><b>${label}</b><span>${n === goal ? icon('check') : Math.floor(n) + ' / ' + goal}</span>${meter(n, goal)}</div>`
    })
    .join('')
  const path = milestones
    .map((id, i) => {
      const level = (i + 1) * 5
      return `<div class="${progress.level >= level ? 'complete' : ''}">${rewardBadge(id)}<b>Lv ${level}</b>${rewardName(id)}</div>`
    })
    .join('')
  return `<section class="journal">
    <div class="mastery">${xpBar(progress)}
    <div class="path">${path}</div>
    <div class="hint">Earn XP by travelling, racing and completing missions.</div></div><div class="objectives">
    <header><strong>Open World · ${progress.done}/3</strong>${icon('dew')} +${dailyBonus} Dew ${progress.done === 3 ? 'earned' : 'for all three'}</header>
    ${goals}
    <div class="week">${rewardBadge(week.reward)}<header><strong>${rewardName(week.reward)}</strong>${days >= 3 ? 'Earned ' + icon('check') : days + ' / 3 days'}</header>
    ${meter(Math.min(days, 3), 3)}
    ${days >= 3 ? 'Weekly goal complete. Your reward is saved.' : 'Clear all three missions on any three days this week.'}</div>
    <div class="hint">New missions at midnight UTC · New week on Monday</div></div>
  </section>`
}

export function recap(progress, label) {
  const { distance, tricks, records, dew, xp } = progress.summary
  const meters = distance >= 1000 ? (distance / 1000).toFixed(2) + ' km' : Math.floor(distance) + ' m'
  const stats = [
    [meters, 'Travelled'],
    [tricks, 'Tricks'],
    [records, 'Records'],
    ['+' + dew, 'Dew'],
  ]
  const next = Math.floor(progress.level / 5)
  return `<section class="journal recap">
    <header><strong>${label}</strong>${xp ? '+' + xp + ' XP' : ''}</header>
    <div class="totals">${stats.map(([value, key]) => `<div><b>${value}</b>${key}</div>`).join('')}</div>
    ${xpBar(progress)}
    ${next < milestones.length ? '<div class="hint">Next · ' + rewardName(milestones[next]) + ' at level ' + (next + 1) * 5 + '</div>' : ''}
  </section>`
}
