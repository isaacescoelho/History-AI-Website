"""Quick multiplayer smoke test for the three new map game modes."""
import asyncio
from playwright.async_api import async_playwright
from mp import play, wait_for, st, newp, check, fails, set_mode

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host'); p1 = await newp(br, 'p1')
        await set_mode(host, 'pindrop', {'count': 10})
        await host.click('#hostBtn'); await host.fill('#hName', 'Host'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        await p1.click('#joinBtn'); await p1.fill('#jCode', code); await p1.fill('#jName', 'Gus'); await p1.click('#jGo')
        await p1.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        await host.click('#lobStart')
        await wait_for(lambda: p1.evaluate("() => !document.getElementById('game').hidden"))
        await asyncio.sleep(1)
        for i in range(3):
            box = await p1.locator('.spatmap').bounding_box()
            if box: await p1.mouse.click(box['x'] + box['width'] * 0.4, box['y'] + box['height'] * 0.4)
            await asyncio.sleep(1.8)
            cont = p1.locator('#contBtn')
            if await cont.count(): await cont.click()
            await asyncio.sleep(0.4)
        rows = await p1.evaluate("() => [...document.querySelectorAll('#pdLb .row')].map(r => r.textContent)")
        check(len(rows) == 2, f'pindrop mp: player sees both players {rows}')
        await p1.screenshot(path='mg_mp_pindrop.png')
        errs = host.errs + p1.errs
        print('\n'.join(errs) or 'NO ERRORS')
        print('FAILURES:', fails or 'none')
        await br.close()
asyncio.run(main())
