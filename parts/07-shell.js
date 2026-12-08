
/* ================= game shell ================= */
let G = null;
const LEVELS = { easy: { acc: .6, min: 8, max: 13, label: 'Easy' }, medium: { acc: .75, min: 5.5, max: 9, label: 'Medium' }, hard: { acc: .88, min: 3.8, max: 6.5, label: 'Hard' } };
const BOTNAMES = ['Magellan', 'Ibn Battuta', 'Zheng He', 'Amelia', 'Marco Polo', 'Sacagawea', 'Mercator', 'Tenzing', 'Humboldt', 'Shackleton', 'Nellie Bly', 'Freya'];
const optBots = { key: 'bots', label: 'Opponents', choices: [[3, '3'], [5, '5'], [7, '7']], def: 5 };
const optLevel = { key: 'level', label: 'Bot skill', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], def: 'medium' };
const optMinutes = { key: 'minutes', label: 'Length', choices: [[3, '3 min'], [5, '5 min'], [7, '7 min']], def: 5 };
function makeBots(n, level) {
  const L = LEVELS[level] || LEVELS.medium;
  const cols = COLORS.filter(c => c !== S.color);
  return shuffle([...BOTNAMES]).slice(0, n).map((name, i) => ({ id: 'b' + i, name, color: cols[i % cols.length], bot: true, acc: clamp(L.acc + (Math.random() - .5) * .12, .3, .97), tmin: L.min, tmax: L.max, nextAt: (L.min + Math.random() * (L.max - L.min)) * 1000 }));
}
function show(id) { for (const s of ['setup', 'game', 'results', 'lobby', 'hostview']) $('#' + s).hidden = s !== id; window.scrollTo({ top: 0 }); if (SFX.mood) SFX.music(currentMood()); }
function stopGame() { if (!G || G.over) return; G.over = true; clearInterval(G.tickId); G.abortAsk?.(); G.skipWait?.(); G.m.stop?.(); $('#paused')?.remove(); $('#frozen')?.remove(); }
function startGame(extra = {}) {
  const key = extra.mode || S.mode, m = MODES[key];
  const items = extra.items || itemsFor([...SEL], S.cats);
  if (!items.length) { toast('No questions for this selection.'); return; }
  stopGame();
  const o = Object.assign(modeOpts(key), extra.o || {});
  G = { key, m, o, deck: new Deck(items), clock: 0, last: performance.now(), paused: false, over: false, qLimit: 0, practice: !!extra.practice, mp: extra.mp || null, codesN: new Set(items.map(i => i.cc)).size,
    stats: { n: 0, ok: 0, streak: 0, best: 0, byCat: {}, byC: {}, missed: [] }, me: { id: 'me', name: S.name, color: S.color, me: true }, feed: [] };
  G.players = [G.me];
  if (G.mp) { G.me.pid = G.me.id = G.mp.pid; const r = G.mp.roster.find(x => x.pid === G.mp.pid); if (r) Object.assign(G.me, { name: r.name, color: r.color }); }
  show('game');
  $('#arena').className = 'arena ' + (m.layout || 'side');
  $('#hudIcon').innerHTML = `<use href="#${m.icon}"/>`;
  $('#hudMode').textContent = G.mp ? `${m.name} · ${G.mp.code}` : m.name;
  $('#hudTimer').hidden = true; $('#hudStat').innerHTML = ''; $('#pauseBtn').textContent = 'Pause'; $('#pauseBtn').hidden = !!G.mp; $('#quitBtn').textContent = G.mp ? (G.mp.host ? 'End game' : 'Leave') : 'End';
  $('#stage').innerHTML = ''; $('#interlude').innerHTML = ''; $('#fb').innerHTML = '';
  $('#qcard').classList.remove('inter');
  m.init(G);
  if (G.end && extra.timeLeft) G.end = Math.min(G.end, Math.max(5000, extra.timeLeft));
  if (G.end) $('#hudTimer').hidden = false;
  const g = G;
  SFX.music(currentMood());
  (extra.practice || extra.noCountdown ? Promise.resolve() : FX.countdown()).then(() => {
    if (G !== g || G.over) return;
    G.last = performance.now();
    G.tickId = setInterval(tick, 100);
    runLoop();
  });
}
function tick() {
  if (!G) return;
  const now = performance.now(), dt = Math.min(250, now - G.last); G.last = now;
  if (G.paused || G.over) return;
  G.clock += dt;
  if (G.m.botAct) for (const b of G.players) if (b.bot && G.clock >= b.nextAt) { b.nextAt = G.clock + (b.tmin + Math.random() * (b.tmax - b.tmin)) * 1000; G.m.botAct(b, Math.random() < b.acc); }
  G.m.tick?.(dt);
  if (G.mp) { G.mpT = (G.mpT || 0) + dt; if (G.mpT >= 250) { G.mpT = 0; mpReport(); } }
  if (G.qDeadline) {
    const left = G.qDeadline - G.clock;
    $('#qtimerBar').style.transform = `scaleX(${clamp(left / G.qLimitMs, 0, 1)})`;
    if (left <= 0) G.timeoutAsk?.();
  }
  if (G.end) {
    const left = Math.max(0, G.end - G.clock), s = Math.ceil(left / 1000);
    const el = $('#hudTimer'); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.classList.toggle('low', s <= 20);
    if (left <= 0) finish('time');
  }
  const fr = $('#frozen');
  if (fr) { const l = (G.frozenUntil || 0) - G.clock; if (l <= 0) fr.remove(); else fr.querySelector('span').textContent = Math.ceil(l / 1000); }
}
const isFrozen = () => G && G.frozenUntil > G.clock;
async function runLoop() {
  const me = G;
  while (G === me && !G.over) {
    if (G.m.before) { await G.m.before(); if (G !== me || G.over) break; }
    const q = G.deck.next();
    if (!q) { finish('done'); break; }
    G.q = q;
    const res = await ask(q);
    if (G !== me || G.over || res.aborted) break;
    record(q, res);
    if (!res.ok) G.deck.requeue(q.item);
    await G.m.after(q, res);
  }
}
function ask(q) {
  return new Promise(resolve => {
    const card = $('#qcard');
    card.classList.remove('inter', 'anim'); void card.offsetWidth; card.classList.add('anim');
    $('#interlude').innerHTML = ''; $('#fb').innerHTML = '';
    const box = $('#answers');
    $('#qcat').innerHTML = `<svg><use href="#${CATS[q.cat].icon}"/></svg>${esc(CATS[q.cat].name)}`;
    $('#qprog').textContent = G.m.prog ? G.m.prog(G) : '';
    $('#qtext').textContent = q.text;
    const vis = $('#qvis');
    if (q.vis && q.vis.flag) vis.innerHTML = `<img class="bigflag" src="${flagSrc(q.vis.flag)}" alt="A country flag">`;
    else if (q.vis && q.vis.map) { G.qmap ||= Object.assign(document.createElement('div'), { className: 'qmap' }); vis.innerHTML = ''; vis.append(G.qmap); drawQMap(G.qmap, q.vis.map); }
    else if (q.vis && q.vis.html) vis.innerHTML = q.vis.html;
    else vis.innerHTML = '';
    const typed = diff().typed && q.typ && !q.flagOpts && !q.letterOpts;
    box.className = 'answers' + (typed ? ' typed' : '') + (q.spatial ? ' spatial' : '');
    if (q.spatial) box.innerHTML = '';
    else if (typed) box.innerHTML = `<form class="typein" autocomplete="off"><input id="typeIn" type="text" spellcheck="false" autocapitalize="words" placeholder="Type your answer" aria-label="Your answer"><button class="btn primary" type="submit">Answer</button><p class="muted">Expert: type it in. Small typos are fine.</p></form>`;
    else box.innerHTML = q.opts.map((o, i) => `<button type="button" class="ans" data-i="${i}" style="--i:${i}"><span class="k">${i + 1}</span>${q.flagOpts ? `<img class="optflag" src="${flagSrc(o.img)}" alt="Flag option ${i + 1}"><span class="lbl" hidden>${esc(o.t)}</span>` : `<span class="lbl">${esc(o.t)}</span>`}</button>`).join('');
    const t0 = G.clock; let done = false;
    const cleanup = () => { box.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); G.qDeadline = 0; G.abortAsk = G.timeoutAsk = null; $('#qtimer').hidden = true; box.classList.add('locked'); const ti = $('#typeIn'); if (ti) ti.disabled = true; };
    const fin = (i, timeout = false, typedText, extra) => { if (done) return; done = true; cleanup(); resolve(Object.assign({ ok: i >= 0 && !!q.opts[i].ok, i, ms: G.clock - t0, timeout, typed: typedText }, extra)); };
    const blocked = () => G.paused || isFrozen() || !$('#modal').hidden;
    const onClick = e => { const b = e.target.closest('.ans'); if (b && !blocked()) fin(+b.dataset.i); };
    const onKey = e => { if (e.target.matches('input,textarea') || e.repeat) return; const n = +e.key; if (n >= 1 && n <= q.opts.length && !blocked() && !typed && !q.spatial) { e.preventDefault(); fin(n - 1); } };
    if (!q.spatial) { box.addEventListener('click', onClick); document.addEventListener('keydown', onKey); }
    if (q.spatial) q.spatial(box, fin, blocked);
    if (typed) {
      const form = $('.typein', box), inp = $('#typeIn');
      form.onsubmit = e => {
        e.preventDefault(); if (blocked() || done) return;
        const v = inp.value.trim(); if (!v) { inp.focus(); return; }
        const ok = typedMatch(v, q.typ), ci = q.opts.findIndex(o => o.ok);
        form.classList.add(ok ? 'right' : 'wrong');
        fin(ok ? ci : -1, false, v);
      };
      setTimeout(() => { if (!done && !G.paused) inp.focus({ preventScroll: true }); }, 60);
    }
    G.abortAsk = () => { if (done) return; done = true; cleanup(); resolve({ aborted: true }); };
    G.timeoutAsk = () => fin(-1, true);
    if (G.qLimit) { G.qLimitMs = G.qLimit * 1000 * diff().time; G.qDeadline = G.clock + G.qLimitMs; $('#qtimer').hidden = false; $('#qtimerBar').style.transform = 'scaleX(1)'; }
    G.m.onAsk?.(q);
    if (isFrozen() && !$('#frozen')) freezeOverlay();
  });
}
function freezeOverlay() { $('#qcard').insertAdjacentHTML('beforeend', `<div class="over ice" id="frozen"><div>Frozen!<br><span></span></div></div>`); }
function record(q, res) {
  const s = G.stats;
  s.n++; if (res.ok) { s.ok++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
  const bc = s.byCat[q.cat] ||= [0, 0]; bc[1]++; if (res.ok) bc[0]++;
  const bcc = s.byC[q.cc] ||= [0, 0]; bcc[1]++; if (res.ok) bcc[0]++;
  if (!res.ok) {
    const your = res.typed ? res.typed : res.i >= 0 ? (q.flagOpts || q.letterOpts ? (q.opts[res.i].name || q.opts[res.i].t) : q.opts[res.i].t) : 'No answer';
    const right = q.letterOpts ? D.by[q.cc].n : q.ans;
    if (!s.missed.some(m => m.text === q.text)) s.missed.push({ text: q.text, your, right, item: q.item, note: q.note });
  }
}
function reveal(q, res) {
  $$('#answers .ans').forEach((b, i) => {
    const o = q.opts[i];
    if (o.ok) b.classList.add('right'); else if (i === res.i) b.classList.add('wrong'); else b.classList.add('dim');
    if (q.flagOpts) { const l = b.querySelector('.lbl'); l.hidden = false; }
    if (q.letterOpts) b.querySelector('.lbl').textContent = `${o.t} · ${o.name}`;
  });
}
function feedback(q, res, { wait = false, good = 650, bad = 2300, extra = '' } = {}) {
  reveal(q, res);
  const st = G.stats.streak;
  if (res.ok) {
    SFX.play('ok', st); if (st >= 3 && st % 3 === 0) { SFX.play('streak', st); FX.float($('#qtext'), `${st} in a row!`, 'big'); }
    const b = $('#answers .ans.right') || $('#typeIn'); if (b) FX.burst(b, { n: 8, kind: 'star', spread: 90 });
  } else { SFX.play('bad'); FX.shake($('#qcard')); }
  renderStreak();
  return new Promise(resolve => {
    const ansLabel = q.letterOpts ? `${q.ans}, ${D.by[q.cc].n}` : q.ans;
    const note = q.note ? ' ' + esc(q.note) : '';
    const vis = learnVis(q);
    const said = res.typed ? (q.spatial ? `${esc(res.typed)} ` : `You typed “${esc(res.typed)}”. `) : '';
    $('#fb').innerHTML = res.ok
      ? `<div class="box good"><p><b>Correct!</b> ${q.spatial ? said : ''}${note}${extra}</p>${vis}${wait ? '<button class="btn small" type="button" id="contBtn">Next</button>' : ''}</div>`
      : `<div class="box bad"><p><b>${res.timeout ? 'Time’s up!' : 'Not quite.'}</b> ${said}The answer is <b>${esc(ansLabel)}</b>.${note}${extra}</p>${vis}<button class="btn small" type="button" id="contBtn">Continue</button></div>`;
    let fired = false, t = 0;
    const go = () => { if (fired) return; fired = true; clearTimeout(t); document.removeEventListener('keydown', kh); resolve(); };
    const kh = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.matches('input,button')) { e.preventDefault(); go(); } };
    const btn = $('#contBtn'); if (btn) { btn.onclick = go; document.addEventListener('keydown', kh); }
    G.skipWait = go;
    const slow = vis ? 900 : 0;
    if (!wait || res.ok && !btn) t = setTimeout(go, res.ok ? (q.note ? good + 1100 : good) + slow : bad + slow);
    if (wait && res.ok && btn) t = setTimeout(go, (q.note || extra.length > 60 ? 3000 : 1100) + slow);
  });
}
function renderStreak() {
  const st = G.stats.streak, el = $('#hudStreak');
  if (!el) return;
  el.innerHTML = st >= 3 ? `<span class="streakbadge" title="Answers right in a row">🔥 ${st}</span>` : '';
}
function interlude(html) { $('#qcard').classList.add('inter'); $('#interlude').innerHTML = html; return $('#interlude'); }
function endInterlude() { $('#qcard').classList.remove('inter'); $('#interlude').innerHTML = ''; }
function waitClick(sel) { return new Promise(r => { const el = $(sel); el.onclick = () => r(); el.focus?.({ preventScroll: true }); }); }
function pushFeed(msg, me = false) {
  G.feed.unshift({ msg, me }); G.feed.length = Math.min(G.feed.length, 5);
  const f = $('#feed'); if (f) f.innerHTML = G.feed.map(x => `<div class="${x.me ? 'me' : ''}">${esc(x.msg)}</div>`).join('');
  if (me) toast(msg, 'badt');
}
function leaderboard(val, fmtv = fmt, max = 8) {
  const rows = [...G.players].sort((a, b) => val(b) - val(a)), mi = rows.indexOf(G.me);
  const row = (p, i) => `<div class="row ${p.me ? 'me' : ''}"${p.left ? ' style="opacity:.5"' : ''}><span class="rk">${i + 1}</span>${pinSvg(p.color)}<span class="nm">${esc(p.name)}${p.left ? ' (left)' : ''}</span><span class="v">${fmtv(val(p))}</span></div>`;
  if (rows.length <= max + 1) return `<div class="lb">${rows.map(row).join('')}</div>`;
  const shown = rows.slice(0, max).map(row).join('') + (mi >= max ? row(G.me, mi) : ''), more = rows.length - max - (mi >= max ? 1 : 0);
  return `<div class="lb">${shown}<p class="lbmore">+${more} more</p></div>`;
}
function miniBoard(val, fmtv = fmt, max = 5) {
  const rows = [...G.players].sort((a, b) => val(b) - val(a)), mi = rows.indexOf(G.me);
  const chosen = rows.slice(0, max); if (mi >= max) chosen.push(G.me);
  return chosen.map(p => `<span class="${p.me ? 'me' : ''}"${p.left ? ' style="opacity:.5"' : ''}><b>${rows.indexOf(p) + 1}</b>${pinSvg(p.color)}${esc(p.name)} <i>${fmtv(val(p))}</i></span>`).join('') + (rows.length > chosen.length ? `<span class="more">+${rows.length - chosen.length} more</span>` : '');
}
function rankOf(val) { return [...G.players].sort((a, b) => val(b) - val(a)).indexOf(G.me) + 1; }
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
$('#pauseBtn').onclick = () => setPause(!G.paused);
function setPause(p) {
  if (!G || G.over) return;
  G.paused = p; $('#pauseBtn').textContent = p ? 'Resume' : 'Pause';
  $('#paused')?.remove();
  if (p) $('#qcard').insertAdjacentHTML('beforeend', `<div class="over" id="paused"><div>Paused<br><button class="btn primary" type="button" id="resumeBtn" style="margin-top:12px">Resume</button></div></div>`), $('#resumeBtn').onclick = () => setPause(false);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over && !G.mp && !$('#game').hidden) setPause(true); });
