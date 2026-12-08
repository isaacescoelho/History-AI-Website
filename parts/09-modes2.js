
/* ================= Fishing ================= */
const TIERS = [
  { k: 'Junk', col: '#c9cfdc', fish: [['Old boot', 0, 0, 'boot'], ['Tin can', 0, 0, 'boot'], ['Tangle of seaweed', 0, 0, 'boot']] },
  { k: 'Common', col: '#e8eddc', fish: [['Sardine', 1, 3, '#9fb6c9'], ['Herring', 1, 3, '#b7c7d6'], ['Mackerel', 2, 6, '#5b9bd5'], ['Perch', 1, 4, '#d3c35a']] },
  { k: 'Uncommon', col: '#c7f0d4', fish: [['Rainbow trout', 3, 10, '#f39bb0'], ['Atlantic salmon', 8, 30, '#f2a36b'], ['Red snapper', 5, 20, '#ff6b6b'], ['Catfish', 10, 40, '#8c7a62']] },
  { k: 'Rare', col: '#cfe6ff', fish: [['Bluefin tuna', 40, 250, '#3b6fb6'], ['Barracuda', 20, 60, '#8fa4b8'], ['Sturgeon', 50, 300, '#6b7a5a'], ['Mahi-mahi', 15, 60, '#4fc46b']] },
  { k: 'Epic', col: '#e7dcff', fish: [['Swordfish', 100, 500, '#5e6fa3'], ['Blue marlin', 200, 900, '#2457c5'], ['Arapaima', 100, 400, '#b5523b']] },
  { k: 'Legendary', col: '#fff1b8', fish: [['Golden koi', 300, 800, '#ffc21a'], ['Coelacanth', 150, 400, '#4f5d88'], ['Giant Mekong catfish', 300, 650, '#7d8f86']] }
];
const LURE = [[12, 55, 25, 7, 1, 0], [10, 45, 30, 12, 3, 0], [8, 35, 32, 18, 6, 1], [6, 25, 32, 24, 10, 3], [5, 18, 30, 27, 14, 6]];
function catchFish(lvl) {
  const w = LURE[clamp(lvl, 1, 5) - 1]; let r = Math.random() * 100, ti = 0;
  for (; ti < w.length; ti++) if ((r -= w[ti]) < 0) break;
  ti = Math.min(ti, 5);
  const [name, lo, hi, col] = pick(TIERS[ti].fish);
  return { name, tier: ti, col, lb: Math.round((lo + Math.random() * (hi - lo)) * 10) / 10 };
}
const fishSvg = f => f.col === 'boot' ? '<svg viewBox="0 0 80 44"><use href="#i-boot"/></svg>' : `<svg viewBox="0 0 80 44" style="color:${f.col}"><use href="#i-fish"/></svg>`;
MODES.fish = {
  name: 'Fishing', icon: 'i-fish', layout: 'side',
  blurb: 'Right answers cast your line. Streaks upgrade your lure for rarer, heavier fish.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { lb: 0, lure: 1, run: 0 }));
    G.catches = [];
    $('#stage').innerHTML = `<div class="pond" id="pond"><svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="350" cy="22" r="16" fill="#ffd23f" stroke="#172033" stroke-width="3"/>
      <path d="M0 56 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V200 H0z" fill="#2f8fd8"/>
      <path d="M0 90 q30 -6 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 V200 H0z" fill="#2477c4" opacity=".7"/>
      <path d="M0 130 q35 -6 70 0 t70 0 t70 0 t70 0 t70 0 t70 0 V200 H0z" fill="#1b62ad" opacity=".7"/>
      <g opacity=".55"><use href="#i-fish" x="40" y="120" width="40" height="22" style="color:#9fe0b0"/><use href="#i-fish" x="260" y="150" width="46" height="26" style="color:#ffd3a3"/><use href="#i-fish" x="170" y="100" width="30" height="16" style="color:#ffc1d3"/></g>
      <path d="M0 64 h86 v14 H0z" fill="#a7683b" stroke="#172033" stroke-width="3"/><path d="M14 78v40M60 78v36" stroke="#172033" stroke-width="5"/>
      <path d="M40 64 L150 8" stroke="#5b3a1e" stroke-width="5" stroke-linecap="round"/>
      <path id="line" d="M150 8 Q 170 60 190 66" fill="none" stroke="#172033" stroke-width="1.6"/>
      <g id="bob"><circle cx="190" cy="66" r="7" fill="#ff4d5a" stroke="#172033" stroke-width="2.5"/><path d="M183 66h14" stroke="#fff" stroke-width="2.5"/></g>
     </svg></div>
     <div class="ring" style="margin-top:12px;justify-content:space-between"><div class="bignum"><span id="fMe">0</span><span style="font-size:20px">lb</span></div><div><b style="font-family:var(--fd)">Lure</b><div class="lure" id="fLure"></div></div></div>
     <h3 class="st" style="margin-top:12px">Leaderboard</h3><div id="fLb"></div><div class="feed" id="feed"></div>`;
    this.draw();
  },
  draw() {
    $('#fMe').textContent = fmt(G.me.lb);
    $('#fLure').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i <= G.me.lure ? 'on' : ''}"></i>`).join('') + (G.frenzyUntil > G.clock ? ' <b style="color:var(--bad)">Frenzy!</b>' : '');
    $('#fLb').innerHTML = leaderboard(p => p.lb, v => fmt(v) + ' lb');
    $('#hudStat').textContent = ord(rankOf(p => p.lb)) + ' place';
  },
  mpv: G => ({ v: Math.round(G.me.lb * 10) / 10, s: fmt(G.me.lb) + ' lb' }),
  botAct(b, ok) {
    if (!ok) { b.lure = Math.max(1, b.lure - 1); b.run = 0; return; }
    b.run++; if (b.run % 2 === 0) b.lure = Math.min(5, b.lure + 1);
    const f = catchFish(b.lure); b.lb += f.lb;
    if (f.tier >= 4) pushFeed(`${b.name} landed a ${f.lb} lb ${f.name}!`);
    this.draw();
  },
  async after(q, res) {
    await feedback(q, res, { good: 400, bad: 2000 });
    if (G.over) return;
    const me = G.me;
    if (!res.ok) { if (me.lure > 1) toast('Your lure slipped down a level.', 'badt'); me.lure = Math.max(1, me.lure - 1); me.run = 0; this.draw(); return; }
    me.run++; if (me.run % 2 === 0 && me.lure < 5) { me.lure++; toast(`Lure upgraded to level ${me.lure}!`, 'good'); }
    const bob = $('#bob');
    interlude('<h3>Casting…</h3><p class="muted" style="text-align:center">Wait for the bite!</p>');
    bob.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(6px)' }, { transform: 'translateY(0)' }, { transform: 'translateY(9px)' }], { duration: 900 });
    await sleep(950); if (G.over) return;
    const f = catchFish(me.lure);
    const frenzy = G.frenzyUntil > G.clock;
    if (frenzy) f.lb = Math.round(f.lb * 20) / 10;
    me.lb += f.lb;
    if (f.tier >= 3) pushFeed(`You landed a ${f.lb} lb ${f.name}!`);
    let extra = '';
    if (Math.random() < .06 && !frenzy) { G.frenzyUntil = G.clock + 20000; extra = '<p style="text-align:center;margin:6px 0 0"><b style="color:var(--bad)">Fishing frenzy! Double weight for 20 seconds.</b></p>'; }
    const t = TIERS[f.tier];
    interlude(`<div class="catch">${fishSvg(f)}<span class="tier" style="background:${t.col}">${t.k}</span><h3>${f.tier === 0 ? 'Oh no, ' + f.name.toLowerCase() + '!' : 'You caught a ' + esc(f.name) + '!'}</h3><div class="bignum" style="font-size:34px">${f.lb} lb${frenzy ? ' <span style="font-size:16px;color:var(--bad)">x2</span>' : ''}</div>${extra}<button class="btn primary" type="button" id="keepFishing">Keep fishing</button></div>`);
    this.draw();
    await Promise.race([waitClick('#keepFishing'), sleep(2600)]);
    if (!G.over) endInterlude();
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.lb - a.lb), place = rank.indexOf(G.me) + 1;
    return { title: place === 1 ? 'Top angler!' : `You finished ${ord(place)}`, sub: `You reeled in ${fmt(G.me.lb)} lb of fish.`, rank, score: fmt(G.me.lb) + ' lb', scoreLabel: 'total catch', best: { t: ord(place) + ' place', v: -place * 1e7 + G.me.lb }, hof: { v: G.me.lb, t: fmt(G.me.lb) + ' lb' } };
  }
};

