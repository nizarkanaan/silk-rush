import { items } from './collection.js'

// A short movement goal, a skill goal and a hunt each day. All can be
// completed in Open World even after the one-time rescues are finished.
const pools = [
  [
    ['distance', 2400, 'Travel 2,400 m'],
    ['glide', 900, 'Glide 900 m'],
    ['air', 75, 'Spend 75 s airborne'],
  ],
  [
    ['perfect', 5, 'Time 5 perfect releases'],
    ['flow', 20, 'Spend 20 s in ×8 Flow'],
    ['trick', 12, 'Finish 12 air tricks'],
    ['kick', 10, 'Perform 10 wall kicks'],
  ],
  [
    ['moth', 12, 'Catch 12 moths'],
    ['chase', 2, 'Win 2 golden chases'],
    ['line', 1, 'Finish a secret line'],
    ['moth', 8, 'Catch 8 moths'],
    ['chase', 1, 'Win a golden chase'],
  ],
]
export const milestones = ['pulse', 'widow', 'luna', 'neon', 'regent']
const weekly = ['ripple', 'owl', 'koi']
const catalog = Object.values(items).flat()
export const rewardName = (id) => catalog.find((i) => i.id === id)?.name ?? '30 Dew'
const dayNumber = () => Math.floor(Date.now() / 86400000)
const cost = (level) => 180 + (level - 1) * 40
const cap = 25
export const dailyBonus = 8
const eventXP = { moth: 4, perfect: 6, flowStart: 12, chase: 35, line: 40, rescue: 50, platinum: 65 }

export function mastery(xp) {
  let level = 1
  while (level < cap && xp >= cost(level)) {
    xp -= cost(level)
    level++
  }
  return { level, xp: level === cap ? 0 : xp, goal: level === cap ? 0 : cost(level) }
}

export class Progress {
  constructor(options, records, today = dayNumber()) {
    this.options = options
    this.records = records
    if (!options.progress) {
      // Original body unlocks were derived from lifetime stats. Start
      // new challenges once without ever resetting those records or gear.
      const skins = items.look.map((look) => look.id)
      options.owned = options.owned.filter((id) => !skins.includes(id))
      options.look = 'gold'
      options.progress = {
        xp: 0,
        courses: [],
        centers: 0,
        tide: false,
        combo: 0,
        glide: 0,
        moths: 0,
        chases: 0,
        perfect: 0,
        lines: [],
      }
      records.dirty = true
    }
    this.data = options.progress
    this.level = mastery(this.data.xp).level
    this.checkDay(today)
    this.begin()
    this.skins()
  }

  begin() {
    this.records.improved.clear()
    this.session = { distance: 0, tricks: 0, xp: 0, dew: 0 }
    this.distanceXP = 0
    this.news = ''
    this.unlocks = []
  }

  checkDay(day = dayNumber()) {
    const data = this.data
    if (day === data.day && this.tasks) return
    const monday = day - ((day + 3) % 7)
    if (data.week?.start !== monday) {
      const start = Math.floor((monday + 3) / 7) % weekly.length
      const reward = weekly
        .slice(start)
        .concat(weekly.slice(0, start))
        .find((id) => !this.options.owned.includes(id))
      data.week = { start: monday, days: [], reward: reward ?? 'dew' }
    }
    if (data.day !== day) {
      data.day = day
      data.counts = {}
      this.records.dirty = true
    }
    this.tasks = pools.map((pool) => pool[day % pool.length])
    this.goals = Object.fromEntries(this.tasks.map(([key, goal]) => [key, goal]))
    this.done = this.tasks.filter(([key, goal]) => data.counts[key] >= goal).length
  }

  get summary() {
    return { ...this.session, records: this.records.improved.size }
  }

  grant(id) {
    if (this.options.owned.includes(id)) return
    this.options.owned.push(id)
    this.records.dirty = true
    this.unlocks.push(rewardName(id))
  }

  xp(amount) {
    if (this.level >= cap) return
    if (this.level === cap - 1) {
      const { goal, xp } = mastery(this.data.xp)
      amount = Math.min(amount, goal - xp)
    }
    this.data.xp += amount
    this.session.xp += amount
    this.records.dirty = true
    const next = mastery(this.data.xp).level
    while (this.level < next) {
      this.level++
      this.news = 'Mastery · Level ' + this.level
      if (this.level % 5 === 0) this.grant(milestones[this.level / 5 - 1])
    }
  }

