"""Multiplayer smoke test for the four MP-enabled Gimkit-style modes."""
import asyncio
from playwright.async_api import async_playwright
from mp import play, wait_for, st, newp, check, fails, set_mode

MODES = [('cashup', '#cuLb'), ('lava', '#lvLb'), ('boss', '#bossLb'), ('platform', '#pfLb')]

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        for mode, sel in MODES:
            host = await newp(br, 'host'); p1 = await newp(br, 'p1')
            await set_mode(host, mode, {})
            await host.click('#hostBtn'); await host.fill('#hName', 'Host'); await host.click('#hGo')
            await host.wait_for_selector('#lobby:not([hidden])')
            code = (await st(host))['room']['code']
            await p1.click('#joinBtn'); await p1.fill('#jCode', code); await p1.fill('#jName', 'Gus'); await p1.click('#jGo')
            await p1.wait_for_selector('#lobby:not([hidden])', timeout=15000)
            await host.click('#lobStart')
            await wait_for(lambda: p1.evaluate("() => !document.getElementById('game').hidden"))
            await play([host, p1], lambda: asyncio.sleep(0, result=False), limit=8, acc=0.9)
            rows = await p1.evaluate(f"() => document.querySelectorAll('{sel} .row').length")
            check(rows == 2, f'{mode}: player sees both players ({rows} rows)')
            errs = host.errs + p1.errs
            print(mode, 'errors:', errs or 'none')
            await host.close(); await p1.close()
        print('FAILURES:', fails or 'none')
        await br.close()
asyncio.run(main())
