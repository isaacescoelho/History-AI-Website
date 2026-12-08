
/* ================= place maps, learning visuals and the newer question types ================= */
// projection used by the world map (Natural Earth I), so pins land where the map says they should
function proj(lat, lng) {
  const [k, tx, ty] = D.M.pj, lam = lng * Math.PI / 180, phi = lat * Math.PI / 180, p2 = phi * phi, p4 = p2 * p2;
  const x = lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
  const y = phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  return [tx + k * x, ty - k * y];
}
function unproj(X, Y) {
  const [k, tx, ty] = D.M.pj, x = (X - tx) / k, y = (ty - Y) / k;
  let phi = y, i = 25, delta;
  do { const p2 = phi * phi, p4 = p2 * p2; delta = (phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))) - y) / (1.007226 + p2 * (0.015085 * 3 + p4 * (-0.044475 * 7 + 0.028874 * 9 * p2 - 0.005916 * 11 * p4))); phi -= delta; } while (Math.abs(delta) > 1e-9 && --i > 0);
  const p2 = phi * phi;
  const lam = x / (0.8707 + p2 * (-0.131979 + p2 * (-0.013791 + p2 * p2 * p2 * (0.003971 - 0.001529 * p2))));
  return [phi * 180 / Math.PI, lam * 180 / Math.PI];
}
const kmBetween = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); };
// region shapes are a separate, larger file: fetched in the background after the game loads
function loadRegions() {
  if (D.R || D.Rp) return D.Rp;
  D.Rp = getJSON('regions.json').then(r => { D.R = r; return r; }).catch(e => { console.error('loadRegions failed:', e); D.Rp = null; });
  return D.Rp;
}
const STAR = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1); } return `<path class="star" d="${d}Z"/>`; };
const PIN = (x, y, s, cls = '') => `<g class="mpin ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s / 24).toFixed(3)})"><path d="M0 0C-3-6-9-9-9-15a9 9 0 0 1 18 0c0 6-6 9-9 15z"/><circle cx="0" cy="-15" r="3.6"/></g>`;
// a country on its own: region map when we have one, otherwise a zoom of the world map
function countryMap(cc, { hl, star, pins = [], lbl = true, cls = '' } = {}) {
  const R = D.R && D.R[cc], c = D.by[cc];
  if (R) {
    const s = 400, u = Math.max(R.w, R.h) / 100;
    const prim = Object.entries(R.r).filter(([k, v]) => v.p && k !== hl).map(([, v]) => `<path class="rg" d="${v.d}"/>`).join('');
    const h = hl && R.r[hl] ? `<path class="rg hl" d="${R.r[hl].d}"/>` + (R.r[hl].d.length < 140 ? `<circle class="ring" cx="${R.r[hl].c[0]}" cy="${R.r[hl].c[1]}" r="${(u * 5).toFixed(1)}"/>` : '') : '';
    let marks = '';
    if (star && R.pins['@cap']) marks += STAR(R.pins['@cap'][0], R.pins['@cap'][1], u * 4.2);
    for (const p of pins) { const q = R.pins[p.name] || (p.ll && toLocal(cc, p.ll)); if (q) marks += PIN(q[0], q[1], u * 7, p.cls) + (lbl && p.label ? `<text x="${q[0].toFixed(1)}" y="${(q[1] + u * 4).toFixed(1)}" style="font-size:${(u * 4.2).toFixed(1)}px">${esc(p.label)}</text>` : ''); }
    return `<svg class="cmap ${cls}" viewBox="0 0 ${R.w} ${R.h}" role="img" aria-label="Map of ${esc(c.n)}"><path class="base" d="${R.base}"/>${prim}${h}${marks}</svg>`;
  }
  const m = D.M.by[cc]; if (!m || !m.d) return '';
  const [x0, y0, x1, y1] = m.mb, w = Math.max(x1 - x0, 4), h = Math.max(y1 - y0, 4), pad = Math.max(w, h) * .25;
  let vx = x0 - pad, vy = y0 - pad, vw = w + 2 * pad, vh = h + 2 * pad;
  if (vw / vh > 4 / 3) { const nh = vw * .75; vy -= (nh - vh) / 2; vh = nh; } else { const nw = vh * 4 / 3; vx -= (nw - vw) / 2; vw = nw; }
  const u = vw / 100;
  const nb = (c.b || []).map(x => D.M.by[x]).filter(r => r && r.d).map(r => `<path class="nb" d="${r.d}"/>`).join('');
  let marks = '';
  if (star && c.cll) { const q = proj(...c.cll); marks += STAR(q[0], q[1], u * 4.2); }
  for (const p of pins) { const ll = p.ll || cityLL(c, p.name); if (!ll) continue; const q = proj(...ll); marks += PIN(q[0], q[1], u * 7, p.cls) + (lbl && p.label ? `<text x="${q[0].toFixed(2)}" y="${(q[1] + u * 4).toFixed(2)}" style="font-size:${(u * 4.2).toFixed(2)}px">${esc(p.label)}</text>` : ''); }
  return `<svg class="cmap world ${cls}" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="Map of ${esc(c.n)}">${nb}<path class="base" d="${m.d}"/>${marks}</svg>`;
}
function toLocal(cc, ll) { return null; }
function cityLL(c, name) { if (!name) return null; if (name === c.cap) return c.cll; if (name === c.big) return c.bigl; const i = (c.cities || []).indexOf(name); return i >= 0 && c.ctl ? c.ctl[i] : null; }
const hasCityPin = (c, name) => !!((D.R && D.R[c.c] && D.R[c.c].pins[name]) || cityLL(c, name));

