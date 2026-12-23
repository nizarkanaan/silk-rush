# Silk Rush

Play a gold-striped jumping spider in a compact sunset city. Climb Chime Tower, race across rooftops, or swing through the streets beneath the skybridges.

## Play

**[Download Silk Rush.html](https://github.com/nizarkanaan/silk-rush/raw/refs/heads/main/dist/Silk%20Rush.html)** and open it in a desktop browser with WebGL 2. If you cloned the repository, open `dist/Silk Rush.html` directly. This single file contains the game, models, artwork and fonts. It works offline. If you have only the source files, build it with the commands below.

Select **Open World** for untimed practice. The first gold reticle points at a wall across the street. Right-click to zip there, then hold **W** to climb. Hold **Shift** and jump near a roof edge to clear a gap. If you keep crawling instead, the spider wraps down the outside wall. Try a skybridge underside by climbing a supporting wall directly beneath the bridge.

For a long swing, approach a roof edge at speed. Aim high and slightly to one side, hold the left mouse button, steer into the arc and release to carry your speed. The web reels in while you swing. A **gold reticle** means the spider has a clear shot within 56 game metres. White means no valid shot. A mint reticle shows an active web. The sky, water and distant skyline are scenery.

| Input | Action |
| --- | --- |
| W A S D | Crawl relative to the camera or steer in the air |
| Mouse / arrow keys | Look around and aim |
| Shift | Hold to sprint |
| Space | Jump away from a surface or break a web with a boost |
| E | Detach, attach to a surface within reach, or release an active web |
| Left mouse | Hold to swing, release to fly |
| Right mouse | Zip to the selected anchor. Click again to cancel in flight |
| C | Switch between first and third person |
| R | Return to the starting roof or the last cleared checkpoint |
| Esc | Pause, resume or go back |
| F | Toggle fullscreen |

Selecting a mode requests pointer lock. If the browser declines, **middle-drag** or use the **arrow keys** to look. Left and right clicks still operate both webs. Losing focus or mouse capture pauses play. Use Settings for look sensitivity, reduced camera tilt, sound effects and movement tips.

## Races & Challenges

Choose a route and wait for the three-second countdown. Pass the gold checkpoints in order. The pale ring previews the following checkpoint. An edge arrow points toward a target outside the view. Gold times are optional goals. The clock keeps running after a missed gate or reset. Pause to restart, change courses or return to the main menu.

| Route | Objective | Gold |
| --- | --- | --- |
| Underpass Loop | Six gates at street level, with left turns around the block | 12 s |
| Skyline Sprint | Six rooftop crossings. Sprint, jump and climb the taller landings | 22 s |
| Chime Tower | Climb the clock face through three gates and cross the finish on the roof | 5 s |
| Silk Switchback | Zip between opposite walls. Only a zip landing inside each of the five targets counts | 12 s |

Each course's fastest time doubles as its completion record. Times and settings use localStorage. They stay in the same browser profile and origin. Private browsing, blocked storage or moving a standalone file may prevent persistence. No accounts, backend, external APIs or paid services are required.

## Run from source

Use Node.js 22.12+ and npm. The project uses Three.js, JavaScript modules and Vite. All runtime assets are bundled locally.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. The default is [localhost:5173](http://localhost:5173/).

```sh
npm run build
npm run preview
```

The build emits a normal static site in `dist/` and a separate double-clickable `dist/Silk Rush.html`. Serve `dist/index.html` over HTTP for the normal build. The standalone variant inlines the assets using `scripts/portable.js`.

## Blender assets

The original files were created with Blender 4.5.3 LTS through its Python module. Blender is only needed to edit or regenerate models.

- [Spider source](blender/spider.blend) and [export notes](blender/spider.md). Eight legs use a hierarchy of hip, knee and ankle pivots. The runtime solves joint angles for alternating steps and poses for jumping, swinging and zipping in `src/spider.js`.
- [City source](blender/city.blend) and [export notes](blender/city.md). The Blender kit supplies the rooftop reservoir, chiller, stairwell, clock, beacon, streetlamp, tree and taxi. Three.js instances these modules across the city and generates building shells, shopfronts, windows, street markings and skybridges.

To export manual edits, retain the root names, local pivots, object hierarchy and spider vertex colors. Export all objects to **glTF Binary** with **+Y Up**, materials and normals, without animation or compression. Replace the corresponding `public/models/spider.glb` or `public/models/city.glb`. Update collision sizes in `src/world.js` for changes to the kit's dimensions. Run the build again to update the standalone file.

To recreate the original scenes and exports from scratch, run the following from the project root. **These scripts overwrite their matching .blend and .glb files.** Save manual edits separately first.

```sh
blender --background --factory-startup --python blender/spider.py
blender --background --factory-startup --python blender/city.py
```

Alternatively, use a Python 3.11 environment with `bpy==4.5.3` installed and run `python blender/spider.py` and `python blender/city.py`.

The menu uses [original generated key art](public/sunset.png) with the [prompt and provenance](blender/artwork.md), an original SVG wordmark and local Barlow fonts. Sound cues are synthesized with Web Audio. [Third-party notices](public/THIRD-PARTY.txt) include Three.js (MIT) and Barlow and Barlow Condensed (SIL OFL 1.1).

## Tests and implementation

```sh
npm test
npx playwright install chromium --only-shell
npm run test:browser
```

For the last command, leave `npm run dev` running in another terminal or set `GAME_URL` to the preview URL or absolute file URL of the standalone game. The browser suite uses an isolated profile and writes screenshots to `output/browser/`. The `?manual` URL parameter freezes the normal animation clock for scripted input. The tests use `window.advanceTime(ms)` to step the same simulation and `window.render_game_to_text()` to inspect it.

- `movement.js`, `collision.js` and `web.js` run fixed 120 Hz physics with swept collision volumes, a moving surface frame and unilateral rope tension. The camera uses separate clearance sweeps in `camera.js`.
- `stage.js`, `world.js`, `horizon.js` and `spider.js` render the scene. The engine batches architecture, instances repeated modules, caches a static shadow map and uses a contact shadow under the moving spider.
- `courses.js` owns checkpoints, times and records. `main.js` coordinates input, pause, reset and the frame loop. `screens.js` and `hud.js` handle menus and gameplay feedback.

The Node suite drives each course in both views and checks ground, wall, roof, ceiling and corner transitions, camera clearance, swing tension, release, zip, resets, invalid shots and storage. Playwright exercises both game modes, camera changes, mouse buttons, all four finishes and persistence after reload.

## Limits

- The spider and buildings use exaggerated game scale. Major surfaces use axis-aligned collision boxes. Rounded tanks, foliage and decorative trim are approximations. Individual feet can overhang a sharp corner while the body remains supported.
- The camera pulls close and hides the body when obstructed or aimed steeply away from a surface. Reduced tilt softens rotation but wall and ceiling transitions still change the view.
- The city has a fixed boundary. Crossing it or falling out returns you to a safe point. Web lines pull directly to one anchor and do not wrap around intervening buildings.
- Automated browser checks exercised Chromium's fallback controls because the test browser denied native pointer lock. Native captured mouse movement still needs a manual check in a browser that grants it.
