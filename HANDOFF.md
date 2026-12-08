# Atlas Arena: handoff notes

## How the project is put together
- `site/` is the website. Serve it locally (`cd site && python3 -m http.server 8765`) and open http://127.0.0.1:8765.
- `site/index.html` is generated. `./build.sh` joins the files in `parts/` in a fixed order. Edit `parts/`, then run `./build.sh`.
- Data files in `site/`:
  - `countries.json`: 197 countries, one per line. Includes hand-written questions, capital and city coordinates (`cll`, `ctl`, `bigl`) and population (`pop`).
  - `map.json`: the world map, projected to 1000 x 500, plus the projection numbers (`pj`).
  - `regions.json`: region shapes for each country, loaded in the background.
  - `borders.json`: the shared border line between each pair of neighbours, for Trace the Border.
  - `flags/`: one SVG flag per country.
  - `vendor/mqtt.min.js`: the library behind play-with-friends.
- Data build scripts are in `build/`. Run `npm install` there first.
  - `build_places.mjs` makes the coordinates, regions and borders. It needs two downloads in `dl/`:
    - Natural Earth regions: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
    - World Bank population: https://raw.githubusercontent.com/datasets/population/main/data/population.csv
  - Then `build_data.cjs` merges everything into `site/`.
- Tests are in `test/` and use Python Playwright with Chrome.
  - `./mktest.sh` builds `site/test.html`, a copy with debug hooks that points multiplayer at a local broker.
  - The local broker is `mp/broker.js` (`cd mp && npm install`, then `node broker.js`).

## Where things live in parts/
- `05-core.js`: data helpers and the question generator (`makeQ`, `itemsFor`, `Deck`).
- `13-fx.js` and `13-fx.html`: the website styles, sound effects and music, animation helpers (`FX`), difficulty (`DIFFS`, `diff()`), typed-answer matching and the Settings box.
- `14-visuals.js`:
  - Map projection: `proj`, `unproj`, `kmBetween`.
  - Country and region maps: `countryMap`.
  - The small learning map under each answer: `learnVis`.
  - The new question types: `makeQ2`, `moreItems`.
- `15-landmarks.js`: 44 landmark drawings with their country, city and coordinates.
- `16-mapgames.js`: Pin Drop, Draw the Country and Trace the Border. A `q.spatial(box, fin, blocked)` hook on a question lets a mode render its own interactive map/canvas in place of answer tiles; see `ask()` in `07-shell.js`.
- `06-setup.js`: the setup screen.
- `07-shell.js`: the game loop (`startGame`, `ask`, `feedback`, `finish`).
- `08-results-modes1.js` and `09-modes2.js`: the game modes.
- `10-multi.js` and `11-mp-ui.js`: play with friends, and the leaderboards.
- How a game mode plugs in: `MODES[key] = { name, icon, desc, opts, layout: 'side' | 'top', init(G), after(q, res), botAct(bot, ok), tick(dt), draw(), result(G), mpv(G) }`. For play-with-friends, also add the mode to `MPMODES` (in `11-mp-ui.js`) and `MPFIELD` (in `10-multi.js`).

## Done in this round
- Six website styles (Atlas, Midnight, Explorer, Arcade, Jungle, Candy), each with a moving background.
- A Settings box for style, sound effects, music, volumes, difficulty and animation.
- Sound effects and background music, made in the browser with Web Audio, so there are no sound files.
- Difficulty: Easy (3 choices), Normal, Hard (trickier wrong answers, less time) and Expert (type the answer; small typos are allowed).
- Animation:
  - a 3-2-1 countdown;
  - answer tiles that slide in, bounce when right and shake when wrong;
  - floating text, particles and confetti;
  - a streak badge;
  - screen transitions.
- Four new question types: Landmarks (with the drawings), Money & languages, Size & people, and Neighbours. Currency, language and border questions moved out of Country facts.
- New map questions:
  - "Which region is highlighted?"
  - "Which city is marked?"
  - Capital questions show the country with a star on the capital.
  - After each answer, a small map lights up the place.
- New drawn icons for every question type.

## Done this round
- Fixed the known issue: `regions.json` loading was fine all along. `test/*.py` hardcoded `/usr/bin/google-chrome` (a Linux path), so on this Mac every Playwright launch failed outright, which looked like a hang. Scripts now use Playwright's bundled Chromium.
- Question audit (`test/audit.py`) ran clean after that fix, and found two real bugs, now fixed in `parts/14-visuals.js`:
  - `regHl` ("which region is highlighted") was offered for countries where the curated region list didn't actually have matching map shapes (Fiji: 0 matched shapes, Ghana: 3 shapes but 4+ curated regions). `moreItems` now checks the real geo-matched count via `geoRegCount(c)` instead of `c.regL.length`.
  - `nbrBoth` ("borders both X and Y") required the two neighbours to share *only* `c` as a common border, which is never true for countries in dense clusters (Armenia, Bangladesh) where their neighbours also border each other through a third country. Now any extra shared neighbour is just excluded from the answer choices instead of disqualifying the pair.
