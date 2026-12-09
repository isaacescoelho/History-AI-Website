
/* ================= Cash & Upgrades ================= */
const UPG = [
  { id: 'bonus', name: 'Cash Bonus', icon: 'i-coin', effect: n => `+${8 * (n + 1)} cash per correct answer`, cost: n => 60 + n * 70, max: 6 },
  { id: 'mult', name: 'Profit Margin', icon: 'i-money', effect: n => `+${12 * (n + 1)}% cash earned`, cost: n => 100 + n * 110, max: 6 },
  { id: 'streak', name: 'Streak Bank', icon: 'i-cards', effect: n => `+${6 * (n + 1)} cash per streak level`, cost: n => 90 + n * 90, max: 5 },
  { id: 'luck', name: 'Lucky Find', icon: 'i-chest-open', effect: n => `${15 * (n + 1)}% chance to double your cash`, cost: n => 140 + n * 130, max: 3 }
];
function cashFor(p, streak) {
  let v = 40 + rnd(20);
  v += 8 * (p.own.bonus || 0);
  v += 6 * (p.own.streak || 0) * Math.min(streak, 6);
  v *= 1 + .12 * (p.own.mult || 0);
  if (Math.random() < .15 * (p.own.luck || 0)) v *= 2;
  return Math.round(v);
}
MODES.cashup = {
  name: 'Cash & Upgrades', icon: 'i-money', layout: 'side',
  blurb: 'Right answers earn cash. Spend it on upgrades that boost every future answer.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { cash: 0, earned: 0, own: {} }));
    $('#stage').innerHTML = `<div class="bignum"><svg><use href="#i-coin"/></svg><span id="cuCash">0</span></div><div class="shop" id="cuShop"></div><h3 class="st" style="margin-top:16px">Leaderboard</h3><div id="cuLb"></div><div class="feed" id="feed"></div>`;
    $('#cuShop').onclick = e => { const b = e.target.closest('[data-u]'); if (b) this.buy(G.me, UPG.find(x => x.id === b.dataset.u)); };
    this.drawShop(); this.draw();
  },
  mpv: G => ({ v: Math.round(G.me.earned), s: fmt(G.me.earned) + ' cash' }),
  costOf(p, u) { return Math.round(u.cost(p.own[u.id] || 0)); },
  buy(p, u) { const n = p.own[u.id] || 0; if (n >= u.max) return false; const c = this.costOf(p, u); if (p.cash < c) return false; p.cash -= c; p.own[u.id] = n + 1; if (p.me) { this.drawShop(); this.draw(); } return true; },
  drawShop() {
    $('#cuShop').innerHTML = UPG.map(u => { const n = G.me.own[u.id] || 0, maxed = n >= u.max;
      return `<button type="button" class="bld" data-u="${u.id}" ${maxed ? 'disabled' : ''}><svg viewBox="0 0 48 48"><use href="#${u.icon}"/></svg><b>${u.name} <span class="own">×${n}</span></b><span>${maxed ? 'Maxed' : `${fmt(this.costOf(G.me, u))} · ${u.effect(n)}`}</span></button>`; }).join('');
    this.afford();
  },
  afford() { $$('#cuShop .bld').forEach(el => { const u = UPG.find(x => x.id === el.dataset.u); if ((G.me.own[u.id] || 0) < u.max) el.disabled = G.me.cash < this.costOf(G.me, u); }); },
  draw() { $('#cuCash').textContent = fmt(G.me.cash); $('#cuLb').innerHTML = leaderboard(p => p.earned, v => fmt(v) + ' cash'); $('#hudStat').textContent = ord(rankOf(p => p.earned)) + ' place'; this.afford(); },
  botAct(b, ok) {
    if (!ok) return;
    const v = cashFor(b, (b.run = (b.run || 0) + 1)); b.cash += v; b.earned += v;
    for (const u of UPG) if ((b.own[u.id] || 0) < u.max && b.cash >= this.costOf(b, u) && Math.random() < .5) { this.buy(b, u); break; }
  },
  async after(q, res) {
    let extra = '';
    if (res.ok) { const v = cashFor(G.me, G.stats.streak); G.me.cash += v; G.me.earned += v; extra = ` <b>+${v}</b>`; }
    this.draw();
    await feedback(q, res, { good: 450, bad: 2000, extra });
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.earned - a.earned), place = rank.indexOf(G.me) + 1;
    return { title: place === 1 ? 'Master investor!' : `You finished ${ord(place)}`, sub: `You earned ${fmt(G.me.earned)} cash and bought ${Object.values(G.me.own).reduce((s, n) => s + n, 0)} upgrades.`, rank, score: fmt(G.me.earned), scoreLabel: 'cash earned', best: { t: ord(place) + ' place', v: -place * 1e9 + G.me.earned }, hof: { v: G.me.earned, t: fmt(G.me.earned) + ' cash' } };
  }
};