/* ================= Castle Defense ================= */
const TOWERS = { archer: { name: 'Archer', cost: 40, range: 150, dmg: 7, rate: .8, col: '#4dabf7' }, cannon: { name: 'Cannon', cost: 90, range: 125, dmg: 20, rate: 2, splash: 46, col: '#ff922b' }, frost: { name: 'Frost', cost: 70, range: 130, dmg: 3, rate: 1, slow: .45, col: '#9be7ff' } };
const MONS = { grunt: { hp: 30, spd: 22, col: '#7bd36b', r: 13, dmg: 1 }, runner: { hp: 18, spd: 44, col: '#ffd23f', r: 10, dmg: 1 }, brute: { hp: 95, spd: 14, col: '#c77dff', r: 17, dmg: 2 }, boss: { hp: 380, spd: 11, col: '#ff5a5f', r: 24, dmg: 4 } };
MODES.castle = {
  name: 'Castle Defense', icon: 'i-castle', layout: 'top',
  blurb: 'Monsters march on your castle. Answers earn coins for towers and call down lightning.',
  opts: [{ key: 'waves', label: 'Waves', choices: [[5, '5'], [10, '10'], [0, 'Endless']], def: 10 }, { key: 'level', label: 'Difficulty', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], def: 'medium' }],
  init(G) {
    const W = 960, H = 250;
    Object.assign(G, { W, H, coins: 100, hp: 10, wave: 0, mons: [], fx: [], killed: 0, spawnLeft: 0, spawnT: 0, breakT: 4, hpMul: { easy: .75, medium: 1, hard: 1.3 }[G.o.level] || 1 });
    G.slots = [190, 320, 450, 580, 710, 840].flatMap((x, i) => [{ x, y: i % 2 ? 56 : 194, t: null }]);
    $('#stage').innerHTML = `<div style="position:relative"><canvas class="cv" id="cv" width="${W}" height="${H}" aria-label="Castle lane with monsters and tower spots"></canvas><div id="bm"></div></div>
      <div class="castlebar"><span class="hearts" id="hearts"></span><span style="display:flex;align-items:center;gap:6px"><svg style="width:24px;height:24px"><use href="#i-coin"/></svg><span id="coins">100</span></span><span id="wave">Wave 1 soon</span><span class="muted" style="font:700 14px var(--fb)">Tap a tower spot to build. Right answers strike the lead monster.</span></div>${G.mp ? '<div class="minilb" id="mpLb" aria-label="Players"></div>' : ''}`;
    if (G.mp) G.players.push(...mpRemotes(G.mp.roster, G.mp.pid));
    G.players.forEach(p => p.score = 0);
    const cv = $('#cv');
    cv.addEventListener('click', e => this.click(e));
    this.ctx = cv.getContext('2d');
    this.last = performance.now();
    const loop = now => { if (!G || G.m !== this) return; const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; if (!G.paused && !G.over) this.step(dt); this.render(); if (!G.over) this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
    this.hud();
  },
  stop() { cancelAnimationFrame(this.raf); },
  score() { const cleared = G.reason === 'win' ? G.wave : Math.max(0, G.wave - 1); return G.killed * 10 + cleared * 100; },
  draw() { const el = $('#mpLb'); if (el) { G.me.score = this.score(); el.innerHTML = miniBoard(p => p.score || 0, v => fmt(v) + ' pts'); } },
  mpv: G => ({ v: MODES.castle.score(), s: `${fmt(MODES.castle.score())} pts · wave ${Math.max(1, G.wave)}`, done: !!G.over }),
  prog: G => G.wave ? `Wave ${G.wave}${+G.o.waves ? ' of ' + G.o.waves : ''}` : 'Get ready',
  hud() {
    $('#hearts').innerHTML = Array.from({ length: 10 }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < G.hp ? '' : 'lost'}"><use href="#i-heart"/></svg>`).join('');
    $('#coins').textContent = fmt(G.coins);
    $('#wave').textContent = G.wave ? `Wave ${G.wave}${+G.o.waves ? '/' + G.o.waves : ''} · ${G.killed} defeated` : 'First wave incoming';
    $('#hudStat').textContent = `${G.hp} lives · ${fmt(G.coins)} coins`;
    const bm = $('#bm .buildmenu'); if (bm) $$('button[data-cost]', bm).forEach(b => b.disabled = G.coins < +b.dataset.cost);
    if (G.mp) this.draw();
  },
  step(dt) {
    if (G.spawnLeft <= 0 && !G.mons.length) {
      G.breakT -= dt;
      if (G.breakT <= 0) {
        if (+G.o.waves && G.wave >= +G.o.waves) return finish('win');
        G.wave++; G.spawnLeft = 5 + G.wave * 2; G.spawnT = 0; G.breakT = 6;
        if (G.wave > 1) G.coins += 20 + G.wave * 5;
        this.hud(); $('#qprog').textContent = this.prog(G);
      }
    }
    if (G.spawnLeft > 0 && (G.spawnT -= dt) <= 0) {
      const boss = G.wave % 5 === 0 && G.spawnLeft === 1;
      const type = boss ? 'boss' : G.wave >= 3 && Math.random() < .22 ? 'brute' : G.wave >= 2 && Math.random() < .3 ? 'runner' : 'grunt';
      const m = MONS[type], hp = m.hp * (1 + .2 * (G.wave - 1)) * G.hpMul;
      G.mons.push({ type, x: G.W + 20, y: 125 + (Math.random() - .5) * 26, hp, max: hp, spd: m.spd, slowT: 0, ph: Math.random() * 6 });
      G.spawnLeft--; G.spawnT = Math.max(.55, 1.7 - G.wave * .08);
    }
    for (const m of G.mons) {
      const slow = m.slowT > 0 ? 1 - TOWERS.frost.slow : 1; m.slowT -= dt;
      m.x -= m.spd * slow * dt; m.ph += dt * 8;
      if (m.x < 96) { m.dead = true; G.hp -= MONS[m.type].dmg; this.hud(); toast(m.type === 'boss' ? 'The boss smashed your gate!' : 'A monster reached the castle!', 'badt'); if (G.hp <= 0) { G.hp = 0; this.hud(); return finish('lose'); } }
    }
    for (const s of G.slots) {
      const t = s.t; if (!t) continue;
      const T = TOWERS[t.type]; t.cd -= dt; if (t.cd > 0) continue;
      const tgt = G.mons.filter(m => !m.dead && Math.hypot(m.x - s.x, m.y - s.y) <= T.range).sort((a, b) => a.x - b.x)[0];
      if (!tgt) continue;
      t.cd = T.rate; const dmg = T.dmg * (1 + .6 * (t.lvl - 1));
      if (T.splash) G.mons.forEach(m => { if (Math.hypot(m.x - tgt.x, m.y - tgt.y) <= T.splash) this.hit(m, dmg); });
      else this.hit(tgt, dmg);
      if (T.slow) tgt.slowT = 1.6;
      G.fx.push({ k: 'shot', x1: s.x, y1: s.y, x2: tgt.x, y2: tgt.y, c: T.col, t: .18 });
    }
    G.mons = G.mons.filter(m => !m.dead);
    G.fx.forEach(f => f.t -= dt); G.fx = G.fx.filter(f => f.t > 0);
  },
  hit(m, d) { if (m.dead) return; m.hp -= d; if (m.hp <= 0) { m.dead = true; G.killed++; G.coins += m.type === 'boss' ? 40 : 4; G.fx.push({ k: 'poof', x: m.x, y: m.y, t: .35 }); this.hud(); } },
  render() {
    const c = this.ctx, { W, H } = G;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#7cc576'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#d9c39a'; c.fillRect(0, 96, W, 58);
    c.strokeStyle = '#172033'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 96); c.lineTo(W, 96); c.moveTo(0, 154); c.lineTo(W, 154); c.stroke();
    c.fillStyle = '#c9cfdc'; c.strokeStyle = '#172033'; c.lineWidth = 3;
    c.beginPath(); c.rect(8, 60, 80, 130); c.fill(); c.stroke();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.rect(8 + i * 22, 46, 14, 16); c.fill(); c.stroke(); }
    c.fillStyle = '#172033'; c.beginPath(); c.arc(48, 168, 16, Math.PI, 0); c.lineTo(64, 190); c.lineTo(32, 190); c.fill();
    c.fillStyle = S.color; c.beginPath(); c.moveTo(48, 46); c.lineTo(48, 18); c.lineTo(70, 25); c.lineTo(48, 32); c.fill(); c.stroke();
    for (const s of G.slots) {
      c.lineWidth = 3; c.strokeStyle = '#172033';
      if (!s.t) { c.fillStyle = 'rgba(255,255,255,.55)'; c.setLineDash([5, 4]); c.beginPath(); c.arc(s.x, s.y, 20, 0, 7); c.fill(); c.stroke(); c.setLineDash([]); c.fillStyle = '#172033'; c.font = '700 22px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', s.x, s.y + 1); continue; }
      const T = TOWERS[s.t.type];
      c.fillStyle = '#8b6a4f'; c.beginPath(); c.rect(s.x - 16, s.y - 6, 32, 24); c.fill(); c.stroke();
      c.fillStyle = T.col; c.beginPath();
      if (s.t.type === 'archer') { c.moveTo(s.x - 14, s.y - 6); c.lineTo(s.x, s.y - 28); c.lineTo(s.x + 14, s.y - 6); }
      else if (s.t.type === 'cannon') c.arc(s.x, s.y - 10, 13, 0, 7);
      else { c.moveTo(s.x, s.y - 32); c.lineTo(s.x + 11, s.y - 12); c.lineTo(s.x, s.y - 4); c.lineTo(s.x - 11, s.y - 12); }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#172033'; c.font = '800 12px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('★'.repeat(s.t.lvl), s.x, s.y + 30);
    }
    for (const m of G.mons) {
      const M = MONS[m.type], bob = Math.sin(m.ph) * 2;
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(m.x, m.y + M.r + 2, M.r, 4, 0, 0, 7); c.fill();
      c.fillStyle = m.slowT > 0 ? '#bfe9ff' : M.col; c.strokeStyle = '#172033'; c.lineWidth = 3;
      c.beginPath(); c.arc(m.x, m.y + bob, M.r, Math.PI, 0); c.lineTo(m.x + M.r, m.y + M.r + bob); c.lineTo(m.x - M.r, m.y + M.r + bob); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(m.x - M.r * .35, m.y - 2 + bob, M.r * .28, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#172033'; c.beginPath(); c.arc(m.x - M.r * .42, m.y - 2 + bob, M.r * .12, 0, 7); c.fill();
      if (m.type === 'boss') { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(m.x - 12, m.y - M.r + bob); c.lineTo(m.x - 8, m.y - M.r - 12 + bob); c.lineTo(m.x, m.y - M.r - 4 + bob); c.lineTo(m.x + 8, m.y - M.r - 12 + bob); c.lineTo(m.x + 12, m.y - M.r + bob); c.fill(); c.stroke(); }
      c.fillStyle = '#172033'; c.fillRect(m.x - M.r, m.y - M.r - 10 + bob, M.r * 2, 5); c.fillStyle = '#4cd964'; c.fillRect(m.x - M.r, m.y - M.r - 10 + bob, M.r * 2 * Math.max(0, m.hp / m.max), 5);
    }
    for (const f of G.fx) {
      if (f.k === 'shot') { c.strokeStyle = f.c; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x1, f.y1 - 14); c.lineTo(f.x2, f.y2); c.stroke(); }
      else if (f.k === 'bolt') { c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.beginPath(); c.moveTo(f.x + 10, 0); c.lineTo(f.x - 8, f.y * .4); c.lineTo(f.x + 8, f.y * .6); c.lineTo(f.x, f.y); c.stroke(); }
      else { c.fillStyle = `rgba(255,255,255,${f.t * 2})`; c.beginPath(); c.arc(f.x, f.y, 26 * (1 - f.t), 0, 7); c.fill(); }
    }
    if (G.spawnLeft <= 0 && !G.mons.length && !G.over) { c.fillStyle = 'rgba(23,32,51,.75)'; c.font = '700 26px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText(G.wave ? `Wave ${G.wave} cleared! Next in ${Math.ceil(G.breakT)}…` : `Monsters arrive in ${Math.ceil(G.breakT)}…`, W / 2 + 40, 132); }
  },
  click(e) {
    const cv = $('#cv'), r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * G.W / r.width, y = (e.clientY - r.top) * G.H / r.height;
    const s = G.slots.find(s => Math.hypot(s.x - x, s.y - y) < 30);
    const bm = $('#bm'); bm.innerHTML = '';
    if (!s) return;
    const left = clamp(s.x / G.W * r.width - 100, 0, r.width - 220), top = clamp((s.y + 26) / G.H * r.height, 0, r.height - 40);
    const html = s.t
      ? (s.t.lvl < 3 ? `<button type="button" data-up data-cost="${TOWERS[s.t.type].cost * s.t.lvl}">Upgrade ${TOWERS[s.t.type].name} <span>${TOWERS[s.t.type].cost * s.t.lvl}</span></button>` : '<p style="margin:0;font-weight:800">Max level</p>') + `<button type="button" data-sell>Sell <span>+${Math.round(TOWERS[s.t.type].cost * s.t.lvl * .5)}</span></button>`
      : Object.entries(TOWERS).map(([k, T]) => `<button type="button" data-b="${k}" data-cost="${T.cost}">${T.name} <span>${T.cost}</span></button>`).join('');
    bm.innerHTML = `<div class="buildmenu panel" style="left:${left}px;top:${top}px">${html}<button type="button" data-x>Close</button></div>`;
    this.hud();
    bm.querySelector('.buildmenu').onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.b && G.coins >= TOWERS[b.dataset.b].cost) { G.coins -= TOWERS[b.dataset.b].cost; s.t = { type: b.dataset.b, lvl: 1, cd: 0 }; }
      if (b.hasAttribute('data-up') && G.coins >= +b.dataset.cost) { G.coins -= +b.dataset.cost; s.t.lvl++; }
      if (b.hasAttribute('data-sell')) { G.coins += Math.round(TOWERS[s.t.type].cost * s.t.lvl * .5); s.t = null; }
      bm.innerHTML = ''; this.hud();
    };
  },
  async after(q, res) {
    if (res.ok) {
      const st = G.stats.streak; G.coins += 20 + 4 * Math.min(st, 5);
      const tgt = G.mons.filter(m => !m.dead).sort((a, b) => a.x - b.x)[0];
      if (tgt) { G.fx.push({ k: 'bolt', x: tgt.x, y: tgt.y, t: .3 }); this.hit(tgt, st >= 3 ? 45 : 30); }
      this.hud();
    }
    await feedback(q, res, { good: 500, bad: 2000, extra: res.ok ? ` <b>+${20 + 4 * Math.min(G.stats.streak, 5)} coins</b>` : '' });
  },
  result(G) {
    const won = G.reason === 'win', cleared = won ? G.wave : Math.max(0, G.wave - 1), score = G.killed * 10 + cleared * 100;
    return { title: won ? 'The castle stands!' : G.reason === 'lose' ? `The castle fell on wave ${Math.max(1, G.wave)}` : `You held ${cleared} wave${cleared === 1 ? '' : 's'}`, sub: `${G.killed} monsters defeated, ${G.hp} lives left.`, score: fmt(score), scoreLabel: 'defense score', big: `${cleared} waves`, best: { t: `${cleared} waves`, v: score }, hof: { v: score, t: `${cleared} waves · ${fmt(score)} pts` } };
  }
};

