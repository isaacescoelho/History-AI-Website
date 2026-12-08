<script>
{
'use strict';
/* ================= utilities ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.round(n).toLocaleString('en-US');
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const normB = s => strip(String(s).toLowerCase()).replace(/[’'`.ʻ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const TYPEW = new Set(['province', 'region', 'state', 'county', 'district', 'governorate', 'department', 'oblast', 'krai', 'republic', 'prefecture', 'municipality', 'canton', 'parish', 'emirate', 'territory', 'city', 'of', 'the', 'autonomous', 'special', 'area', 'division', 'de', 'la']);
const normC = s => normB(s).split(' ').filter(w => !TYPEW.has(w)).join(' ') || normB(s);
const GEN = new Set(['north', 'south', 'east', 'west', 'northern', 'southern', 'eastern', 'western', 'central', 'centre', 'center', 'middle', 'upper', 'lower', 'far', 'greater', 'capital', 'coast', 'coastal', 'nord', 'sud', 'est', 'ouest', 'northeast', 'northwest', 'southeast', 'southwest', 'region', 'province', 'district', 'area', 'territory', 'division', 'governorate', 'department', 'state', 'islands', 'island']);
const isGeneric = s => normB(s).split(' ').every(w => GEN.has(w));
const THE = new Set(['US', 'GB', 'AE', 'NL', 'PH', 'BS', 'GM', 'MV', 'MH', 'SB', 'CF', 'DO', 'CG', 'CD', 'KM', 'SC']);
const nm = c => (THE.has(c.c) ? 'the ' : '') + c.n;
const Nm = c => { const s = nm(c); return s[0].toUpperCase() + s.slice(1); };
const plural = t => t.includes('(castello)') ? 'municipalities (castelli)' : t.replace(/(\w+)$/, w => /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|sh|ch|x)$/.test(w) ? w + 'es' : w + 's');
const art = t => /^(a|e|i|o|un(?!i)|hon)/i.test(t) ? 'an' : 'a';
const toRad = d => d * Math.PI / 180;
const dist = (a, b) => { const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]); const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2; return 2 * Math.asin(Math.sqrt(h)); };
const store = {
  get() { try { return JSON.parse(localStorage.getItem('atlas-arena-v1') || '{}'); } catch (e) { return {}; } },
  set(o) { try { localStorage.setItem('atlas-arena-v1', JSON.stringify(o)); } catch (e) { /* storage unavailable */ } }
};
const flagSrc = c => 'flags/' + c.toLowerCase() + '.svg';
const flagImg = (c, cls = 'flag') => `<img class="${cls}" src="${flagSrc(c)}" alt="" loading="lazy">`;
const safeColor = c => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : '#8d99ae';
const pinSvg = (color, cls = '') => `<svg class="${cls}" style="color:${safeColor(color)}" viewBox="0 0 24 32" aria-hidden="true"><use href="#i-pin"/></svg>`;
function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast panel ' + kind; t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 2600);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}

/* ================= data ================= */
const D = { list: [], by: {}, M: null, owners: new Map() };
const CONTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
const SOFTB = { FR: ['NL', 'BR', 'SR'], NL: ['FR'], BR: ['FR'], SR: ['FR'], DK: ['CA'], CA: ['DK'], CY: ['GB'], GB: ['CY', 'ES'], ES: ['GB'] };
const TRANSCONT = new Set(['RU', 'TR', 'EG', 'KZ', 'GE', 'AM', 'AZ', 'CY', 'ID', 'TL', 'PA']);
async function getJSON(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' returned ' + res.status);
  if (!res.body || !res.body.getReader) return res.json();
  const reader = res.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(n); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}