/* ================= The Floor is Lava ================= */
MODES.lava = {
  name: 'The Floor is Lava', icon: 'i-lava', layout: 'side',
  blurb: 'Right answers climb higher. The lava never stops rising — fall behind and you’re out.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.lava = -350; G.rate = .012;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { height: 0, peak: 0 }));
    $('#stage').innerHTML = `<div class="lavatower" id="lavaTower"><div class="lava" id="lavaFill"></div><div class="you" id="lavaYou"></div></div>
     <div class="statrow" style="grid-template-columns:repeat(2,1fr)"><div><b id="lvHeight">0</b><span>your height</span></div><div><b id="lvLava">0</b><span>lava height</span></div></div>
     <h3 class="st" style="margin-top:14px">Still climbing</h3><div id="lvLb"></div>`;
    this.draw();
  },
  mpv: G => ({ v: G.me.height < 0 ? -1 : Math.round(G.me.height), s: G.me.height < 0 ? 'Caught' : fmt(G.me.height) + ' high' }),
  draw() {
    const live = Math.max(0, G.me.height), pct = clamp(G.lava / 2000, 0, 1) * 100, you = clamp(live / 2000, 0, 1) * 100;
    $('#lavaFill').style.height = pct + '%'; $('#lavaYou').style.bottom = you + '%';
    $('#lvHeight').textContent = fmt(G.me.peak); $('#lvLava').textContent = fmt(Math.max(0, G.lava));
    $('#lvLb').innerHTML = leaderboard(p => p.height, v => v < 0 ? 'Caught' : fmt(v) + ' high');
    $('#hudStat').textContent = G.me.height < 0 ? 'Caught!' : ord(rankOf(p => p.height)) + ' place';
  },
  tick(dt) {
    G.lava += dt * G.rate * (1 + G.clock / 90000);
    this.draw();
    if (G.me.height >= 0 && G.lava >= G.me.height) { G.me.height = -1; this.draw(); finish('caught'); }
    for (const p of G.players) if (p.bot && p.height >= 0 && G.lava >= p.height) p.height = -1;
  },
  botAct(b, ok) { if (b.height < 0) return; if (ok) { b.height += 32 + rnd(18); b.peak = Math.max(b.peak, b.height); } },
  async after(q, res) {
    let extra = '';
    if (res.ok) { const gain = 32 + rnd(10) + 4 * Math.min(G.stats.streak, 6); G.me.height += gain; G.me.peak = Math.max(G.me.peak, G.me.height); extra = ` <b>+${gain} high</b>`; }
    this.draw();
    await feedback(q, res, { good: 450, bad: 1600, extra });
  },
  result(G) {
    const peakOf = p => p.peak ?? Math.max(0, p.height ?? 0);
    const rank = [...G.players].sort((a, b) => peakOf(b) - peakOf(a)), place = rank.indexOf(G.me) + 1;
    return { title: G.reason === 'caught' ? 'Caught by the lava!' : place === 1 ? 'Highest climber!' : `You finished ${ord(place)}`, sub: `You reached a height of ${fmt(G.me.peak)}.`, rank, score: fmt(G.me.peak), scoreLabel: 'height reached', best: { t: fmt(G.me.peak), v: G.me.peak }, hof: { v: G.me.peak, t: fmt(G.me.peak) + ' high' } };
  }
};

