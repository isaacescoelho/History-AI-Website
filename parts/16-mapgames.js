
/* ================= map games: Pin Drop, Draw the Country, Trace the Border ================= */
function loadBorders() {
  if (D.B || D.Bp) return D.Bp;
  D.Bp = getJSON('borders.json').then(r => { D.B = r; return r; }).catch(e => { console.error('loadBorders failed:', e); D.Bp = null; });
  return D.Bp;
}
const svgPoint = (svg, evt) => {
  const e = evt.touches ? evt.touches[0] : evt.changedTouches ? evt.changedTouches[0] : evt;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
  return [loc.x, loc.y];
};
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
class TargetDeck {
  constructor(targets, mk) { this.pool = shuffle([...targets]); this.i = 0; this.recent = []; this.mk = mk; }
  next() {
    if (!this.pool.length) return null;
    if (this.i >= this.pool.length) { this.pool = shuffle(this.pool); this.i = 0; }
    let tries = 0, t;
    do { t = this.pool[this.i % this.pool.length]; this.i++; tries++; } while (this.recent.includes(t.cc) && tries < this.pool.length);
    this.recent.push(t.cc); if (this.recent.length > 2) this.recent.shift();
    return this.mk(t);
  }
  requeue() {}
}
function pinTargets(codes, cats) {
  const out = [];
  for (const cc of codes) {
    const c = D.by[cc]; if (!c) continue;
    if (cats.includes('cap') && c.cll) out.push({ cc, name: c.cap, ll: c.cll, what: `the capital of ${nm(c)}` });
    if (cats.includes('city')) {
      if (c.big && c.bigl) out.push({ cc, name: c.big, ll: c.bigl, what: `the largest city in ${nm(c)}` });
      (c.cities || []).forEach((name, i) => { if (c.ctl && c.ctl[i]) out.push({ cc, name, ll: c.ctl[i], what: `a city in ${nm(c)}` }); });
    }
  }
  if (cats.includes('land')) for (const l of LM) if (codes.includes(l.cc) && l.ll) out.push({ cc: l.cc, name: l.n, ll: l.ll, what: `in ${nm(D.by[l.cc])}`, lm: l.id });
  if (!out.length) for (const cc of codes) { const c = D.by[cc]; if (c && c.cll) out.push({ cc, name: c.cap, ll: c.cll, what: `the capital of ${nm(c)}` }); }
  return out;
}

