import asyncio, time
from playwright.async_api import async_playwright
from mp import SMART, play, wait_for, st
URL = 'http://127.0.0.1:8765/test.html'
async def mk(br, w, h=860):
    ctx = await br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.goto(URL); await p.wait_for_selector('#loading', state='detached', timeout=20000)
    return p
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await mk(br, 1280); ph = await mk(br, 390, 844)
        await host.click('.mode[data-m="race"]'); await host.click('[data-o="goal"][data-v="10"]')
        await host.click('#hostBtn'); await host.fill('#hName', 'Ms Rivera'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        await host.screenshot(path='m_host_lobby_empty.png')
        await ph.click('#joinBtn'); await ph.fill('#jCode', code); await ph.fill('#jName', 'Priya')
        await ph.screenshot(path='m_join.png')
        await ph.click('#jGo'); await ph.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        await asyncio.sleep(0.6)
        await ph.screenshot(path='m_lobby.png', full_page=True)
        await host.click('#lobStart')
        await wait_for(lambda: ph.evaluate("() => !document.getElementById('game').hidden"))
        await play([host, ph], lambda: asyncio.sleep(0, result=False), limit=5)
        await ph.screenshot(path='m_game.png')
        async def done():
            for p in (host, ph):
                s = await st(p)
                if s['scr'] != 'results' or not s['final']: return False
            return True
        await play([host, ph], done, limit=90)
        await ph.screenshot(path='m_results.png', full_page=True)
        await host.click('#mpLobby'); await asyncio.sleep(1)
        await host.screenshot(path='m_host_lobby.png')
        print('errors:', host.errs + ph.errs or 'none')
        await br.close()
asyncio.run(main())