/* ================= Humans vs Zombies ================= */
MODES.zombies = {
  name: 'Humans vs Zombies', icon: 'i-zombie', layout: 'side',
  blurb: 'Answer wrong and you’re infected. Zombies infect a human every time they answer right.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { team: 'human', score: 0 }));
    $('#stage').innerHTML = `<div class="ring" style="justify-content:space-between"><div><b id="zHumans" style="font:700 30px var(--fd)">0</b><span class="muted"> humans</span></div><div><b id="zZombies" style="font:700 30px var(--fd);color:var(--bad)">0</b><span class="muted"> zombies</span></div></div>
     <p class="muted" id="zYou" style="margin-top:10px;font-weight:800"></p>
     <h3 class="st" style="margin-top:12px">Survivors</h3><div id="zLb"></div><div class="feed" id="feed"></div>`;
    this.draw();
  },
  mpv: G => ({ v: G.me.score, s: `${fmt(G.me.score)} pts · ${G.me.team}` }),
  draw() {
    const h = G.players.filter(p => p.team === 'human').length, z = G.players.length - h;
    $('#zHumans').textContent = h; $('#zZombies').textContent = z;
    $('#zYou').innerHTML = G.me.team === 'zombie' ? '🧟 You are a zombie. Answer right to infect a survivor.' : '😇 You are still human. Answer right to stay safe.';
    const rows = [...G.players].sort((a, b) => b.score - a.score);
    $('#zLb').innerHTML = `<div class="lb">${rows.map((p, i) => `<div class="row ${p.me ? 'me' : ''}"${p.left ? ' style="opacity:.5"' : ''}><span class="rk">${i + 1}</span>${pinSvg(p.color)}<span class="nm">${p.team === 'zombie' ? '🧟 ' : '😇 '}${esc(p.name)}</span><span class="v">${fmt(p.score)} pts</span></div>`).join('')}</div>`;
    $('#hudStat').textContent = G.me.team === 'zombie' ? 'Zombie' : 'Human';
  },
  infect(by) {
    const humans = G.players.filter(p => p.team === 'human'); if (!humans.length) return;
    const v = pick(humans); v.team = 'zombie';
    pushFeed(`${by.name} infected ${v.me ? 'you' : v.name}!`, v.me);
    if (v.me) { SFX.play('bad'); FX.shake($('#qcard')); }
  },
  botAct(b, ok) {
    if (b.team === 'human') { if (!ok) { b.team = 'zombie'; pushFeed(`${b.name} was infected!`); } else b.score += 10; }
    else if (ok) this.infect(b);
  },
  async after(q, res) {
    let extra = '';
    if (G.me.team === 'human') {
      if (!res.ok) { G.me.team = 'zombie'; toast('You were infected!', 'badt'); extra = ' <b>Infected!</b>'; }
      else { G.me.score += 10; extra = ' <b>+10</b>'; }
    } else if (res.ok) { this.infect(G.me); extra = ' <b>Infection spreads!</b>'; }
    this.draw();
    await feedback(q, res, { good: 450, bad: 1600, extra });
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.score - a.score), place = rank.indexOf(G.me) + 1;
    const survived = G.me.team === 'human';
    return { title: survived ? 'You survived the outbreak!' : 'You succumbed to the infection…', sub: `You finished as a ${G.me.team} with ${fmt(G.me.score)} points.`, rank, score: fmt(G.me.score), scoreLabel: 'points', best: { t: fmt(G.me.score) + ' pts', v: G.me.score }, hof: { v: G.me.score, t: fmt(G.me.score) + ' pts' } };
  }
};