/* ---------- Pin Drop ---------- */
const PINTIERS = [
  { max: 60, k: 'Bullseye', ok: true, mag: 1 },
  { max: 220, k: 'Great throw', ok: true, mag: .8 },
  { max: 600, k: 'Good', ok: true, mag: .55 },
  { max: 1500, k: 'Close', ok: false, mag: .3 },
  { max: Infinity, k: 'Way off', ok: false, mag: 0 }
];
function mkPinQ(t) {
  return {
    item: { cat: 'map', kind: 'pindrop', cc: t.cc, arg: t.lm || null }, cat: 'map', cc: t.cc,
    text: `Drop a pin on ${t.name}`, ans: t.name, opts: [{ ok: true, t: t.name }],
    note: `${t.name} is ${t.what}.`,
    spatial: (box, fin, blocked) => {
      const svg = makeMapSvg('qm');
      const wrap = document.createElement('div'); wrap.className = 'spatmap';
      const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'Tap where you think it is';
      wrap.append(svg, hint); box.append(wrap);
      wrap.addEventListener('pointerdown', e => {
        if (blocked()) return;
        const [x, y] = svgPoint(svg, e);
        const [glat, glng] = unproj(x, y);
        const km = Math.round(kmBetween([glat, glng], t.ll));
        const tier = PINTIERS.find(x => km <= x.max);
        const [ax, ay] = proj(...t.ll);
        svg.append(svgEl('line', { class: 'linkline', x1: x, y1: y, x2: ax, y2: ay }));
        svg.append(svgEl('circle', { class: 'guess', cx: x, cy: y, r: 7 }));
        svg.append(svgEl('circle', { class: 'answer', cx: ax, cy: ay, r: 7 }));
        hint.textContent = `${tier.k} — ${fmt(km)} km away`;
        wrap.style.cursor = 'default';
        fin(tier.ok ? 0 : -1, false, `${fmt(km)} km away — ${tier.k.toLowerCase()}.`, { km, tierK: tier.k, mag: tier.mag });
      }, { once: true });
    }
  };
}
MODES.pindrop = {
  name: 'Pin Drop', icon: 'i-pindrop', layout: 'side', noPractice: true,
  blurb: 'Click the world map as close as you can to the named place. Closer pins score more.',
  opts: [{ key: 'count', label: 'Rounds', choices: [[10, '10'], [20, '20'], [30, '30']], def: 15 }, optBots, optLevel],
  init(G) {
    G.total = +G.o.count; G.qi = 0; G.score = 0;
    G.deck = new TargetDeck(pinTargets([...SEL], S.cats), mkPinQ);
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots || 5, G.o.level)));
    G.players.forEach(p => p.score = 0);
    $('#stage').innerHTML = `<h3 class="st">Score</h3><div class="bignum"><svg><use href="#i-coin"/></svg><span id="pdScore">0</span></div>
     <div class="ring" style="margin-top:14px"><div class="pbar"><i id="pdBar" style="width:0%"></i></div><b id="pdProg" style="font-family:var(--fd)">0/${G.total}</b></div>
     <h3 class="st" style="margin-top:14px">Leaderboard</h3><div id="pdLb"></div>`;
    this.draw();
  },
  draw() { G.me.score = G.score; $('#pdLb').innerHTML = leaderboard(p => p.score || 0); },
  mpv: G => ({ v: G.score, s: fmt(G.score) + ' pts', done: G.qi >= G.total }),
  prog: G => `Round ${G.qi + 1} of ${G.total}`,
  botAct(b, ok) {
    const tier = ok ? pick(PINTIERS.slice(0, 3)) : pick(PINTIERS.slice(3));
    b.score = (b.score || 0) + Math.round(1000 * tier.mag);
  },
  async after(q, res) {
    G.qi++;
    const pts = Math.round(1000 * (res.mag || 0));
    G.score += pts;
    $('#pdScore').textContent = fmt(G.score); $('#pdBar').style.width = (100 * G.qi / G.total) + '%'; $('#pdProg').textContent = `${G.qi}/${G.total}`;
    this.draw();
    await feedback(q, res, { wait: true, extra: pts ? ` <b>+${fmt(pts)}</b>` : '' });
    if (G.qi >= G.total) finish('done');
  },
  result(G) {
    const acc = G.stats.n ? Math.round(100 * G.stats.ok / G.stats.n) : 0;
    return { title: acc >= 80 ? 'Sharp-eyed navigator!' : acc >= 50 ? 'Good sense of direction!' : 'Keep exploring the map!', sub: `You scored ${fmt(G.score)} points across ${G.total} rounds.`, score: fmt(G.score), scoreLabel: 'points', big: fmt(G.score) + ' pts', best: { t: fmt(G.score) + ' pts', v: G.score }, hof: { v: G.score, t: fmt(G.score) + ' pts' } };
  }
};

