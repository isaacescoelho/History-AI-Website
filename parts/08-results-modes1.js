
/* ================= results ================= */
function podiumHtml(top) { const order = [top[1], top[0], top[2]]; return `<div class="podium">${order.map((p, i) => p ? `<div class="pl p${[2, 1, 3][i]}">${pinSvg(p.color)}<span class="nm">${esc(p.name)}${p.me && p.name !== 'You' ? ' (you)' : ''}</span><div class="blk">${[2, 1, 3][i]}</div></div>` : '<div></div>').join('')}</div>`; }
function renderResults(r) {
  const s = G.stats, acc = s.n ? Math.round(100 * s.ok / s.n) : 0;
  if (G.mp) {
    const list = G.mpFinal || G.mpList || [], place = mpPlace(list), n = list.length;
    r = Object.assign({}, r);
    if (G.mpFinal) { r.title = place === 1 ? 'You won!' : `You finished ${ord(place)} of ${n}`; r.rank = list.slice(0, 3).map(e => ({ name: e.name, color: e.color, me: e.pid === G.mp.pid })); }
    else { r.title = 'Waiting for the others…'; r.sub = 'Final places appear when everyone is done. ' + (r.sub || ''); r.rank = null; r.big = r.score; }
  }
  const podium = r.rank ? podiumHtml(r.rank.slice(0, 3)) : `<div class="bignum" style="justify-content:center"><svg><use href="#${G.m.icon}"/></svg>${esc(r.big || '')}</div>`;
  const catBars = Object.entries(s.byCat).map(([k, [ok, n]]) => { const p = Math.round(100 * ok / n); return `<div class="bar"><span>${CATS[k].name}</span><span class="t"><i style="width:${p}%;background:${p >= 80 ? 'var(--c)' : p >= 50 ? 'var(--a)' : 'var(--b)'}"></i></span><span class="v">${ok}/${n}</span></div>`; }).join('') || '<p class="muted">No questions answered.</p>';
  const byC = Object.entries(s.byC).map(([c, [ok, n]]) => ({ c, ok, n, p: ok / n }));
  const weak = byC.filter(x => x.p < 1).sort((a, b) => a.p - b.p || b.n - a.n).slice(0, 10);
  const strong = byC.filter(x => x.p === 1).sort((a, b) => b.n - a.n).slice(0, 10);
  const chip = x => `<span class="cchip">${flagImg(x.c)}${esc(D.by[x.c].n)} <span class="pct">${x.ok}/${x.n}</span></span>`;
  $('#resBody').innerHTML = `
  <section class="res-hero panel"><div><h2>${esc(r.title)}</h2><p>${esc(r.sub || '')}${r.newBest ? ' New personal best!' : ''}${r.hofRank ? ` That’s #${r.hofRank} on this device’s leaderboard.` : ''}</p></div>${podium}</section>
  ${G.mp ? `<section class="res-box panel"><h3>${G.mpFinal ? 'Final standings' : 'Live standings'}</h3><div id="mpLive"></div></section>` : ''}
  <section class="tiles">
   <div class="tile panel"><b>${acc}%</b><span>accuracy</span></div>
   <div class="tile panel"><b>${s.ok}/${s.n}</b><span>answered correctly</span></div>
   <div class="tile panel"><b>${s.best}</b><span>best streak</span></div>
   <div class="tile panel"><b>${esc(r.score ?? '')}</b><span>${esc(r.scoreLabel || '')}</span></div>
  </section>
  <section class="res-cols">
   <div class="res-box panel"><h3>By question type</h3><div class="bars">${catBars}</div></div>
   <div class="res-box panel"><h3>Countries to practise</h3><div class="cchips">${weak.map(chip).join('') || '<span class="muted">None. Every country answered perfectly.</span>'}</div>${strong.length ? `<h3 style="margin-top:16px">Nailed it</h3><div class="cchips">${strong.map(chip).join('')}</div>` : ''}</div>
  </section>
  ${s.missed.length ? `<section class="res-box panel"><h3>Questions you missed (${s.missed.length})</h3><div class="missed">${s.missed.slice(0, 15).map(m => `<div class="m"><p>${esc(m.text)}</p><div><span class="y">You said: ${esc(m.your)}</span> · <span class="c">Answer: ${esc(m.right)}</span>${m.note ? `<br><span class="muted">${esc(m.note)}</span>` : ''}</div></div>`).join('')}</div></section>` : ''}
  <div class="res-actions">${G.mp ? mpActions() : `<button class="btn primary" type="button" id="again">Play again</button>${s.missed.length && !G.m.noPractice ? '<button class="btn go" type="button" id="practice">Practise my mistakes</button>' : ''}<button class="btn" type="button" id="toSetup">Change setup</button>`}</div>`;
  if ($('#results').hidden) show('results');
  if (G.mp) { renderMpLive(); bindMpActions(); return; }
  const last = { key: G.key, practice: G.practice, items: G.practice ? G.deck.cats.flatMap(k => G.deck.by[k]) : null };
  $('#again').onclick = () => last.practice ? startGame({ mode: 'classic', items: last.items, practice: true, o: { count: last.items.length, timer: 0 } }) : startGame();
  $('#toSetup').onclick = () => { show('setup'); renderModes(); };
  const pr = $('#practice'); if (pr) pr.onclick = () => { const items = s.missed.map(m => m.item); startGame({ mode: 'classic', items, practice: true, o: { count: Math.max(items.length, 5), timer: 0 } }); };
}
function mpActions() {
  if (G.mp.host) return G.mpFinal ? '<button class="btn primary" type="button" id="mpLobby">Back to lobby</button><button class="btn" type="button" id="mpClose">Close room</button>' : '<button class="btn primary" type="button" id="mpEndAll">End game for everyone</button>';
  return `<p style="margin:0;font-weight:800;color:#fff">${G.mpFinal ? 'Stay here: the host can start another round.' : 'Waiting for the host…'}</p><button class="btn" type="button" id="mpLeave">Leave game</button>`;
}
function bindMpActions() {
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('mpLobby', () => ROOM && ROOM.toLobby());
  on('mpClose', () => { if (ROOM) ROOM.close(); show('setup'); });
  on('mpEndAll', () => ROOM && ROOM.end());
  on('mpLeave', () => CLIENT && CLIENT.leave());
}

/* ================= Classic ================= */
MODES.classic = {
  name: 'Classic', icon: 'i-cards', layout: 'side',
  blurb: 'A straight quiz. Quick, correct answers and streaks score the most points.',
  opts: [{ key: 'count', label: 'Questions', choices: [[10, '10'], [20, '20'], [30, '30'], [50, '50']], def: 20 }, { key: 'timer', label: 'Time limit', choices: [[0, 'Off'], [10, '10 s'], [20, '20 s'], [30, '30 s']], def: 0 }],
  init(G) {
    G.total = +G.o.count; G.qi = 0; G.score = 0; G.qLimit = +G.o.timer || 0;
    $('#stage').innerHTML = `<h3 class="st">Score</h3><div class="bignum"><svg><use href="#i-coin"/></svg><span id="cScore">0</span></div>
     <div class="ring" style="margin-top:14px"><div class="pbar"><i id="cBar" style="width:0%"></i></div><b id="cProg" style="font-family:var(--fd)">0/${G.total}</b></div>
     <div class="statrow"><div><b id="cOk">0</b><span>correct</span></div><div><b id="cStreak">0</b><span>streak</span></div><div><b id="cAcc">–</b><span>accuracy</span></div></div>
     <div class="mini"><p class="muted" id="cWhere" style="margin:0 0 6px">After each answer you’ll see where that country is.</p><div class="qmap" id="cMap"></div></div>${G.mp ? '<h3 class="st" style="margin-top:14px">Players</h3><div id="mpLb"></div>' : ''}`;
    if (G.mp) G.players.push(...mpRemotes(G.mp.roster, G.mp.pid));
    G.players.forEach(p => p.score = 0);
    this.draw();
  },
  draw() { const el = $('#mpLb'); if (el) { G.me.score = G.score; el.innerHTML = leaderboard(p => p.score || 0); } },
  mpv: G => ({ v: G.score, s: fmt(G.score) + ' pts', done: G.qi >= G.total }),
  prog: G => `Question ${G.qi + 1} of ${G.total}`,
  async after(q, res) {
    G.qi++;
    let pts = 0;
    if (res.ok) {
      pts = G.qLimit ? Math.round(400 + 600 * clamp(1 - res.ms / (G.qLimit * 1000), 0, 1)) : 1000;
      pts += 100 * clamp(G.stats.streak - 1, 0, 5);
      G.score += pts;
    }
    const s = G.stats;
    $('#cScore').textContent = fmt(G.score); $('#cOk').textContent = s.ok; $('#cStreak').textContent = s.streak; $('#cAcc').textContent = Math.round(100 * s.ok / s.n) + '%';
    $('#cBar').style.width = (100 * G.qi / G.total) + '%'; $('#cProg').textContent = `${G.qi}/${G.total}`;
    this.draw();
    const c = D.by[q.cc]; $('#cWhere').innerHTML = `${flagImg(c.c)} That question was about <b>${esc(nm(c))}</b>.`;
    if (D.M.by[q.cc]) drawQMap($('#cMap'), { hl: q.cc });
    await feedback(q, res, { wait: true, extra: res.ok ? ` <b>+${fmt(pts)}</b>` : '' });
    if (G.qi >= G.total) finish('done');
  },
  result(G) {
    const s = G.stats, acc = s.n ? Math.round(100 * s.ok / s.n) : 0;
    const title = G.practice ? 'Practice round done' : acc >= 90 ? 'Brilliant geography!' : acc >= 70 ? 'Great work!' : acc >= 50 ? 'Good effort!' : 'Keep exploring!';
    return { title, sub: `You answered ${s.ok} of ${s.n} questions correctly.`, score: fmt(G.score), scoreLabel: 'points', big: fmt(G.score) + ' pts', best: { t: fmt(G.score) + ' pts', v: G.score }, hof: { v: G.score, t: fmt(G.score) + ' pts' } };
  }
};

/* ================= Gold Rush ================= */
const CHEST = [['gain', 44], ['big', 10], ['double', 6], ['triple', 2], ['lose25', 8], ['lose50', 3], ['steal', 10], ['swap', 4], ['nothing', 6], ['bonus', 7]];
function rollChest() {
  let r = Math.random() * CHEST.reduce((s, c) => s + c[1], 0);
  const t = CHEST.find(c => (r -= c[1]) < 0)[0];
  const mult = 1 + G.clock / 60000 * 0.6;
  const base = { gain: pick([10, 15, 20, 25, 30, 40, 50]), big: pick([75, 100, 125]), bonus: pick([20, 30, 40]) }[t] || 0;
  return { t, v: Math.round(base * mult), p: t === 'steal' ? pick([.1, .2, .25]) : 0 };
}
const chestLabel = o => ({ gain: `+${o.v} gold`, big: `+${o.v} gold!`, bonus: `+${o.v} gold`, double: 'Double gold!', triple: 'Triple gold!', lose25: 'Lose 25%', lose50: 'Lose 50%', steal: `Steal ${Math.round(o.p * 100)}%`, swap: 'Swap gold!', nothing: 'Nothing…' }[o.t]);
MODES.gold = {
  name: 'Gold Rush', icon: 'i-chest', layout: 'side',
  blurb: 'Answer right to open a chest: gold, doubles, steals and swaps. Richest explorer wins.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => p.gold = 0);
    $('#stage').innerHTML = `<h3 class="st"><span>Your gold</span></h3><div class="bignum"><svg><use href="#i-coin"/></svg><span id="gMe">0</span></div><h3 class="st" style="margin-top:16px">Leaderboard</h3><div id="gLb"></div><div class="feed" id="feed"></div>`;
    this.draw();
  },
  mpv: G => ({ v: G.me.gold, s: fmt(G.me.gold) + ' gold' }),
  draw() { $('#gMe').textContent = fmt(G.me.gold); $('#gLb').innerHTML = leaderboard(p => p.gold); $('#hudStat').textContent = ord(rankOf(p => p.gold)) + ' place'; },
  apply(p, o, target) {
    const before = p.gold;
    if (o.t === 'gain' || o.t === 'big' || o.t === 'bonus') p.gold += o.v;
    else if (o.t === 'double') p.gold *= 2;
    else if (o.t === 'triple') p.gold *= 3;
    else if (o.t === 'lose25') p.gold = Math.round(p.gold * .75);
    else if (o.t === 'lose50') p.gold = Math.round(p.gold * .5);
    else if (o.t === 'steal' && target) { const amt = Math.round(target.gold * o.p); target.gold -= amt; p.gold += amt; return amt; }
    else if (o.t === 'swap' && target) { [p.gold, target.gold] = [target.gold, p.gold]; }
    return p.gold - before;
  },
  botAct(b, ok) {
    if (!ok) return;
    const o = rollChest();
    let target = null;
    const others = G.players.filter(p => p !== b && p.gold > 0);
    if ((o.t === 'steal' || o.t === 'swap') && others.length) {
      const rich = others.sort((x, y) => y.gold - x.gold);
      target = o.t === 'swap' ? (rich[0].gold > b.gold ? rich[0] : null) : (Math.random() < .5 ? rich[0] : pick(rich));
    }
    if ((o.t === 'steal' || o.t === 'swap') && !target) return this.draw();
    const amt = this.apply(b, o, target);
    if (target && target.me) pushFeed(o.t === 'swap' ? `${b.name} swapped gold with you!` : `${b.name} stole ${fmt(amt)} gold from you!`, true);
    else if (target) pushFeed(o.t === 'swap' ? `${b.name} swapped with ${target.name}` : `${b.name} stole ${fmt(amt)} from ${target.name}`);
    else if (o.t === 'triple' || o.t === 'double') pushFeed(`${b.name} got ${o.t} gold`);
    this.draw();
  },
  async after(q, res) {
    await feedback(q, res, { good: 450, bad: 2200 });
    if (!res.ok || G.over) return;
    const opts = [rollChest(), rollChest(), rollChest()];
    const box = interlude(`<h3>Pick a chest!</h3><div class="chests">${opts.map((o, i) => `<button type="button" class="chestb" data-i="${i}"><svg viewBox="0 0 64 56"><use href="#i-chest"/></svg><span class="res">Chest ${i + 1}</span></button>`).join('')}</div><p class="muted" style="text-align:center;margin:12px 0 0">Press 1, 2 or 3</p>`);
    const i = await new Promise(r => {
      const kh = e => { const n = +e.key; if (n >= 1 && n <= 3 && !G.paused) { document.removeEventListener('keydown', kh); r(n - 1); } };
      document.addEventListener('keydown', kh);
      box.onclick = e => { const b = e.target.closest('.chestb'); if (b && !G.paused) { document.removeEventListener('keydown', kh); r(+b.dataset.i); } };
      G.skipWait = () => { document.removeEventListener('keydown', kh); r(0); };
    });
    if (G.over) return;
    box.onclick = null;
    $$('.chestb', box).forEach((b, j) => { b.classList.add(j === i ? 'picked' : 'other'); b.querySelector('svg').innerHTML = '<use href="#i-chest-open"/>'; b.querySelector('.res').textContent = chestLabel(opts[j]); });
    const o = opts[i];
    await sleep(900);
    if (G.over) return;
    if (o.t === 'steal' || o.t === 'swap') {
      const others = G.players.filter(p => !p.me && p.gold > 0).sort((a, b) => b.gold - a.gold);
      if (!others.length) { toast('Nobody has any gold yet!'); endInterlude(); return; }
      const box2 = interlude(`<h3>${o.t === 'swap' ? 'Swap gold with…' : `Steal ${Math.round(o.p * 100)}% from…`}</h3><div class="targets">${others.map(p => `<button type="button" data-id="${p.id}">${pinSvg(p.color)}<span>${esc(p.name)}</span><span>${fmt(p.gold)}</span></button>`).join('')}</div>`);
      const target = await new Promise(r => { box2.onclick = e => { const b = e.target.closest('[data-id]'); if (b) r(G.players.find(p => p.id === b.dataset.id)); }; G.skipWait = () => r(null); });
      if (!target || G.over) return;
      if (G.mp) G.mp.act({ op: 'gold', o, target: target.pid });
      else { const amt = this.apply(G.me, o, target); pushFeed(o.t === 'swap' ? `You swapped gold with ${target.name}` : `You stole ${fmt(amt)} gold from ${target.name}`); }
    } else if (G.mp) G.mp.act({ op: 'gold', o });
    else this.apply(G.me, o);
    this.draw(); endInterlude();
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.gold - a.gold), place = rank.indexOf(G.me) + 1;
    return { title: place === 1 ? 'You struck it rich!' : `You finished ${ord(place)}`, sub: `${fmt(G.me.gold)} gold against ${G.players.length - 1} ${G.mp ? (G.players.length === 2 ? 'other player' : 'other players') : 'computer players'}.`, rank, score: fmt(G.me.gold), scoreLabel: 'gold', best: { t: ord(place) + ' place', v: -place * 1e7 + G.me.gold }, hof: { v: G.me.gold, t: fmt(G.me.gold) + ' gold' } };
  }
};

/* ================= Racing ================= */
const POWERS = { nitro: 'Nitro +2', freeze: 'Freeze', oil: 'Oil slick', shield: 'Shield' };
MODES.race = {
  name: 'Racing', icon: 'i-car', layout: 'top',
  blurb: 'Each right answer drives you forward. Streaks earn nitro, freezes and oil slicks.',
  opts: [{ key: 'goal', label: 'Race length', choices: [[10, '10'], [20, '20'], [30, '30']], def: 20 }, { key: 'bots', label: 'Opponents', choices: [[3, '3'], [4, '4'], [5, '5']], def: 4 }, optLevel],
  init(G) {
    G.goal = +G.o.goal; G.order = 0;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { pos: 0, run: 0, frozen: 0, shield: false, done: 0 }));
    G.me.power = null;
    this.laneIds = '';
    $('#stage').innerHTML = `<div class="track" id="track"></div><div class="power"><b style="font-family:var(--fd)">Power-up:</b><button class="btn small" type="button" id="usePow" disabled>None yet</button><span class="muted">Get 3 right in a row to earn one.</span></div><div class="feed" id="feed"></div>`;
    $('#usePow').onclick = () => this.usePower(G.me, G.me.power);
    this.draw();
  },
  prog: G => `${G.me.pos} / ${G.goal} to the finish`,
  draw() {
    let show = G.players;
    const others = G.players.filter(p => !p.me);
    if (others.length > 5) { const lead = new Set([...others].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.pos - a.pos).slice(0, 5)); show = G.players.filter(p => p.me || lead.has(p)); }
    const ids = show.map(p => p.id).join('|');
    if (ids !== this.laneIds) {
      this.laneIds = ids;
      $('#track').innerHTML = show.map(p => `<div class="lane ${p.me ? 'me' : ''}" data-id="${esc(p.id)}"><span class="tag">${esc(p.name)}</span><div class="fin"></div><div class="car"><svg viewBox="0 0 80 40" style="color:${safeColor(p.color)}"><use href="#i-car"/></svg></div></div>`).join('') + (show.length < G.players.length ? `<p class="lanemore">+${G.players.length - show.length} more racers</p>` : '');
    }
    for (const p of show) {
      const lane = $(`.lane[data-id="${p.id}"]`); if (!lane) continue;
      const w = lane.clientWidth - 86;
      lane.querySelector('.car').style.left = (8 + w * Math.min(1, p.pos / G.goal)) + 'px';
      const ice = lane.querySelector('.ice');
      if (p.frozen > G.clock && !ice) lane.insertAdjacentHTML('beforeend', '<div class="ice">Frozen</div>'); else if (p.frozen <= G.clock && ice) ice.remove();
    }
    const place = G.mp && G.mpList ? mpPlace() || 1 : [...G.players].sort((a, b) => (a.done || 99) - (b.done || 99) || b.pos - a.pos).indexOf(G.me) + 1;
    $('#hudStat').textContent = `${ord(place)} · ${G.me.pos}/${G.goal}`;
    const b = $('#usePow'); b.disabled = !G.me.power; b.textContent = G.me.power ? 'Use ' + POWERS[G.me.power] : 'None yet';
  },
  target(p) {
    const others = G.players.filter(o => o !== p && !o.done);
    const ahead = others.filter(o => o.pos >= p.pos).sort((a, b) => a.pos - b.pos);
    return ahead[0] || others.sort((a, b) => b.pos - a.pos)[0];
  },
  usePower(p, pw) {
    if (!pw) return;
    if (p.me) p.power = null;
    if (pw === 'nitro') { this.move(p, 2); pushFeed(p.me ? 'You used nitro!' : `${p.name} used nitro!`, false); }
    else if (pw === 'shield') { p.shield = true; pushFeed(p.me ? 'You raised a shield' : `${p.name} raised a shield`); }
    else if (G.mp && p.me) {
      const t = this.target(p);
      if (t) { G.mp.act({ op: 'race', pw, target: t.pid }); pushFeed(`You hit ${t.name} with ${pw === 'freeze' ? 'a freeze' : 'an oil slick'}!`); }
    }
    else {
      const t = this.target(p);
      if (t) {
        if (t.shield) { t.shield = false; pushFeed(`${t.name}'s shield blocked ${p.name}`, t.me); }
        else if (pw === 'freeze') { t.frozen = G.clock + 6000; if (t.me) { G.frozenUntil = t.frozen; if (!$('#frozen') && !$('#answers').classList.contains('locked')) freezeOverlay(); } pushFeed(`${p.name} froze ${t.me ? 'you' : t.name}!`, t.me); }
        else { t.pos = Math.max(0, t.pos - 1); pushFeed(`${p.name} oil-slicked ${t.me ? 'you' : t.name}!`, t.me); }
      }
    }
    this.draw();
  },
  mpHit(ev) {
    const me = G.me;
    if (me.shield) { me.shield = false; pushFeed(`Your shield blocked ${ev.from}'s ${ev.pw === 'freeze' ? 'freeze' : 'oil slick'}!`); this.draw(); return; }
    if (ev.pw === 'freeze') { me.frozen = G.frozenUntil = G.clock + 6000; if (!$('#frozen') && !$('#answers').classList.contains('locked')) freezeOverlay(); pushFeed(`${ev.from} froze you!`, true); }
    else { me.pos = Math.max(0, me.pos - 1); pushFeed(`${ev.from} oil-slicked you!`, true); mpReport(true); }
    this.draw();
  },
  mpv: G => ({ v: G.me.pos, s: G.me.done ? 'Finished' : `${G.me.pos}/${G.goal}`, done: !!G.me.done }),
  move(p, n) {
    if (p.done) return;
    p.pos = Math.min(G.goal, p.pos + n);
    if (p.pos >= G.goal) { if (G.mp) { p.done = 1; G.doneAt = G.clock; pushFeed('You crossed the finish line!'); } else { p.done = ++G.order; if (p.me) G.doneAt = G.clock; pushFeed(`${p.name} finished ${ord(p.done)}!`); } }
  },
  botAct(b, ok) {
    if (b.done || b.frozen > G.clock) return;
    if (!ok) { b.run = 0; return; }
    this.move(b, 1); b.run++;
    if (b.run % 3 === 0) this.usePower(b, pick(['nitro', 'freeze', 'oil', 'shield', 'nitro']));
    this.draw(); this.check();
  },
  tick() { if (G.players.some(p => p.frozen && p.frozen > G.clock - 200)) this.draw(); },
  check() { const g = G; if (g.mp) { if (g.me.done) setTimeout(() => { if (G === g) finish('done'); }, 900); return; } if (g.me.done || g.players.every(p => p.me || p.done)) setTimeout(() => { if (G === g) finish('done'); }, 700); },
  async after(q, res) {
    await feedback(q, res, { good: 400, bad: 1900 });
    if (G.over) return;
    if (res.ok) {
      this.move(G.me, 1); G.me.run++;
      if (G.me.run % 3 === 0) { G.me.power = pick(['nitro', 'freeze', 'oil', 'shield']); toast(`Power-up: ${POWERS[G.me.power]}!`, 'good'); }
    } else {
      G.me.run = 0;
      interlude('<h3>Spun out!</h3><p style="text-align:center" class="muted">Back on the road in a moment…</p>');
      await sleep(1300); endInterlude();
    }
    this.draw(); this.check();
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => (a.done || 99) - (b.done || 99) || b.pos - a.pos), place = rank.indexOf(G.me) + 1;
    return { title: place === 1 ? 'Chequered flag! You won!' : `You finished ${ord(place)}`, sub: `${G.me.pos} of ${G.goal} steps completed against ${G.players.length - 1} rival${G.players.length === 2 ? '' : 's'}.`, rank, score: ord(place), scoreLabel: 'place', best: { t: ord(place) + ' place', v: -place }, hof: G.me.done && G.doneAt ? { v: G.goal * 60000 / G.doneAt, t: `${G.goal} steps in ${mmss(G.doneAt)}` } : null };
  }
};
