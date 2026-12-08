
/* ================= setup screen ================= */
const PRESETS = {
  'G20': 'AR AU BR CA CN FR DE IN ID IT JP MX RU SA ZA KR TR GB US',
  'European Union': 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE',
  'Most populous 20': 'IN CN US ID PK NG BR BD RU ET MX JP EG PH CD VN IR TR DE TH',
  'Microstates': 'VA MC NR TV SM LI MH KN MV MT GD VC AG SC PW AD LC FM SG TO DM BH KI BB ST',
};
const COLORS = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419', '#cc5de8', '#ff922b', '#20c997', '#f06595'];
const S = Object.assign({ sel: null, cats: ['cap', 'fact'], mode: 'gold', opts: {}, name: 'You', color: '#ff6b6b', best: {} }, store.get());
const save = () => store.set({ sel: [...SEL], cats: S.cats, mode: S.mode, opts: S.opts, name: S.name, color: S.color, best: S.best, hof: S.hof, style: S.style, motion: S.motion, diff: S.diff, snd: S.snd });
let SEL = new Set();
let pickSvg = null, zoomKey = 'World', zoomCodes = null;
const MODES = {};

function initSetup() {
  SEL = new Set((S.sel && S.sel.length ? S.sel : PRESETS.G20.split(' ')).filter(c => D.by[c]));
  // map
  pickSvg = makeMapSvg('wm');
  $('#pickMap').prepend(pickSvg);
  const dots = pickSvg.querySelector('.dots');
  for (const r of D.M.recs) if (!r.d || r.a < 4) dots.insertAdjacentHTML('beforeend', `<circle class="dot" data-c="${r.c}" cx="${r.p[0]}" cy="${r.p[1]}" r="3"/>`);
  pickSvg.addEventListener('click', e => { const el = e.target.closest('[data-c]'); if (el) toggle(el.dataset.c); });
  const tip = $('#mapTip');
  pickSvg.addEventListener('pointermove', e => {
    const el = e.target.closest('[data-c]');
    if (!el || e.pointerType === 'touch') { tip.hidden = true; return; }
    const box = $('#pickMap').getBoundingClientRect();
    tip.textContent = D.by[el.dataset.c].n; tip.hidden = false;
    tip.style.left = (e.clientX - box.left) + 'px'; tip.style.top = (e.clientY - box.top) + 'px';
  });
  pickSvg.addEventListener('pointerleave', () => tip.hidden = true);
  const tabs = ['World', ...CONTS];
  $('#mapTabs').innerHTML = tabs.map(t => `<button type="button" class="chip" data-z="${t}" aria-pressed="${t === 'World'}">${t.replace('North America', 'N. America').replace('South America', 'S. America')}</button>`).join('');
  $('#mapTabs').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b) zoomTo(b.dataset.z); });
  new ResizeObserver(sizeDots).observe($('#pickMap'));
  $('#selVisible').onclick = () => { (zoomCodes || D.list.map(c => c.c)).forEach(c => SEL.add(c)); updateSel(); };
  $('#clrVisible').onclick = () => { (zoomCodes || D.list.map(c => c.c)).forEach(c => SEL.delete(c)); updateSel(); };
  // list
  $('#presets').innerHTML = ['All', 'None', ...Object.keys(PRESETS), 'Island nations', 'Random 10'].map(p => `<button type="button" class="chip" data-p="${p}">${p}</button>`).join('');
  $('#presets').addEventListener('click', e => {
    const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return;
    if (p === 'All') SEL = new Set(D.list.map(c => c.c));
    else if (p === 'None') SEL = new Set();
    else if (p === 'Island nations') SEL = new Set(D.list.filter(c => !c.b.length).map(c => c.c));
    else if (p === 'Random 10') SEL = new Set(shuffle(D.list.map(c => c.c)).slice(0, 10));
    else SEL = new Set(PRESETS[p].split(' '));
    updateSel();
  });
  $('#clist').innerHTML = CONTS.map(ct => `<div class="cgroup" data-g="${ct}"><h3><span>${ct} <span class="muted" data-gc></span></span><span><button type="button" data-all="${ct}">All</button> <button type="button" data-none="${ct}">None</button></span></h3>${D.list.filter(c => c.cont === ct).map(c => `<button type="button" class="crow" role="checkbox" aria-checked="false" data-c="${c.c}" data-s="${esc(normB([c.n, c.cap, ...c.alt].join(' ')))}"><span class="box"></span>${flagImg(c.c)}<span class="nm">${esc(c.n)}</span><span class="cp">${esc(c.cap)}</span></button>`).join('')}</div>`).join('');
  $('#clist').addEventListener('click', e => {
    const row = e.target.closest('.crow'); if (row) return toggle(row.dataset.c);
    const a = e.target.closest('[data-all]'), n = e.target.closest('[data-none]');
    if (a) { D.list.filter(c => c.cont === a.dataset.all).forEach(c => SEL.add(c.c)); updateSel(); }
    if (n) { D.list.filter(c => c.cont === n.dataset.none).forEach(c => SEL.delete(c.c)); updateSel(); }
  });
  $('#search').addEventListener('input', e => {
    const q = normB(e.target.value);
    $$('.crow').forEach(r => r.hidden = q && !r.dataset.s.includes(q));
    $$('.cgroup').forEach(g => g.hidden = !$$('.crow', g).some(r => !r.hidden));
  });
  // categories
  $('#cats').innerHTML = Object.entries(CATS).map(([k, v]) => `<button type="button" class="cat panel" data-k="${k}" aria-pressed="false"><svg><use href="#${v.icon}"/></svg><h3>${v.name}</h3><p>${v.desc}</p><span class="n" data-n></span><span class="tick"></span></button>`).join('');
  $('#cats').addEventListener('click', e => {
    const b = e.target.closest('.cat'); if (!b) return;
    const k = b.dataset.k;
    S.cats = S.cats.includes(k) ? S.cats.filter(x => x !== k) : [...S.cats, k];
    updateSel();
  });
  // modes
  $('#modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button type="button" class="mode panel" data-m="${k}" aria-pressed="false"><svg><use href="#${m.icon}"/></svg><h3>${m.name}</h3><p>${m.blurb}</p><span class="best" data-best></span></button>`).join('');
  $('#modes').addEventListener('click', e => { const b = e.target.closest('.mode'); if (!b) return; S.mode = b.dataset.m; renderModes(); save(); });
  $('#opts').addEventListener('click', e => {
    const b = e.target.closest('[data-o]'); if (b) { S.opts[S.mode] = Object.assign({}, S.opts[S.mode], { [b.dataset.o]: b.dataset.v }); renderOpts(); save(); }
    const col = e.target.closest('[data-col]'); if (col) { S.color = col.dataset.col; renderOpts(); renderMe(); save(); }
  });
  $('#opts').addEventListener('input', e => { if (e.target.id === 'pname') { S.name = e.target.value.slice(0, 16) || 'You'; renderMe(); save(); } });
  $('#meChip').onclick = () => { $('#opts').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#pname')?.focus(), 400); };
  $('#playBtn').onclick = () => startGame();
  $('#studyBtn').onclick = openStudy;
  $('#hostBtn').onclick = hostGame;
  $('#setBtn').onclick = () => openSettings();
  $('#hudSet').onclick = () => { if (G && !G.over && !G.mp && !G.paused) setPause(true); openSettings(); };
  $$('.sndbtn').forEach(b => b.onclick = toggleSound); renderSoundBtns();
  $('#diffBox').innerHTML = diffSegHtml('diffMain'); wireDiffSeg($('#diffMain'), () => renderSummary()); syncDiffUI();
  $('#joinBtn').onclick = () => openJoin();
  $('#boardBtn').onclick = () => openBoard(S.mode);
  if (!MODES[S.mode]) S.mode = 'gold';
  renderMe(); renderModes(); updateSel();
}
function renderMe() { $('#meChipName').textContent = S.name; $('#meChipPin').style.color = S.color; if (ROOM && ROOM.players.get(ROOM.pid)) { ROOM.add(ROOM.pid, S.name, S.color, true); ROOM.lastLobby = 0; renderLobby(); } }
function toggle(code) { SEL.has(code) ? SEL.delete(code) : SEL.add(code); updateSel(); }
function updateSel() {
  for (const [code, p] of Object.entries(pickSvg._paths)) p.classList.toggle('on', SEL.has(code));
  $$('circle.dot', pickSvg).forEach(d => d.classList.toggle('on', SEL.has(d.dataset.c)));
  $$('.crow').forEach(r => r.setAttribute('aria-checked', SEL.has(r.dataset.c)));
  $$('.cgroup').forEach(g => { const all = $$('.crow', g); g.querySelector('[data-gc]').textContent = `${all.filter(r => SEL.has(r.dataset.c)).length}/${all.length}`; });
  $('#selCount').textContent = SEL.size;
  const codes = [...SEL];
  $$('.cat').forEach(b => {
    const k = b.dataset.k, on = S.cats.includes(k);
    b.setAttribute('aria-pressed', on);
    const n = itemsFor(codes, [k]).length;
    const withData = k === 'reg' ? codes.filter(c => D.by[c].regL.length).length : k === 'city' ? codes.filter(c => D.by[c].cityL.length).length : codes.length;
    b.querySelector('[data-n]').textContent = !codes.length ? 'Pick some countries first' : n ? `${n} questions ready` + (withData < codes.length ? ` · ${codes.length - withData} of your countries have none` : '') : 'No questions for these countries';
  });
  renderSummary(); save();
}
function renderSummary() {
  const n = SEL.size, cats = S.cats.map(k => CATS[k].name), m = MODES[S.mode];
  const items = itemsFor([...SEL], S.cats).length;
  $('#summary').innerHTML = n && cats.length ? `<b>${n} ${n === 1 ? 'country' : 'countries'}</b> · ${esc(cats.join(', '))} · <b>${esc(m.name)}</b>` : `<b>${n ? 'Pick at least one question type' : 'Pick at least one country'}</b>`;
  $('#playBtn').disabled = !n || !cats.length || !items;
  $('#hostBtn').disabled = $('#playBtn').disabled;
  $('#hostBtn').title = MPMODES.includes(S.mode) ? '' : `${MODES[S.mode].name} is solo only`;
  if (ROOM && ROOM.phase === 'lobby') { ROOM.lastLobby = 0; renderRoomBar(); }
}
function renderModes() {
  $$('.mode').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.m === S.mode);
    const best = S.best[b.dataset.m];
    b.querySelector('[data-best]').textContent = best && best.t ? 'Your best: ' + best.t : '';
  });
  renderOpts(); renderSummary();
}
function modeOpts(k = S.mode) {
  const m = MODES[k]; const o = {};
  for (const d of m.opts) { const v = S.opts[k]?.[d.key]; o[d.key] = d.choices.some(c => String(c[0]) === String(v)) ? v : d.def; }
  return o;
}
function renderOpts() {
  const m = MODES[S.mode], o = modeOpts();
  $('#opts').innerHTML = m.opts.map(d => `<div class="opt"><span>${d.label}</span><div class="seg">${d.choices.map(([v, l]) => `<button type="button" data-o="${d.key}" data-v="${v}" aria-pressed="${String(o[d.key]) === String(v)}">${l}</button>`).join('')}</div></div>`).join('') +
    `<div class="opt"><span>Player</span><input class="name" id="pname" maxlength="16" value="${esc(S.name)}" aria-label="Your name"><div class="colors">${COLORS.map(c => `<button type="button" data-col="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === S.color}"></button>`).join('')}</div></div>`;
}
function continentView(ct) {
  let list = D.list.filter(c => c.cont === ct && D.M.by[c.c]).map(c => c.c);
  if (ct === 'Europe') list = list.filter(c => c !== 'RU');
  if (ct === 'Oceania') list = list.filter(c => D.M.by[c].p[0] > 600);
  return viewFor(list, 0.08, 120, 2);
}
function zoomTo(key) {
  zoomKey = key;
  $$('#mapTabs .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === key));
  zoomCodes = key === 'World' ? null : D.list.filter(c => c.cont === key).map(c => c.c);
  const grp = key !== 'World' && $(`.cgroup[data-g="${key}"]`); if (grp && !$('#search').value) $('#clist').scrollTo({ top: grp.offsetTop - $('#clist').offsetTop, behavior: 'smooth' });
  const to = key === 'World' ? [0, 0, D.M.W, D.M.H] : continentView(key);
  const from = pickSvg.getAttribute('viewBox').split(' ').map(Number);
  const t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380;
  const step = now => {
    const k = dur ? clamp((now - t0) / dur, 0, 1) : 1, e = 1 - (1 - k) ** 3;
    const v = from.map((f, i) => f + (to[i] - f) * e);
    pickSvg.setAttribute('viewBox', v.map(n => n.toFixed(2)).join(' '));
    sizeDots();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function sizeDots() {
  if (!pickSvg) return;
  const vb = pickSvg.getAttribute('viewBox').split(' ').map(Number);
  const px = $('#pickMap').clientWidth || 600;
  const r = 5.5 * vb[2] / px;
  $$('circle.dot', pickSvg).forEach(d => d.setAttribute('r', r.toFixed(2)));
}
function openStudy() {
  const rows = [...SEL].map(c => D.by[c]).sort((a, b) => a.n.localeCompare(b.n));
  openModal(`<div class="study"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2>Study sheet</h2><button class="btn small" type="button" data-close>Close</button></div><p class="muted" style="margin:0 0 10px">${rows.length} countries. Everything here can come up in the quiz.</p><div class="scroll"><table><thead><tr><th>Country</th><th>Capital</th><th>Big cities</th><th>Regions</th></tr></thead><tbody>${rows.map(c => `<tr><td data-l="Country"><span style="display:inline-flex;gap:8px;align-items:center">${flagImg(c.c)}<b>${esc(c.n)}</b></span></td><td data-l="Capital">${esc(c.cap)}${c.capAlt.length ? ` <span class="muted">(also ${esc(c.capAlt.join(', '))})</span>` : ''}</td><td data-l="Big cities">${esc((c.cities || []).slice(0, 5).join(', ')) || '<span class="muted">—</span>'}</td><td data-l="Regions">${c.regL.length ? `<span class="muted">${esc(plural(c.rt))}:</span> ${esc(c.regL.slice(0, 8).map(r => r.n).join(', '))}${c.regL.length > 8 ? ` +${c.regL.length - 8} more` : ''}` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div></div>`);
}
function openModal(html, wide = true) {
  $('#sheet').innerHTML = html;
  $('#sheet').style.width = wide ? 'min(900px,100%)' : 'min(460px,100%)';
  $('#modal').hidden = false;
  const close = () => { $('#modal').hidden = true; };
  $$('[data-close]', $('#sheet')).forEach(b => b.onclick = close);
  return close;
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('#sheet').dataset.lock) $('#modal').hidden = true; });
