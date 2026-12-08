
/* ---------- lobby, host screen, joining ---------- */
const MPMODES = ['classic', 'gold', 'race', 'fish', 'castle', 'empire', 'pindrop', 'drawcountry', 'traceborder', 'cashup', 'lava', 'boss', 'platform'];
const siteLink = code => location.href.split('#')[0].split('?')[0] + '?join=' + code;
const netError = e => e && e.message === 'lib' ? 'Could not load the multiplayer code. Check your connection and try again.' : e && e.message === 'blocked' ? 'Playing together is switched off in this preview. Open the Atlas Arena website to host or join games.' : 'Could not reach the game servers. Check your internet connection, or try a different network (some school networks block them).';
async function copyText(txt, btn) {
  try { await navigator.clipboard.writeText(txt); const o = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = o, 1400); }
  catch (e) { toast('Copy this link: ' + txt); }
}
function askName() {
  return new Promise(res => {
    const close = openModal(`<h2>What should players call you?</h2><p class="muted" style="margin:0 0 14px">Everyone in the game sees this name.</p>
     <div class="jform"><label>Your name<input id="hName" maxlength="16" placeholder="Pick a name"></label><p class="jmsg" id="hMsg" aria-live="polite"></p>
     <div class="seg"><button class="btn primary" type="button" id="hGo">Continue</button><button class="btn" type="button" id="hNo">Cancel</button></div></div>`, false);
    const inp = $('#hName'); inp.focus();
    const go = () => { const v = cleanName(inp.value); if (!v || v.toLowerCase() === 'you') { $('#hMsg').textContent = 'Type a name first.'; inp.focus(); return; } S.name = v; save(); renderMe(); renderOpts(); close(); res(true); };
    $('#hGo').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    $('#hNo').onclick = () => { close(); res(false); };
  });
}
async function hostGame() {
  if (!MPMODES.includes(S.mode)) { toast(`${MODES[S.mode].name} is solo only. Pick another game mode to play with friends.`, 'badt'); return; }
  if (ROOM) { show('lobby'); renderLobby(); return; }
  if (CLIENT) { toast('You are already in someone else’s game.'); return; }
  if ((!S.name || S.name === 'You') && !(await askName())) return;
  const btn = $('#hostBtn'); btn.disabled = true; btn.textContent = 'Opening…';
  try { await loadMqtt(); const r = new Room(); await r.open(); ROOM = r; show('lobby'); renderLobby(); }
  catch (e) { toast(netError(e), 'badt'); }
  finally { btn.textContent = 'Play with friends'; renderSummary(); }
}
function openJoin(code = '') {
  if (ROOM) { toast('Close your own room before joining another game.'); return; }
  if (CLIENT) { show('lobby'); renderLobby(); return; }
  const close = openModal(`<h2>Join a game</h2><p class="muted" style="margin:0 0 14px">Type the code shown on the host’s screen.</p>
   <div class="jform"><label>Game code<input id="jCode" class="codein" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(code)}"></label>
   <label>Your name<input id="jName" maxlength="16" value="${esc(S.name === 'You' ? '' : S.name)}" placeholder="Pick a name"></label>
   <div class="colors">${COLORS.map(c => `<button type="button" data-jc="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === S.color}"></button>`).join('')}</div>
   <p class="jmsg" id="jMsg" aria-live="polite"></p>
   <div class="seg"><button class="btn primary" type="button" id="jGo">Join</button><button class="btn" type="button" data-close>Cancel</button></div></div>`, false);
  let col = S.color, busy = false;
  $$('[data-jc]').forEach(b => b.onclick = () => { col = b.dataset.jc; $$('[data-jc]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const ci = $('#jCode');
  ci.oninput = () => { ci.value = ci.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  (code ? $('#jName') : ci).focus();
  const go = async () => {
    if (busy) return;
    const c = ci.value.trim().toUpperCase(), name = cleanName($('#jName').value);
    if (c.length !== 5) { $('#jMsg').textContent = 'Codes are 5 letters and numbers.'; ci.focus(); return; }
    if (!name || name.toLowerCase() === 'you') { $('#jMsg').textContent = 'Type your name so the others know who you are.'; $('#jName').focus(); return; }
    busy = true; $('#jGo').disabled = true; $('#jMsg').textContent = 'Connecting…';
    let cl = null;
    try {
      await loadMqtt();
      cl = CLIENT = new Client(c, name, col);
      await cl.join();
      S.name = name; S.color = col; save(); renderMe(); renderOpts();
      if (CLIENT !== cl) return;
      close(); show('lobby'); renderLobby();
    } catch (e) {
      if (cl) { cl.gone = true; cl.net.close(); if (CLIENT === cl) CLIENT = null; }
      busy = false; $('#jGo').disabled = false;
      $('#jMsg').textContent = e.message === 'nogame' ? `No game found with code ${c}. Check the code, and that the host still has the game open.` : ['offline', 'lib', 'blocked'].includes(e.message) ? netError(e) : e.message;
    }
  };
  $('#jGo').onclick = go;
  ci.onkeydown = $('#jName').onkeydown = e => { if (e.key === 'Enter') go(); };
}
function renderRoomBar() {
  const b = $('#roomBar'); if (!b) return;
  if (!ROOM) { b.hidden = true; return; }
  const n = ROOM.live().filter(p => !p.host).length;
  const html = `<span>Hosting game <b>${ROOM.code}</b> · ${n} player${n === 1 ? '' : 's'} joined · changes here update the room</span><button class="btn small primary" type="button" id="rbBack">Back to lobby</button>`;
  b.hidden = false;
  if (b.innerHTML !== html) { b.innerHTML = html; $('#rbBack').onclick = () => { show('lobby'); renderLobby(); }; }
}
let lobbyHtml = '', lobbySeen = new Set(), lobbyCode = '';
function renderLobby() {
  renderRoomBar();
  if (!ROOM && !CLIENT) return;
  const host = !!ROOM, code = host ? ROOM.code : CLIENT.code;
  const lob = (host ? ROOM.lobbyMsg() : CLIENT.lobby) || {};
  const sum = lob.sum && typeof lob.sum === 'object' ? lob.sum : null, m = sum && MODES[sum.mode];
  const players = (Array.isArray(lob.players) ? lob.players : []).filter(p => p && okPid(p.pid)).slice(0, 60);
  const meId = host ? ROOM.pid : CLIENT.pid, others = players.filter(p => !p.host).length;
  if (code !== lobbyCode) { lobbyCode = code; lobbySeen = new Set(); }
  const cats = sum && Array.isArray(sum.cats) ? sum.cats.filter(k => CATS[k]).map(k => CATS[k].name).join(', ') : '';
  const solo = host && !MPMODES.includes(S.mode);
  const game = m ? `<div class="lob-game"><svg><use href="#${m.icon}"/></svg><div><b>${esc(m.name)}</b><span>${esc(cats)} · ${esc(String(+sum.n || 0))} countries${sum.len ? ' · ' + esc(sum.len) : ''}</span></div>${host ? '<button class="btn small" type="button" id="lobEdit">Change game</button>' : ''}</div>${solo ? `<p class="jmsg" style="margin-top:8px">${esc(m.name)} is solo only. Change the game to start.</p>` : ''}` : '<p class="muted">Waiting for the host’s game details…</p>';
  const wait = lob.phase === 'over' ? 'A round just finished. You’ll play in the next one.' : lob.phase === 'game' ? 'A round is under way. You’ll join in a moment…' : `Waiting for <b>${esc(cleanName(sum && sum.host) || 'the host')}</b> to start the game. Keep this page open.`;
  const html = `
   <section class="lob-hero panel">
    <div class="lob-code"><span>Game code</span><div class="code" aria-label="Game code ${code.split('').join(' ')}">${code}</div><button class="btn small" type="button" id="lobCopy">Copy invite link</button></div>
    <div class="lob-how"><h2>${host ? 'Get your friends in!' : 'You’re in!'}</h2>${host ? `<ol><li>Friends open Atlas Arena on their phone or computer.</li><li>They tap <b>Join a game</b>.</li><li>They type <b>${code}</b> and pick a name.</li></ol>` : `<p>${wait}</p>`}${game}</div>
   </section>
   <section class="lob-players panel"><h3>Players <span class="muted">${players.length}</span></h3><div class="pgrid">${players.map(p => `<div class="pl ${p.pid === meId ? 'me' : ''} ${lobbySeen.has(p.pid) ? '' : 'new'}">${pinSvg(p.color)}<span>${esc(cleanName(p.name))}</span>${p.host || p.pid === meId ? `<em>${[p.host && 'host', p.pid === meId && 'you'].filter(Boolean).join(' · ')}</em>` : ''}${host && !p.host ? `<button type="button" class="kick" data-kick="${esc(p.pid)}" aria-label="Remove ${esc(cleanName(p.name))}">×</button>` : ''}</div>`).join('') || '<p class="muted">Nobody yet.</p>'}</div></section>
   <div class="lob-actions">${host ? `<label class="tog"><input type="checkbox" id="lobPlay" ${ROOM.hostPlays ? 'checked' : ''}> I’m playing too</label><button class="btn" type="button" id="lobClose">Close room</button><button class="btn primary" type="button" id="lobStart" ${others >= 1 && !solo ? '' : 'disabled'}>Start game</button>` : '<button class="btn" type="button" id="lobLeave">Leave game</button>'}</div>
   ${host && !others ? '<p class="lob-wait">The Start button lights up when someone joins.</p>' : ''}`;
  if (html === lobbyHtml && $('#lobBody').childElementCount) return;
  lobbyHtml = html; $('#lobBody').innerHTML = html;
  players.forEach(p => lobbySeen.add(p.pid));
  $('#lobCopy').onclick = e => copyText(siteLink(code), e.currentTarget);
  if (host) {
    $('#lobEdit') && ($('#lobEdit').onclick = () => { show('setup'); renderRoomBar(); });
    $('#lobPlay').onchange = e => { ROOM.hostPlays = e.target.checked; ROOM.lobbyChanged(); };
    $('#lobClose').onclick = () => { ROOM.close(); show('setup'); };
    $('#lobStart').onclick = () => {
      if (!MPMODES.includes(S.mode)) { toast(`${MODES[S.mode].name} is solo only. Change the game first.`, 'badt'); return; }
      if (!itemsFor([...SEL], S.cats).length) { toast('Pick countries and question types first.', 'badt'); return; }
      ROOM.start();
    };
    $$('[data-kick]').forEach(b => b.onclick = () => ROOM.kick(b.dataset.kick));
  } else $('#lobLeave').onclick = () => CLIENT && CLIENT.leave();
}
function renderHostView(list, final, leftMs) {
  if (!ROOM || ROOM.hostPlays || !ROOM.cfg) return;
  const m = MODES[ROOM.cfg.mode];
  $('#hvIcon').innerHTML = `<use href="#${m.icon}"/>`; $('#hvMode').textContent = m.name; $('#hvCode').textContent = 'Code ' + ROOM.code;
  if (leftMs !== undefined) ROOM.hvEnd = ROOM.dur ? Date.now() + leftMs : 0;
  $('#hvTitle').textContent = final ? 'Final results' : 'Live leaderboard';
  const top = list.slice(0, 3), order = [top[1], top[0], top[2]];
  $('#hvPodium').innerHTML = final ? `<div class="podium">${order.map((p, i) => p ? `<div class="pl p${[2, 1, 3][i]}">${pinSvg(p.color)}<span class="nm">${esc(p.name)}</span><div class="blk">${[2, 1, 3][i]}</div></div>` : '<div></div>').join('')}</div>` : '';
  $('#hvList').innerHTML = `<div class="lb big">${list.map((e, i) => `<div class="row" style="${e.left ? 'opacity:.5' : ''}"><span class="rk">${i + 1}</span>${pinSvg(e.color)}<span class="nm">${esc(e.name)}${e.left ? ' (left)' : ''}</span><span class="v">${esc(e.s || '0')}${e.done && !final && ROOM.cfg.mode !== 'gold' && ROOM.cfg.mode !== 'race' ? ' ✓' : ''}</span></div>`).join('') || '<p class="muted">No players.</p>'}</div>`;
  $('#hvActions').innerHTML = final ? '<button class="btn primary" type="button" id="hvLobby">Back to lobby</button><button class="btn" type="button" id="hvClose">Close room</button>' : '';
  $('#hvEnd').hidden = final;
  if (final) { $('#hvLobby').onclick = () => ROOM.toLobby(); $('#hvClose').onclick = () => { ROOM.close(); show('setup'); }; }
  hvTick();
}
function hvTick() {
  const t = $('#hvTimer'); if (!ROOM || !t) return;
  if (!ROOM.hvEnd || ROOM.phase !== 'game') { t.hidden = true; return; }
  const s = Math.max(0, Math.ceil((ROOM.hvEnd - Date.now()) / 1000)); t.hidden = false;
  t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
setInterval(hvTick, 1000);
$('#hvEnd').onclick = () => { const close = openModal('<h2>End the game for everyone?</h2><div class="seg" style="margin-top:14px"><button class="btn primary" type="button" id="hvYes">End game</button><button class="btn" type="button" data-close>Keep playing</button></div>', false); $('#hvYes').onclick = () => { close(); ROOM && ROOM.end(); }; };

/* ---------- leaderboards ---------- */
const WORLD = { url: '', key: '' }; // a Supabase project URL and public anon key turn on worldwide scores
function hofAdd(key, h) {
  if (!h) return 0;
  S.hof ||= {}; const list = S.hof[key] ||= [];
  const e = { n: S.name, t: h.t, v: h.v, d: h.d || '', at: Date.now() };
  list.push(e); list.sort((a, b) => b.v - a.v); list.splice(10); save();
  return list.indexOf(e) + 1;
}
function worldSubmit(mode, h) {
  if (!WORLD.url || !h) return;
  fetch(`${WORLD.url}/rest/v1/scores`, { method: 'POST', headers: { apikey: WORLD.key, Authorization: 'Bearer ' + WORLD.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ name: S.name.slice(0, 16), mode, v: h.v, t: String(h.t).slice(0, 40), detail: String(h.d || '').slice(0, 60) }) }).catch(() => {});
}
async function worldTop(mode) {
  const r = await fetch(`${WORLD.url}/rest/v1/scores?select=name,t,detail,created_at&mode=eq.${encodeURIComponent(mode)}&order=v.desc&limit=20`, { headers: { apikey: WORLD.key, Authorization: 'Bearer ' + WORLD.key } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.json()).map(x => ({ n: x.name, t: x.t, d: x.detail, at: Date.parse(x.created_at) }));
}
function openBoard(mode) {
  mode = MODES[mode] ? mode : S.mode;
  let scope = WORLD.url ? 'world' : 'local';
  openModal(`<div class="board"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h2>Leaderboard</h2><button class="btn small" type="button" data-close>Close</button></div>
   ${WORLD.url ? '<div class="seg" id="bScope" style="margin:6px 0 4px"><button type="button" data-sc="world">Worldwide</button><button type="button" data-sc="local">This device</button></div>' : '<p class="muted" style="margin:2px 0 8px">Top 10 scores on this device for each game mode.</p>'}
   <div class="maptabs" id="bTabs" style="margin:8px 0 12px">${Object.entries(MODES).map(([k, m]) => `<button type="button" class="chip" data-bm="${k}">${m.name}</button>`).join('')}</div><div id="bList"></div></div>`);
  const draw = async () => {
    $$('#bTabs [data-bm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.bm === mode));
    $$('#bScope [data-sc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sc === scope));
    const el = $('#bList');
    let rows;
    if (scope === 'world') { el.innerHTML = '<p class="muted">Loading worldwide scores…</p>'; try { rows = await worldTop(mode); } catch (e) { el.innerHTML = '<p class="muted">Couldn’t load worldwide scores right now.</p>'; return; } }
    else rows = (S.hof && S.hof[mode]) || [];
    const day = t => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    el.innerHTML = rows.length ? `<div class="lb">${rows.map((e, i) => `<div class="row brow"><span class="rk">${i + 1}</span><span class="nm">${esc(e.n)}<small>${esc(e.d || '')}</small></span><span class="v">${esc(e.t)}<small>${day(e.at)}</small></span></div>`).join('')}</div>` : `<p class="muted">No ${esc(MODES[mode].name)} scores yet. Finish a game to get on the board.</p>`;
  };
  $('#bTabs').onclick = e => { const b = e.target.closest('[data-bm]'); if (b) { mode = b.dataset.bm; draw(); } };
  const sc = $('#bScope'); if (sc) sc.onclick = e => { const b = e.target.closest('[data-sc]'); if (b) { scope = b.dataset.sc; draw(); } };
  draw();
}
