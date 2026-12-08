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

## Tested so far
- A solo play-through of all seven older modes after the style, sound and difficulty changes, with no errors.
- Screenshots of every style.

## Known issue to fix first
- In the last test run, `regions.json` never finished loading (`D.R` stayed empty after 20 seconds), so the question audit could not start.
- Start with `loadRegions()` in `parts/14-visuals.js`: it catches errors silently, so log the error there to see what fails.
- Until it loads, "Which region is highlighted?" questions are skipped, and maps fall back to the world-map zoom.

## Not tested yet
- The new question types in a real game.
- Play with friends after these changes.
- Phone layouts with the new controls.

## Still to build
1. Map games:
   - Pin Drop: drop a pin as close as you can to a place, scored by distance (use `proj`, `unproj` and `kmBetween`).
   - Draw the Country: sketch the outline, scored by how much it overlaps the real shape (country paths are in `map.json`).
   - Trace the Border: draw the line between two neighbours, scored against `borders.json`.
2. Gimkit-style games:
   - Cash & Upgrades
   - The Floor is Lava
   - Humans vs Zombies
   - Boss Battle
   - a platformer
   - a fuller Tower Defense, which could replace Castle Defense
3. Play-with-friends support for the new modes.
4. Polish and testing:
   - the question audit: `test/audit.py`
   - play-throughs of every mode: `test/play.py`
   - play with friends: `test/mp.py`, `mp2.py`, `mp3.py` and `big.py`
   - every style: `test/themes.py`
   - phone sizes
5. Publishing: put `site/` in a GitHub repo and turn on GitHub Pages. Play with friends works there. It does not work in the claude.ai preview, which blocks the connections it needs.
