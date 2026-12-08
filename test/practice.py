import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': 1280, 'height': 860})
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.click('.mode[data-m="classic"]'); await page.click('#playBtn'); await asyncio.sleep(0.5)
        for i in range(4):
            await page.evaluate("() => { const G = window.__G(); const i = G.q.opts.findIndex(o => !o.ok); document.querySelectorAll('#answers .ans')[i].click(); }")
            await asyncio.sleep(0.3); await page.click('#contBtn'); await asyncio.sleep(0.3)
        await page.click('#quitBtn'); await asyncio.sleep(0.2); await page.click('#qYes'); await asyncio.sleep(0.4)
        await page.click('#practice'); await asyncio.sleep(0.5)
        st = await page.evaluate("() => ({ key: window.__G().key, practice: window.__G().practice, total: window.__G().total, deck: window.__G().deck.size, paused: window.__G().paused })")
        await page.click('#pauseBtn'); c1 = await page.evaluate("() => window.__G().clock"); await asyncio.sleep(1.0); c2 = await page.evaluate("() => window.__G().clock")
        await page.screenshot(path='e_paused.png')
        await page.click('#resumeBtn'); await asyncio.sleep(0.6); c3 = await page.evaluate("() => window.__G().clock")
        st['pause_ok'] = c1 == c2 and c3 > c2
        await page.keyboard.press('2'); await asyncio.sleep(0.3)
        st['key_answer_locked'] = await page.evaluate("() => document.querySelector('#answers').classList.contains('locked')")
        print(json.dumps(st)); print(errs or 'NO ERRORS')
        await br.close()
asyncio.run(main())