  dew(amount) {
    this.options.dew += amount
    this.session.dew += amount
    this.records.dirty = true
  }

  count(key, amount) {
    const goal = this.goals[key]
    if (!goal || !amount) return
    const { counts, week, day } = this.data
    const old = counts[key] || 0
    if (old >= goal) return
    const value = old + amount
    counts[key] = value + 1e-7 >= goal ? goal : value
    this.records.dirty = true
    if (counts[key] < goal) return
    this.done++
    this.news = 'Mission complete · ' + this.done + ' / 3'
    this.xp(35)
    if (this.done !== 3 || week.days.includes(day)) return
    week.days.push(day)
    this.dew(dailyBonus)
    this.news = 'All missions · +' + dailyBonus + ' Dew'
    this.xp(90)
    if (week.days.length === 3) {
      if (week.reward === 'dew') {
        this.dew(30)
        this.news = 'Weekly bonus · +30 Dew'
      } else this.grant(week.reward)
    }
  }

  event(key, value = 1) {
    const amount = key === 'moth' ? value : 1
    if (key === 'trick') this.session.tricks++
    if (key === 'perfect') this.data.perfect++
    if (key === 'moth') this.data.moths += amount
    if (key === 'chase') this.data.chases++
    if (key === 'line' && !this.data.lines.includes(value)) this.data.lines.push(value)
    this.count(key, amount)
    const points = eventXP[key]
    if (points) {
      this.xp(points * amount)
      this.records.dirty = true
      this.skins()
    }
  }

  // The fixed step provides measured travel. Teleports and ride motion
  // never earn XP, and idle time cannot earn Flow by itself.
  step(dt, p, combo) {
    const d = this.records.travel
    this.session.distance += d
    this.distanceXP += d
    if (this.distanceXP >= 40) {
      const points = Math.floor(this.distanceXP / 40)
      this.xp(points)
      this.distanceXP -= points * 40
    }
    const glide = Math.floor(this.records.glide)
    if (glide > this.data.glide || combo.score > this.data.combo) {
      const unlock =
        (this.data.glide < 300 && glide >= 300) || (this.data.combo < 15000 && combo.score >= 15000)
      this.data.glide = Math.max(this.data.glide, glide)
      this.data.combo = Math.max(this.data.combo, combo.score)
      this.records.dirty = true
      if (unlock) this.skins()
    }
    this.count('distance', d)
    if (p.gliding) this.count('glide', d)
    if (!p.grounded && !p.wall && !p.carrier) this.count('air', dt)
    if (combo.flow && d > 0) this.count('flow', dt)
  }

  skins() {
    const { rescued } = this.options
    const saved = rescued?.length || 0
    const data = this.data
    if (data.courses.length >= 3) this.grant('bloom')
    if (data.combo >= 15000) this.grant('volt')
    if (data.tide) this.grant('riptide')
    if (data.centers >= 12) this.grant('eclipse')
    if (saved >= 8 && data.perfect >= 10) this.grant('frost')
    if (saved === 9 && data.lines.length >= 3) this.grant('orb')
    if (data.glide >= 300) this.grant('peacock')
    if (data.moths >= 75 && data.chases >= 5) this.grant('tarantula')
  }

  finish(run) {
    if (!run.finished || run.failed || run.xp !== undefined) return
    const { course } = run
    const gold = run.time <= course.gold
    const id = course.day ? 'daily' : course.id
    if (!this.data.courses.includes(id)) this.data.courses.push(id)
    if (course.id === 'tide-peak' && gold && run.caughtAt) this.data.tide = true
    if (course.id === 'flight' && gold) this.data.centers = Math.max(this.data.centers, run.clean ?? 0)
    if (run.newBest) this.records.improved.add(id)
    this.session.dew += run.reward ?? 0
    const before = this.session.xp
    // Credit longer events proportionally. Rapid retries on the short
    // climb pay less than completing a flight or beating a record.
    this.xp(Math.min(45, Math.ceil(course.gold * 1.5)) + (gold ? 5 : 0) + (run.newBest ? 25 : 0))
    run.xp = this.session.xp - before
    this.skins()
    this.records.dirty = true
  }
}