function buildIndex() {
  const names = new Set(D.list.map(c => normB(c.n)));
  const own = (name, code) => { const k = normC(name); if (!D.owners.has(k)) D.owners.set(k, new Set()); D.owners.get(k).add(code); };
  const STOPTOK = new Set(['saint', 'republic', 'islands', 'north', 'south', 'united', 'kingdom', 'states', 'guinea', 'city']);
  for (const c of D.list) {
    D.by[c.c] = c;
    c.tok = normB(c.n).split(' ').filter(w => w.length >= 4 && !STOPTOK.has(w));
    const give = s => { const b = normB(s); return c.tok.some(t => b.includes(t)); };
    c.capAlt = c.capAlt || [];
    c.cityL = (c.cities || []).filter(x => !names.has(normB(x)) && !give(x) && normB(x) !== normB(c.cap));
    c.regL = [];
    if (c.r) for (const part of c.r.split('|')) {
      const [nm, t] = part.split(':');
      if (isGeneric(nm) || names.has(normB(nm)) || give(nm)) continue;
      c.regL.push({ n: nm, t: t || c.rt });
    }
    own(c.cap, c.c); c.capAlt.forEach(x => own(x, c.c));
    (c.cities || []).forEach(x => own(x, c.c));
    c.regL.forEach(x => own(x.n, c.c));
    c.mine = new Set([c.cap, ...c.capAlt, ...(c.cities || []), ...c.regL.map(x => x.n)].map(normC));
    c.capGive = give(c.cap);
  }
  for (const c of D.list) c.near = D.list.filter(o => o !== c).map(o => [o.c, dist(c.ll, o.ll)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  D.allCur = [...new Set(D.list.flatMap(c => c.cur))];
  D.allLang = [...new Set(D.list.flatMap(c => c.lang))];
}
const ownersExcept = (name, code) => { const s = new Set(D.owners.get(normC(name)) || []); s.delete(code); return s; };

/* ================= question generation ================= */
const CATS = {
  cap: { name: 'Capitals', icon: 'i-capital', desc: 'Name the capital, or the country a capital belongs to.' },
  city: { name: 'Big cities', icon: 'i-city', desc: 'Major cities: which country they are in, and each country’s largest city.' },
  reg: { name: 'Regions', icon: 'i-region', desc: 'States, provinces, counties and other regions of each country.' },
  fact: { name: 'Country facts', icon: 'i-facts', desc: 'Each country’s own trivia: rivers, mountains, history, food, plus coastlines and continents.' },
  flag: { name: 'Flags', icon: 'i-flagicon', desc: 'Spot the flag, or find the right flag for a country.' },
  map: { name: 'Map', icon: 'i-maploc', desc: 'Find countries on the map and name the highlighted one.' },
  land: { name: 'Landmarks', icon: 'i-landmark', desc: 'Famous sights drawn out: name them, and say which country and city they are in.' },
  money: { name: 'Money & languages', icon: 'i-money', desc: 'Currencies and official languages, both ways round.' },
  size: { name: 'Size & people', icon: 'i-people', desc: 'Populations and areas: which is biggest, and roughly how many people live there.' },
  nbr: { name: 'Neighbours', icon: 'i-neighbors', desc: 'Who borders whom, how many neighbours, and which country sits between two others.' }
};
function nearPick(c, n, exclude, pool = 10) {
  const d = diff(), cand = [];
  const list = d.far ? c.near.slice(30) : c.near;   // easy: wrong answers from far away are easier to rule out
  if (d.close) pool = Math.min(pool, 6);
  for (const code of list) { if (exclude.has(code)) continue; cand.push(D.by[code]); if (cand.length >= pool) break; }
  return shuffle(cand).slice(0, n);
}
function Q(item, text, ans, ds, extra = {}) {
  const c = D.by[item.cc];
  const opts = shuffle([{ t: ans, ok: true }, ...ds.slice(0, diff().n - 1).map(t => ({ t }))]);
  return Object.assign({ item, cat: item.cat, cc: c.c, text, opts, ans }, extra);
}
function fillUnique(base, want, pools, bad) {
  const out = [...base]; const seen = new Set([...bad, ...out.map(normC)]);
  for (const pool of pools) for (const v of pool) { if (out.length >= want) return out; const k = normC(v); if (seen.has(k)) continue; seen.add(k); out.push(v); }
  return out;
}
function makeQ(item) {
  const c = D.by[item.cc];
  switch (item.kind) {
    case 'cap': {
      const rev = Math.random() < 0.35 && !c.capQ && !c.capGive;
      if (!rev) {
        const bad = new Set([normC(c.cap), ...c.capAlt.map(normC)]);
        const ds = fillUnique([], 3, [shuffle(c.near.slice(0, 12)).map(x => D.by[x].cap), c.near.slice(12, 40).map(x => D.by[x].cap)], bad);
        return Q(item, c.capQ || `What is the capital of ${nm(c)}?`, c.cap, ds, { note: c.capNote, typ: [c.cap, ...c.capAlt], capVis: true, vis: c.capQ ? undefined : { html: countryMap(c.c, { star: true, cls: 'q' }) } });
      }
      const ex = ownersExcept(c.cap, c.c); ex.add(c.c);
      return Q(item, `${c.cap} is the capital of which country?`, c.n, nearPick(c, 3, ex).map(o => o.n), { note: c.capNote, typ: [c.n, ...c.alt] });
    }
    case 'cityOf': {
      const city = item.arg;
      const ex = ownersExcept(city, c.c); ex.add(c.c);
      return Q(item, `Which country is ${city} in?`, c.n, nearPick(c, 3, ex).map(o => o.n), { typ: [c.n, ...c.alt], place: { cc: c.c, city } });
    }
    case 'whichCity': {
      if (!c.cityL.length) return null;
      const ans = pick(c.cityL.slice(0, 6));
      const big = x => c.area < 2000 || D.by[x].area >= 2000;
      const pool = shuffle(c.near.filter(big).slice(0, 14)).flatMap(x => shuffle([...D.by[x].cityL]).slice(0, 2));
      const ds = fillUnique([], 3, [pool, c.near.filter(big).slice(14, 40).flatMap(x => D.by[x].cityL)], c.mine);
      if (ds.length < 3) return null;
      return Q(item, `Which of these cities is in ${nm(c)}?`, ans, ds);
    }
    case 'big': {
      const rest = (c.cities || []).filter(x => x !== c.big);
      const cands = [c.cap !== c.big ? c.cap : null, ...rest.slice(1)].filter(Boolean);
      const ds = fillUnique([], 3, [cands, rest], new Set([normC(c.big)]));
      if (ds.length < 3) return null;
      return Q(item, `What is the largest city in ${nm(c)}?`, c.big, ds, { note: `${c.big} is the largest city; the capital is ${c.cap}.`, typ: [c.big], place: { cc: c.c, city: c.big } });
    }
    case 'regOf': {
      if (!c.regL.length) return null;
      const r = pick(c.regL);
      const ex = ownersExcept(r.n, c.c); ex.add(c.c);
      return Q(item, `${r.n} is ${art(r.t)} ${r.t} of which country?`, c.n, nearPick(c, 3, ex).map(o => o.n), { typ: [c.n, ...c.alt], place: { cc: c.c, reg: r.n } });
    }
    case 'whichReg': {
      if (!c.regL.length) return null;
      const r = pick(c.regL);
      const big = x => c.area < 2000 || D.by[x].area >= 2000;
      const pool = shuffle(c.near.filter(big).slice(0, 14)).flatMap(x => shuffle(D.by[x].regL.map(y => y.n)).slice(0, 2));
      const ds = fillUnique([], 3, [pool, c.near.filter(big).slice(14, 50).flatMap(x => D.by[x].regL.map(y => y.n))], c.mine);
      if (ds.length < 3) return null;
      return Q(item, `Which of these is ${art(r.t)} ${r.t} of ${nm(c)}?`, r.n, ds, { place: { cc: c.c, reg: r.n } });
    }
    case 'hand': {
      const h = c.q[item.arg];
      if (h[1] === '@') return Q(item, h[0], c.n, nearPick(c, 3, new Set([c.c])).map(o => o.n), { note: h[3], typ: [c.n, ...c.alt] });
      return Q(item, h[0], h[1], h[2].split('|'), { note: h[3], typ: h[1].length <= 18 && !/\d/.test(h[1]) ? [h[1]] : null });
    }
    case 'cur': {
      const ans = pick(c.cur); const bad = new Set(c.cur.map(normC));
      const ds = fillUnique([], 3, [shuffle(c.near.slice(0, 15).flatMap(x => D.by[x].cur)), shuffle([...D.allCur])], bad);
      return Q(item, `Which currency is used in ${nm(c)}?`, ans, ds);
    }
    case 'lang': {
      const ans = pick(c.lang); const bad = new Set(c.lang.map(normC));
      const clash = v => c.lang.some(l => normB(v).includes(normB(l)) || normB(l).includes(normB(v)));
      const ds = fillUnique([], 3, [shuffle(c.near.slice(0, 15).flatMap(x => D.by[x].lang)).filter(v => !clash(v)), shuffle([...D.allLang]).filter(v => !clash(v))], bad);
      return Q(item, `Which of these is an official language of ${nm(c)}?`, ans, ds);
    }
    case 'border': {
      const nb = c.b.filter(x => D.by[x]);
      if (!nb.length) return null;
      const soft = SOFTB[c.c] || [];
      const non = c.near.filter(x => x !== c.c && !nb.includes(x) && !soft.includes(x)).slice(0, 8);
      const also = soft.length ? ` Through overseas territories it also borders ${soft.map(x => D.by[x].n).join(', ')}.` : '';
      const nonLand = non.filter(x => D.by[x].b.length);
      if (nb.length >= 3 && Math.random() < 0.4 && nonLand.length) {
        const odd = D.by[pick(nonLand)];
        return Q(item, `Which of these countries does NOT border ${nm(c)}?`, odd.n, shuffle([...nb]).slice(0, 3).map(x => D.by[x].n), { note: `${Nm(c)} borders ${nb.map(x => D.by[x].n).join(', ')}.` + also });
      }
      const ans = D.by[pick(nb)];
      return Q(item, `Which of these countries shares a land border with ${nm(c)}?`, ans.n, shuffle(non).slice(0, 3).map(x => D.by[x].n), { note: `${Nm(c)} borders ${nb.map(x => D.by[x].n).join(', ')}.` + also });
    }
    case 'lock': {
      const q = Q(item, `True or false: ${nm(c)} is landlocked (it has no coastline).`, c.lock ? 'True' : 'False', [c.lock ? 'False' : 'True'], { note: c.lock ? `${Nm(c)} has no coastline.` : `${Nm(c)} has a coastline.` });
      q.opts.sort((a, b) => a.t === 'True' ? -1 : 1);
      return q;
    }
    case 'cont': return Q(item, `${Nm(c)} is in which continent?`, c.cont, shuffle(CONTS.filter(x => x !== c.cont)).slice(0, 3), { typ: [c.cont] });
    case 'flag': {
      const ds = nearPick(c, 3, new Set([c.c]), 12);
      if (Math.random() < 0.55) return Q(item, 'Which country does this flag belong to?', c.n, ds.map(o => o.n), { vis: { flag: c.c }, typ: [c.n, ...c.alt] });
      const opts = shuffle([{ t: c.n, img: c.c, ok: true }, ...ds.slice(0, diff().n - 1).map(o => ({ t: o.n, img: o.c }))]);
      return { item, cat: 'flag', cc: c.c, text: `Which is the flag of ${nm(c)}?`, opts, ans: c.n, flagOpts: true };
    }
    default: return makeQ2(item);
    case 'map': {
      const ds = nearPick(c, diff().n - 1, new Set([c.c]), 7);
      const codes = [c.c, ...ds.map(o => o.c)];
      if (Math.random() < 0.5 && mapSpread(codes) < 330) {
        const order = shuffle([...codes]);
        const opts = order.map((code, i) => ({ t: 'ABCD'[i], ok: code === c.c, code, name: D.by[code].n }));
        return { item, cat: 'map', cc: c.c, text: `Where is ${nm(c)}?`, opts, ans: 'ABCD'[order.indexOf(c.c)], vis: { map: { multi: order } }, letterOpts: true };
      }
      return Q(item, 'Which country is highlighted on the map?', c.n, ds.map(o => o.n), { vis: { map: { hl: c.c } }, typ: [c.n, ...c.alt] });
    }
  }
  return null;
}
function itemsFor(codes, cats) {
  const out = [];
  for (const code of codes) {
    const c = D.by[code]; if (!c) continue;
    const add = (cat, kind, arg) => out.push({ cat, kind, cc: code, arg });
    if (cats.includes('cap')) add('cap', 'cap');
    if (cats.includes('city')) {
      c.cityL.slice(0, 4).forEach(x => add('city', 'cityOf', x));
      if (c.cityL.length) add('city', 'whichCity');
      if (c.big) add('city', 'big');
    }
    if (cats.includes('reg') && c.regL.length) { add('reg', 'regOf'); add('reg', 'whichReg'); if (c.regL.length > 5) { add('reg', 'regOf'); add('reg', 'whichReg'); } }
    if (cats.includes('fact')) {
      c.q.forEach((_, i) => add('fact', 'hand', i));
      add('fact', 'lock');
      if (!TRANSCONT.has(code)) add('fact', 'cont');
    }
    if (cats.includes('flag')) add('flag', 'flag');
    if (cats.includes('map') && D.M.by[code]) add('map', 'map');
    moreItems(c, cats, add);
  }
  return out;
}
class Deck {
  constructor(items) {
    this.by = {}; for (const it of items) (this.by[it.cat] ||= []).push(it);
    this.cats = Object.keys(this.by); this.q = {}; this.recent = [];
    for (const k of this.cats) this.q[k] = shuffle([...this.by[k]]);
  }
  get size() { return this.cats.reduce((s, k) => s + this.by[k].length, 0); }
  next() {
    for (let tries = 0; tries < 30; tries++) {
      const cat = pick(this.cats);
      if (!this.q[cat].length) this.q[cat] = shuffle([...this.by[cat]]);
      const arr = this.q[cat];
      let i = arr.findIndex(it => !this.recent.includes(it.cc)); if (i < 0) i = 0;
      const it = arr.splice(i, 1)[0];
      const q = makeQ(it);
      if (q && q.opts.length >= 2) { this.recent.push(it.cc); if (this.recent.length > 2) this.recent.shift(); return q; }
    }
    return null;
  }
  requeue(it) { const arr = this.q[it.cat]; if (arr) arr.splice(Math.min(arr.length, 3 + rnd(4)), 0, it); }
}

/* ================= map drawing ================= */
function mapSpread(codes) {
  let x0 = 1e9, x1 = -1e9;
  for (const code of codes) { const m = D.M.by[code]; if (!m) return 1e9; x0 = Math.min(x0, m.mb[0]); x1 = Math.max(x1, m.mb[2]); }
  return x1 - x0;
}
function makeMapSvg(cls) {
  const M = D.M;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
  svg.setAttribute('class', cls);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  let html = `<path class="x" d="${M.other}"/>`;
  for (const r of M.recs) if (r.d) html += `<path data-c="${r.c}" d="${r.d}"/>`;
  html += '<g class="dots"></g><g class="marks"></g>';
  svg.innerHTML = html;
  svg._paths = {}; $$('path[data-c]', svg).forEach(p => svg._paths[p.dataset.c] = p);
  return svg;
}
function viewFor(codes, pad, minW, aspect) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const code of codes) { const m = D.M.by[code]; if (!m) continue; x0 = Math.min(x0, m.mb[0]); y0 = Math.min(y0, m.mb[1]); x1 = Math.max(x1, m.mb[2]); y1 = Math.max(y1, m.mb[3]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let w = Math.max((x1 - x0) * (1 + pad), minW), h = Math.max((y1 - y0) * (1 + pad), minW / aspect);
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  w = Math.min(w, D.M.W); h = Math.min(h, D.M.W / aspect);
  const vx = clamp(cx - w / 2, 0, D.M.W - w);
  const vy = h >= D.M.H ? (D.M.H - h) / 2 : clamp(cy - h / 2, 0, D.M.H - h);
  return [vx, vy, w, h];
}
function drawQMap(box, spec) {
  if (!box._svg) { box._svg = makeMapSvg('qm'); box.append(box._svg); }
  const svg = box._svg;
  for (const p of Object.values(svg._paths)) p.removeAttribute('class');
  const marks = svg.querySelector('.marks'); marks.innerHTML = '';
  const codes = spec.multi || [spec.hl];
  const v = viewFor(codes, spec.multi ? 0.5 : diff().close ? 4.5 : 2.4, spec.multi ? 50 : diff().close ? 120 : 64, 16 / 9);
  svg.setAttribute('viewBox', v.map(n => n.toFixed(1)).join(' '));
  const unit = v[2] / 100;
  codes.forEach((code, i) => {
    const m = D.M.by[code]; const p = svg._paths[code];
    const cls = spec.multi ? 'h' + (i + 1) : 'hl';
    if (p) p.setAttribute('class', cls);
    const bw = m ? Math.min(m.mb[2] - m.mb[0], m.mb[3] - m.mb[1]) : 0;
    const small = !m || !m.d || (m.mb[2] - m.mb[0]) < unit * 2.5;
    const col = spec.multi ? ['#f0a800', '#ff5c7a', '#1fae55', '#7b5cff'][i] : '#ff3b42';
    const rr = unit * 2.4, fs = unit * 3.4;
    if (m && small) marks.insertAdjacentHTML('beforeend', `<circle cx="${m.p[0]}" cy="${m.p[1]}" r="${rr.toFixed(2)}" stroke="${col}"/>`);
    if (spec.multi && m) {
      const inside = !small && bw > fs * 1.6;
      const ly = inside ? m.p[1] : m.p[1] - (small ? rr : bw / 2) - fs * 0.6;
      marks.insertAdjacentHTML('beforeend', `<text x="${m.p[0]}" y="${ly.toFixed(2)}" text-anchor="middle" dominant-baseline="central" style="font-size:${fs.toFixed(2)}px;stroke-width:${(unit * 0.8).toFixed(2)}px">${'ABCD'[i]}</text>`);
    }
  });
}