/* ---------- a small picture under the feedback, so every answer teaches something ---------- */
function learnVis(q) {
  try {
    const c = D.by[q.cc]; if (!c) return '';
    const P = q.place || {};
    if (q.lm) { const l = LMBY[q.lm]; return `<div class="lv">${lmSvg(l, 'small')}${countryMap(l.cc, { pins: [{ ll: l.ll, label: l.n, cls: 'lm' }], lbl: false })}<p><b>${esc(l.n)}</b>${l.city ? ` · ${esc(l.city)}` : ''}, ${esc(D.by[l.cc].n)}</p></div>`; }
    if (P.reg && D.R && D.R[c.c] && D.R[c.c].r[P.reg]) return `<div class="lv">${countryMap(c.c, { hl: P.reg, star: true })}<p><b>${esc(P.reg)}</b> in ${esc(c.n)} <span class="muted">· star: ${esc(c.cap)}</span></p></div>`;
    if (P.city && hasCityPin(c, P.city)) return `<div class="lv">${countryMap(c.c, { star: P.city !== c.cap, pins: [{ name: P.city, label: P.city }] })}<p><b>${esc(P.city)}</b>, ${esc(c.n)}${P.city !== c.cap ? ` <span class="muted">· star: capital ${esc(c.cap)}</span>` : ''}</p></div>`;
    if (q.item.kind === 'cap' || q.capVis) return `<div class="lv">${countryMap(c.c, { star: true })}<p><b>★ ${esc(c.cap)}</b>, capital of ${esc(c.n)}</p></div>`;
    if (q.item.kind === 'regHl' || q.item.kind === 'cityPin') return '';
  } catch (e) {}
  return '';
}

