# Atlas Arena

A geography quiz game in the style of Blooket. Pick countries on a world map, pick what you want to be quizzed on, and play one of seven game modes against computer players, or with friends using a game code.

## Question types

- **Capitals**: the capital of a country, or the country a capital belongs to
- **Big cities**: which country a city is in, and each country's largest city
- **Regions**: states, provinces, prefectures and other regions of each country
- **Country facts**: each country's own questions (landmarks, rivers, mountains, currency, languages, neighbours)
- **Flags**: name the flag, or pick the right flag
- **Map**: name the highlighted country, or find a country on the map

## Game modes

| Mode | How it works |
| --- | --- |
| Classic | A straight quiz with points, streak bonuses and an optional timer |
| Gold Rush | Right answers open chests: gold, doubles, steals and swaps |
| Racing | Right answers move your car; streaks earn nitro, freezes and oil slicks |
| Fishing | Right answers cast your line; streaks upgrade your lure |
| Castle Defense | Right answers earn coins for towers and strike monsters with lightning |
| Showdown | A knockout bracket of one-on-one duels against faster and faster rivals |
| Empire Builder | Right answers earn cash to build farms, mines, ports and spaceports |

After each game you get a results screen with accuracy by question type, the countries to practise, and a button to replay only the questions you missed.

## Play with friends

1. The host picks countries, question types and a game mode, then presses **Play with friends**. A 5-character game code appears.
2. Everyone else opens the site, presses **Join a game** and types the code (or opens the invite link the host copies).
3. The host presses **Start game**. Everyone plays on their own device and sees the others on a live leaderboard, then a shared podium at the end.

Classic, Gold Rush, Racing, Fishing, Castle Defense and Empire Builder work with friends; Showdown is solo only. In Gold Rush you steal from and swap with real players, and in Racing your freezes and oil slicks hit their cars. Players can join a round that has already started. The host can untick **I'm playing too** to show a big leaderboard on a projector instead of playing.

There is no game server to run. Devices talk through free public MQTT brokers (EMQX, HiveMQ, Mosquitto and Eclipse) over secure WebSockets, and the host's browser runs the room, so the host should keep the page open. Messages on public brokers can be seen by anyone who looks for them, so use first names or nicknames rather than personal details. Some school or office networks block these brokers; if a game won't connect, try another network.

## Leaderboards

- **During a shared game**: live standings next to the questions, and final standings with a podium for everyone.
- **Leaderboard button**: the top 10 scores on this device for each game mode, with the countries and settings each score was played with.
- **Worldwide (optional)**: off by default. To turn it on, create a free [Supabase](https://supabase.com) project, run the SQL below in its SQL editor, then put the project URL and its public anon key in `const WORLD = { url: '', key: '' }` in `index.html`. Scores then post automatically and the Leaderboard box gets a Worldwide tab. Anyone can post to a public table like this, so treat it as a friendly board rather than a tamper-proof one.

```sql
create table scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 16),
  mode text not null check (mode in ('classic', 'gold', 'race', 'fish', 'castle', 'duel', 'empire')),
  v double precision not null,
  t text not null check (char_length(t) <= 40),
  detail text check (char_length(detail) <= 60)
);
alter table scores enable row level security;
create policy "read scores" on scores for select using (true);
create policy "add scores" on scores for insert with check (true);
```

## Run it locally

The page loads its data with `fetch()`, so open it through a local web server rather than as a file:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project layout

- `index.html`: the whole game (markup, styles and script)
- `countries.json`: 197 countries with capitals, big cities, regions, currencies, languages, borders and each country's own questions, one record per line
- `map.json`: the projected world map (Natural Earth projection), one country per line
- `flags/`: one SVG flag per country
- `vendor/mqtt.min.js`: [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.17.0 (MIT), loaded only when you play with friends
- `tools/`: scripts that rebuild the three data files; the hand-written content lives in `tools/curated/`

To rebuild the data:

```sh
cd tools
npm install
npm run build
```

## Data sources

- Country names, capitals, borders, currencies and languages: [mledoze/countries](https://github.com/mledoze/countries) (ODbL 1.0), with corrections in `tools/build_data.cjs`
- Map shapes: [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas)
- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT)
- Big cities, regions and country questions: written by hand, using GeoNames city populations as a reference

Facts were checked in December 2026. For example, Equatorial Guinea's capital is Ciudad de la Paz (moved from Malabo in January 2026), Jakarta is still Indonesia's capital, and Vietnam's regions follow its 2025 reorganisation into 34 provinces and cities.
# History-Ai-Website
# History-Study-AI-Website
# History-Study-AI-Website
# History-AI-Website