/* ================= Showdown ================= */
MODES.duel = {
  name: 'Showdown', icon: 'i-swords', layout: 'side keep',
  blurb: 'A knockout bracket of one-on-one duels. Answer right and faster than your rival.',
  opts: [{ key: 'hearts', label: 'Lives per duel', choices: [[2, '2'], [3, '3'], [5, '5']], def: 3 }, optLevel],
  init(G) {
    G.qLimit = 15;
    const L = LEVELS[G.o.level] || LEVELS.medium;
    const bots = makeBots(7, G.o.level).map((b, i) => Object.assign(b, { acc: clamp(L.acc - .14 + i * .04, .35, .96), tmin: L.min * (1.15 - i * .04), tmax: L.max * (1.15 - i * .04) }));
    G.players.push(...bots);
    const order = [G.me, bots[0], bots[3], bots[4], bots[1], bots[5], bots[2], bots[6]];
    G.rounds = [order]; G.ri = 0; G.match = null;
    $('#stage').innerHTML = '<div id="duelBox"></div><div class="bracket" id="bracket"></div>';
    this.drawBracket();
  },
  prog: G => ['Quarterfinal', 'Semifinal', 'Final'][G.ri] || '',
  drawBracket() {
    const names = ['Quarterfinals', 'Semifinals', 'Final'];
    $('#bracket').innerHTML = names.map((n, ri) => {
      const r = G.rounds[ri]; const next = G.rounds[ri + 1] || [];
      let html = `<div class="rd"><h4>${n}</h4>`;
      if (r) for (let i = 0; i < r.length; i += 2) html += `<div class="m">${[r[i], r[i + 1]].map(p => `<div class="${next.includes(p) ? 'w' : ''} ${p && p.me ? 'meb' : ''}">${p ? esc(p.name) : '–'}</div>`).join('')}</div>`;
      else html += '<div class="m muted">To be decided</div>';
      return html + '</div>';
    }).join('');
  },
  drawDuel() {
    const m = G.match; if (!m) { $('#duelBox').innerHTML = ''; return; }
    const hearts = n => `<div class="hearts" style="justify-content:center">${Array.from({ length: +G.o.hearts }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < n ? '' : 'lost'}"><use href="#i-heart"/></svg>`).join('')}</div>`;
    $('#duelBox').innerHTML = `<div class="duel"><div class="fighter">${pinSvg(G.me.color, 'pin')}<div class="nm">${esc(G.me.name)}</div>${hearts(m.me)}</div><div class="vs">VS</div><div class="fighter">${pinSvg(m.opp.color, 'pin')}<div class="nm">${esc(m.opp.name)}</div>${hearts(m.op)}<div class="think"><i id="think"></i></div><div class="lock" id="lock"></div></div></div>`;
    $('#hudStat').textContent = `${['Quarterfinal', 'Semifinal', 'Final'][G.ri]} vs ${m.opp.name}`;
  },
  async before() {
    if (G.match) return;
    const r = G.rounds[G.ri]; const i = r.indexOf(G.me); const opp = r[i ^ 1];
    G.match = { opp, me: +G.o.hearts, op: +G.o.hearts };
    this.drawDuel();
    interlude(`<h3>${['Quarterfinal', 'Semifinal', 'Final'][G.ri]}</h3><div class="duel" style="margin:10px 0 16px"><div class="fighter">${pinSvg(G.me.color, 'pin')}<div class="nm">${esc(G.me.name)}</div></div><div class="vs">VS</div><div class="fighter">${pinSvg(opp.color, 'pin')}<div class="nm">${esc(opp.name)}</div></div></div><p class="muted" style="text-align:center;margin:0 0 14px">Each round, the faster correct answer wins. Lose all your lives and you’re out.</p><div style="text-align:center"><button class="btn primary" type="button" id="fight">Start duel</button></div>`);
    await waitClick('#fight');
    endInterlude();
  },
  onAsk() {
    const o = G.match.opp;
    G.bot = { t: (o.tmin + Math.random() * (o.tmax - o.tmin)) * 1000, ok: Math.random() < o.acc, t0: G.clock };
  },
  tick() {
    if (!G.bot || !$('#think')) return;
    const k = clamp((G.clock - G.bot.t0) / G.bot.t, 0, 1);
    $('#think').style.width = (k * 100) + '%';
    if (k >= 1 && !$('#lock').textContent) $('#lock').textContent = `${G.match.opp.name} has locked in!`;
  },
  async after(q, res) {
    const m = G.match, b = G.bot; G.bot = null;
    let win = null;
    if (res.ok) win = b.ok && b.t < res.ms ? 'op' : 'me'; else win = b.ok ? 'op' : null;
    const botLine = ` ${m.opp.name} ${b.ok ? 'answered correctly' : 'got it wrong'} in ${(b.t / 1000).toFixed(1)} s; you took ${(res.ms / 1000).toFixed(1)} s.`;
    if (win === 'me') m.op--; else if (win === 'op') m.me--;
    this.drawDuel();
    const verdict = win === 'me' ? ' <b>You win the round!</b>' : win === 'op' ? ` <b>${esc(m.opp.name)} takes the round.</b>` : ' <b>Nobody scores.</b>';
    await feedback(q, res, { wait: true, extra: esc(botLine) + verdict });
    if (m.me > 0 && m.op > 0) return;
    const r = G.rounds[G.ri], next = [];
    for (let i = 0; i < r.length; i += 2) {
      const a = r[i], c = r[i + 1];
      if (a.me || c.me) next.push(m.me > 0 ? G.me : m.opp);
      else next.push(Math.random() < .5 + (a.acc - c.acc) * 1.5 ? a : c);
    }
    G.rounds[G.ri + 1] = next; this.drawBracket(); G.match = null;
    if (m.me <= 0) return finish('out');
    if (next.length === 1) return finish('champion');
    G.ri++;
  },
  result(G) {
    const place = G.reason === 'champion' ? 1 : G.ri === 2 ? 2 : G.ri === 1 ? 3 : 5;
    const label = place === 1 ? 'Champion' : place === 2 ? 'Runner-up' : place === 3 ? 'Semifinalist' : 'Quarterfinalist';
    const champ = G.reason === 'champion' ? G.me : null;
    return { title: champ ? 'You are the champion!' : G.reason === 'quit' ? 'Showdown ended' : `Knocked out in the ${['quarterfinal', 'semifinal', 'final'][G.ri]}`, sub: champ ? 'You won three duels in a row.' : `You reached the ${['quarterfinals', 'semifinals', 'final'][G.ri]}.`, score: label, scoreLabel: 'finish', big: label, best: { t: label, v: -place }, hof: { v: (5 - place) * 1000 + Math.round(100 * G.stats.ok / Math.max(1, G.stats.n)), t: label } };
  }
};

/* ================= Empire Builder ================= */
const BUILD = [
  { k: 'farm', name: 'Farm', cost: 25, inc: 1, col: '#9fe0b0' }, { k: 'fishery', name: 'Fishery', cost: 110, inc: 4, col: '#8ecbff' },
  { k: 'mine', name: 'Mine', cost: 450, inc: 15, col: '#c9cfdc' }, { k: 'factory', name: 'Factory', cost: 1600, inc: 50, col: '#ffb27a' },
  { k: 'port', name: 'Seaport', cost: 6000, inc: 170, col: '#b39dff' }, { k: 'space', name: 'Spaceport', cost: 24000, inc: 600, col: '#ffd23f' }
];
const bIcon = b => `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="10" fill="${b.col}" stroke="#172033" stroke-width="3"/>${{
  farm: '<path d="M12 36V22l12-9 12 9v14z" fill="#ff6b6b" stroke="#172033" stroke-width="2.6"/><path d="M20 36v-8h8v8" fill="#fff" stroke="#172033" stroke-width="2.4"/>',
  fishery: '<path d="M9 28h30l-5 9H14z" fill="#a7683b" stroke="#172033" stroke-width="2.6"/><path d="M24 28V11l10 13z" fill="#fff" stroke="#172033" stroke-width="2.4"/>',
  mine: '<path d="M10 36l12-22 12 22z" fill="#8b6a4f" stroke="#172033" stroke-width="2.6"/><path d="M14 18l16 10M30 14l-6 10" stroke="#172033" stroke-width="3"/>',
  factory: '<path d="M9 37V24l8 5v-5l8 5v-5l8 5V12h6v25z" fill="#fff" stroke="#172033" stroke-width="2.6" stroke-linejoin="round"/>',
  port: '<path d="M10 32h28l-4 6H14z" fill="#fff" stroke="#172033" stroke-width="2.6"/><path d="M16 32V14h4v18M18 14h14v6" fill="none" stroke="#172033" stroke-width="2.6"/>',
  space: '<path d="M24 8c6 5 8 12 6 22h-12c-2-10 0-17 6-22z" fill="#fff" stroke="#172033" stroke-width="2.6"/><path d="M18 30l-5 7h7M30 30l5 7h-7" fill="#ff6b6b" stroke="#172033" stroke-width="2.4"/><circle cx="24" cy="19" r="3" fill="#4aa3ff" stroke="#172033" stroke-width="2"/>'
}[b.k]}</svg>`;
MODES.empire = {
  name: 'Empire Builder', icon: 'i-factory', layout: 'side',
  blurb: 'Answers earn cash. Build farms, mines and spaceports that earn for you. Biggest economy wins.',
  opts: [optMinutes, optBots, optLevel],
  init(G) {
    G.end = +G.o.minutes * 60000;
    G.players.push(...(G.mp ? mpRemotes(G.mp.roster, G.mp.pid) : makeBots(+G.o.bots, G.o.level)));
    G.players.forEach(p => Object.assign(p, { cash: 0, earned: 0, own: {} }));
    $('#stage').innerHTML = `<div class="ring" style="justify-content:space-between"><div class="bignum"><svg><use href="#i-coin"/></svg><span id="eCash">0</span></div><div style="font:700 18px var(--fd)"><span id="eInc">0</span>/s</div></div><div class="shop" id="shop"></div><h3 class="st" style="margin-top:16px">Total earned</h3><div id="eLb"></div><div class="feed" id="feed"></div>`;
    $('#shop').onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.buy(G.me, BUILD.find(x => x.k === b.dataset.k)); };
    this.drawShop(); this.draw();
  },
  mpv: G => ({ v: Math.round(G.me.earned), s: fmt(G.me.earned) + ' coins' }),
  costOf: (p, b) => Math.round(b.cost * 1.15 ** (p.own[b.k] || 0)),
  inc: p => BUILD.reduce((s, b) => s + (p.own[b.k] || 0) * b.inc, 0),
  earn(p, v) { p.cash += v; p.earned += v; },
  buy(p, b) { const c = this.costOf(p, b); if (p.cash < c) return false; p.cash -= c; p.own[b.k] = (p.own[b.k] || 0) + 1; if (p.me) this.drawShop(); this.draw(); return true; },
  drawShop() { $('#shop').innerHTML = BUILD.map(b => `<button type="button" class="bld" data-k="${b.k}">${bIcon(b)}<b>${b.name} <span class="own">×${G.me.own[b.k] || 0}</span></b><span>${fmt(this.costOf(G.me, b))} · +${b.inc}/s</span></button>`).join(''); this.afford(); },
  afford() { $$('#shop .bld').forEach(el => el.disabled = G.me.cash < this.costOf(G.me, BUILD.find(b => b.k === el.dataset.k))); },
  draw() { $('#eCash').textContent = fmt(G.me.cash); $('#eInc').textContent = fmt(this.inc(G.me) * (G.boomUntil > G.clock ? 2 : 1)); $('#eLb').innerHTML = leaderboard(p => p.earned); $('#hudStat').textContent = ord(rankOf(p => p.earned)) + ' place'; this.afford(); },
  tick(dt) { const boom = G.boomUntil > G.clock ? 2 : 1; for (const p of G.players) if (!p.remote) this.earn(p, this.inc(p) * dt / 1000 * (p.me ? boom : 1)); this.t = (this.t || 0) + dt; if (this.t > 300) { this.t = 0; this.draw(); } },
  botAct(b, ok) {
    if (!ok) return;
    this.earn(b, 15 + rnd(20));
    for (let i = BUILD.length - 1; i >= 0; i--) if (b.cash >= this.costOf(b, BUILD[i]) && Math.random() < .85) { this.buy(b, BUILD[i]); if (i >= 4) pushFeed(`${b.name} built a ${BUILD[i].name}!`); break; }
  },
  async after(q, res) {
    let extra = '';
    if (res.ok) {
      const v = 15 + 5 * Math.min(G.stats.streak, 6); this.earn(G.me, v); extra = ` <b>+${v}</b>`;
      if (Math.random() < .08) { G.boomUntil = G.clock + 20000; toast('Trade boom! Your income is doubled for 20 seconds.', 'good'); }
    }
    this.draw();
    await feedback(q, res, { good: 450, bad: 2000, extra });
  },
  result(G) {
    const rank = [...G.players].sort((a, b) => b.earned - a.earned), place = rank.indexOf(G.me) + 1;
    return { title: place === 1 ? 'Your empire rules the world!' : `You finished ${ord(place)}`, sub: `You earned ${fmt(G.me.earned)} coins and built ${Object.values(G.me.own).reduce((s, n) => s + n, 0)} buildings.`, rank, score: fmt(G.me.earned), scoreLabel: 'coins earned', best: { t: ord(place) + ' place', v: -place * 1e9 + G.me.earned }, hof: { v: G.me.earned, t: fmt(G.me.earned) + ' coins' } };
  }
};

