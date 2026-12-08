// Coordinates for capitals and cities, population, projection parameters, region shapes and shared borders.
// Inputs: ../site/countries.json, simp15.json (the game's world map), ../dl/ne_admin1.geojson (Natural Earth admin-1),
// ../dl/pop.csv (World Bank population), all-the-cities (GeoNames). Outputs: places.json, ../site/regions.json, ../site/borders.json
import fs from 'fs';
import * as d3 from 'd3-geo';
import * as topo from 'topojson-client';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const wc = require('world-countries');
const allCities = require('all-the-cities');
const mapshaper = require('mapshaper');

const OUR = fs.readFileSync('../site/countries.json', 'utf8').split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l.replace(/,$/, '')));
const BY = Object.fromEntries(OUR.map(c => [c.c, c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`ʻ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- projection: identical to build_map.mjs ---------- */
const t = JSON.parse(fs.readFileSync('simp15.json'));
const fc = topo.feature(t, t.objects.countries);
const feats = fc.features.filter(f => f.properties.name !== 'Antarctica');
function fixPoly(rings) { const g = { type: 'Polygon', coordinates: rings }; if (d3.geoArea(g) > 2 * Math.PI) return rings.map(r => r.slice().reverse()); return rings; }
for (const f of feats) { const g = f.geometry; if (!g) continue; if (g.type === 'Polygon') g.coordinates = fixPoly(g.coordinates); else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(fixPoly); }
const W = 1000, H = 500;
const proj = d3.geoNaturalEarth1().fitExtent([[2, 2], [W - 2, H - 2]], { type: 'FeatureCollection', features: feats });
const PJ = [proj.scale(), ...proj.translate()].map(v => Math.round(v * 1e6) / 1e6);
const P = (lat, lng) => proj([lng, lat]);
const MAP = Object.fromEntries(fs.readFileSync('../site/map.json', 'utf8').split('\n').filter(l => l.startsWith('{"c"')).map(l => { const r = JSON.parse(l.replace(/,$/, '')); return [r.c, r]; }));

/* ---------- cities and capitals (GeoNames via all-the-cities) ---------- */
const byCC = {};
for (const x of allCities) (byCC[x.country] ||= []).push(x);
const CITY_ALIAS = {
  'Mexico City': ['Ciudad de Mexico', 'Mexico'], 'Kyiv': ['Kiev'], 'Washington, D.C.': ['Washington'], 'Kolkata': ['Calcutta'],
  'Ho Chi Minh City': ['Ho Chi Minh'], 'Belgrade': ['Beograd'], 'Bucharest': ['Bucuresti'], 'Brussels': ['Bruxelles'],
  'Lisbon': ['Lisboa'], 'Prague': ['Praha'], 'Warsaw': ['Warszawa'], 'Vienna': ['Wien'], 'Rome': ['Roma'], 'Copenhagen': ['Kobenhavn'],
  'Athens': ['Athina'], 'Moscow': ['Moskva'], 'Saint Petersburg': ['Sankt-Peterburg'], 'Munich': ['Muenchen', 'Munchen'],
  'Cologne': ['Koeln', 'Koln'], 'Gothenburg': ['Goteborg'], 'Turin': ['Torino'], 'Milan': ['Milano'], 'Naples': ['Napoli'],
  'Florence': ['Firenze'], 'Venice': ['Venezia'], 'Seville': ['Sevilla'], 'The Hague': ['Den Haag', "'s-Gravenhage"],
  'Nur-Sultan': ['Astana'], 'Astana': ['Nur-Sultan', 'Astana'], 'Yangon': ['Rangoon'], 'Sanaa': ["Sana'a", 'Sanaa'],
  'Kathmandu': ['Kathmandu'], 'Tbilisi': ['Tbilisi'], 'Chisinau': ['Chisinau'], 'Bishkek': ['Bishkek'], 'Nuuk': ['Nuuk'],
  'Guatemala City': ['Guatemala'], 'Panama City': ['Panama'], 'Kuwait City': ['Kuwait'], 'Vatican City': ['Vatican City', 'Vatican'],
  'Singapore': ['Singapore'], 'Monaco': ['Monaco'], 'San Marino': ['San Marino'], 'Luxembourg': ['Luxembourg'],
  'Djibouti': ['Djibouti'], 'Andorra la Vella': ['Andorra la Vella'], 'Port Louis': ['Port Louis'], 'Tunis': ['Tunis'],
  'Algiers': ['Alger', 'Algiers'], 'Cairo': ['Cairo', 'Al Qahirah'], 'Alexandria': ['Alexandria'], 'Tehran': ['Tehran'],
  'Jerusalem': ['Jerusalem'], 'East Jerusalem': ['East Jerusalem', 'Jerusalem'], 'Ramallah': ['Ramallah'],
  'Mumbai': ['Mumbai', 'Bombay'], 'Chennai': ['Chennai', 'Madras'], 'Bengaluru': ['Bengaluru', 'Bangalore'],
  'Beijing': ['Beijing'], 'Guangzhou': ['Guangzhou'], 'Taipei': ['Taipei'], 'Seoul': ['Seoul'], 'Pyongyang': ['Pyongyang'],
  'Ulaanbaatar': ['Ulan Bator', 'Ulaanbaatar'], 'Phnom Penh': ['Phnom Penh'], 'Hanoi': ['Hanoi'], 'Dili': ['Dili'],
  'Malé': ['Male'], 'Thimphu': ['Thimphu'], 'Naypyidaw': ['Nay Pyi Taw', 'Naypyidaw'], 'Sri Jayawardenepura Kotte': ['Sri Jayewardenepura Kotte', 'Kotte'],
  'Yamoussoukro': ['Yamoussoukro'], 'Abidjan': ['Abidjan'], 'N\'Djamena': ['N\'Djamena', 'NDjamena'], 'Bissau': ['Bissau'],
  'São Tomé': ['Sao Tome'], 'Praia': ['Praia'], 'Victoria': ['Victoria'], 'Moroni': ['Moroni'], 'Antananarivo': ['Antananarivo'],
};
Object.assign(CITY_ALIAS, {
  'Escaldes-Engordany': ['les Escaldes'], 'Hamad Town': ['Madinat Hamad'], 'Gomel': ["Homyel'"], 'Mogilev': ['Mahilyow'], 'Grodno': ['Hrodna'],
  'Bruges': ['Brugge'], 'Plzeň': ['Pilsen'], 'Adama': ['Nazret'], 'Heraklion': ['Irakleion'], 'Cap-Haïtien': ['Okap'], 'Choluteca': ['Ciudad Choluteca'],
  'Oskemen': ['Ust-Kamenogorsk'], 'Phonsavan': ['Muang Phonsavan'], 'Byblos': ['Jbail'], 'Hlotse': ['Leribe'], 'Addu City': ['Hithadhoo'],
  'Ciudad Juárez': ['Juarez'], 'Fez': ['Fes'], 'Lalitpur': ['Patan'], 'Al Khor': ['Al Khawr'], 'Huye': ['Butare'], 'Muhanga': ['Gitarama'],
  'Rubavu': ['Gisenyi'], 'Rusizi': ['Cyangugu'], 'Gqeberha': ['Port Elizabeth'], 'Lucerne': ['Luzern'], 'St. Gallen': ['Sankt Gallen'],
  'New Taipei': ['Banqiao'], 'Bokhtar': ['Qurghonteppa'], 'Hodeidah': ['Al Hudaydah'], 'Nonthaburi': ['Mueang Nonthaburi'],
});
const MANUAL = {
  'GQ|Ciudad de la Paz': [1.5917, 10.8167], 'AZ|Mingachevir': [40.7639, 47.0595], 'BH|Isa Town': [26.1736, 50.5478], 'BT|Gelephu': [26.8706, 90.4856],
  'BO|El Alto': [-16.5047, -68.1633], 'KH|Poipet': [13.6589, 102.5636], 'FJ|Nausori': [-18.0333, 178.5333], 'IE|Limerick': [52.6638, -8.6267],
  'IE|Galway': [53.2707, -9.0568], 'XK|Peja': [42.6591, 20.2883], 'MT|St. Paul\'s Bay': [35.9483, 14.4017], 'MH|Laura': [7.15, 171.0333],
  'NR|Meneng': [-0.5467, 166.9383], 'NR|Aiwo': [-0.534, 166.914], 'PW|Airai': [7.3961, 134.5694], 'PY|Luque': [-25.27, -57.4872],
  'QA|Lusail': [25.42, 51.49], 'RW|Nyagatare': [-1.2979, 30.3268], 'KN|Old Road': [17.3167, -62.8], 'WS|Salelologa': [-13.7333, -172.2167],
  'ST|Neves': [0.3594, 6.5517], 'ST|Santana': [0.25, 6.75], 'SN|Mbour': [14.4167, -16.9667], 'SG|Jurong West': [1.3404, 103.709],
  'SG|Tampines': [1.3496, 103.9568], 'SG|Sengkang': [1.3868, 103.8914], 'SG|Bedok': [1.3236, 103.9273], 'TL|Liquiçá': [-8.5875, 125.3419],
  'TL|Ermera': [-8.7522, 125.3969], 'UY|Ciudad de la Costa': [-34.8167, -55.95],
};
function findCity(cc, name, cap) {
  const list = byCC[cc] || [];
  const tries = [name, ...(CITY_ALIAS[name] || [])].map(norm);
  for (const n of tries) {
    let c = list.filter(x => norm(x.name) === n || (x.altName && x.altName.split(',').some(a => norm(a) === n)));
    if (!c.length) c = list.filter(x => { const k = norm(x.name); return k.startsWith(n + ' ') || n.startsWith(k + ' ') || k.replace(/ city$/, '') === n.replace(/ city$/, ''); });
    if (c.length) { c.sort((a, b) => (cap ? (b.featureCode === 'PPLC') - (a.featureCode === 'PPLC') : 0) || b.population - a.population); return c[0]; }
  }
  return null;
}
function lev(a, b) { const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n); let prev = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
const squash = s => norm(s).replace(/^(al|el|ad|as|an|ar|at|az|ash|ath)\s/, '').replace(/\b(city|town)\b/g, '').replace(/[^a-z0-9]/g, '');
const fuzzyLog = [];
function fuzzyCity(cc, name) {
  const n = squash(name); if (n.length < 3) return null;
  let best = null, bs = 0;
  for (const x of byCC[cc] || []) {
    if (x.population < 5000) continue;
    for (const nm of [x.name, ...(x.altName ? x.altName.split(',') : [])]) {
      const k = squash(nm); if (!k) continue;
      const sim = 1 - lev(n, k) / Math.max(n.length, k.length);
      if (sim > bs + 1e-9 || (Math.abs(sim - bs) < 1e-9 && best && x.population > best.population)) { bs = sim; best = x; }
    }
  }
  if (best && bs >= .75) { fuzzyLog.push(`${cc} ${name} ~ ${best.name} (${bs.toFixed(2)}, pop ${best.population})`); return best; }
  return null;
}
const ll = x => [Math.round(x.loc.coordinates[1] * 1e4) / 1e4, Math.round(x.loc.coordinates[0] * 1e4) / 1e4];
const places = {}; const missing = [];
for (const c of OUR) {
  const o = places[c.c] = {};
  let cap = MANUAL[c.c + '|' + c.cap] ? { loc: { coordinates: [MANUAL[c.c + '|' + c.cap][1], MANUAL[c.c + '|' + c.cap][0]] } } : findCity(c.c, c.cap, true);
  if (!cap) { cap = (byCC[c.c] || []).filter(x => x.featureCode === 'PPLC').sort((a, b) => b.population - a.population)[0]; if (cap) missing.push(`${c.c} capital ${c.cap} -> PPLC ${cap.name}`); else missing.push(`${c.c} capital ${c.cap} NONE`); }
  if (cap) o.cap = ll(cap);
  const names = [...(c.big ? [c.big] : []), ...(c.cities || [])];
  o.ct = {};
  for (const n of names) { const m = MANUAL[c.c + '|' + n]; if (m) { o.ct[n] = m; continue; } const x = findCity(c.c, n) || fuzzyCity(c.c, n); if (x) o.ct[n] = ll(x); else missing.push(`${c.c} city ${n}`); }
}

/* ---------- population (World Bank, latest year) ---------- */
const POP = {};
for (const line of fs.readFileSync('../dl/pop.csv', 'utf8').split('\n').slice(1)) {
  const m = line.match(/^(?:"[^"]*"|[^,]*),([A-Z]{3}),(\d{4}),([\d.]+)/); if (!m) continue;
  const [, a3, yr, v] = m; if (!POP[a3] || POP[a3].y < +yr) POP[a3] = { y: +yr, v: +v };
}
const A3 = Object.fromEntries(wc.map(c => [c.cca2, c.cca3]));
const popFix = { TW: 23400000, VA: 800, XK: 1600000, PS: 5500000, ER: 3750000 };
for (const c of OUR) { const p = POP[c.c === 'XK' ? 'XKX' : A3[c.c]]; places[c.c].pop = p ? Math.round(p.v) : popFix[c.c]; if (!places[c.c].pop) missing.push(`${c.c} population`); }

/* ---------- regions (Natural Earth admin-1) ---------- */
const GENERIC = /\b(province|provincia|provinsi|region|regione|state|county|department|departement|departamento|governorate|muhafazah|oblast|oblys|krai|kray|prefecture|district|municipality|autonomous|republic|of|the|city|special|capital|territory|division|parish|canton|voivodeship|emirate|okrug|community|federal|metropolitan|land|islands|island|dependency|administrative|area|zone|council|wilayah|ostan|ili|il|vilayet|velayat|viloyati|ken|do|sheng|zizhiqu|shi|rayon|regiao|estado|distrito|kraj|zupanija|maakond|apskritis|novads|okres|kanton|amt|bundesland|lan|fylke|kunta|maakunta)\b/g;
const key = s => norm(String(s).split(':')[0]).replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
const REG_ALIAS = {
  'Brittany': ['Bretagne'], 'Normandy': ['Normandie'], 'Corsica': ['Corse'], "Provence-Alpes-Côte d'Azur": ['Provence Alpes Cote d Azur'],
  'Bavaria': ['Bayern'], 'Lower Saxony': ['Niedersachsen'], 'North Rhine-Westphalia': ['Nordrhein-Westfalen'], 'Rhineland-Palatinate': ['Rheinland-Pfalz'],
  'Saxony': ['Sachsen'], 'Saxony-Anhalt': ['Sachsen-Anhalt'], 'Thuringia': ['Thüringen'], 'Hesse': ['Hessen'],
  'Apulia': ['Puglia'], 'Lombardy': ['Lombardia'], 'Piedmont': ['Piemonte'], 'Sardinia': ['Sardegna'], 'Sicily': ['Sicilia'], 'Tuscany': ['Toscana'],
  'Aosta Valley': ["Valle d'Aosta"], 'Trentino-South Tyrol': ['Trentino-Alto Adige'], 'Friuli-Venezia Giulia': ['Friuli-Venezia Giulia'],
  'Andalusia': ['Andalucía'], 'Catalonia': ['Cataluña', 'Catalunya'], 'Basque Country': ['País Vasco', 'Euskadi'], 'Valencian Community': ['Comunidad Valenciana', 'Valenciana'],
  'Castile and León': ['Castilla y León'], 'Castilla–La Mancha': ['Castilla-La Mancha'], 'Castile-La Mancha': ['Castilla-La Mancha'], 'Balearic Islands': ['Islas Baleares', 'Baleares'],
  'Canary Islands': ['Canarias'], 'Aragon': ['Aragón'], 'Navarre': ['Navarra'],
  'Moscow': ['Moskva', 'Moscow City'], 'Saint Petersburg': ['City of St. Petersburg', 'Sankt-Peterburg'],
  'Tyrol': ['Tirol'], 'Styria': ['Steiermark'], 'Carinthia': ['Kärnten'], 'Upper Austria': ['Oberösterreich'], 'Lower Austria': ['Niederösterreich'], 'Vienna': ['Wien'],
  'Flanders': ['Vlaanderen', 'Flemish'], 'Wallonia': ['Wallonie', 'Walloon'], 'Brussels': ['Bruxelles', 'Brussels Capital'],
  'Zurich': ['Zürich'], 'Geneva': ['Genève'], 'Bern': ['Bern'], 'Ticino': ['Ticino'], 'Grisons': ['Graubünden'], 'Lucerne': ['Luzern'], 'Valais': ['Wallis', 'Valais'],
  'Greater Poland': ['Wielkopolskie'], 'Lesser Poland': ['Malopolskie'], 'Masovia': ['Mazowieckie'], 'Silesia': ['Slaskie'], 'Pomerania': ['Pomorskie'],
  'Lower Silesia': ['Dolnoslaskie'], 'Lublin': ['Lubelskie'], 'Lodz': ['Lódzkie', 'Lodzkie'], 'Podlaskie': ['Podlaskie'], 'Warmia-Masuria': ['Warminsko-Mazurskie'],
  'West Pomerania': ['Zachodniopomorskie'], 'Subcarpathia': ['Podkarpackie'], 'Opole': ['Opolskie'], 'Lubusz': ['Lubuskie'], 'Holy Cross': ['Swietokrzyskie'], 'Kuyavia-Pomerania': ['Kujawsko-Pomorskie'],
  'Bohemia': [], 'Moravia': [],
  'Quebec': ['Québec'], 'Yukon': ['Yukon Territory'],
  'Mexico City': ['Distrito Federal', 'Ciudad de México'], 'State of Mexico': ['México'], 'Yucatán': ['Yucatán'],
  'Tokyo': ['Tokyo'], 'Hokkaido': ['Hokkaido'], 'Okinawa': ['Okinawa'],
  'Inner Mongolia': ['Nei Mongol'], 'Tibet': ['Xizang'], 'Xinjiang': ['Xinjiang Uygur'], 'Guangxi': ['Guangxi Zhuang'], 'Ningxia': ['Ningxia Hui'],
  'Sakha (Yakutia)': ['Sakha', 'Yakutia'], 'Chechnya': ['Chechnya', 'Chechen'], 'North Ossetia–Alania': ['North Ossetia'],
  'England': [], 'Scotland': [], 'Wales': [], 'Northern Ireland': [],
  'Odisha': ['Orissa'], 'Uttarakhand': ['Uttaranchal'], 'Puducherry': ['Puducherry'],
  'Kurzeme': ['Courland'], 'Vidzeme': ['Livonia'], 'Latgale': ['Latgalia'], 'Zemgale': ['Semigallia'],
};
const NAMEF = ['name', 'name_en', 'name_alt', 'woe_name', 'gn_name', 'gns_name', 'name_local', 'woe_label'];
const GRPF = ['region', 'region_sub', 'geonunit'];
const ne = JSON.parse(fs.readFileSync('../dl/ne_admin1.geojson', 'utf8'));
// d3 wants clockwise outer rings; GeoJSON files often use the opposite, which d3 reads as "everything but this shape"
function fixGeom(g) { if (!g) return g; if (g.type === 'Polygon') g.coordinates = fixPoly(g.coordinates); else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(fixPoly); return g; }
for (const f of ne.features) fixGeom(f.geometry);
const a3to2 = Object.fromEntries(wc.map(c => [c.cca3, c.cca2])); a3to2.KOS = 'XK'; a3to2.SDS = 'SS'; a3to2.PSX = 'PS';
const neBy = {};
for (const f of ne.features) {
  const p = f.properties; let cc = p.iso_a2 && p.iso_a2 !== '-1' && p.iso_a2 !== '-99' ? p.iso_a2 : a3to2[p.adm0_a3];
  if (!BY[cc]) continue;
  f.properties = { names: [...new Set(NAMEF.flatMap(k => String(p[k] || '').split('|')).filter(Boolean))], grps: GRPF.map(k => p[k]).filter(Boolean), lat: p.latitude, lng: p.longitude };
  (neBy[cc] ||= []).push(f);
}
function run(cmd, geo) { return new Promise((res, rej) => mapshaper.applyCommands(cmd, { 'in.json': geo }, (err, out) => err ? rej(err) : res(JSON.parse(out['out.json'])))); }
const r1 = v => Math.round(v * 10) / 10;
function enc(geom, tf) {   // geometry (lng/lat) -> compact relative SVG path in the local frame
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  let d = '';
  for (const poly of polys) {
    const inset = tf.insetOf(poly);
    const pts0 = poly[0].map(p => tf.pt(p, inset)).filter(Boolean);
    if (!pts0.length) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts0) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (x1 - x0 > 500 || cx < tf.x0 || cy < tf.y0 || cx > tf.x0 + tf.w || cy > tf.y0 + tf.h) continue;
    for (const ring of poly) {
      let px = null, py = null, s = '';
      for (const pt of ring) {
        const q = tf.pt(pt, inset); if (!q) continue; const x = r1((q[0] - tf.x0) * tf.s), y = r1((q[1] - tf.y0) * tf.s);
        if (px === null) s = `M${x} ${y}`; else { const dx = r1(x - px), dy = r1(y - py); if (!dx && !dy) continue; s += `l${dx} ${dy}`; }
        px = x; py = y;
      }
      if (s.split('l').length > 3) d += s + 'z';
    }
  }
  return d.replace(/ -/g, '-');
}
// far-off parts drawn as insets (moved and scaled) instead of stretching the map
const INSETS = {
  US: [{ test: (x, y) => x < -129 && y > 49, s: .3, at: [.0, .72] }, { test: (x, y) => x > -161 && x < -154 && y < 23 && y > 18, s: 1.1, at: [.25, .85] }],
};
const GROW = { US: .26 };   // extra room at the bottom of the frame for insets
const REG = {}; const regMiss = [];
let regCount = 0, regHit = 0;
for (const c of OUR) {
  if (!c.r || !neBy[c.c]) { if (c.r) regMiss.push(c.c + ' (no admin-1)'); continue; }
  const m = MAP[c.c]; if (!m) continue;
  // frame: seed with the biggest piece, then grow piece by piece to take in nearby islands (not far-off overseas parts)
  const ins = INSETS[c.c] || [];
  const ringC = ring => { let x = 0, y = 0; for (const pt of ring) { x += pt[0]; y += pt[1]; } return [x / ring.length, y / ring.length]; };
  const insetOf = poly => { const [x, y] = ringC(poly[0]); return ins.find(i => i.test(x, y)) || null; };
  const parts = [];
  for (const f of neBy[c.c]) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    for (const poly of polys) {
      if (insetOf(poly)) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const pt of poly[0]) { const q = proj(pt); if (!q) continue; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      if (x1 < x0 || x1 - x0 > 500) continue;   // unprojectable, or wrapped across the date line
      parts.push({ f, b: [x0, y0, x1, y1], q: [(x0 + x1) / 2, (y0 + y1) / 2], a: (x1 - x0) * (y1 - y0) });
    }
  }
  if (!parts.length) continue;
  // cluster pieces into landmasses (touching or very close bboxes)
  const par = parts.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = parts[i].b, b = parts[j].b, gap = .6;
    if (a[0] - gap <= b[2] && b[0] - gap <= a[2] && a[1] - gap <= b[3] && b[1] - gap <= a[3]) par[find(i)] = find(j);
  }
  const cl = {};
  for (let i = 0; i < parts.length; i++) { const r = find(i), b = parts[i].b; const c0 = cl[r] ||= { parts: [], b: [1e9, 1e9, -1e9, -1e9] }; c0.parts.push(parts[i]); c0.b = [Math.min(c0.b[0], b[0]), Math.min(c0.b[1], b[1]), Math.max(c0.b[2], b[2]), Math.max(c0.b[3], b[3])]; }
  const clusters = Object.values(cl).map(c0 => ({ ...c0, a: c0.parts.reduce((t, p) => t + p.a, 0), q: [(c0.b[0] + c0.b[2]) / 2, (c0.b[1] + c0.b[3]) / 2] }));
  const seed = clusters.reduce((a, b) => b.a > a.a ? b : a);
  let [bx0, by0, bx1, by1] = seed.b;
  const incC = new Set([seed]);
  for (let changed = true; changed;) {
    changed = false;
    const reach = .35 * Math.sqrt(Math.max(1, (bx1 - bx0) * (by1 - by0))) + 1.5;
    for (const x of clusters) {
      if (incC.has(x)) continue;
      const dx = Math.max(bx0 - x.b[2], 0, x.b[0] - bx1), dy = Math.max(by0 - x.b[3], 0, x.b[1] - by1);   // gap between boxes
      const k = x.a >= .15 * seed.a ? 99 : x.a >= .01 * seed.a ? 1 : .3;
      if (Math.hypot(dx, dy) <= reach * k) { incC.add(x); bx0 = Math.min(bx0, x.b[0]); by0 = Math.min(by0, x.b[1]); bx1 = Math.max(bx1, x.b[2]); by1 = Math.max(by1, x.b[3]); changed = true; }
    }
  }
  const inc = new Set([...incC].flatMap(c0 => c0.parts));
  const pw = (bx1 - bx0) * .08 + .3, ph = (by1 - by0) * .08 + .3;
  const fx0 = bx0 - pw, fy0 = by0 - ph, fw = bx1 - bx0 + 2 * pw, fh = (by1 - by0 + 2 * ph) * (1 + (GROW[c.c] || 0));
  const s = 400 / Math.max(fw, fh);
  // inset transforms: each inset's own projected bbox is scaled and moved into a corner of the frame
  for (const i of ins) {
    let x0 = 1e9, y0 = 1e9;
    for (const f of neBy[c.c]) { const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; for (const poly of polys) if (insetOf(poly) === i) for (const pt of poly[0]) { const q = proj(pt); if (q && q[0] < 500 + 400) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); } } }
    i.o = [x0, y0];
  }
  const tf = { x0: fx0, y0: fy0, s, w: fw, h: fh, ins, insetOf,
    pt(p, inset) { const q = proj(p); if (!q) return null; if (inset) return [(fx0 + inset.at[0] * fw) + (q[0] - inset.o[0]) * inset.s, (fy0 + inset.at[1] * fh) + (q[1] - inset.o[1]) * inset.s]; return q; } };
  const inFrame = q => q && q[0] > fx0 && q[1] > fy0 && q[0] < fx0 + fw && q[1] < fy0 + fh;
  const usedF = new Set([...inc].map(x => x.f));
  for (const f of neBy[c.c]) { const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; if (polys.some(insetOf)) usedF.add(f); }
  const fs_ = [...usedF];
  if (!fs_.length) continue;
  fs_.forEach((f, i) => f.properties.i = i);
  // simplify with a tolerance relative to the country's size
  const b = d3.geoBounds({ type: 'FeatureCollection', features: fs_ });
  const diag = d3.geoDistance([b[0][0], b[0][1]], [b[1][0], b[1][1]]) * 6371000;
  const tol = Math.max(150, Math.min(15000, diag * .0018));
  const simp = await run(`-i in.json -simplify interval=${Math.round(tol)} keep-shapes -o out.json format=geojson`, { type: 'FeatureCollection', features: fs_ });
  const sf = simp.features; sf.forEach(f => fixGeom(f.geometry));
  // match each of our regions to Natural Earth features
  const regs = c.r.split('|').map(x => x.split(':')[0]);
  const groups = {};
  for (const R of regs) {
    regCount++;
    const keys = [R, ...(REG_ALIAS[R] || [])].map(x => key(x) || norm(x)).filter(Boolean);
    let hit = sf.filter(f => f.properties.names.some(n => keys.includes(key(n))));
    if (!hit.length) hit = sf.filter(f => f.properties.grps.some(n => keys.includes(key(n))));
    if (!hit.length) { const k = keys[0]; if (k.length >= 4) { const h = sf.filter(f => f.properties.names.some(n => { const kn = key(n); return kn.length >= 4 && (kn.startsWith(k) || k.startsWith(kn)); })); if (h.length === 1) hit = h; } }
    if (hit.length) { groups[R] = hit; regHit++; } else regMiss.push(`${c.c} ${R}`);
  }
  // non-overlapping primary set, larger groups first
  const used = new Set(), prim = new Set();
  for (const R of Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length)) {
    const ids = groups[R].map(f => f.properties.i);
    if (ids.every(i => !used.has(i))) { ids.forEach(i => used.add(i)); prim.add(R); }
  }
  const out = { w: r1(fw * s), h: r1(fh * s), r: {} };
  const geomOf = x => fixGeom((x.features ? x.features.map(f => f.geometry) : x.geometries)[0]);
  const whole = await run('-i in.json -dissolve -o out.json format=geojson', simp);
  out.base = enc(geomOf(whole), tf);
  for (const [R, hit] of Object.entries(groups)) {
    const g = hit.length === 1 ? hit[0].geometry : geomOf(await run('-i in.json -dissolve -o out.json format=geojson', { type: 'FeatureCollection', features: hit }));
    // the pin goes in the largest piece
    const inside = p => inFrame(tf.pt(d3.geoCentroid(p), insetOf(p.coordinates)));
    let pieces = g.type === 'MultiPolygon' ? g.coordinates.map(p => ({ type: 'Polygon', coordinates: p })) : [g];
    if (process.env.DBG && process.env.DBG === R) console.log('DBG', R, JSON.stringify([pieces.length, pieces.map(p => [d3.geoCentroid(p), tf.pt(d3.geoCentroid(p), insetOf(p.coordinates)), !!insetOf(p.coordinates)]).slice(0, 4), [fx0, fy0, fw, fh]]));
    if (pieces.some(inside)) pieces = pieces.filter(inside); else continue;
    const big = pieces.reduce((a, p) => d3.geoArea(p) > d3.geoArea(a) ? p : a, pieces[0]);
    const cll = d3.geoCentroid(big), cp = tf.pt(cll, insetOf(big.coordinates));
    const d = enc(g, tf); if (!d) continue;
    out.r[R] = { d, c: [r1((cp[0] - fx0) * s), r1((cp[1] - fy0) * s)], ll: [Math.round(cll[1] * 100) / 100, Math.round(cll[0] * 100) / 100] };
    if (prim.has(R)) out.r[R].p = 1;
  }
  // capital and city pins in this frame
  const pin = ll2 => { if (!ll2) return null; const pt = [ll2[1], ll2[0]]; const q = tf.pt(pt, ins.find(i => i.test(pt[0], pt[1])) || null); return inFrame(q) ? [r1((q[0] - fx0) * s), r1((q[1] - fy0) * s)] : null; };
  const pl = places[c.c]; out.pins = {};
  if (pin(pl.cap)) out.pins['@cap'] = pin(pl.cap);
  for (const [n, v] of Object.entries(pl.ct)) { const q = pin(v); if (q) out.pins[n] = q; }
  REG[c.c] = out;
}

/* ---------- shared borders between neighbours (from the game's own map) ---------- */
const byN = {}; for (const c of wc) if (c.ccn3) byN[c.ccn3] = c.cca2;
const nameFix = { 'Kosovo': 'XK', 'N. Cyprus': 'CY', 'Somaliland': 'SO', 'Siachen Glacier': 'IN' };
const ccOf = g => byN[g.id] || nameFix[g.properties && g.properties.name];
const BOR = {};
const seen = new Set();
for (const c of OUR) for (const o of c.b) {
  const k = [c.c, o].sort().join('-'); if (seen.has(k)) continue; seen.add(k);
  const [A, B] = k.split('-');
  const mesh = topo.mesh(t, t.objects.countries, (a, b) => { const x = ccOf(a), y = ccOf(b); return a !== b && ((x === A && y === B) || (x === B && y === A)); });
  if (!mesh.coordinates.length) continue;
  const lines = mesh.coordinates.map(line => line.map(pt => proj(pt)).filter(Boolean).map(q => [r1(q[0]), r1(q[1])]));
  let len = 0; for (const l of lines) for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  if (len < 2) continue;
  BOR[k] = { l: lines, n: Math.round(len * 10) / 10 };
}

/* ---------- write ---------- */
fs.writeFileSync('places.json', JSON.stringify({ pj: PJ, places }));
fs.writeFileSync('../site/regions.json', '{\n' + Object.entries(REG).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
fs.writeFileSync('../site/borders.json', '{\n' + Object.entries(BOR).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
console.log('projection', PJ);
fs.writeFileSync('fuzzy_places.txt', fuzzyLog.join('\n')); console.log('missing places', missing.length, 'fuzzy', fuzzyLog.length); fs.writeFileSync('missing_places.txt', missing.join('\n'));
console.log('regions matched', regHit, 'of', regCount, 'countries with region maps', Object.keys(REG).length); fs.writeFileSync('missing_regions.txt', regMiss.join('\n'));
console.log('borders', Object.keys(BOR).length);
console.log('bytes regions', fs.statSync('../site/regions.json').size, 'borders', fs.statSync('../site/borders.json').size, 'places', fs.statSync('places.json').size);
