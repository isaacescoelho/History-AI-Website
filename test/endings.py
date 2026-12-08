import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': 1280, 'height': 860})
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        out = {}
        for m in []:
            await page.click(f'.mode[data-m="{m}"]'); await page.click('#playBtn'); await asyncio.sleep(0.6)
            await page.evaluate("() => { const G = window.__G(); G.end = G.clock + 1500; }")
            await asyncio.sleep(2.2)
            out[m] = await page.evaluate("() => ({ over: window.__G().over, reason: window.__G().reason, results: !document.querySelector('#results').hidden, title: document.querySelector('#resBody h2')?.textContent })")
            await page.click('#toSetup')
        # castle loss
        await page.click('.mode[data-m="castle"]'); await page.click('#playBtn'); await asyncio.sleep(0.5)
        await page.evaluate("() => { const G = window.__G(); G.hp = 1; G.mons.push({ type: 'grunt', x: 120, y: 125, hp: 999, max: 999, spd: 30, slowT: 0, ph: 0 }); }")
        await asyncio.sleep(3)
        out['castle'] = await page.evaluate("() => ({ over: window.__G().over, reason: window.__G().reason, title: document.querySelector('#resBody h2')?.textContent })")
        # practice mistakes flow
        if await page.is_visible('#practice'):
            await page.click('#practice'); await asyncio.sleep(0.5)
            out['practice'] = await page.evaluate("() => ({ key: window.__G().key, practice: window.__G().practice, total: window.__G().total, deck: window.__G().deck.size })")
            # pause / resume
            await page.click('#pauseBtn'); c1 = await page.evaluate("() => window.__G().clock"); await asyncio.sleep(1.0); c2 = await page.evaluate("() => window.__G().clock")
            await page.click('#resumeBtn'); await asyncio.sleep(0.6); c3 = await page.evaluate("() => window.__G().clock")
            out['pause'] = {'frozen_while_paused': c1 == c2, 'runs_after': c3 > c2}
            await page.screenshot(path='e_practice.png')
        else:
            await page.screenshot(path='e_castle.png')
        print(json.dumps(out, indent=1)); print(errs or 'NO ERRORS')
        await br.close()
asyncio.run(main())
