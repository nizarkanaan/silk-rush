import { dailyCourse } from './daily.js'
import { Ghost } from './ghost.js'

export const boardUrl =
  document.querySelector('meta[name="silk-rush-board"]')?.content || import.meta.env.VITE_DAILY_BOARD

let key
function player() {
  if (key) return key
  const id = 'silk-rush.board.v1'
  try {
    key = localStorage.getItem(id)
  } catch {}
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(
      '',
    )
    try {
      localStorage.setItem(id, key)
    } catch {}
  }
  return key
}

// The only outbound requests are explicit actions on a configured board.
// The server assigns a daily alias. No profile or local save is uploaded.
async function request(path, body) {
  const headers = { 'X-Player-Key': player() }
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch(boardUrl + path, {
    headers,
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(7000),
  })
  if (!res.ok) {
    if (res.status === 409) throw new Error('Today’s race has changed. Try the new course.')
    if (res.status === 422) throw new Error('Try a clean run without checkpoint resets.')
    throw new Error()
  }
  return res.json()
}

export async function loadBoard(el, clock, run) {
  const body = run && {
    id: run.course.id,
    time: run.time,
    frames: run.ghost.frames,
    splits: run.ghost.splits,
  }
  el.textContent = run ? 'Posting your run…' : 'Loading times…'
  try {
    const { day, top, me, total } = await request('', body)
    if (day !== dailyCourse().day) throw new Error('Today’s race has changed. Try the new course.')
    el.replaceChildren()
    const summary = document.createElement('strong')
    summary.textContent = me
      ? 'Your rank · ' + me.rank + ' / ' + total + ' · ' + clock(me.time)
      : total
        ? 'Top times · ' + total + ' racers'
        : 'No finishers yet. Set the first time!'
    el.append(summary)
    for (const { rank, name, time } of top) {
      const row = document.createElement('div')
      if (rank === me?.rank) row.className = 'mine'
      for (const text of [rank, name, clock(time)]) {
        const span = document.createElement('span')
        span.textContent = text
        row.append(span)
      }
      el.append(row)
    }
    if (top.length) {
      const leader = await request('/ghost')
      const course = dailyCourse()
      const ghost = new Ghost(course, leader.time, { getItem: () => JSON.stringify(leader) })
      if (!ghost.available) throw new Error()
      el.rival = ghost
      el.insertAdjacentHTML(
        'beforeend',
        '<button class="link" data-action="leader">Race the fastest ghost</button>',
      )
    }
  } catch (e) {
    const message = document.createElement('p')
    message.textContent = /^(Today|Try a clean)/.test(e.message)
      ? e.message
      : 'Daily board unavailable. Your local record is safe.'
    if (el.querySelector('strong')) el.append(message)
    else el.replaceChildren(message)
  }
}
