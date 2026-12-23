import { Vector3 } from 'three'
import { cast } from './collision.js'

const points = {
  'Wall kick': 125,
  Vault: 75,
  Dive: 75,
  Swing: 100,
  Zip: 75,
  Slingshot: 125,
  'Perfect release': 200,
  'Near miss': 125,
  'Roof landing': 100,
  'Moth caught': 250,
  'Spiderling saved': 350,
  'Silk wings': 100,
}
const recordKey = 'silk-rush.combo.v1'
export const LINK_TIME = 3.5

export class Combo {
  constructor() {
    this.moths = this.best = 0
    try {
      this.best = Number(localStorage.getItem(recordKey)) || 0
    } catch {}
    this.reset()
  }

  reset() {
    this.multiplier = this.score = this.time = 0
    this.label = ''
    this.unlocked = false
    this.scoredWeb = null
    this.skim = this.dove = false
    this.airTime = 0
    this.scan = 0
  }

  add(label) {
    if (label === 'Moth caught') this.moths++
    else if (this.label === label) return
    this.label = label
    this.multiplier = Math.min(8, this.multiplier + 1)
    this.score += points[label] * this.multiplier
    if (this.best < 1000 && this.score >= 1000) this.unlocked = true
    this.time = LINK_TIME
    if (this.score > this.best) {
      this.best = this.score
      try {
        localStorage.setItem(recordKey, this.best)
      } catch {}
    }
  }

  step(dt, p, action) {
    this.time = Math.max(0, this.time - dt)
    if (!this.time) {
      this.multiplier = this.score = 0
      this.label = ''
      this.unlocked = false
    }
    if (action === 'vault') this.add('Vault')
    if (action === 'kick') this.add('Wall kick')
    if (action === 'land' && p.n.y === 1 && p.p.y > 3 && p.pace > 10) this.add('Roof landing')
    if (!p.gliding) this.airTime = 0
    else if ((this.airTime += dt) >= 0.55 && this.airTime - dt < 0.55) this.add('Silk wings')
    if (!p.diveDrop) this.dove = false
    if (p.diveDrop >= 2 && !this.dove) {
      this.add('Dive')
      this.dove = true
    }
    // Reward travelling on a line, so tapping either mouse button in place
    // cannot score points. A long swing only counts once.
    if (p.web && p.web !== this.scoredWeb && p.web.travel >= 6) {
      this.scoredWeb = p.web
      this.add(p.web.kind === 'swing' ? 'Swing' : 'Zip')
    }
    // Sample the sides at speed. Score a close pass only when it ends cleanly.
    if (p.grounded || p.wall || p.pace < 17) this.skim = false
    else if ((this.scan -= dt) <= 0) {
      this.scan = 0.05
      const side = new Vector3(-p.v.z, 0, p.v.x).normalize()
      const near = cast(p.boxes, p.p, side, 1.15) || cast(p.boxes, p.p, side.negate(), 1.15)
      if (this.skim && !near) this.add('Near miss')
      this.skim = !!near
    }
  }
}
