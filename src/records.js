// Records live with the rest of the player's collection. Count actual travel
// between physics steps, excluding quick travel, respawns and ride movement.
export class Records {
  constructor(options, persist) {
    this.options = options
    this.persist = persist
    const saved = options.records ?? {}
    this.best = options.records = {}
    for (const key of ['speed', 'distance', 'air', 'glide', 'perfect', 'chases'])
      this.best[key] = Number.isFinite(saved[key]) && saved[key] > 0 ? saved[key] : 0
    this.best.lines = {}
    for (const [id, time] of Object.entries(saved.lines ?? {}))
      if (Number.isFinite(time) && time > 0) this.best.lines[id] = time
    this.improved = new Set()
    this.dirty = false
    this.saveIn = 0
  }

  reset(p, combo) {
    this.flush()
    this.previous = p.p.clone()
    this.perfect = this.air = this.glide = this.distance = this.slow = 0
    this.notice = null
    this.comboBest = combo.best
    this.announced = new Set()
    this.flow = false
  }

  flush() {
    if (this.dirty) this.persist()
    this.dirty = false
    this.saveIn = 1
  }

  improve(key, value) {
    if (value <= this.best[key]) return false
    this.best[key] = value
    this.dirty = true
    return true
  }

  announce(text, unlock = false) {
    // Group a burst of new records into one badge. Never cover the reticle.
    if (!unlock && this.notice) return
    this.notice = { text, left: unlock ? 3 : 2, unlock }
  }

  unlock(id, label) {
    if (this.options.owned.includes(id)) return
    this.options.owned.push(id)
    this.announce(label, true)
    this.dirty = true
    this.flush()
  }

  measure(key, value, minimum, label, unit) {
    if (value < minimum) this.announced.delete(key)
    if (!this.improve(key, value) || value < minimum) return
    if (!this.announced.has(key)) {
      this.improved.add(key)
      this.announced.add(key)
      if (!this.notice) this.notice = { key, label, unit, left: 2 }
    }
  }

  release(perfect) {
    this.perfect = perfect ? this.perfect + 1 : 0
    if (this.improve('perfect', this.perfect)) {
      this.improved.add('perfect')
      this.announce(this.perfect + ' perfect ' + (this.perfect === 1 ? 'release' : 'releases'))
    }
  }

  finishLine(id, time) {
    const lines = this.best.lines
    const improved = !(lines[id] > 0) || time < lines[id]
    if (improved) {
      lines[id] = time
      this.improved.add(id)
    }
    this.options.dew += improved ? 5 : 2
    this.dirty = true
    this.flush()
    return improved
  }

  step(dt, p, combo) {
    if (this.notice && (this.notice.left -= dt) <= 0) this.notice = null
    const speed = p.carrier ? 0 : p.v.length()
    const travel = p.carrier ? 0 : this.previous.distanceTo(p.p)
    this.travel = travel
    this.previous.copy(p.p)
    // A short grace period keeps a wall kick or tight turn in the same line.
    this.slow = speed < 5 ? this.slow + dt : 0
    this.distance = this.slow > 0.65 || p.carrier ? 0 : this.distance + travel
    this.glide = p.gliding ? this.glide + travel : 0
    this.air = p.grounded || p.wall ? 0 : this.air + dt
    this.measure('speed', Math.floor(speed * 10) / 10, 20, 'Top speed', 'm/s')
    this.measure('glide', Math.floor(this.glide), 30, 'Glide', 'm')
    this.measure('air', Math.floor(this.air * 10) / 10, 3, 'Airtime', 's')
    this.measure('distance', Math.floor(this.distance), 100, 'Unbroken run', 'm')
    if (combo.best > this.comboBest) {
      this.comboBest = combo.best
      if (combo.best >= 500 && !this.announced.has('combo')) {
        this.announce('Combo · ' + combo.best.toLocaleString() + ' pts')
        this.announced.add('combo')
        this.improved.add('combo')
      }
    }
    if (!combo.time) this.announced.delete('combo')
    if (this.glide >= 100) this.unlock('starling', 'Starling wings')
    const entered = combo.flow && !this.flow
    if (entered) this.unlock('comet', 'Comet trail')
    this.flow = combo.flow
    if ((this.saveIn -= dt) <= 0 && this.dirty) this.flush()
    return entered
  }
}
