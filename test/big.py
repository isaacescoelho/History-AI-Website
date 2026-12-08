"""A bigger class: host + 8 players in Racing and Castle Defense, to check the screens stay compact."""
import asyncio
from playwright.async_api import async_playwright
from mp import play, wait_for, st, newp, check, fails, set_mode
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host')
        await set_mode(host, 'race', {'goal': 10})
        await host.click('#hostBtn'); await host.fill('#hName', 'Teacher'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        names = ['Ava', 'Ben', 'Cal', 'Dia', 'Eve', 'Fin', 'Gia', 'Hal']
        ps = []
        for nm in names:
            p = await newp(br, nm)
            await p.click('#joinBtn'); await p.fill('#jCode', code); await p.fill('#jName', nm); await p.click('#jGo')
            ps.append(p)
        for p in ps: await p.wait_for_selector('#lobby:not([hidden])', timeout=20000)
        ok = await wait_for(lambda: host.evaluate("() => document.querySelectorAll('#lobBody .pgrid .pl').length === 9"), 10)
        check(ok, 'lobby shows 9 players')
        await host.screenshot(path='big_lobby.png')
        await host.click('#lobStart')
        everyone = [host] + ps
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=6)
        lanes = await ps[7].evaluate("() => document.querySelectorAll('#track .lane').length")
        check(lanes == 6, f'race shows 6 lanes for 9 racers ({lanes})')
        await ps[7].screenshot(path='big_race.png')
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=6)
        await host.click('#quitBtn'); await host.click('#qYes')
        await wait_for(lambda: ps[0].evaluate("() => { const G = window.__G(); return G && G.mpFinal }"), 8)
        await host.click('#mpLobby'); await asyncio.sleep(1)
        await host.click('#lobEdit'); await set_mode(host, 'gold', {'minutes': '0.5'}); await host.click('#rbBack'); await asyncio.sleep(0.5)
        await host.click('#lobStart')
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=8)
        rows = await ps[3].evaluate("() => document.querySelectorAll('#gLb .row').length")
        check(rows <= 9, f'gold leaderboard stays short ({rows} rows)')
        await ps[3].screenshot(path='big_gold.png')
        await host.click('#quitBtn'); await host.click('#qYes')
        await asyncio.sleep(2)
        await host.click('#mpLobby'); await asyncio.sleep(1)
        await host.click('#lobEdit'); await set_mode(host, 'castle', {'waves': 5}); await host.click('#rbBack'); await asyncio.sleep(0.5)
        await host.click('#lobStart')
        await play(everyone, lambda: asyncio.sleep(0, result=False), limit=6)
        await ps[2].screenshot(path='big_castle.png')
        errs = sum((p.errs for p in everyone), [])
        print('\n'.join(dict.fromkeys(errs)) or 'NO ERRORS')
        print('FAILURES:', fails or 'none')
        await br.close()
asyncio.run(main())