/* ================= Boss Battle ================= */
const BOSSES = [
  { name: 'Stormcaller', hp: 2200, col: '#4dabf7' }, { name: 'Magma Titan', hp: 2800, col: '#ff6b6b' }, { name: 'Void Serpent', hp: 2500, col: '#b39dff' }
];
MODES.boss = {
  name: 'Boss Battle', icon: 'i-boss', layout: 'side',
  blurb: 'Everyone’s correct answers damage one giant shared boss. Defeat it before time runs out.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.boss = pick(BOSSES); G.hp = G.boss.hp; G.maxHp = G.boss.hp; G.phase = 1;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => p.dmg = 0);
    $('#stage').innerHTML = `<h3 class="st">${esc(G.boss.name)}</h3><div class="pbar" style="height:26px"><i id="bossBar" style="width:100%;background:${G.boss.col}"></i></div>
     <p class="muted" id="bossHp" style="margin:6px 0 0"></p><div class="bignum" style="margin-top:10px"><svg><use href="#i-swords"/></svg><span id="bossDmg">0</span><span style="font-size:18px">your damage</span></div>
     <h3 class="st" style="margin-top:14px">Top damage</h3><div id="bossLb"></div>`;
    this.draw();
  },
  mpv: G => ({ v: G.me.dmg, s: fmt(G.me.dmg) + ' dmg', done: G.hp <= 0 }),
  draw() {
    const pct = clamp(G.hp / G.maxHp, 0, 1);
    $('#bossBar').style.width = (pct * 100) + '%'; $('#bossHp').textContent = `${fmt(Math.max(0, G.hp))} / ${fmt(G.maxHp)} HP · phase ${G.phase}`;
    $('#bossDmg').textContent = fmt(G.me.dmg); $('#bossLb').innerHTML = leaderboard(p => p.dmg, v => fmt(v) + ' dmg');
  },
  deal(p, v) {
    p.dmg += v; G.hp = Math.max(0, G.hp - v);
    const np = G.hp / G.maxHp <= .2 ? 3 : G.hp / G.maxHp <= .5 ? 2 : 1;
    if (np !== G.phase) { G.phase = np; toast(`${G.boss.name} enters phase ${np}!`, 'good'); }
    this.draw();
  },
  tick() { if (G.hp <= 0 && !G.over) finish('win'); },
  botAct(b, ok) { if (ok) this.deal(b, 18 + rnd(18)); },
  async after(q, res) {
    let extra = '';
    if (res.ok) { const v = 20 + rnd(15) + 5 * Math.min(G.stats.streak, 6); extra = ` <b>−${v} HP</b>`; this.deal(G.me, v); }
    await feedback(q, res, { good: 450, bad: 1600, extra });
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.dmg - a.dmg), place = rank.indexOf(G.me) + 1;
    const won = G.hp <= 0;
    return { title: won ? `${G.boss.name} is defeated!` : `${G.boss.name} escaped…`, sub: `You dealt ${fmt(G.me.dmg)} damage${won ? '' : ` out of ${fmt(G.maxHp)} total HP`}.`, rank, score: fmt(G.me.dmg), scoreLabel: 'damage dealt', best: { t: fmt(G.me.dmg) + ' dmg', v: G.me.dmg }, hof: { v: G.me.dmg, t: fmt(G.me.dmg) + ' dmg' } };
  }
};