$('#quitBtn').onclick = () => {
  if (!G || G.over) return;
  if (G.mp) {
    const host = G.mp.host;
    const close = openModal(`<h2>${host ? 'End the game for everyone?' : 'Leave this game?'}</h2><p class="muted">${host ? 'Everyone sees the final results.' : 'You can’t rejoin this round.'}</p><div class="seg" style="margin-top:14px"><button class="btn primary" type="button" id="qYes">${host ? 'End game' : 'Leave'}</button><button class="btn" type="button" id="qNo">Keep playing</button></div>`, false);
    $('#qYes').onclick = () => { close(); if (host && ROOM) ROOM.end(); else if (CLIENT) CLIENT.leave(); };
    $('#qNo').onclick = close;
    return;
  }
  const was = G.paused; setPause(true);
  const close = openModal(`<h2>End this game?</h2><p class="muted">You’ll see your results so far.</p><div class="seg" style="margin-top:14px"><button class="btn primary" type="button" id="qYes">End game</button><button class="btn" type="button" id="qNo">Keep playing</button></div>`, false);
  $('#qYes').onclick = () => { close(); finish('quit'); };
  $('#qNo').onclick = () => { close(); setPause(was); };
};
function finish(reason) {
  if (!G || G.over) return;
  G.reason = reason; stopGame();
  const r = G.m.result(G);
  if (!G.practice && !G.mp && reason !== 'quit' && r.best) {
    const old = S.best[G.key];
    if (!old || typeof old !== 'object' || r.best.v > old.v) { S.best[G.key] = r.best; r.newBest = !!old; save(); }
  }
  if (!G.practice && reason !== 'quit' && r.hof) {
    const os = optSummary(G.key, G.o);
    r.hof.d = `${G.codesN} ${G.codesN === 1 ? 'country' : 'countries'}${os ? ' · ' + os : ''}${G.mp ? ' · with friends' : ''}`;
    r.hofRank = hofAdd(G.key, r.hof); worldSubmit(G.key, r.hof);
  }
  if (G.mp) mpReport(true);
  G.lastR = r;
  renderResults(r);
  const won = r.rank ? r.rank[0] && r.rank[0].me : reason === 'win' || reason === 'done';
  if (reason !== 'quit') { if (won || r.newBest || r.hofRank === 1) { SFX.play('win'); FX.confetti(); } else SFX.play('end'); }
}
