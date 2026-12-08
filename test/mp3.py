"""Castle Defense and Empire Builder with friends; the host ends the round early."""
import asyncio
from playwright.async_api import async_playwright
from mp import play, wait_for, st, newp, check, fails, set_mode

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host'); p1 = await newp(br, 'p1')
        await set_mode(host, 'castle', {'waves': 5})
        await host.click('#hostBtn'); await host.fill('#hName', 'Host'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        await p1.click('#joinBtn'); await p1.fill('#jCode', code); await p1.fill('#jName', 'Gus'); await p1.click('#jGo')
        await p1.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        for mode, opts in (('castle', {'waves': 5}), ('empire', {'minutes': '0.5'})):
            print('==', mode)
            if mode != 'castle':
                await host.click('#lobEdit'); await set_mode(host, mode, opts); await host.click('#rbBack'); await asyncio.sleep(0.5)
            await host.click('#lobStart')
            await wait_for(lambda: p1.evaluate("() => !document.getElementById('game').hidden"))
            await play([host, p1], lambda: asyncio.sleep(0, result=False), limit=10, acc=0.95)
            rows = await p1.evaluate("() => [...document.querySelectorAll('#mpLb span:not(.more), #eLb .row')].map(r => r.textContent)")
            check(len(rows) == 2, f'{mode}: player sees both players {rows}')
            await p1.screenshot(path=f'mp_game_{mode}.png')
            await host.click('#quitBtn'); await host.click('#qYes')
            ok = await wait_for(lambda: p1.evaluate("() => { const G = window.__G(); return G && G.over && G.mpFinal && !document.getElementById('results').hidden }"), 8)
            check(ok, f'{mode}: host ending the game takes everyone to the final results')
            s = await st(p1); print('   ', s['title'], s['final'])
            await host.click('#mpLobby')
            await wait_for(lambda: p1.evaluate("() => !document.getElementById('lobby').hidden"), 8)
        print('\n'.join(host.errs + p1.errs) or 'NO ERRORS')
        print('FAILURES:', fails or 'none')
        await br.close()
asyncio.run(main())
