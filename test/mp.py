"""Multiplayer end-to-end test: a host and players in separate browser contexts, talking via a local MQTT broker."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:8765/test.html'
SMART = """(acc) => {
  const G = window.__G(); if (!G) return 'nog';
  const vis = el => el && el.offsetParent !== null;
  const q = s => [...document.querySelectorAll(s)].filter(vis);
  if (!vis(document.querySelector('#game'))) return 'off';
  let b;
  if (q('.chestb').length && !document.querySelector('.chestb.picked')) { const c = q('.chestb'); c[Math.floor(Math.random() * c.length)].click(); return 'chest'; }
  if ((b = q('.targets button')[0])) { b.click(); return 'target'; }
  if ((b = q('#keepFishing')[0])) { b.click(); return 'fish'; }
  if ((b = q('#contBtn')[0])) { b.click(); return 'cont'; }
  const ans = q('#answers .ans');
  if (ans.length && !document.querySelector('#answers.locked') && !document.querySelector('#frozen') && G.q && document.querySelector('#modal').hidden) {
    const okI = G.q.opts.findIndex(o => o.ok);
    const i = Math.random() < acc ? okI : (okI + 1) % ans.length;
    ans[i].click(); return 'answer';
  }
  if ((b = q('#usePow')[0]) && !b.disabled) { b.click(); return 'power'; }
  if ((b = q('#shop .bld:not([disabled])')[0])) { b.click(); return 'buy'; }
  return 'idle';
}"""
STATE = """() => { const G = window.__G(), mp = window.__MP();
  const scr = ['setup','game','results','lobby','hostview'].find(id => !document.getElementById(id).hidden);
  return { scr, over: G ? G.over : null, key: G ? G.key : null, mp: !!(G && G.mp), final: G && G.mpFinal ? G.mpFinal.map(e => [e.name, e.v, e.s, e.done, e.left]) : null,
    me: G && G.me ? { gold: G.me.gold, pos: G.me.pos, done: G.me.done, lb: G.me.lb, score: G.score, earned: G.me.earned } : null,
    room: mp.ROOM ? { code: mp.ROOM.code, phase: mp.ROOM.phase, round: mp.ROOM.round, players: [...mp.ROOM.players.values()].map(p => [p.name, p.v, p.done, p.left]) } : null,
    client: mp.CLIENT ? { code: mp.CLIENT.code, joined: !!mp.CLIENT.joined, r: mp.CLIENT.sess ? mp.CLIENT.sess.r : 0 } : null,
    title: (document.querySelector('#resBody h2') || {}).textContent || null,
    feed: G && G.feed ? G.feed.map(f => f.msg) : [] } }"""

fails = []
def check(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond: fails.append(msg)

async def newp(br, label, url=URL):
    ctx = await br.new_context(viewport={'width': 1280, 'height': 860})
    page = await ctx.new_page()
    page.label = label; page.errs = []
    page.on('console', lambda m: page.errs.append(f'{label} console.{m.type}: {m.text}') if m.type == 'error' and 'favicon' not in m.text else None)
    page.on('pageerror', lambda e: page.errs.append(f'{label} pageerror: {e}'))
    await page.goto(url)
    await page.wait_for_selector('#loading', state='detached', timeout=20000)
    return page

async def st(p): return await p.evaluate(STATE)

async def play(pages, until, limit=90, acc=0.8):
    t0 = time.time()
    while time.time() - t0 < limit:
        for p in pages:
            try: await p.evaluate(SMART, acc)
            except Exception as e: pass
        if await until(): return time.time() - t0
        await asyncio.sleep(0.3)
    return None

async def wait_for(fn, limit=15):
    t0 = time.time()
    while time.time() - t0 < limit:
        if await fn(): return True
        await asyncio.sleep(0.25)
    return False

async def set_mode(host, mode, opts):
    await host.click(f'.mode[data-m="{mode}"]')
    for k, v in opts.items():
        await host.click(f'[data-o="{k}"][data-v="{v}"]')

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host')
        p1 = await newp(br, 'p1')
        p2 = await newp(br, 'p2')
        everyone = [host, p1, p2]

        print('== host opens a room (Classic, 10 questions)')
        await set_mode(host, 'classic', {'count': 10})
        await host.click('#hostBtn')
        await host.wait_for_selector('#hName', timeout=5000)
        await host.fill('#hName', 'Hosty'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        code = (await st(host))['room']['code']
        check(len(code) == 5, f'room code {code}')
        await host.screenshot(path='mp_lobby_host_empty.png')

        print('== two players join with the code')
        for p, nm in ((p1, 'Ana'), (p2, 'Ana')):
            await p.click('#joinBtn'); await p.fill('#jCode', code.lower()); await p.fill('#jName', nm); await p.click('#jGo')
            await p.wait_for_selector('#lobby:not([hidden])', timeout=20000)
        ok = await wait_for(lambda: host.evaluate("() => document.querySelectorAll('#lobBody .pgrid .pl').length === 3"))
        check(ok, 'host lobby lists 3 players')
        cols = await host.evaluate("() => [...window.__MP().ROOM.players.values()].map(p => p.color)")
        check(len(set(cols)) == 3, f'each player gets their own colour {cols}')
        names = await host.evaluate("() => [...document.querySelectorAll('#lobBody .pgrid .pl span')].map(s => s.textContent)")
        check(any('Ana 2' in n for n in names), f'duplicate name deduped: {names}')
        ok = await wait_for(lambda: p2.evaluate("() => document.querySelectorAll('#lobBody .pgrid .pl').length === 3"))
        check(ok, 'player lobby lists 3 players')
        await host.screenshot(path='mp_lobby_host.png'); await p1.screenshot(path='mp_lobby_player.png')
        check(await host.is_enabled('#lobStart'), 'Start enabled')

        print('== round 1: Classic')
        await host.click('#lobStart')
        ok = await wait_for(lambda: all_screens(everyone, 'game'))
        check(ok, 'everyone is in the game')
        await asyncio.sleep(1.5)
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=3)
        await p1.screenshot(path='mp_game_classic.png')
        lb = await p1.evaluate("() => document.querySelectorAll('#mpLb .row').length")
        check(lb == 3, f'classic player list shows 3 rows ({lb})')
        took = await play(everyone, lambda: all_final(everyone), limit=120)
        check(took is not None, f'classic finished for everyone ({took and round(took)}s)')
        for p in everyone:
            s = await st(p); print('   ', p.label, s['title'], s['final'])
        s1 = await st(p1); check(s1['final'] and len(s1['final']) == 3, 'final standings have 3 players')
        await host.screenshot(path='mp_res_host.png', full_page=True); await p2.screenshot(path='mp_res_player.png', full_page=True)
        hof = await host.evaluate("() => JSON.parse(localStorage.getItem('atlas-arena-v1')).hof")
        check(hof and 'classic' in hof and 'with friends' in hof['classic'][0]['d'], f'hall of fame saved: {hof and hof.get("classic")}')

        print('== back to lobby; everyone follows')
        await host.click('#mpLobby')
        ok = await wait_for(lambda: all_screens(everyone, 'lobby'), 10)
        check(ok, 'all three back in the lobby')

        print('== round 2: Gold Rush, 30 s (steals and swaps go through the host)')
        await host.click('#lobEdit')
        await set_mode(host, 'gold', {'minutes': '0.5'})
        await host.click('#rbBack')
        ok = await wait_for(lambda: p1.evaluate("() => (document.querySelector('.lob-game b') || {}).textContent === 'Gold Rush'"), 6)
        check(ok, 'players see the new game in the lobby')
        await host.click('#lobStart')
        ok = await wait_for(lambda: all_screens(everyone, 'game'))
        check(ok, 'gold game started for everyone')
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=12, acc=0.95)
        await p2.screenshot(path='mp_game_gold.png')
        took = await play(everyone, lambda: all_final(everyone), limit=60, acc=0.95)
        took = took and took + 12
        check(took is not None and 25 < took < 50, f'gold ended on the host clock ({took and round(took)}s)')
        hs = await st(host)
        room_gold = {n: v for n, v, d, l in hs['room']['players']}
        for p in everyone:
            s = await st(p)
            mine = [e for e in s['final'] if e[0] in (s['final'] and [x[0] for x in s['final']])]
            print('   ', p.label, 'my gold', s['me']['gold'], 'final', s['final'], 'feed', s['feed'][:3])
        finals = [tuple(map(tuple, (await st(p))['final'])) for p in everyone]
        check(len(set(finals)) == 1, 'all three see the same final standings')
        f = (await st(host))['final']
        for p in everyone:
            s = await st(p)
            me_name = await p.evaluate("() => { const G = window.__G(); return G.mpFinal.find(e => e.pid === G.mp.pid).name }")
            fv = [e[1] for e in f if e[0] == me_name][0]
            check(abs(fv - s['me']['gold']) < 1, f'{p.label} gold on screen {s["me"]["gold"]} matches host {fv}')
        await host.screenshot(path='mp_gold_res_host.png', full_page=True)

        print('== round 3: Racing to 10, a late joiner arrives mid-race')
        await host.click('#mpLobby')
        await wait_for(lambda: all_screens(everyone, 'lobby'), 10)
        await host.click('#lobEdit'); await set_mode(host, 'race', {'goal': 10}); await host.click('#rbBack')
        await asyncio.sleep(0.5)
        await host.click('#lobStart')
        await wait_for(lambda: all_screens(everyone, 'game'))
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=3)
        await host.screenshot(path='mp_game_race.png')
        p3 = await newp(br, 'p3', URL + '?join=' + code)
        ok = await wait_for(lambda: p3.evaluate("() => !document.getElementById('modal').hidden && document.getElementById('jCode').value"), 5)
        check(ok, 'invite link opens the join box with the code filled in')
        await p3.fill('#jName', 'Cy'); await p3.click('#jGo')
        ok = await wait_for(lambda: p3.evaluate("() => !document.getElementById('game').hidden"), 15)
        check(ok, 'late joiner dropped straight into the running race')
        everyone.append(p3)
        took = await play(everyone, lambda: all_final(everyone), limit=150, acc=0.9)
        check(took is not None, f'race finished for everyone ({took and round(took)}s)')
        for p in everyone:
            s = await st(p); print('   ', p.label, s['title'], s['final'], 'feed', s['feed'][:3])
        f = (await st(p1))['final']
        check(f and all(e[2].startswith('Finished') for e in f[:3]), 'finishers ranked with places')
        await p1.screenshot(path='mp_race_res_p1.png', full_page=True)

        print('== round 4: host watches (not playing), Fishing 30 s; p2 leaves mid-game')
        await host.click('#mpLobby')
        await wait_for(lambda: all_screens(everyone, 'lobby'), 10)
        await host.click('#lobEdit'); await set_mode(host, 'fish', {'minutes': '0.5'}); await host.click('#rbBack')
        await host.click('#lobPlay')   # untick "I'm playing too"
        await asyncio.sleep(0.6)
        await host.click('#lobStart')
        ok = await wait_for(lambda: host.evaluate("() => !document.getElementById('hostview').hidden"), 5)
        check(ok, 'host sees the big leaderboard screen')
        players = [p1, p2, p3]
        await play(players, lambda: asyncio.sleep(0, result=False), limit=8)
        await host.screenshot(path='mp_hostview.png')
        await p2.click('#quitBtn'); await p2.click('#qYes')
        ok = await wait_for(lambda: p2.evaluate("() => !document.getElementById('setup').hidden"), 5)
        check(ok, 'leaving player is back on the setup screen')
        ok = await wait_for(lambda: host.evaluate("() => [...window.__MP().ROOM.players.values()].some(p => p.name === 'Ana 2' && p.left)"), 5)
        check(ok, 'host marks the leaver as left')
        took = await play([p1, p3], lambda: all_final([p1, p3]), limit=60)
        check(took is not None, 'fishing ended for the remaining players')
        ok = await wait_for(lambda: host.evaluate("() => document.getElementById('hvTitle').textContent === 'Final results'"), 6)
        check(ok, 'host screen shows final results')
        await host.screenshot(path='mp_hostview_final.png', full_page=True)

        print('== host closes the room')
        await host.click('#hvClose')
        ok = await wait_for(lambda: all_screens([p1, p3], 'setup'), 8)
        check(ok, 'players are sent back to the setup screen')

        print('== wrong code')
        await p1.click('#joinBtn'); await p1.fill('#jCode', 'ZZZZZ'); await p1.fill('#jName', 'Ana'); await p1.click('#jGo')
        ok = await wait_for(lambda: p1.evaluate("() => /No game found/.test(document.getElementById('jMsg').textContent)"), 15)
        check(ok, 'unknown code explains itself')

        print('== leaderboard modal')
        await host.click('#boardBtn')
        await host.click('#bTabs [data-bm="classic"]')
        rows = await host.evaluate("() => document.querySelectorAll('#bList .row').length")
        check(rows >= 1, f'leaderboard lists classic scores ({rows})')
        await host.screenshot(path='mp_board.png')

        errs = sum((p.errs for p in everyone + [p2]), [])
        print('\n'.join(dict.fromkeys(errs)) or 'NO ERRORS')
        print('FAILURES:', fails or 'none')
        await br.close()

async def all_screens(pages, scr):
    for p in pages:
        if (await st(p))['scr'] != scr: return False
    return True

async def all_final(pages):
    for p in pages:
        s = await st(p)
        if s['scr'] != 'results' or not s['final']: return False
    return True

if __name__ == '__main__':
    asyncio.run(main())