/* ================= Platformer ================= */
MODES.platform = {
  name: 'Platformer', icon: 'i-platform', layout: 'top',
  blurb: 'Right answers leap you forward. Wrong answers cost a life — three strikes and you’re out.',
  opts: [{ key: 'goal', label: 'Race to', choices: [[800, 'Short'], [1400, 'Normal'], [2200, 'Long']], def: 1400 }, optMinutes, optBots, optLevel],
  init(G) {
    G.goal = +G.o.goal; G.end = +G.o.minutes * 60000;
    G.energy = 60; G.held = new Set(); G.py = 50;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { dist: 0, done: 0 }));
    $('#stage').innerHTML = `<div class="pbar" style="height:18px"><i id="pfEnergy" style="width:60%;background:var(--sun)"></i></div>
     <p class="muted" style="margin:4px 0 10px">Energy — hold the arrow keys to move. Right answers refill it; wrong answers drain it.</p>
     <div class="platrack" id="pfTrack"><div class="pfgoal"></div>${[15, 35, 55, 75].map((p, i) => `<div class="pfobs" style="left:${p}%;top:${20 + (i % 2) * 50}%"></div>`).join('')}<div class="pfchar" id="pfChar"><svg viewBox="0 0 48 48"><use href="#i-platform"/></svg></div></div>
     <h3 class="st" style="margin-top:14px">Leaderboard</h3><div id="pfLb"></div>`;
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    this.onKey = e => { if (keys.includes(e.key)) { e.preventDefault(); G.held.add(e.key); } };
    this.onKeyUp = e => { if (keys.includes(e.key)) G.held.delete(e.key); };
    this.onBlur = () => G.held.clear();
    document.addEventListener('keydown', this.onKey);
    document.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.draw();
  },
  stop() {
    document.removeEventListener('keydown', this.onKey);
    document.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  },
  mpv: G => ({ v: Math.round(G.me.dist), s: fmt(G.me.dist) + ' m', done: !!G.me.done }),
  draw() {
    $('#pfEnergy').style.width = clamp(G.energy, 0, 100) + '%';
    $('#pfEnergy').style.background = G.energy < 25 ? 'var(--bad)' : 'var(--sun)';
    const el = $('#pfChar'); if (el) { el.style.left = clamp(94 * G.me.dist / G.goal, 0, 94) + '%'; el.style.top = clamp(G.py, 6, 82) + '%'; }
    $('#pfLb').innerHTML = leaderboard(p => p.dist, v => fmt(v) + ' m');
    $('#hudStat').textContent = ord(rankOf(p => p.dist)) + ' place';
  },
  tick(dt) {
    if (G.me.done) return;
    let moved = false;
    if (G.energy > 0) {
      if (G.held.has('ArrowRight')) { G.me.dist = clamp(G.me.dist + .35 * dt, 0, G.goal); moved = true; }
      if (G.held.has('ArrowLeft')) { G.me.dist = clamp(G.me.dist - .35 * dt, 0, G.goal); moved = true; }
      if (G.held.has('ArrowUp')) { G.py = clamp(G.py - .15 * dt, 6, 82); moved = true; }
      if (G.held.has('ArrowDown')) { G.py = clamp(G.py + .15 * dt, 6, 82); moved = true; }
    }
    if (moved) G.energy = Math.max(0, G.energy - dt * .025);
    this.draw();
    if (G.me.dist >= G.goal && !G.me.done) { G.me.done = 1; finish('win'); }
  },
  botAct(b, ok) { if (b.done) return; if (ok) b.dist += 70 + rnd(40); if (b.dist >= G.goal) b.done = 1; },
  async after(q, res) {
    let extra = '';
    if (res.ok) { G.energy = Math.min(100, G.energy + 28 + 4 * Math.min(G.stats.streak, 6)); extra = ' <b>+energy</b>'; }
    else { G.energy = Math.max(0, G.energy - 12); extra = ' <b>−energy</b>'; FX.shake($('#pfTrack')); }
    this.draw();
    await feedback(q, res, { good: 450, bad: 1400, extra });
    if (G.me.dist >= G.goal && !G.me.done) { G.me.done = 1; finish('win'); }
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.dist - a.dist), place = rank.indexOf(G.me) + 1;
    return { title: G.reason === 'win' ? (place === 1 ? 'You crossed the finish line first!' : 'You made it to the finish!') : `You reached ${ord(place)} place`, sub: `You reached ${fmt(Math.min(G.me.dist, G.goal))}m of ${fmt(G.goal)}m.`, rank, score: fmt(Math.min(G.me.dist, G.goal)), scoreLabel: 'metres', best: { t: fmt(G.me.dist) + 'm', v: G.me.dist }, hof: { v: G.me.dist, t: fmt(G.me.dist) + 'm' } };
  }
};
