import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { CEILING, HALF_CITY } from '../src/bounds.js'
import { dailyCourse } from '../src/daily.js'
import { STEP } from '../src/movement.js'

const stride = 8 // Ghost records every eighth physics tick and the exact finish pose.
const reach = (ticks) => ticks * STEP * 85 + 0.1
const ticks = (time) => Math.round(time / STEP)
const onClock = (t) => Number.isFinite(t) && t > 0 && t <= 300 && Math.abs(t - ticks(t) * STEP) < 1e-7
const distance = (frame, p) => Math.hypot(frame[0] / 100 - p.x, frame[1] / 100 - p.y, frame[2] / 100 - p.z)

// Casual plausibility checks. The browser is still responsible for movement.
export function validReplay(day, data) {
  const course = dailyCourse(day)
  if (!course || data?.id !== course.id || !onClock(data.time)) return false
  const { frames, splits, time } = data
  const end = ticks(time)
  if (!Array.isArray(splits) || splits.length !== course.gates.length - 1) return false
  if (!Array.isArray(frames) || frames.length !== Math.ceil(end / stride) + 1) return false
  for (const [i, frame] of frames.entries()) {
    if (!Array.isArray(frame) || frame.length !== 8 || !frame.every(Number.isInteger)) return false
    const [x, y, z, a, b, c, d, mode] = frame
    if (Math.max(Math.abs(x), Math.abs(z)) >= HALF_CITY * 100 || y < -125 || y > CEILING * 100) return false
    if (mode < 0 || mode > 2 || Math.abs(Math.hypot(a, b, c, d) - 1000) >= 2) return false
    if (!i) {
      if (distance(frame, course.start.position) > 0.01) return false
      continue
    }
    const previous = frames[i - 1]
    const metres = Math.hypot(x - previous[0], y - previous[1], z - previous[2]) / 100
    if (metres > reach(Math.min(stride, end - (i - 1) * stride))) return false
  }

  let last = 0
  for (const [i, gate] of course.gates.entries()) {
    const split = i === splits.length ? time : splits[i]
    if (!onClock(split)) return false
    const t = ticks(split)
    if (t <= last || t > end) return false
    // Both samples bracketing the reported gate tick must be able to reach it.
    for (let j = Math.floor(last / stride) + 1; j <= Math.ceil(t / stride); j++) {
      const dt = Math.min(end, j * stride) - t
      const gap = distance(frames[j], gate.center) - gate.radius
      if (dt < 0 && gap < -0.01) return false
      if (Math.abs(dt) < stride && gap > (dt ? reach(Math.abs(dt)) : 0.01)) return false
    }
    last = t
  }
  return true
}

const colors = ['Amber', 'Mint', 'Coral', 'Indigo', 'Jade', 'Pearl', 'Ruby', 'Onyx']
const spiders = ['Weaver', 'Jumper', 'Widow', 'Hunter', 'Orb', 'Spinner', 'Wolf', 'Dancer']
function name(hash) {
  const color = colors[parseInt(hash[0], 16) % colors.length]
  const spider = spiders[parseInt(hash[1], 16) % spiders.length]
  return color + ' ' + spider + ' ' + hash.slice(2, 6).toUpperCase()
}

export class Leaderboard {
  constructor(file = ':memory:') {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    this.db = new DatabaseSync(file)
    this.db.exec(`CREATE TABLE IF NOT EXISTS scores (
      player TEXT PRIMARY KEY, day TEXT NOT NULL, ticks INTEGER NOT NULL, replay TEXT
    )`)
    this.cleanup = this.db.prepare('DELETE FROM scores WHERE day <> ?')
    this.record = this.db.prepare(`INSERT INTO scores (player, day, ticks) VALUES (?, ?, ?)
      ON CONFLICT(player) DO UPDATE SET ticks = excluded.ticks
      WHERE excluded.ticks < scores.ticks`)
    this.ranks = this.db.prepare(`SELECT * FROM (
      SELECT player, ticks, ROW_NUMBER() OVER (ORDER BY ticks, rowid) AS rank, COUNT(*) OVER () AS total
      FROM scores
    ) WHERE rank <= 10 OR player = ? ORDER BY rank`)
    // Keep one recording on disk, even on a busy day.
    this.saveLeader = this.db.prepare(`UPDATE scores SET replay = CASE WHEN player = ? THEN ? END
      WHERE replay IS NOT NULL OR player = ?`)
    this.fastest = this.db.prepare('SELECT replay FROM scores WHERE replay IS NOT NULL LIMIT 1')
  }

  today(day) {
    if (this.day === day) return
    this.cleanup.run(day)
    this.day = day
  }

  submit(day, hash, replay) {
    // A new winning time and its recording must survive a restart together.
    this.db.exec('BEGIN')
    try {
      const improved = this.record.run(hash, day, ticks(replay.time)).changes
      const rows = this.ranks.all(hash)
      if (improved && rows[0].player === hash) {
        const { id, frames, splits } = replay
        const time = rows[0].ticks * STEP
        this.saveLeader.run(hash, JSON.stringify({ id, time, frames, splits }), hash)
      }
      this.db.exec('COMMIT')
      return rows
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  standings(day, key, replay) {
    this.today(day)
    const hash = key ? createHash('sha256').update(day + key.toLowerCase()).digest('hex') : ''
    const rows = replay ? this.submit(day, hash, replay) : this.ranks.all(hash)
    const result = { day, top: [], me: null, total: rows[0]?.total ?? 0 }
    for (const row of rows) {
      const entry = { rank: row.rank, name: name(row.player), time: row.ticks * STEP }
      if (row.rank <= 10) result.top.push(entry)
      if (row.player === hash) result.me = entry
    }
    return result
  }

  ghost(day) {
    this.today(day)
    const row = this.fastest.get()
    return row ? JSON.parse(row.replay) : null
  }

  close() {
    this.db.close()
  }
}