/* ---------- Draw the Country ---------- */
const DRAWTIERS = [
  { min: .45, k: 'Spot on', ok: true, mag: 1 },
  { min: .28, k: 'Great shape', ok: true, mag: .75 },
  { min: .14, k: 'Recognizable', ok: true, mag: .5 },
  { min: .05, k: 'Rough', ok: false, mag: .25 },
  { min: 0, k: 'Way off', ok: false, mag: 0 }
];
function fitTransform(mb, pad, tw, th) {
  const [x0, y0, x1, y1] = mb, cw = x1 - x0, ch = y1 - y0;
  const vw = cw * (1 + 2 * pad), vh = ch * (1 + 2 * pad);
  const k = Math.min(tw / vw, th / vh);
  const vx0 = x0 - cw * pad, vy0 = y0 - ch * pad;
  return { k, dx: (tw - vw * k) / 2 - vx0 * k, dy: (th - vh * k) / 2 - vy0 * k };
}
function normalizeToBox(pts, mb) {
  const [x0, y0, x1, y1] = mb, cw = x1 - x0, ch = y1 - y0;
  const ux = pts.map(p => p[0]), uy = pts.map(p => p[1]);
  const ux0 = Math.min(...ux), ux1 = Math.max(...ux), uy0 = Math.min(...uy), uy1 = Math.max(...uy);
  const uw = Math.max(ux1 - ux0, 1), uh = Math.max(uy1 - uy0, 1);
  const s = Math.min(cw / uw, ch / uh), ucx = (ux0 + ux1) / 2, ucy = (uy0 + uy1) / 2, ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2;
  return pts.map(([x, y]) => [ccx + (x - ucx) * s, ccy + (y - ucy) * s]);
}
function rasterIoU(countryD, mb, userPts) {
  const RES = 220, pad = .18;
  const norm = normalizeToBox(userPts, mb);
  const fit = fitTransform(mb, pad, RES, RES);
  const cA = document.createElement('canvas'); cA.width = cA.height = RES; const ctxA = cA.getContext('2d');
  ctxA.setTransform(fit.k, 0, 0, fit.k, fit.dx, fit.dy); ctxA.fillStyle = '#000'; ctxA.fill(new Path2D(countryD));
  const cB = document.createElement('canvas'); cB.width = cB.height = RES; const ctxB = cB.getContext('2d');
  ctxB.setTransform(fit.k, 0, 0, fit.k, fit.dx, fit.dy); ctxB.fillStyle = '#000';
  const path = new Path2D(); path.moveTo(norm[0][0], norm[0][1]); for (const [x, y] of norm.slice(1)) path.lineTo(x, y); path.closePath();
  ctxB.fill(path);
  const dA = ctxA.getImageData(0, 0, RES, RES).data, dB = ctxB.getImageData(0, 0, RES, RES).data;
  let inter = 0, union = 0;
  for (let i = 3; i < dA.length; i += 4) { const a = dA[i] > 0, b = dB[i] > 0; if (a || b) union++; if (a && b) inter++; }
  return { iou: union ? inter / union : 0, norm };
}
function mkDrawQ(cc) {
  const c = D.by[cc], m = D.M.by[cc];
  return {
    item: { cat: 'map', kind: 'drawcountry', cc, arg: null }, cat: 'map', cc,
    text: `Draw the outline of ${nm(c)}`, ans: c.n, opts: [{ ok: true, t: c.n }],
    note: `That's ${nm(c)}.`,
    spatial: (box, fin, blocked) => {
      const wrap = document.createElement('div'); wrap.className = 'spatmap drawbox';
      const cv = document.createElement('canvas'); cv.width = 600; cv.height = 375; cv.className = 'drawcv';
      const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'Draw the outline, then press Done';
      const actions = document.createElement('div'); actions.className = 'spat-actions';
      actions.innerHTML = '<button type="button" class="btn small" data-a="clear">Clear</button><button type="button" class="btn primary small" data-a="done">Done</button>';
      wrap.append(cv, hint); box.append(wrap, actions);
      const ctx = cv.getContext('2d'); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#ff5a5f';
      let pts = [], drawing = false;
      const posOf = e => { const r = cv.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * cv.width / r.width, (t.clientY - r.top) * cv.height / r.height]; };
      const redraw = () => { ctx.clearRect(0, 0, cv.width, cv.height); if (pts.length < 2) return; ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke(); };
      cv.addEventListener('pointerdown', e => { if (blocked() || done) return; drawing = true; pts = [posOf(e)]; });
      cv.addEventListener('pointermove', e => { if (!drawing || blocked() || done) return; pts.push(posOf(e)); redraw(); });
      window.addEventListener('pointerup', () => drawing = false);
      let done = false;
      actions.addEventListener('click', e => {
        const a = e.target.closest('button'); if (!a || blocked() || done) return;
        if (a.dataset.a === 'clear') { pts = []; redraw(); return; }
        if (pts.length < 3) { hint.textContent = 'Draw a shape first'; return; }
        done = true;
        const { iou, norm } = rasterIoU(m.d, m.mb, pts);
        const tier = DRAWTIERS.find(x => iou >= x.min);
        hint.textContent = `${tier.k} — ${Math.round(iou * 100)}% match`;
        actions.remove();
        ctx.clearRect(0, 0, cv.width, cv.height); ctx.save();
        const fit = fitTransform(m.mb, .18, cv.width, cv.height);
        ctx.setTransform(fit.k, 0, 0, fit.k, fit.dx, fit.dy);
        const realPath = new Path2D(m.d);
        ctx.fillStyle = 'rgba(63,174,95,.4)'; ctx.strokeStyle = '#172033'; ctx.lineWidth = 1.5 / fit.k;
        ctx.fill(realPath); ctx.stroke(realPath);
        const userPath = new Path2D(); userPath.moveTo(norm[0][0], norm[0][1]); for (const p of norm.slice(1)) userPath.lineTo(p[0], p[1]); userPath.closePath();
        ctx.strokeStyle = '#ff5a5f'; ctx.lineWidth = 3 / fit.k; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(userPath);
        ctx.restore();
        fin(tier.ok ? 0 : -1, false, `${Math.round(iou * 100)}% match — ${tier.k.toLowerCase()}.`, { iou, mag: tier.mag });
      });
    }
  };
}
MODES.drawcountry = {
  name: 'Draw the Country', icon: 'i-drawmap', layout: 'side', noPractice: true,
  blurb: 'Sketch a country’s outline from memory. Shape and proportions are what count, not where on the page you draw it.',
  opts: [{ key: 'count', label: 'Rounds', choices: [[8, '8'], [12, '12'], [18, '18']], def: 10 }, optBots, optLevel],
  init(G) {
    G.total = +G.o.count; G.qi = 0; G.score = 0;
    const codes = [...SEL].filter(cc => D.M.by[cc] && D.M.by[cc].d);
    G.deck = new TargetDeck(codes.length ? codes : [...SEL], mkDrawQ);
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots || 5, G.o.level)));
    G.players.forEach(p => p.score = 0);
    $('#stage').innerHTML = `<h3 class="st">Score</h3><div class="bignum"><svg><use href="#i-coin"/></svg><span id="dcScore">0</span></div>
     <div class="ring" style="margin-top:14px"><div class="pbar"><i id="dcBar" style="width:0%"></i></div><b id="dcProg" style="font-family:var(--fd)">0/${G.total}</b></div>
     <h3 class="st" style="margin-top:14px">Leaderboard</h3><div id="dcLb"></div>`;
    this.draw();
  },
  draw() { G.me.score = G.score; $('#dcLb').innerHTML = leaderboard(p => p.score || 0); },
  mpv: G => ({ v: G.score, s: fmt(G.score) + ' pts', done: G.qi >= G.total }),
  prog: G => `Round ${G.qi + 1} of ${G.total}`,
  botAct(b, ok) {
    const tier = ok ? pick(DRAWTIERS.slice(0, 3)) : pick(DRAWTIERS.slice(3));
    b.score = (b.score || 0) + Math.round(1000 * tier.mag);
  },
  async after(q, res) {
    G.qi++;
    const pts = Math.round(1000 * (res.mag || 0));
    G.score += pts;
    $('#dcScore').textContent = fmt(G.score); $('#dcBar').style.width = (100 * G.qi / G.total) + '%'; $('#dcProg').textContent = `${G.qi}/${G.total}`;
    this.draw();
    await feedback(q, res, { wait: true, extra: pts ? ` <b>+${fmt(pts)}</b>` : '' });
    if (G.qi >= G.total) finish('done');
  },
  result(G) {
    const acc = G.stats.n ? Math.round(100 * G.stats.ok / G.stats.n) : 0;
    return { title: acc >= 70 ? 'A cartographer’s eye!' : acc >= 40 ? 'Nice sketching!' : 'Keep practising those shapes!', sub: `You scored ${fmt(G.score)} points across ${G.total} rounds.`, score: fmt(G.score), scoreLabel: 'points', big: fmt(G.score) + ' pts', best: { t: fmt(G.score) + ' pts', v: G.score }, hof: { v: G.score, t: fmt(G.score) + ' pts' } };
  }
};

