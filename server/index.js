import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Leaderboard, validReplay } from './leaderboard.js'

const maxBody = 220000
const keyFormat = /^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i
const pages = 'https://nizarkanaan.github.io'
const portable = new URL('../dist/Silk Rush.html', import.meta.url)

export function dailyServer({ file, origins = [pages], today = () => new Date().toISOString().slice(0, 10) } = {}) {
  const board = new Leaderboard(file)
  let game
  const server = createServer({
    requestTimeout: 10000, headersTimeout: 5000, connectionsCheckingInterval: 1000,
  }, async (req, res) => {
    const { method, url, headers } = req
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    const send = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(typeof value === 'string' ? { error: value } : value))
    }
    try {
      const path = url.split('?')[0]
      if (method === 'GET' && (path === '/' || path === '/index.html')) {
        game ??= Buffer.from(readFileSync(portable, 'utf8').replace(
          '<head>', '<head><meta name="silk-rush-board" content="/api/daily">',
        ))
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        return res.end(game)
      }
      const ghost = path === '/api/daily/ghost'
      if (!ghost && path !== '/api/daily') return send(404, 'Unknown endpoint')
      const origin = headers.origin
      if (origin) {
        const sameHost = origin === 'http://' + headers.host || origin === 'https://' + headers.host
        if (!sameHost && !origins.includes(origin)) return send(403, 'Origin denied')
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Vary', 'Origin')
      }
      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST',
          'Access-Control-Allow-Headers': 'Content-Type, X-Player-Key',
        })
        return res.end()
      }
      if (method !== 'GET' && (method !== 'POST' || ghost)) return send(405, 'Method denied')
      const key = headers['x-player-key']
      if ((key !== undefined || method === 'POST') && !keyFormat.test(key)) return send(400, 'Invalid player key')
      if (ghost) {
        const replay = board.ghost(today())
        return replay ? send(200, replay) : send(404, 'No ghost yet')
      }
      if (method === 'GET') return send(200, board.standings(today(), key))
      if (headers['content-type']?.split(';')[0] !== 'application/json') return send(415, 'Send JSON')
      const tooLarge = () => {
        res.setHeader('Connection', 'close')
        return send(413, 'Recording too large')
      }
      if (Number(headers['content-length']) > maxBody) return tooLarge()
      const chunks = []
      let size = 0
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length
        if (size > maxBody) return tooLarge()
        chunks.push(chunk)
      }
      const data = JSON.parse(Buffer.concat(chunks).toString())
      const day = today()
      if (data?.id !== 'daily-' + day) return send(409, 'Only today’s race counts')
      if (!validReplay(day, data)) return send(422, 'Try a clean run without resets')
      send(200, board.standings(day, key, data))
    } catch (error) {
      if (req.destroyed && !req.complete) return
      if (error instanceof SyntaxError) return send(400, 'Invalid JSON')
      send(500, 'Board unavailable')
    }
  })
  server.on('close', () => board.close())
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { HOST = '127.0.0.1', PORT = '8787', DB_PATH, ALLOWED_ORIGINS } = process.env
  const file = DB_PATH || fileURLToPath(new URL('./data/daily.sqlite', import.meta.url))
  const origins = ALLOWED_ORIGINS?.split(',').map((value) => value.trim())
  dailyServer({ file, origins }).listen(Number(PORT), HOST, () => {
    console.log('Silk Rush • http://' + HOST + ':' + PORT + '/')
  })
}