- Fixed the local multiplayer broker (`mp/broker.js`): it depended on the abandoned `websocket-stream` package, which silently dropped all MQTT traffic under a modern `ws` version, and used `new Aedes()` instead of the async `Aedes.createBroker()`, which never finishes initializing in the current major version. Rewrote it with `ws`'s own `createWebSocketStream`. `test/mp.py`, `mp2.py` (resilience), `mp3.py` and `big.py` (8 players) all pass clean now.
- Built the three map games (`parts/16-mapgames.js`):
  - **Pin Drop**: click the world map (built from `proj`/`unproj`/`kmBetween`); distance in km maps to a tier (Bullseye/Great/Good/Close/Way off) which sets both `ok` (for streaks) and a continuous `mag` score multiplier.
  - **Draw the Country**: freehand canvas drawing; the user's stroke is normalized (recentred and rescaled, not stretched) to the real country's bounding box, then both shapes are rasterized and compared by IoU. Shows a green/red overlay of the real shape vs. the user's attempt afterward.
  - **Trace the Border**: draws on an SVG map with the two countries recoloured identically (so the border isn't visually obvious); scored by average point-to-polyline distance in km against `borders.json`, converted through `unproj`. Needs `borders.json` loaded (`loadBorders()`, preloaded in the background alongside `loadRegions()`); the `before()` mode hook blocks `runLoop` until it's ready.
  - All three use a new `q.spatial(box, fin, blocked)` hook on the question object: when set, `ask()` in `07-shell.js` renders that instead of answer tiles, and the mount function calls `fin(okIndex, timeout, label, extra)` when the player commits an answer — `extra` merges into the resolved result (used for `res.mag`, `res.km`, etc).
  - All three are registered in `MPMODES`/`MPFIELD` and work with friends (verified with `test/mapgames_mp.py`): since scoring is per-player and symmetric, no extra multiplayer plumbing was needed beyond that registration.
  - They set `noPractice: true` since "Practise my mistakes" replays missed items through Classic's tile-based `makeQ`, which doesn't understand spatial items.
- Tested: `test/audit.py`, `test/play.py` (all seven older modes), `test/themes.py` (all six styles under reduced motion), phone-width layouts, and the full multiplayer suite — all clean, no console errors.
- Built five Gimkit-style modes (`parts/17-gimkit.js`), all using the regular tile-based quiz (so "Practise my mistakes" still works, unlike the map games):
  - **Cash & Upgrades**: right answers earn cash; a persistent shop (`UPG`) sells repeatable upgrades (flat bonus, % multiplier, streak bonus, double-or-nothing luck) that compound for the rest of the round. No passive income over time — unlike Empire Builder, cash only comes from answering.
  - **The Floor is Lava**: a shared lava level rises continuously (`G.lava`, starts at a negative offset so there's a grace period before it becomes a threat); right answers raise your own height. Height and "caught" are the same numeric channel (caught = `-1`) so it syncs correctly over multiplayer with no extra state needed; `p.peak` tracks your best height separately since the live field goes negative when caught.
  - **Humans vs Zombies**: wrong answer while human = infected; right answer while zombie = infect a random remaining human. Solo-only (not in `MPMODES`) — infecting a specific *other player* has no multiplayer analogue in the current architecture, which only supports each client reporting its own score upward, not commanding another client's state (unlike the race power-up hits, which do have a target-specific event channel but would need real plumbing to reuse here).
  - **Boss Battle**: one shared boss HP bar, damaged by every player's (and bot's) correct answers, with phases at 50%/20% HP. The win check lives in a `tick()` hook rather than inside the damage function itself, so it can't fire mid-`feedback()` from an `after()` call.
  - **Platformer**: right answers leap you forward along a single track with obstacle markers; three wrong answers (lives, reusing the `i-heart` icon from Castle Defense) and you fall. A reskin of Racing's forward-progress mechanic, differentiated by the lives/elimination angle instead of lanes and power-ups.
  - Four of the five are in `MPMODES`/`MPFIELD` (not Zombies, see above) and were checked with `test/gimkit_mp.py`.
  - Did not build a separate "fuller Tower Defense" mode alongside Castle Defense — two near-identical tower-defense modes in the picker would be confusing, and Castle Defense already has the core mechanics (towers, waves, upgrades-via-cost-scaling). Left as a possible follow-up: enhancing Castle Defense in place (more tower types, a winding path) rather than a new mode.
  - Tested with `test/gimkit.py` (solo vs bots, all five) and `test/gimkit_mp.py` (multiplayer, the four that support it) — clean, no console errors.
- Note for next session: running more than one Playwright test script at a time (or one that crashes before `await br.close()`) leaks headless Chromium processes, which pile up over a long session and eventually make everything — including unrelated test runs — slow or stuck. Run tests one at a time, and if something seems to hang, check `ps aux | grep chrom` before assuming it's a real bug.

## Still to build
1. Polish pass across everything (new and old): consistent look in all six styles, animation that respects Reduced motion, sound at key moments, phone layouts, no console errors. The map games and Gimkit modes haven't been checked against all six styles yet, just Atlas (default).
2. Publishing: put `site/` in a GitHub repo and turn on GitHub Pages. Play with friends works there. It does not work in the claude.ai preview, which blocks the connections it needs.