/* ---------- Trace the Border ---------- */
const BORDERTIERS = [
  { max: 15, k: 'Right on the line', ok: true, mag: 1 },
  { max: 40, k: 'Great', ok: true, mag: .75 },
  { max: 90, k: 'Good', ok: true, mag: .5 },
  { max: 200, k: 'Rough', ok: false, mag: .25 },
  { max: Infinity, k: 'Way off', ok: false, mag: 0 }
];
function borderPairs(codes) {
  if (!D.B) return [];
  const set = new Set(codes);
  return Object.keys(D.B).filter(k => { const [a, b] = k.split('-'); return set.has(a) && set.has(b); });
}
function mkBorderQ(pairKey) {
  const [cc1, cc2] = pairKey.split('-'), c1 = D.by[cc1], c2 = D.by[cc2], line = D.B[pairKey].l;
  const refPts = line.flat().map(([x, y]) => unproj(x, y));
  return {
    item: { cat: 'map', kind: 'traceborder', cc: cc1, arg: cc2 }, cat: 'map', cc: cc1,
    text: `Draw the border between ${nm(c1)} and ${nm(c2)}`, ans: `${c1.n}–${c2.n}`, opts: [{ ok: true, t: `${c1.n}–${c2.n}` }],
    note: `That's the border between ${nm(c1)} and ${nm(c2)}.`,
    spatial: (box, fin, blocked) => {
      const [vx, vy, vw, vh] = viewFor([cc1, cc2], .6, 120, 16 / 10);
      const svg = makeMapSvg('qm');
      svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
      const fid = 'bblur' + rnd(1e6);
      const filt = svgEl('filter', { id: fid, x: '-60%', y: '-60%', width: '220%', height: '220%' });
      filt.append(svgEl('feGaussianBlur', { stdDeviation: (vw * 0.02).toFixed(1) }));
      const defs = svgEl('defs', {}); defs.append(filt); svg.append(defs);
      for (const cc of [cc1, cc2]) if (svg._paths[cc]) { svg._paths[cc].classList.add('bothc'); svg._paths[cc].style.filter = `url(#${fid})`; }
      const draft = svgEl('polyline', { class: 'userline', fill: 'none', points: '' }); svg.append(draft);
      const wrap = document.createElement('div'); wrap.className = 'spatmap';
      const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'Drag along the border, then press Done';
      const actions = document.createElement('div'); actions.className = 'spat-actions';
      actions.innerHTML = '<button type="button" class="btn small" data-a="clear">Clear</button><button type="button" class="btn primary small" data-a="done">Done</button>';
      wrap.append(svg, hint); box.append(wrap, actions);
      let pts = [], drawing = false, done = false;
      const redraw = () => draft.setAttribute('points', pts.map(p => p.join(',')).join(' '));
      svg.addEventListener('pointerdown', e => { if (blocked() || done) return; drawing = true; pts = [svgPoint(svg, e)]; redraw(); });
      svg.addEventListener('pointermove', e => { if (!drawing || blocked() || done) return; pts.push(svgPoint(svg, e)); redraw(); });
      window.addEventListener('pointerup', () => drawing = false);
      actions.addEventListener('click', e => {
        const a = e.target.closest('button'); if (!a || blocked() || done) return;
        if (a.dataset.a === 'clear') { pts = []; redraw(); return; }
        if (pts.length < 2) { hint.textContent = 'Draw a line first'; return; }
        done = true;
        const userLL = pts.map(([x, y]) => unproj(x, y));
        const avgKm = userLL.reduce((s, p) => s + Math.min(...refPts.map(r => kmBetween(p, r))), 0) / userLL.length;
        const tier = BORDERTIERS.find(x => avgKm <= x.max);
        hint.textContent = `${tier.k} — about ${fmt(avgKm)} km off`;
        actions.remove();
        for (const cc of [cc1, cc2]) if (svg._paths[cc]) svg._paths[cc].style.filter = '';
        for (const seg of line) svg.append(svgEl('polyline', { class: 'answer-line', fill: 'none', points: seg.map(p => p.join(',')).join(' ') }));
        fin(tier.ok ? 0 : -1, false, `about ${fmt(avgKm)} km off the real border — ${tier.k.toLowerCase()}.`, { avgKm, mag: tier.mag });
      });
    }
  };
}
MODES.traceborder = {
  name: 'Trace the Border', icon: 'i-traceline', layout: 'side', noPractice: true,
  blurb: 'Two neighbours are highlighted the same colour — draw the line between them from memory.',
  opts: [{ key: 'count', label: 'Rounds', choices: [[8, '8'], [12, '12'], [18, '18']], def: 10 }, optBots, optLevel],
  init(G) {
    G.total = +G.o.count; G.qi = 0; G.score = 0;
    G.deck = new TargetDeck([], () => null);
    $('#stage').innerHTML = `<h3 class="st">Score</h3><div class="bignum"><svg><use href="#i-coin"/></svg><span id="tbScore">0</span></div>
     <div class="ring" style="margin-top:14px"><div class="pbar"><i id="tbBar" style="width:0%"></i></div><b id="tbProg" style="font-family:var(--fd)">0/${G.total}</b></div>
     <p class="muted" id="tbMsg" style="margin-top:14px">Loading border data…</p><h3 class="st" style="margin-top:14px">Leaderboard</h3><div id="tbLb"></div>`;
    G.tbReady = loadBorders().then(() => {
      if (G.over) return;
      const pairs = borderPairs([...SEL]);
      if (!pairs.length) { G.total = 0; $('#tbMsg').textContent = 'None of your selected countries share a border with each other. Pick a bigger or more connected region to play this mode.'; return; }
      $('#tbMsg').remove();
      G.deck = new TargetDeck(pairs, mkBorderQ);
      G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots || 5, G.o.level)));
      G.players.forEach(p => p.score = 0);
      this.draw();
    });
  },
  async before() { if (G.tbReady) { await G.tbReady; G.tbReady = null; } },
  draw() { G.me.score = G.score; const el = $('#tbLb'); if (el) el.innerHTML = leaderboard(p => p.score || 0); },
  mpv: G => ({ v: G.score, s: fmt(G.score) + ' pts', done: G.qi >= G.total }),
  prog: G => `Round ${G.qi + 1} of ${G.total}`,
  botAct(b, ok) {
    const tier = ok ? pick(BORDERTIERS.slice(0, 3)) : pick(BORDERTIERS.slice(3));
    b.score = (b.score || 0) + Math.round(1000 * tier.mag);
  },
  async after(q, res) {
    G.qi++;
    const pts = Math.round(1000 * (res.mag || 0));
    G.score += pts;
    $('#tbScore').textContent = fmt(G.score); $('#tbBar').style.width = (100 * G.qi / G.total) + '%'; $('#tbProg').textContent = `${G.qi}/${G.total}`;
    this.draw();
    await feedback(q, res, { wait: true, extra: pts ? ` <b>+${fmt(pts)}</b>` : '' });
    if (G.qi >= G.total) finish('done');
  },
  result(G) {
    const acc = G.stats.n ? Math.round(100 * G.stats.ok / G.stats.n) : 0;
    return { title: acc >= 70 ? 'Border expert!' : acc >= 40 ? 'Good tracing!' : 'Keep studying those borders!', sub: `You scored ${fmt(G.score)} points across ${G.qi} rounds.`, score: fmt(G.score), scoreLabel: 'points', big: fmt(G.score) + ' pts', best: { t: fmt(G.score) + ' pts', v: G.score }, hof: { v: G.score, t: fmt(G.score) + ' pts' } };
  }
};