/* ---------- newer question types ---------- */
const fmtPop = n => n >= 1e9 ? (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + ' billion' : n >= 1e6 ? (n >= 1e7 ? Math.round(n / 1e6) : (n / 1e6).toFixed(1).replace(/\.0$/, '')) + ' million' : n >= 1e3 ? Math.round(n / 1e3) + ' thousand' : String(Math.round(n));
const fmtArea = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + ' million km²' : fmt(Math.round(n / (n >= 1e5 ? 1e3 : n >= 1e4 ? 100 : 10)) * (n >= 1e5 ? 1e3 : n >= 1e4 ? 100 : 10)) + ' km²';
function ownersOf(field, v) { const k = normC(v), o = (D[field + 'Own'] ||= (() => { const m = {}; for (const c of D.list) for (const x of c[field] || []) (m[normC(x)] ||= new Set()).add(c.c); return m; })()); return o[k] || new Set(); }
function pickGroup(c, n, ok) {   // n countries near c (c first), all passing ok()
  const pool = [c, ...(diff().far ? c.near.slice(20) : c.near).map(x => D.by[x])].filter(x => x && ok(x));
  const out = [pool[0]]; for (const x of shuffle(pool.slice(1, diff().close ? 10 : 24))) { if (out.length >= n) break; out.push(x); }
  return out.length >= n ? out : null;
}
function makeQ2(item) {
  const c = D.by[item.cc], n = diff().n;
  switch (item.kind) {
    case 'lmCountry': {
      const l = LMBY[item.arg]; const ex = new Set([c.c]);
      return Q(item, `Which country is home to ${/^(Mount|Great|Sugarloaf|Table|Saint|Kinderdijk|Moai|Pyramids|Leaning)/.test(l.n) ? 'the ' : ''}${l.n.replace(/^Leaning/, 'Leaning')}?`.replace('the Mount', 'Mount').replace('the Saint', 'Saint'), c.n, nearPick(c, 3, ex).map(o => o.n), { vis: { html: lmSvg(l, 'big') }, lm: l.id, typ: [c.n, ...c.alt] });
    }
    case 'lmName': {
      const l = LMBY[item.arg];
      const others = shuffle(LM.filter(x => x.id !== l.id)).sort((a, b) => (D.by[a.cc].cont === c.cont ? 0 : 1) - (D.by[b.cc].cont === c.cont ? 0 : 1));
      return Q(item, 'Which landmark is this?', l.n, others.slice(0, 3).map(x => x.n), { vis: { html: lmSvg(l, 'big') }, lm: l.id, typ: [l.n, l.n.replace(/^(The|Mount) /, '')] });
    }
    case 'lmCity': {
      const l = LMBY[item.arg]; if (!l.city) return null;
      const ds = fillUnique([], 3, [shuffle([c.cap, ...(c.cities || [])].filter(x => x !== l.city)), shuffle(c.near.slice(0, 12)).map(x => D.by[x].cap)], new Set([normC(l.city)]));
      return Q(item, `${l.n} is in which city?`, l.city, ds, { vis: { html: lmSvg(l, 'big') }, lm: l.id, typ: [l.city] });
    }
    case 'curOf': {
      const cur = item.arg; const own = ownersOf('cur', cur); if (own.size !== 1) return null;
      return Q(item, `The ${cur.replace(/^(\w)/, m => m)} is the currency of which country?`, c.n, nearPick(c, 3, own).map(o => o.n), { typ: [c.n, ...c.alt], note: `${Nm(c)} uses the ${cur}.` });
    }
    case 'langOf': {
      const lang = item.arg; const own = ownersOf('lang', lang); if (own.size > 3) return null;
      const also = [...own].filter(x => x !== c.c).map(x => D.by[x].n);
      return Q(item, `In which of these countries is ${lang} an official language?`, c.n, nearPick(c, 3, own).map(o => o.n), { note: also.length ? `It is also official in ${also.join(' and ')}.` : '' });
    }
    case 'popMax': case 'areaMax': {
      const key = item.kind === 'popMax' ? 'pop' : 'area';
      const g = pickGroup(c, n, x => x[key] > 0); if (!g) return null;
      g.sort((a, b) => b[key] - a[key]);
      if (g[0][key] < g[1][key] * 1.25) return null;   // too close to call
      const f = key === 'pop' ? fmtPop : fmtArea;
      return Q(item, key === 'pop' ? 'Which of these countries has the most people?' : 'Which of these countries is the largest by area?', g[0].n, g.slice(1).map(x => x.n), { note: g.map(x => `${x.n}: ${f(x[key])}`).join(' · '), cc2: g[0].c });
    }
    case 'popGuess': {
      if (!c.pop) return null;
      const ans = fmtPop(c.pop);
      const fac = shuffle([1 / 8, 1 / 4, 1 / 2.5, 2.5, 4, 8]); const ds = [];
      for (const f of fac) { const t = fmtPop(c.pop * f); if (t !== ans && !ds.includes(t)) ds.push(t); if (ds.length >= 3) break; }
      const q = Q(item, `Roughly how many people live in ${nm(c)}?`, ans, ds, { note: `About ${ans} people live in ${nm(c)}.` });
      const val = t => { const m = t.match(/([\d.]+)\s*(billion|million|thousand)?/); return m ? +m[1] * ({ billion: 1e9, million: 1e6, thousand: 1e3 }[m[2]] || 1) : 0; };
      q.opts.sort((a, b) => val(a.t) - val(b.t));
      return q;
    }
    case 'nbrCount': {
      const k = c.b.length; if (!k) return null;
      const ds = shuffle([k - 2, k - 1, k + 1, k + 2, k + 3].filter(x => x >= 1 && x !== k)).slice(0, 3);
      const q = Q(item, `How many countries share a land border with ${nm(c)}?`, String(k), ds.map(String), { note: `${Nm(c)} borders ${c.b.map(x => D.by[x].n).join(', ')}.` });
      q.opts.sort((a, b) => +a.t - +b.t);
      return q;
    }
    case 'nbrBoth': {
      // find two neighbours of c that both also border c; any other country they both
      // border too gets excluded from the distractors so the answer stays unambiguous
      const nb = shuffle(c.b.filter(x => D.by[x]));
      for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) {
        const A = D.by[nb[i]], B = D.by[nb[j]];
        const both = A.b.filter(x => B.b.includes(x));
        if (!both.includes(c.c)) continue;
        const otherCommon = both.filter(x => x !== c.c);
        const near = [...new Set([...A.b, ...B.b])].filter(x => x !== c.c && x !== A.c && x !== B.c && !otherCommon.includes(x) && D.by[x]);
        const ds = fillUnique([], 3, [shuffle(near).map(x => D.by[x].n), nearPick(c, 6, new Set([c.c, A.c, B.c, ...otherCommon])).map(o => o.n)], new Set([normC(c.n)]));
        if (ds.length < 2) continue;
        return Q(item, `Which country borders both ${nm(A)} and ${nm(B)}?`, c.n, ds, { typ: [c.n, ...c.alt] });
      }
      return null;
    }
    case 'regHl': {
      const R = D.R && D.R[c.c]; if (!R) { loadRegions(); return null; }
      const names = Object.keys(R.r); if (names.length < n) return null;
      const r = pick(names), rt = (c.regL.find(x => x.n === r) || { t: c.rt || 'region' }).t;
      const prim = names.filter(x => x !== r && R.r[x].p);
      const ds = shuffle(prim.length >= n - 1 ? prim : names.filter(x => x !== r)).slice(0, 3);
      return Q(item, `Which ${rt} of ${nm(c)} is highlighted?`, r, ds, { vis: { html: countryMap(c.c, { hl: r, cls: 'q' }) }, typ: [r], place: { cc: c.c, reg: r } });
    }
    case 'cityPin': {
      const named = [c.cap, ...(c.big && c.big !== c.cap ? [c.big] : []), ...(c.cities || [])].filter(x => hasCityPin(c, x));
      const uniq = [...new Set(named)]; if (uniq.length < n) return null;
      const city = pick(uniq);
      const ds = shuffle(uniq.filter(x => x !== city)).slice(0, 3);
      return Q(item, `Which city is marked on this map of ${nm(c)}?`, city, ds, { vis: { html: countryMap(c.c, { pins: [{ name: city }], cls: 'q' }) }, typ: [city] });
    }
  }
  return null;
}
// extra items for each country, per question type
function geoRegCount(c) { return D.R && D.R[c.c] ? Object.keys(D.R[c.c].r).length : c.regL.length; }
function moreItems(c, cats, add) {
  if (cats.includes('city') && (c.cities || []).length >= 2) add('city', 'cityPin');
  if (cats.includes('reg') && geoRegCount(c) >= 4) { add('reg', 'regHl'); if (geoRegCount(c) > 8) add('reg', 'regHl'); }
  if (cats.includes('land')) for (const l of LM) if (l.cc === c.c) { add('land', 'lmCountry', l.id); add('land', 'lmName', l.id); if (l.city) add('land', 'lmCity', l.id); }
  if (cats.includes('money')) {
    add('money', 'cur'); add('money', 'lang');
    for (const cur of c.cur || []) if (ownersOf('cur', cur).size === 1) { add('money', 'curOf', cur); break; }
    for (const lang of c.lang || []) if (ownersOf('lang', lang).size <= 3) { add('money', 'langOf', lang); break; }
  }
  if (cats.includes('size')) { add('size', 'popGuess'); add('size', 'popMax'); add('size', 'areaMax'); }
  if (cats.includes('nbr') && c.b.length) { add('nbr', 'border'); add('nbr', 'nbrCount'); if (c.b.length >= 2) add('nbr', 'nbrBoth'); }
}
