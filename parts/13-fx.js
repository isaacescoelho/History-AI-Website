
/* ================= styles, sound, music, animation, difficulty ================= */
const STYLES = {
  atlas: { name: 'Atlas', desc: 'Ocean-blue school atlas', font: null, sw: ['#1462bd', '#fff', '#ffc94a', '#ff8fa3', '#72d58f', '#b39dff', '#172033'] },
  midnight: { name: 'Midnight', desc: 'Dark mode under the stars', font: null, sw: ['#0b1024', '#18203a', '#f6b73c', '#f27d98', '#4fcf8f', '#9d8bff', '#03050d'] },
  explorer: { name: 'Explorer', desc: 'An old parchment map', font: 'IM+Fell+English+SC', sw: ['#d2bd8c', '#fcf5e1', '#e9b54f', '#e28a72', '#a9c682', '#9bbcd2', '#3b2a1a'] },
  arcade: { name: 'Arcade', desc: 'Neon retro game hall', font: 'Bungee', sw: ['#13042b', '#1c0b41', '#22e6ff', '#ff58db', '#7dff6a', '#ffe14d', '#ff2fd6'] },
  jungle: { name: 'Jungle', desc: 'Leafy rainforest trek', font: 'Lilita+One', sw: ['#1c5b35', '#f8fdee', '#ffcf4d', '#ff906c', '#8edb6a', '#6ec7ff', '#15301f'] },
  candy: { name: 'Candy', desc: 'Bubblegum pastels', font: 'Chewy', sw: ['#f6a3d1', '#fffafd', '#ffe27a', '#ffb6d3', '#aef0c5', '#cfbcff', '#4a2366'] },
};
const MUSIC_MOOD = { tense: ['lava', 'zombie', 'boss', 'castle'], chill: ['pin', 'draw', 'trace', 'classic'] };
function reducedMotion() { return S.motion === 'reduced' || (S.motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches); }
function applyStyle(k) {
  if (!STYLES[k]) k = 'atlas';
  const root = document.documentElement; root.dataset.style = k;
  root.dataset.motion = reducedMotion() ? 'reduced' : 'full';
  const f = STYLES[k].font;
  if (f && !document.getElementById('font-' + k)) document.head.insertAdjacentHTML('beforeend', `<link id="font-${k}" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f}&display=swap">`);
  buildBgfx(k);
}
function buildBgfx(k) {
  let el = document.querySelector('.bgfx');
  if (!el) { el = document.createElement('div'); el.className = 'bgfx'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
  const R = (a, b) => a + Math.random() * (b - a);
  let h = '';
  if (k === 'atlas') for (let i = 0; i < 5; i++) h += `<i class="cloud" style="top:${R(4, 85)}%;animation-duration:${R(70, 140)}s;animation-delay:-${R(0, 120)}s;transform:scale(${R(.6, 1.3)})"></i>`;
  if (k === 'midnight') { for (let i = 0; i < 26; i++) h += `<i class="star" style="left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(2, 5)}s;animation-delay:-${R(0, 5)}s"></i>`; h += '<i class="shoot" style="left:85%;top:8%"></i><i class="shoot" style="left:60%;top:3%;animation-delay:4.5s"></i>'; }
  if (k === 'explorer') h += `<i class="compass"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#3b2a1a" stroke-width="2"/><circle cx="50" cy="50" r="38" fill="none" stroke="#3b2a1a" stroke-width="1" stroke-dasharray="2 3"/><path d="M50 4 56 44 96 50 56 56 50 96 44 56 4 50 44 44z" fill="#3b2a1a"/><path d="M50 4 56 44 50 50zM96 50 56 56 50 50zM50 96 44 56 50 50zM4 50 44 44 50 50z" fill="#e9b54f"/><path d="M50 22 53 47 78 50 53 53 50 78 47 53 22 50 47 47z" fill="#3b2a1a" opacity=".6" transform="rotate(45 50 50)"/></svg></i>`;
  if (k === 'arcade') h += '<i class="grid"></i>';
  if (k === 'jungle') for (let i = 0; i < 12; i++) h += `<i class="leaf" style="left:${R(-10, 95)}%;animation-duration:${R(14, 26)}s;animation-delay:-${R(0, 26)}s;background:${pick(['#3f9a5d', '#5bb36f', '#2f7d4a', '#7cc45a'])}"></i>`;
  if (k === 'candy') for (let i = 0; i < 14; i++) { const s = R(14, 46); h += `<i class="bub" style="left:${R(0, 100)}%;width:${s}px;height:${s}px;animation-duration:${R(12, 24)}s;animation-delay:-${R(0, 24)}s"></i>`; }
  el.innerHTML = h;
}

/* ---------- sound effects (synthesised with Web Audio: no files to load) ---------- */
const SND = () => (S.snd ||= { sfx: true, music: true, vol: .7, mvol: .35 });
const SFX = (() => {
  let ac = null, out, sfxG, musG, nbuf;
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { ac = new AC(); } catch (e) { return null; }
      out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.connect(ac.destination);
      sfxG = ac.createGain(); sfxG.connect(out); musG = ac.createGain(); musG.connect(out); apply();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function apply() { if (!ac) return; const s = SND(); sfxG.gain.value = s.sfx ? s.vol * .9 : 0; musG.gain.value = s.music ? s.mvol * .55 : 0; }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  function tone(f, d = .12, { type = 'sine', v = .3, at = 0, to, a = .006, dest, det = 0 } = {}) {
    const c = ctx(); if (!c) return; const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det;
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + a + d + .05);
  }
  function noise(d = .2, { v = .3, at = 0, f = 1200, to, q = .9, type = 'bandpass', dest, a = .004 } = {}) {
    const c = ctx(); if (!c) return; const t = c.currentTime + at;
    if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const ch = nbuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d); fl.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    s.connect(fl); fl.connect(g); g.connect(dest || sfxG); s.start(t, Math.random() * .5); s.stop(t + a + d + .1);
  }
  const arp = (notes, step = .07, o = {}) => notes.forEach((n, i) => tone(N(n), o.d || .14, { type: 'triangle', v: .2, ...o, at: (o.at || 0) + i * step }));
  const lib = {
    click() { tone(1180, .035, { type: 'triangle', v: .09 }); },
    tap() { tone(700, .03, { type: 'sine', v: .12 }); },
    ok(streak = 0) { const up = Math.min(streak, 8); tone(N(76 + up), .08, { type: 'triangle', v: .24 }); tone(N(83 + up), .2, { type: 'triangle', v: .22, at: .07 }); tone(N(88 + up), .16, { type: 'sine', v: .08, at: .07 }); },
    bad() { tone(N(52), .2, { type: 'square', v: .09, to: N(46) }); tone(N(51), .26, { type: 'sawtooth', v: .06, at: .03, to: N(43) }); },
    streak(n) { arp([72, 76, 79, 84, 88].slice(0, 2 + Math.min(3, Math.floor(n / 3))), .06, { v: .16 }); },
    coin() { tone(N(88), .05, { type: 'square', v: .08 }); tone(N(95), .2, { type: 'square', v: .08, at: .055 }); },
    coins(n = 5) { for (let i = 0; i < n; i++) { tone(N(86 + (i % 3) * 3), .05, { type: 'square', v: .06, at: i * .06 }); } },
    cash() { noise(.05, { f: 3000, v: .2 }); tone(N(91), .06, { type: 'square', v: .1, at: .05 }); tone(N(98), .3, { type: 'triangle', v: .14, at: .1 }); },
    chest() { noise(.18, { f: 500, to: 1500, v: .2 }); arp([79, 83, 86, 91, 95], .05, { v: .14, at: .12, d: .2 }); },
    lose() { arp([64, 61, 58], .09, { type: 'sawtooth', v: .07, d: .18 }); },
    steal() { noise(.16, { f: 2200, to: 600, v: .14 }); tone(N(67), .14, { type: 'square', v: .07, to: N(79), at: .05 }); },
    power() { tone(N(60), .35, { type: 'sawtooth', v: .07, to: N(84) }); tone(N(67), .35, { type: 'square', v: .05, to: N(91), at: .03 }); },
    freeze() { noise(.5, { f: 6000, q: 8, v: .12 }); arp([96, 91, 98, 93], .05, { type: 'sine', v: .07, d: .3 }); },
    splash() { noise(.35, { f: 900, to: 200, type: 'lowpass', v: .32 }); noise(.2, { f: 3000, v: .08, at: .05 }); },
    reel() { for (let i = 0; i < 6; i++) tone(N(70 + i), .03, { type: 'square', v: .05, at: i * .045 }); },
    hit() { noise(.09, { f: 1400, v: .26 }); tone(150, .1, { type: 'sine', v: .3, to: 60 }); },
    boom() { noise(.6, { f: 800, to: 80, type: 'lowpass', v: .45 }); tone(120, .5, { type: 'sine', v: .4, to: 35 }); },
    build() { noise(.04, { f: 800, v: .3 }); noise(.04, { f: 600, v: .3, at: .11 }); tone(N(67), .12, { type: 'triangle', v: .12, at: .2 }); },
    jump() { tone(N(67), .12, { type: 'square', v: .07, to: N(79) }); },
    land() { tone(110, .08, { type: 'sine', v: .25, to: 60 }); noise(.05, { f: 400, v: .08 }); },
    pin() { tone(N(84), .05, { type: 'sine', v: .2 }); tone(N(96), .12, { type: 'sine', v: .1, at: .04 }); noise(.08, { f: 200, type: 'lowpass', v: .2, at: .02 }); },
    scratch() { noise(.05, { f: 2600, q: 2, v: .04 }); },
    tick() { tone(1700, .02, { type: 'square', v: .04 }); },
    beep(hi) { tone(hi ? N(84) : N(72), hi ? .4 : .15, { type: 'square', v: .09 }); },
    whoosh() { noise(.3, { f: 300, to: 2400, v: .1 }); },
    pop() { tone(N(79), .06, { type: 'sine', v: .14, to: N(91) }); },
    join() { arp([67, 74], .07, { type: 'sine', v: .12 }); },
    level() { arp([67, 71, 74, 79, 83], .07, { v: .16 }); },
    win() { arp([60, 64, 67, 72, 76, 79, 84], .075, { v: .16, d: .2 }); [72, 76, 79].forEach(n => tone(N(n), .9, { type: 'triangle', v: .09, at: .6 })); },
    end() { arp([67, 72, 76], .1, { v: .14, d: .24 }); },
    lava() { noise(.9, { f: 120, type: 'lowpass', v: .3 }); tone(55, .7, { type: 'sawtooth', v: .05, to: 40 }); },
    zombie() { tone(N(40), .6, { type: 'sawtooth', v: .07, to: N(35) }); tone(N(41), .6, { type: 'square', v: .04, at: .04, to: N(34) }); },
    roar() { noise(.8, { f: 300, to: 120, type: 'lowpass', v: .4 }); tone(70, .8, { type: 'sawtooth', v: .1, to: 45 }); },
    shield() { tone(N(76), .3, { type: 'sine', v: .12, to: N(88) }); noise(.3, { f: 5000, q: 6, v: .05 }); },
    heal() { arp([72, 79, 84], .06, { type: 'sine', v: .12 }); },
  };
  /* ---------- music: a small procedural band (bass, chords, lead, drums) ---------- */
  const SONGS = {
    menu: { bpm: 94, key: 55, prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], scale: [0, 2, 4, 7, 9, 12, 14], drums: 'soft', lead: .32 },
    game: { bpm: 122, key: 57, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9, 12, 14, 16], drums: 'beat', lead: .5 },
    chill: { bpm: 100, key: 53, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], scale: [0, 2, 4, 7, 9, 11, 12], drums: 'soft', lead: .35 },
    tense: { bpm: 134, key: 52, prog: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [7, 10, 14]], scale: [0, 3, 5, 7, 10, 12, 15], drums: 'beat', lead: .45 },
  };
  let song = null, mood = null, timer = 0, nextT = 0, step = 0;
  const rng = seed => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  function playStep(t) {
    const sg = song, bar = Math.floor(step / 16) % sg.prog.length, s16 = step % 16, ch = sg.prog[bar], root = sg.key + ch[0];
    const o = { dest: musG };
    const st = 60 / sg.bpm / 4;
    if (s16 === 0) ch.forEach(n => tone(N(sg.key + n + 12), st * 15, { ...o, type: 'sine', v: .045, a: .08, at: t - ac.currentTime }));
    if ([0, 6, 8, 14].includes(s16) || (sg.drums === 'beat' && s16 === 11)) tone(N(root - 12), st * (s16 === 0 ? 3 : 1.6), { ...o, type: 'triangle', v: .16, at: t - ac.currentTime });
    const r = rng(1000 + (Math.floor(step / 16) % 8) * 131 + s16 * 7)();
    if (s16 % 2 === 0 && r < sg.lead) { const r2 = rng(77 + step % 128)(); const n = sg.scale[Math.floor(r2 * sg.scale.length)]; tone(N(sg.key + 12 + n), st * (r < sg.lead / 3 ? 3 : 1.4), { ...o, type: sg === SONGS.tense ? 'sawtooth' : 'square', v: .035, at: t - ac.currentTime }); }
    if (sg.drums === 'beat') {
      if (s16 % 4 === 0) tone(130, .12, { ...o, type: 'sine', v: .28, to: 45, at: t - ac.currentTime });
      if (s16 === 4 || s16 === 12) noise(.12, { ...o, f: 1800, v: .1, at: t - ac.currentTime });
      if (s16 % 2 === 0) noise(.03, { ...o, f: 8000, q: 1.5, v: .05, at: t - ac.currentTime });
    } else {
      if (s16 === 0 || s16 === 10) tone(110, .14, { ...o, type: 'sine', v: .16, to: 45, at: t - ac.currentTime });
      if (s16 % 4 === 2) noise(.02, { ...o, f: 9000, q: 1.5, v: .03, at: t - ac.currentTime });
    }
  }
  function loop() {
    if (!ac || !song) return;
    const st = 60 / song.bpm / 4;
    while (nextT < ac.currentTime + .18) { playStep(nextT); nextT += st; step++; }
  }
  function music(m) {
    if (m === mood && timer) return;
    mood = m; clearInterval(timer); timer = 0; song = null;
    if (!m || !SND().music || document.hidden) return;
    const c = ctx(); if (!c) return;
    song = SONGS[m] || SONGS.game; step = 0; nextT = c.currentTime + .1;
    timer = setInterval(loop, 40);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInterval(timer); timer = 0; } else if (mood) { const m = mood; mood = null; music(m); } });
  return {
    play(n, ...a) { if (!SND().sfx || !lib[n]) return; try { lib[n](...a); } catch (e) {} },
    unlock() { ctx(); },
    apply() { apply(); if (SND().music) { const m = mood; mood = null; music(m); } else { clearInterval(timer); timer = 0; } },
    music, get mood() { return mood; },
  };
})();
// the browser only allows sound after the first tap or key press
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { SFX.unlock(); if (SND().music && !SFX.mood) SFX.music(currentMood()); }, { once: true }));
document.addEventListener('click', e => { if (e.target.closest('.btn,.iconbtn,.chip,.seg button,.mode,.cat,.stylecard,.diffseg button')) SFX.play('click'); });
function currentMood() {
  if (G && !G.over && !$('#game').hidden) return MUSIC_MOOD.tense.includes(G.key) ? 'tense' : MUSIC_MOOD.chill.includes(G.key) ? 'chill' : 'game';
  return 'menu';
}

