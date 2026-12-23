# Optional daily leaderboard

Run one copy of the server for the group that will share a board. Use Node 22.13 or newer with built-in SQLite. Node 22 may print an experimental SQLite warning.

```sh
npm ci
npm run build
npm run board
```

Open [today’s race](http://127.0.0.1:8787/?race=daily) and post a clean finish. Open a private window at the same address to try racing the leader as a second player. The server reads the standalone game from `dist/Silk Rush.html` and supplies the API address at runtime. Restart it after rebuilding the game.

## Sharing a board

The default listener is local to this computer. For a public board, put one server behind an HTTPS reverse proxy with request rate limits and persistent storage. Keep player keys out of proxy logs. Use the same version of the server and game so the daily course and replay format agree.

| Setting | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Listener address |
| `PORT` | `8787` | HTTP port |
| `DB_PATH` | `server/data/daily.sqlite` | Private SQLite file. Set to `:memory:` for disposable testing |
| `ALLOWED_ORIGINS` | `https://nizarkanaan.github.io` | Comma-separated browser origins allowed in addition to the server’s own origin |

GitHub Pages serves static files. To use a separate API from a static build, set `VITE_DAILY_BOARD=https://your-host.example/api/daily` when building the game and allow the game’s origin on the API host. Omit the final slash. Without a configured board the static build works entirely locally.

## What gets shared

- The browser sends a random player key in `X-Player-Key` on board requests. The server stores a day-specific hash and assigns a daily alias. It uses no cookies or accounts.
- `POST /api/daily` accepts JSON with the current UTC course ID (`id`), finish time in seconds (`time`), compressed pose samples (`frames`) and intermediate gate times (`splits`). Only the best time per key counts. Ties follow the players’ original posting order.
- Both a successful post and `GET /api/daily` return the day, top ten, player count and the caller’s own rank when available. `GET /api/daily/ghost` serves the leading replay. Only the current leader’s recording is retained. The next board read or accepted submission after UTC midnight clears the previous day’s scores.
- Recordings must fit 220,000 bytes and 300 seconds. The server checks the fixed clock, start, gate order, finish, city bounds and speed between samples. Checkpoint teleports may disqualify a run. These checks suit friendly races. Someone who controls the browser can still fabricate a plausible replay or create additional player keys.

Run `node --test tests/leaderboard.test.js` to exercise all fourteen route directions, score submission, rollover, privacy and replay playback. After building, run `npm run test:board` with Playwright Chromium installed to race two separate browser profiles on a temporary local server. This test uses an in-memory database and leaves the real standings alone.
