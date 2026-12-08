
/* ================= play together: rooms with a code ================= */
// Rooms talk through free public MQTT brokers over secure WebSockets. The host's browser runs the room;
// players send answers-state to the host, and the host sends standings, events and results back.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const uid = () => Math.random().toString(36).slice(2, 10);
const okPid = x => typeof x === 'string' && /^[hp][a-z0-9]{1,12}$/.test(x);
const cleanName = x => String(x ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
const cleanList = l => (Array.isArray(l) ? l : []).filter(e => e && okPid(e.pid)).slice(0, 60).map(e => ({ pid: e.pid, name: cleanName(e.name) || 'Player', color: safeColor(e.color), v: +e.v || 0, s: String(e.s ?? '').slice(0, 40), done: +e.done || 0, left: !!e.left }));
const MPFIELD = { classic: 'score', gold: 'gold', race: 'pos', fish: 'lb', castle: 'score', empire: 'earned', pindrop: 'score', drawcountry: 'score', traceborder: 'score', cashup: 'earned', lava: 'height', boss: 'dmg', platform: 'dist' };
let ROOM = null, CLIENT = null;
function loadMqtt() {
  if (window.mqtt) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/mqtt.min.js'; s.onload = () => window.mqtt ? res() : rej(new Error('lib')); s.onerror = () => rej(new Error('lib')); document.head.append(s); });
}
class Net {
  constructor(code, onMsg) { this.code = code; this.onMsg = onMsg; this.clients = []; this.seen = new Set(); }
  topic(k) { return 'atlasarena/v1/' + this.code + '/' + k; }
  open(sub, will) {
    return new Promise((resolve, reject) => {
      let fails = 0, done = false;
      const fail = () => { if (++fails === BROKERS.length && !done) { done = true; off(); reject(new Error('offline')); } };
      const blocked = new Set();
      const csp = e => { if (/^wss?:/.test(e.blockedURI || '')) { blocked.add(e.blockedURI.split('/')[2]); if (blocked.size >= BROKERS.length && !done) { done = true; off(); reject(new Error('blocked')); } } };
      const off = () => document.removeEventListener('securitypolicyviolation', csp);
      document.addEventListener('securitypolicyviolation', csp);
      for (const url of BROKERS) {
        let c;
        try { c = mqtt.connect(url, { clientId: 'aa' + uid(), connectTimeout: 7000, reconnectPeriod: 3000, keepalive: 20, clean: true, will: { topic: this.topic(will.k), payload: JSON.stringify(will.msg), qos: 1, retain: false } }); }
        catch (e) { fail(); continue; }
        let up = false;
        c.on('connect', () => {
          up = true;
          // a graceful end sends DISCONNECT, so the broker drops our "last will" instead of publishing it
          if (this.closed || (this.only && this.only !== c)) { c.end(false); return; }
          if (!this.clients.includes(c)) this.clients.push(c);
          c.subscribe(this.topic(sub), { qos: 1 });
          if (!done) { done = true; off(); resolve(); }
        });
        c.on('message', (t, buf) => {
          if (this.closed) return;
          let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
          if (!m || typeof m !== 'object') return;
          if (m.m) { if (this.seen.has(m.m)) return; this.seen.add(m.m); if (this.seen.size > 800) this.seen.delete(this.seen.values().next().value); }
          this.onMsg(m, c);
        });
        c.on('error', () => {});
        setTimeout(() => { if (!up) { c.end(true); fail(); } }, 9000);
      }
    });
  }
  send(k, msg) { msg.m = uid(); const s = JSON.stringify(msg); for (const c of this.clients) if (c.connected) c.publish(this.topic(k), s, { qos: 1 }); }
  keepOnly(c) { this.only = c; for (const x of this.clients) if (x !== c) x.end(false); this.clients = [c]; }
  close() { this.closed = true; for (const c of this.clients) c.end(false); this.clients = []; }
}
function optSummary(mode, o) {
  const parts = [];
  if (o.minutes) parts.push(o.minutes + ' min');
  if (o.count) parts.push(o.count + ' questions');
  if (o.goal) parts.push('race to ' + o.goal);
  if (o.waves !== undefined) parts.push(+o.waves ? o.waves + ' waves' : 'endless waves');
  if (o.timer && +o.timer) parts.push(o.timer + ' s per question');
  return parts.join(' · ');
}
// a game set-up received from the network: keep only known modes, options, countries and question types
function cleanCfg(c) {
  if (!c || !MPMODES.includes(c.mode)) return null;
  const o = {};
  for (const d of MODES[c.mode].opts || []) { const hit = d.choices.find(x => String(x[0]) === String(c.o && c.o[d.key])); o[d.key] = hit ? hit[0] : d.def; }
  const codes = Array.isArray(c.codes) ? c.codes.filter(x => typeof x === 'string' && D.by[x]) : [];
  const cats = Array.isArray(c.cats) ? c.cats.filter(k => typeof k === 'string' && CATS[k]) : [];
  return { mode: c.mode, o, codes, cats };
}

/* ---------- the host's room ---------- */
class Room {
  constructor() {
    this.code = Array.from({ length: 5 }, () => ALPH[rnd(ALPH.length)]).join('');
    this.pid = 'h' + uid(); this.players = new Map(); this.phase = 'lobby'; this.hostPlays = true;
    this.order = 0; this.round = 0; this.roster = []; this.banned = new Set();
    this.net = new Net(this.code, m => this.onMsg(m));
  }
  async open() {
    await this.net.open('p', { k: 'h', msg: { t: 'gone' } });
    this.add(this.pid, S.name, S.color, true);
    this.timer = setInterval(() => this.beat(), 1000);
  }
  add(pid, name, color, host) {
    const base = cleanName(name) || 'Player';
    const taken = new Set([...this.players.values()].filter(p => p.pid !== pid && !p.left).map(p => p.name.toLowerCase()));
    let nm = base, n = 2; while (taken.has(nm.toLowerCase())) nm = base.slice(0, 13) + ' ' + n++;
    const p = this.players.get(pid) || { pid, v: 0, s: '', done: 0 };
    const used = new Set([...this.players.values()].filter(x => x.pid !== pid && !x.left).map(x => x.color));
    let col = COLORS.includes(color) ? color : pick(COLORS);
    if (used.has(col)) col = COLORS.find(c => !used.has(c)) || col;
    Object.assign(p, { name: nm, color: col, host: !!host, last: Date.now(), left: false, bye: false });
    this.players.set(pid, p); return p;
  }
  live() { return [...this.players.values()].filter(p => !p.left && (this.hostPlays || !p.host)); }
  summary() { return { mode: S.mode, cats: S.cats, n: SEL.size, len: optSummary(S.mode, modeOpts(S.mode)), host: S.name }; }
  lobbyMsg() { return { t: 'lobby', code: this.code, phase: this.phase, sum: this.summary(), players: this.live().map(({ pid, name, color, host }) => ({ pid, name, color, host })) }; }
  lobbyChanged() { this.lastLobby = Date.now(); this.net.send('h', this.lobbyMsg()); renderLobby(); }
  reply(to, msg) { this.net.send('h', Object.assign(msg, { to })); }
  onMsg(m) {
    if (!okPid(m.pid) || m.pid === this.pid) return;
    const p = this.players.get(m.pid);
    if (m.t === 'join') return this.join(m, p);
    if (!p) { if (m.t === 'hi') this.reply(m.pid, { t: this.banned.has(m.pid) ? 'kick' : 'who' }); return; }
    if (m.t === 'leave') return this.drop(p, true);
    if (m.t === 'lost') return this.drop(p, false);
    p.last = Date.now();
    if (p.left) { if (p.bye) return; p.left = false; this.dirty = true; this.note(`${p.name} is back`); this.lobbyChanged(); }
    if (m.t === 'hi') { if (this.phase === 'game' && m.r !== this.round && Date.now() - (p.synced || 0) > 4000) { p.synced = Date.now(); this.reply(p.pid, this.startMsg()); } }
    else if (m.t === 'state' && m.r === this.round) this.state(p, m.v, m.s, m.done);
    else if (m.t === 'act' && m.r === this.round) this.act(p, m.a);
  }
  note(msg, kind) { if (this.phase !== 'game' || !this.hostPlays) toast(msg, kind); }
  join(m, p) {
    if (this.banned.has(m.pid)) return this.reply(m.pid, { t: 'kick' });
    if (!p && this.live().length >= 40) return this.reply(m.pid, { t: 'reject', why: 'That game is full.' });
    const np = this.add(m.pid, m.name, m.color);
    this.reply(np.pid, { t: 'welcome', name: np.name });
    if (!p) this.note(`${np.name} joined`, 'good');
    this.dirty = true; this.lobbyChanged();
    if (this.phase === 'game') {   // joining mid-round: drop straight into the current game
      if (!this.roster.some(x => x.pid === np.pid)) this.roster.push({ pid: np.pid, name: np.name, color: np.color });
      np.synced = Date.now(); this.reply(np.pid, this.startMsg());
    }
  }
  drop(p, bye) {
    if (p.left) { if (bye) p.bye = true; return; }
    p.left = true; p.bye = bye; this.dirty = true;
    if (this.phase === 'lobby' && bye) this.players.delete(p.pid);
    this.note(`${p.name} ${bye ? 'left' : 'lost connection'}`);
    this.lobbyChanged(); this.checkAllDone();
  }
  kick(pid) { this.banned.add(pid); this.reply(pid, { t: 'kick' }); this.players.delete(pid); this.lobbyChanged(); }
  beat() {
    const now = Date.now();
    for (const [pid, p] of this.players) {
      if (p.host) continue;
      if (!p.left && now - p.last > 15000) this.drop(p, false);
      else if (p.left && this.phase === 'lobby' && now - p.last > 60000) { this.players.delete(pid); this.lobbyChanged(); }
    }
    if (this.phase === 'lobby' && now - (this.lastLobby || 0) > 3000) this.lobbyChanged();
    if (this.phase === 'game') {
      if (this.dirty || now - (this.lastSt || 0) > 2500) this.push();
      if (this.dur && now - this.t0 > this.dur + 2500) this.end();
    }
    if (this.phase === 'over' && now - (this.lastEnd || 0) > 3000) this.sendEnd();
  }
  state(p, v, s, done) {
    if (this.phase !== 'game') return;
    if (this.cfg.mode !== 'gold') { p.v = clamp(+v || 0, -1e9, 1e9); p.s = String(s ?? '').slice(0, 40); }
    if (done && !p.done) p.done = ++this.order;
    if (this.cfg.mode === 'race' && p.done) p.s = 'Finished ' + ord(p.done);
    this.soon(); this.checkAllDone();
  }
  soon() { this.dirty = true; if (!this.pushT) this.pushT = setTimeout(() => { this.pushT = 0; if (this.phase === 'game') this.push(); }, 200); }
  rank(list) { const race = this.cfg && this.cfg.mode === 'race'; return list.sort((a, b) => race ? (a.done || 1e9) - (b.done || 1e9) || b.v - a.v : b.v - a.v); }
  standings() { return this.rank([...this.players.values()].filter(p => this.hostPlays || !p.host).map(({ pid, name, color, v, s, done, left }) => ({ pid, name, color, v, s, done, left }))); }
  push() {
    this.dirty = false; this.lastSt = Date.now();
    const list = this.standings(), left = this.dur ? Math.max(0, this.dur - (Date.now() - this.t0)) : 0;
    this.net.send('h', { t: 'standings', r: this.round, list, left });
    if (this.hostPlays) mpStandings(list); else renderHostView(list, false, left);
  }
  checkAllDone() {
    if (this.phase !== 'game' || this.endT) return;
    const l = this.live();
    if (l.length && l.every(p => p.done)) this.endT = setTimeout(() => { this.endT = 0; this.end(); }, 1500);
  }
  event(to, ev) { if (to === this.pid) { if (this.hostPlays) mpEvent(ev); } else this.reply(to, { t: 'event', r: this.round, ev }); }
  feed(msg, except = []) { this.net.send('h', { t: 'feed', r: this.round, msg, except }); if (!this.hostPlays) hostFeed(msg); else if (!except.includes(this.pid)) mpFeed(msg); }
  act(p, a) {
    if (!p || this.phase !== 'game' || !a || typeof a !== 'object') return;
    if (a.op === 'gold' && this.cfg.mode === 'gold') {
      const o = a.o || {}, t = okPid(a.target) ? this.players.get(a.target) : null, val = x => clamp(Math.round(+x || 0), 0, 5000);
      if (['gain', 'big', 'bonus'].includes(o.t)) p.v += val(o.v);
      else if (o.t === 'double') p.v *= 2; else if (o.t === 'triple') p.v *= 3;
      else if (o.t === 'lose25') p.v = Math.round(p.v * .75); else if (o.t === 'lose50') p.v = Math.round(p.v * .5);
      else if (o.t === 'steal' && t && t !== p) {
        const amt = Math.round(t.v * clamp(+o.p || 0, 0, .25)); t.v -= amt; p.v += amt;
        this.event(t.pid, { msg: `${p.name} stole ${fmt(amt)} gold from you!`, bad: true });
        this.event(p.pid, { msg: `You stole ${fmt(amt)} gold from ${t.name}` });
        this.feed(`${p.name} stole ${fmt(amt)} gold from ${t.name}`, [p.pid, t.pid]);
      } else if (o.t === 'swap' && t && t !== p) {
        [p.v, t.v] = [t.v, p.v];
        this.event(t.pid, { msg: `${p.name} swapped gold with you!`, bad: true });
        this.event(p.pid, { msg: `You swapped gold with ${t.name}` });
        this.feed(`${p.name} swapped gold with ${t.name}`, [p.pid, t.pid]);
      } else if (o.t === 'triple' || o.t === 'double') this.feed(`${p.name} got ${o.t} gold`, [p.pid]);
      for (const x of [p, t]) if (x) { x.v = clamp(x.v, 0, 1e9); x.s = fmt(x.v) + ' gold'; }
      this.push();
    } else if (a.op === 'race' && this.cfg.mode === 'race') {
      const t = okPid(a.target) && this.players.get(a.target); if (!t || t === p || t.left || !['freeze', 'oil'].includes(a.pw)) return;
      this.event(t.pid, { kind: 'race', pw: a.pw, from: p.name });
      this.feed(`${p.name} hit ${t.name} with ${a.pw === 'freeze' ? 'a freeze' : 'an oil slick'}`, [p.pid, t.pid]);
    }
  }
  startMsg() { return { t: 'start', r: this.round, cfg: this.cfg, roster: this.roster, left: this.dur ? Math.max(0, this.dur - (Date.now() - this.t0)) : 0 }; }
  start() {
    this.cfg = { mode: S.mode, o: modeOpts(S.mode), codes: [...SEL], cats: [...S.cats] };
    this.phase = 'game'; this.order = 0; this.t0 = Date.now(); this.round++;
    clearTimeout(this.endT); this.endT = 0;
    this.dur = this.cfg.o.minutes ? +this.cfg.o.minutes * 60000 : 0;
    for (const [pid, p] of this.players) { if (p.left) this.players.delete(pid); else Object.assign(p, { v: 0, s: '', done: 0 }); }
    this.roster = this.live().map(({ pid, name, color }) => ({ pid, name, color }));
    this.net.send('h', this.startMsg());
    if (this.hostPlays) startGame({ mode: this.cfg.mode, o: this.cfg.o, items: itemsFor(this.cfg.codes, this.cfg.cats), mp: this.session() });
    else { show('hostview'); $('#hvFeed').innerHTML = ''; renderHostView(this.standings(), false, this.dur); }
    this.push();
  }
  end() {
    if (this.phase !== 'game') return;
    this.phase = 'over'; clearTimeout(this.endT); this.endT = 0; clearTimeout(this.pushT); this.pushT = 0;
    this.final = this.standings();
    this.sendEnd();
    if (this.hostPlays) mpEnd(this.final); else renderHostView(this.final, true, 0);
  }
  sendEnd() { this.lastEnd = Date.now(); this.net.send('h', { t: 'end', r: this.round, list: this.final }); }
  toLobby() {
    this.phase = 'lobby';
    for (const [pid, p] of this.players) if (p.left) this.players.delete(pid);
    show('lobby'); this.lobbyChanged();
  }
  close() {
    clearInterval(this.timer); clearTimeout(this.pushT); clearTimeout(this.endT);
    this.net.send('h', { t: 'closed' });
    const n = this.net; setTimeout(() => n.close(), 500);
    if (G && G.mp && G.mp.host) stopGame();
    ROOM = null; renderRoomBar();
  }
  session() {
    const r = this.round, me = () => this.players.get(this.pid);
    return { pid: this.pid, host: true, code: this.code, r, roster: this.roster, act: a => this.act(me(), a), report: (v, s, done) => { if (this.round === r && me()) this.state(me(), v, s, done); } };
  }
}

/* ---------- a player who joined with a code ---------- */
class Client {
  constructor(code, name, color) { this.code = code; this.pid = 'p' + uid(); this.name = name; this.color = color; this.net = new Net(code, (m, c) => this.onMsg(m, c)); this.last = Date.now(); }
  async join() {
    await this.net.open('h', { k: 'p', msg: { t: 'lost', pid: this.pid } });
    await new Promise((res, rej) => {
      this.onWelcome = res; this.onReject = rej; let tries = 0;
      const send = () => { if (this.joined || this.gone) return; if (++tries > 7) return rej(new Error('nogame')); this.sendJoin(); setTimeout(send, 1400); };
      send();
    });
    this.last = Date.now();
    this.hb = setInterval(() => this.beat(), 4000);
  }
  sendJoin() { this.net.send('p', { t: 'join', pid: this.pid, name: this.name, color: this.color }); }
  beat() {
    if (this.gone) return;
    this.net.send('p', { t: 'hi', pid: this.pid, r: this.sess ? this.sess.r : 0 });
    const quiet = Date.now() - this.last;
    if (this.hostGone && quiet > 9000) { toast('The host left, so the game is over.', 'badt'); this.leave(true); }
    else if (quiet > 45000) { toast('Lost connection to the host.', 'badt'); this.leave(true); }
    else if (quiet > 12000 && !this.warned) { this.warned = true; toast('Lost touch with the host… trying to reconnect.', 'badt'); }
  }
  inRound(m) { return this.sess && G && G.mp === this.sess && m.r === this.sess.r; }
  onMsg(m, c) {
    if (this.gone || (m.to && m.to !== this.pid)) return;
    if (m.t === 'gone') { this.hostGone = true; return; }
    this.last = Date.now(); this.hostGone = false;
    if (this.warned) { this.warned = false; toast('Back in touch with the host.', 'good'); }
    if (!this.joined) {
      if (m.t === 'welcome') { this.joined = true; this.name = cleanName(m.name) || this.name; this.net.keepOnly(c); this.onWelcome?.(); }
      else if (m.t === 'reject' || m.t === 'kick' || m.t === 'closed') this.onReject?.(new Error(m.t === 'reject' ? String(m.why || 'Could not join that game.').slice(0, 120) : 'That game is closed.'));
      else if (m.t === 'lobby') this.lobby = m;
      return;
    }
    switch (m.t) {
      case 'who': this.sendJoin(); break;
      case 'lobby': this.onLobby(m); break;
      case 'start': this.onStart(m); break;
      case 'standings': if (this.inRound(m)) mpStandings(cleanList(m.list)); break;
      case 'event': if (this.inRound(m)) mpEvent(m.ev); break;
      case 'feed': if (this.inRound(m) && !(Array.isArray(m.except) && m.except.includes(this.pid))) mpFeed(m.msg); break;
      case 'end': if (this.inRound(m)) { const list = cleanList(m.list), k = JSON.stringify(list); if (k !== this.endKey) { this.endKey = k; mpEnd(list); } } break;
      case 'kick': toast('The host removed you from the game.', 'badt'); this.leave(true); break;
      case 'closed': toast('The host closed the game.', 'badt'); this.leave(true); break;
    }
  }
  onLobby(m) {
    this.lobby = m;
    if (Array.isArray(m.players) && !m.players.some(p => p && p.pid === this.pid)) this.sendJoin();   // the host lost track of us
    if (m.phase === 'lobby' && $('#lobby').hidden) { if (G && G.mp === this.sess) stopGame(); $('#modal').hidden = true; show('lobby'); }
    renderLobby();
  }
  onStart(m) {
    if (this.inRound(m)) return;   // already playing this round
    const cfg = cleanCfg(m.cfg); if (!cfg) return;
    const r = m.r, roster = cleanList(m.roster);
    this.endKey = '';
    this.sess = { pid: this.pid, host: false, code: this.code, r, roster,
      act: a => this.net.send('p', { t: 'act', pid: this.pid, r, a }),
      report: (v, s, done) => this.net.send('p', { t: 'state', pid: this.pid, r, v, s, done }) };
    $('#modal').hidden = true;
    startGame({ mode: cfg.mode, o: cfg.o, items: itemsFor(cfg.codes, cfg.cats), mp: this.sess, timeLeft: +m.left || 0 });
  }
  leave(silent) {
    if (this.gone) return;
    this.gone = true; clearInterval(this.hb);
    if (!silent) this.net.send('p', { t: 'leave', pid: this.pid });
    const n = this.net; setTimeout(() => n.close(), 500);
    CLIENT = null;
    if (G && G.mp && G.mp === this.sess) stopGame();
    show('setup'); renderRoomBar();
  }
}

/* ---------- game hooks ---------- */
function mpRemotes(roster, me) { return roster.filter(r => r.pid !== me).map(r => ({ id: r.pid, pid: r.pid, name: r.name, color: r.color, remote: true })); }
function mpReport(force) {
  if (!G || !G.mp || !G.m.mpv) return;
  const r = G.m.mpv(G), key = r.v + '|' + r.s + '|' + !!G.over + '|' + !!r.done;
  if (!force && key === G.mpKey && G.clock - (G.mpAt || 0) < 3000) return;
  G.mpKey = key; G.mpAt = G.clock;
  G.mp.report(r.v, r.s, !!G.over || !!r.done);
}
function mpStandings(list) {
  if (!G || !G.mp) return;
  G.mpList = list;
  const field = MPFIELD[G.key];
  for (const e of list) {
    if (e.pid === G.mp.pid) { if (G.key === 'gold') G.me.gold = e.v; if (G.key === 'race' && e.done) G.me.done = e.done; continue; }
    let p = G.players.find(x => x.pid === e.pid);
    if (!p) { p = { id: e.pid, pid: e.pid, remote: true, gold: 0, pos: 0, lb: 0, earned: 0, cash: 0, score: 0, own: {}, run: 0, lure: 1 }; G.players.push(p); }
    Object.assign(p, { name: e.name, color: e.color, left: e.left }); p[field] = e.v;
    if (G.key === 'race') p.done = e.done || 0;
  }
  if (!G.over) G.m.draw?.(); else renderMpLive();
}
function mpEvent(ev) {
  if (!G || !G.mp || G.over || !ev || typeof ev !== 'object') return;
  if (ev.kind === 'race') { if (ev.pw === 'freeze' || ev.pw === 'oil') G.m.mpHit?.({ pw: ev.pw, from: cleanName(ev.from) || 'Someone' }); }
  else if (ev.msg) pushFeed(String(ev.msg).slice(0, 120), !!ev.bad);
}
function mpFeed(msg) { if (G && G.mp && !G.over && msg) pushFeed(String(msg).slice(0, 120)); }
function mpEnd(list) {
  if (!G || !G.mp) return;
  G.mpFinal = list; G.mpList = list;
  if (!G.over) finish(G.end ? 'time' : 'host'); else renderResults(G.lastR);
}
function mpPlace(list = G.mpList) { if (!list) return 0; return list.findIndex(e => e.pid === G.mp.pid) + 1; }
function renderMpLive() {
  const el = $('#mpLive'); if (!el || !G || !G.mpList) return;
  el.innerHTML = `<div class="lb">${G.mpList.map((e, i) => `<div class="row ${e.pid === G.mp.pid ? 'me' : ''}" style="${e.left ? 'opacity:.5' : ''}"><span class="rk">${i + 1}</span>${pinSvg(e.color)}<span class="nm">${esc(e.name)}${e.left ? ' (left)' : ''}</span><span class="v">${esc(e.s || '0')}${e.done && !G.mpFinal && G.key !== 'gold' && G.key !== 'race' ? ' ✓' : ''}</span></div>`).join('')}</div>`;
}
function hostFeed(msg) { const f = $('#hvFeed'); if (f) { f.insertAdjacentHTML('afterbegin', `<div>${esc(msg)}</div>`); while (f.children.length > 6) f.lastChild.remove(); } }