/* ---------- animation helpers ---------- */
const FX = {
  center(el) { if (!el) return [innerWidth / 2, innerHeight / 2]; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
  float(el, text, cls = '') {
    if (reducedMotion()) return;
    const [x, y] = Array.isArray(el) ? el : FX.center(el);
    const f = document.createElement('div'); f.className = 'floaty ' + cls; f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px';
    document.body.append(f); setTimeout(() => f.remove(), 1200);
  },
  burst(el, { n = 10, kind = 'coin', spread = 120, to } = {}) {
    if (reducedMotion()) return;
    const [x, y] = Array.isArray(el) ? el : FX.center(el), dest = to ? (Array.isArray(to) ? to : FX.center(to)) : null;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'ptl ' + kind; document.body.append(p);
      const a = Math.random() * Math.PI * 2, r = spread * (.4 + Math.random() * .6), mx = x + Math.cos(a) * r, my = y + Math.sin(a) * r - 30;
      const frames = dest ? [{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${mx}px,${my}px) scale(1)`, opacity: 1, offset: .35 }, { transform: `translate(${dest[0]}px,${dest[1]}px) scale(.5)`, opacity: .9 }]
        : [{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 1 }, { transform: `translate(${mx}px,${my}px) scale(1) rotate(${rnd(360)}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${mx}px,${my + 60}px) scale(.6)`, opacity: 0 }];
      p.animate(frames, { duration: dest ? 700 + i * 30 : 650 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => p.remove();
    }
  },
  confetti(ms = 2400, colors) {
    if (reducedMotion()) return;
    let cv = $('#fxCanvas'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'fxCanvas'; document.body.append(cv); }
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const cs = getComputedStyle(document.documentElement), col = colors || ['--a', '--b', '--c', '--d', '--sun'].map(v => cs.getPropertyValue(v).trim() || '#ffd23f');
    const P = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: pick(col), s: Math.random() < .5 }));
    const t0 = performance.now(); cancelAnimationFrame(FX._cf);
    const step = now => {
      const t = now - t0; c.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of P) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = Math.max(0, 1 - t / ms); c.fillStyle = p.c; if (p.s) c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); else { c.beginPath(); c.arc(0, 0, p.r / 2.4, 0, 7); c.fill(); } c.restore(); }
      if (t < ms) FX._cf = requestAnimationFrame(step); else c.clearRect(0, 0, innerWidth, innerHeight);
    };
    FX._cf = requestAnimationFrame(step);
  },
  count(el, to, ms = 600, f = fmt) {
    if (!el) return; const from = +el.dataset.v || 0; el.dataset.v = to;
    if (reducedMotion() || from === to) { el.textContent = f(to); return; }
    const t0 = performance.now(); cancelAnimationFrame(el._cr);
    const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = f(from + (to - from) * e); if (k < 1) el._cr = requestAnimationFrame(step); };
    el._cr = requestAnimationFrame(step);
  },
  pop(el, scale = 1.12) { if (el && !reducedMotion()) el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); },
  shake(el) { if (el && !reducedMotion()) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(0)' }], { duration: 380 }); },
  flash(el, color = 'rgba(255,255,255,.7)') { if (!el || reducedMotion()) return; el.animate([{ boxShadow: `0 0 0 0 ${color}` }, { boxShadow: `0 0 0 14px transparent` }], { duration: 600 }); },
  // FLIP: remember positions, then animate rows to their new places after a re-render
  flipFirst(container, sel = '[data-k]') { const m = {}; if (container) for (const el of container.querySelectorAll(sel)) m[el.dataset.k] = el.getBoundingClientRect().top; return m; },
  flipPlay(container, first, sel = '[data-k]') {
    if (!container || reducedMotion()) return;
    for (const el of container.querySelectorAll(sel)) { const t = first[el.dataset.k]; if (t === undefined) continue; const d = t - el.getBoundingClientRect().top; if (Math.abs(d) > 2) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  },
  async countdown() {
    if (reducedMotion()) return;
    const el = document.createElement('div'); el.className = 'countdown'; document.body.append(el);
    for (const n of ['3', '2', '1', 'Go!']) { el.innerHTML = `<b>${n}</b>`; SFX.play('beep', n === 'Go!'); await sleep(n === 'Go!' ? 450 : 620); }
    el.remove();
  },
};

/* ---------- difficulty ---------- */
const DIFFS = {
  easy: { name: 'Easy', n: 3, far: true, time: 1.5, lv: 1, desc: 'Three answers to pick from, wrong answers that are easier to rule out, and extra time on timed questions.' },
  normal: { name: 'Normal', n: 4, time: 1, lv: 2, desc: 'Four answers. Wrong answers come from countries near the right one.' },
  hard: { name: 'Hard', n: 4, close: true, time: .7, lv: 3, desc: 'Four answers from the closest neighbours, less time, and map questions without a zoomed-in view.' },
  expert: { name: 'Expert', n: 4, close: true, time: .7, typed: true, lv: 4, desc: 'Type the answer yourself whenever there is exactly one right name. Small typos are forgiven.' },
};
const diff = () => DIFFS[S.diff] || DIFFS.normal;
// does a typed answer match? forgives small typos, accents, "the", and accepts alternate names
function typedMatch(input, answers) {
  const k = s => normB(String(s)).replace(/^the /, '').replace(/[^a-z0-9]/g, '');
  const a = k(input); if (!a) return false;
  return answers.filter(Boolean).some(ans => {
    const b = k(ans); if (!b) return false; if (a === b) return true;
    const tol = b.length <= 4 ? 0 : b.length <= 8 ? 1 : 2;
    return levenshtein(a, b) <= tol;
  });
}
function levenshtein(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}

/* ---------- settings ---------- */
function diffSegHtml(id) {
  return `<div class="diffseg" id="${id}" role="group" aria-label="Difficulty">${Object.entries(DIFFS).map(([k, d]) => `<button type="button" data-v="${k}" aria-pressed="${(S.diff || 'normal') === k}"><span class="dots">${[1, 2, 3, 4].map(i => `<i class="${i <= d.lv ? 'on' : ''}"></i>`).join('')}</span>${d.name}<small>${k === 'easy' ? '3 choices' : k === 'normal' ? '4 choices' : k === 'hard' ? 'Trickier' : 'Type answers'}</small></button>`).join('')}</div>`;
}
function wireDiffSeg(root, onChange) {
  $$('button[data-v]', root).forEach(b => b.onclick = () => { S.diff = b.dataset.v; save(); $$('button[data-v]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); onChange?.(); syncDiffUI(); });
}
function syncDiffUI() { $$('.diffseg button[data-v]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === (S.diff || 'normal'))); const d = $('#diffDesc'); if (d) d.textContent = diff().desc; }
function openSettings() {
  const snd = SND();
  const close = openModal(`<h2>Settings</h2>
   <section class="set-sec"><h3>Website style</h3><div class="stylegrid">${Object.entries(STYLES).map(([k, s]) => `<button type="button" class="stylecard" data-style="${k}" aria-pressed="${(S.style || 'atlas') === k}"><span class="sw" style="${s.sw.map((c, i) => `--s${i}:${c}`).join(';')}"><i></i><i></i><i></i><i></i></span><b>${s.name}</b><small>${s.desc}</small></button>`).join('')}</div></section>
   <section class="set-sec"><h3>Sound</h3>
    <div class="setrow"><label class="sw-tog"><input type="checkbox" id="setSfx" ${snd.sfx ? 'checked' : ''}><span></span>Sound effects</label><input type="range" id="setVol" min="0" max="100" value="${Math.round(snd.vol * 100)}" aria-label="Sound effects volume"></div>
    <div class="setrow"><label class="sw-tog"><input type="checkbox" id="setMusic" ${snd.music ? 'checked' : ''}><span></span>Music</label><input type="range" id="setMvol" min="0" max="100" value="${Math.round(snd.mvol * 100)}" aria-label="Music volume"></div>
   </section>
   <section class="set-sec"><h3>Difficulty</h3>${diffSegHtml('setDiff')}<p class="muted" id="setDiffDesc" style="margin:8px 0 0">${esc(diff().desc)}</p></section>
   <section class="set-sec"><h3>Animation</h3><div class="seg" id="setMotion"><button type="button" data-v="full" aria-pressed="${!reducedMotion()}">Full</button><button type="button" data-v="reduced" aria-pressed="${reducedMotion()}">Reduced</button></div></section>
   <div class="seg" style="margin-top:8px"><button class="btn primary" type="button" data-close>Done</button></div>`, true);
  $$('.stylecard').forEach(b => b.onclick = () => { S.style = b.dataset.style; save(); applyStyle(S.style); $$('.stylecard').forEach(x => x.setAttribute('aria-pressed', x === b)); SFX.play('pop'); if (G && !G.over) G.m.restyle?.(); });
  const upd = () => { const s = SND(); s.sfx = $('#setSfx').checked; s.music = $('#setMusic').checked; s.vol = $('#setVol').value / 100; s.mvol = $('#setMvol').value / 100; save(); SFX.apply(); renderSoundBtns(); };
  ['#setSfx', '#setMusic'].forEach(id => $(id).onchange = () => { upd(); if (id === '#setMusic' && SND().music) SFX.music(currentMood()); });
  $('#setVol').oninput = upd; $('#setVol').onchange = () => SFX.play('coin');
  $('#setMvol').oninput = upd;
  wireDiffSeg($('#setDiff'), () => { $('#setDiffDesc').textContent = diff().desc; renderSummary?.(); });
  $$('#setMotion button').forEach(b => b.onclick = () => { S.motion = b.dataset.v; save(); applyStyle(S.style); $$('#setMotion button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  return close;
}
function renderSoundBtns() {
  const on = SND().sfx || SND().music;
  $$('.sndbtn').forEach(b => { b.innerHTML = `<svg viewBox="0 0 24 24"><use href="#${on ? 'i-snd' : 'i-mute'}"/></svg>`; b.setAttribute('aria-label', on ? 'Mute sound' : 'Turn sound on'); b.title = on ? 'Mute' : 'Sound on'; });
}
function toggleSound() {
  const s = SND(), on = s.sfx || s.music;
  if (on) { s._was = { sfx: s.sfx, music: s.music }; s.sfx = false; s.music = false; }
  else { s.sfx = s._was ? s._was.sfx : true; s.music = s._was ? s._was.music : true; if (!s.sfx && !s.music) s.sfx = s.music = true; }
  save(); SFX.apply(); renderSoundBtns(); if (s.music) SFX.music(currentMood());
}
