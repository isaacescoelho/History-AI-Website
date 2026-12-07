// Merge world-countries base data, curated content and the projected map into site JSON files.
const fs = require('fs');
const wc = require('world-countries');
const EXTRA = ['VA', 'PS', 'XK', 'TW'];
const keep = wc.filter(c => (c.unMember && c.cca2 !== 'VA') || EXTRA.includes(c.cca2));
const C = Object.assign({}, ...['africa1','africa2','europe1','europe2','asia1','asia2','northam','south_oceania'].map(f => require('./curated/' + f)));

const capFix = { YE: 'Sanaa', IS: 'Reykjavík' };
const curFix = {
  BG: ['Euro'], CU: ['Cuban peso'], VE: ['Venezuelan bolívar'], ZW: ['Zimbabwe Gold (ZiG)', 'United States dollar'],
  GE: ['Georgian lari'], GM: ['Gambian dalasi'], MK: ['Macedonian denar'], FM: ['United States dollar'],
};
const langFix = {
  AT: ['German'], CH: ['German', 'French', 'Italian', 'Romansh'], MD: ['Romanian'], CZ: ['Czech'], IL: ['Hebrew'],
  IN: ['Hindi', 'English'], IQ: ['Arabic', 'Kurdish'], NO: ['Norwegian', 'Sami'], NA: ['English'], AR: ['Spanish'],
  BZ: ['English'], JM: ['English'], LB: ['Arabic'], GW: ['Portuguese'], CD: ['French'], CG: ['French'],
  DZ: ['Arabic', 'Berber (Tamazight)'], MY: ['Malay'], AF: ['Dari', 'Pashto'], UZ: ['Uzbek'], TM: ['Turkmen'],
  TJ: ['Tajik'], AZ: ['Azerbaijani'], MU: ['English', 'French'], NZ: ['English', 'Māori', 'New Zealand Sign Language'],
};
const altExtra = {
  NL: ['Holland'], MM: ['Burma'], SZ: ['Swaziland'], CI: ["Côte d'Ivoire"], CV: ['Cabo Verde'], TL: ['East Timor'],
  TR: ['Turkey'], CZ: ['Czech Republic'], MK: ['Macedonia'], GB: ['UK', 'Britain', 'Great Britain'], US: ['USA', 'America'],
  AE: ['UAE'], CD: ['DRC', 'Congo-Kinshasa'], CG: ['Congo-Brazzaville'], KR: ['Korea'], VA: ['Holy See'],
};
const cont = c => c.region === 'Americas' ? (c.subregion === 'South America' ? 'South America' : 'North America') : c.region;
const byCca3 = Object.fromEntries(wc.map(c => [c.cca3, c.cca2]));
const keepSet = new Set(keep.map(c => c.cca2));

const recs = keep.map(c => {
  const k = C[c.cca2] || {};
  const name = k.n || c.name.common;
  const alt = [...new Set([...(c.altSpellings || []).filter(s => s.length > 3 && s !== name), ...(altExtra[c.cca2] || [])])].slice(0, 6);
  const r = {
    c: c.cca2, n: name, alt, cont: cont(c), sub: c.subregion,
    cap: k.cap || capFix[c.cca2] || c.capital[0],
    ll: c.latlng.map(v => Math.round(v * 100) / 100), area: Math.round(c.area),
    lock: c.landlocked ? 1 : 0,
    b: c.borders.map(x => byCca3[x]).filter(x => x && keepSet.has(x)),
    cur: curFix[c.cca2] || Object.values(c.currencies || {}).map(x => x.name),
    lang: langFix[c.cca2] || Object.values(c.languages || {}),
  };
  if (k.capAlt) r.capAlt = k.capAlt.split('|');
  if (k.capNote) r.capNote = k.capNote;
  if (k.capQ) r.capQ = k.capQ;
  if (k.big) r.big = k.big;
  if (k.c) r.cities = k.c.split('|');
  if (k.r) { r.rt = k.rt || 'region'; r.r = k.r; }
  r.q = k.q || [];
  return r;
}).sort((a, b) => a.n.localeCompare(b.n));

// sanity checks on the curated questions
let problems = 0;
for (const r of recs) {
  for (const q of r.q) {
    if (q.length < 2 || typeof q[0] !== 'string' || typeof q[1] !== 'string') { console.log('BAD', r.c, q); problems++; continue; }
    if (q[1] !== '@') {
      const d = (q[2] || '').split('|');
      if (d.length !== 3) { console.log('DISTRACTORS', r.c, q[0], d.length); problems++; }
      if (d.includes(q[1])) { console.log('ANSWER IN DISTRACTORS', r.c, q[0]); problems++; }
    }
  }
  if (r.big && r.big === r.cap) { console.log('BIG==CAP', r.c); problems++; }
  if (r.cities && r.cities.includes(r.cap)) { console.log('CAP IN CITIES', r.c, r.cap); }
}
console.log('problems', problems);

const lines = a => '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n';
fs.writeFileSync('../countries.json', lines(recs));
const m = JSON.parse(fs.readFileSync('map_recs.json'));
fs.writeFileSync('../map.json', lines([{ W: m.W, H: m.H, other: m.other }, ...m.recs]));
console.log('countries', recs.length, 'bytes', fs.statSync('../countries.json').size, 'map bytes', fs.statSync('../map.json').size);
const byCont = {}; for (const r of recs) byCont[r.cont] = (byCont[r.cont] || 0) + 1; console.log(byCont);
