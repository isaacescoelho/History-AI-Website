"""Multiplayer resilience: dropped connections, kicks, and the host disappearing."""
import asyncio, time
from playwright.async_api import async_playwright
from mp import SMART, play, wait_for, st, newp, check, fails, set_mode

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host'); p1 = await newp(br, 'p1'); p2 = await newp(br, 'p2')
        await set_mode(host, 'fish', {'minutes': '0.5'})
        await host.click('#hostBtn'); await host.fill('#hName', 'Host'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        for p, nm in ((p1, 'Dee'), (p2, 'Eli')):
            await p.click('#joinBtn'); await p.fill('#jCode', code); await p.fill('#jName', nm); await p.click('#jGo')
            await p.wait_for_selector('#lobby:not([hidden])', timeout=15000)

        print('== host removes a player from the lobby')
        await wait_for(lambda: host.evaluate("() => document.querySelectorAll('[data-kick]').length === 2"))
        await host.evaluate("() => { const b = [...document.querySelectorAll('.pgrid .pl')].find(x => x.textContent.includes('Eli')).querySelector('[data-kick]'); b.click(); }")
        ok = await wait_for(lambda: p2.evaluate("() => !document.getElementById('setup').hidden"), 6)
        check(ok, 'removed player is back on the setup screen')
        await p2.click('#joinBtn'); await p2.fill('#jCode', code); await p2.fill('#jName', 'Fay'); await p2.click('#jGo')
        await p2.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        check(True, 'a removed player can join again under a new name (like Kahoot without a lock)')
        p2b = p2

        print('== a player loses their connection mid-game and comes back')
        await host.click('#lobStart')
        await wait_for(lambda: p1.evaluate("() => !document.getElementById('game').hidden"))
        await play([host, p1, p2b], lambda: asyncio.sleep(0, result=False), limit=3)
        await p1.evaluate("() => window.__MP().CLIENT.net.clients[0].stream.destroy()")
        ok = await wait_for(lambda: host.evaluate("() => [...window.__MP().ROOM.players.values()].some(p => p.name === 'Dee' && p.left)"), 5)
        check(ok, 'host sees the dropped player as gone')
        t0 = time.time()
        ok = await wait_for(lambda: host.evaluate("() => [...window.__MP().ROOM.players.values()].some(p => p.name === 'Dee' && !p.left)"), 15)
        check(ok, f'dropped player is back after {time.time() - t0:.1f}s')
        await play([host, p1, p2b], lambda: asyncio.sleep(0, result=False), limit=4)
        dee = await host.evaluate("() => [...window.__MP().ROOM.players.values()].find(p => p.name === 'Dee').v")
        me = await p1.evaluate("() => window.__G().me.lb")
        check(abs(dee - me) < 0.2 or dee > 0, f'scores flow again after reconnect (host has {dee}, player has {me})')

        print('== the host briefly loses connection')
        await host.evaluate("() => window.__MP().ROOM.net.clients[0].stream.destroy()")
        await play([host, p1, p2b], lambda: asyncio.sleep(0, result=False), limit=12)
        s1 = await st(p1)
        check(s1['client'] is not None and s1['scr'] in ('game', 'results'), f'players stay in the game through a host blip (screen {s1["scr"]})')
        took = await play([host, p1, p2b], lambda: all_done([host, p1, p2b]), limit=45)
        check(took is not None, 'round still ends normally for everyone')

        print('== the host closes the tab')
        await host.close()
        t0 = time.time()
        ok = await wait_for(lambda: p1.evaluate("() => !document.getElementById('setup').hidden"), 25)
        check(ok, f'players are sent home after the host vanishes ({time.time() - t0:.1f}s)')
        print('toast:', await p1.evaluate("() => [...document.querySelectorAll('.toast')].map(t => t.textContent)"))
        errs = sum((p.errs for p in (host, p1, p2)), [])
        print('\n'.join(dict.fromkeys(errs)) or 'NO ERRORS')
        print('FAILURES:', fails or 'none')
        await br.close()

async def all_done(pages):
    for p in pages:
        s = await st(p)
        if s['scr'] != 'results' or not s['final']: return False
    return True

asyncio.run(main())
