"""Play-test Pin Drop, Draw the Country and Trace the Border solo vs bots."""
import asyncio
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8765/test.html'
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': 1280, 'height': 900})
        errs = []
        page.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        await page.goto(URL)
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.evaluate("() => document.querySelectorAll('.cat[aria-pressed=false]').forEach(b => b.click())")

        print('== Pin Drop')
        await page.click('.mode[data-m="pindrop"]')
        await page.click('#playBtn')
        await page.wait_for_selector('.spatmap', timeout=8000)
        for i in range(5):
            box = await page.locator('.spatmap').bounding_box()
            await page.mouse.click(box['x'] + box['width'] * (0.3 + 0.1 * i), box['y'] + box['height'] * (0.4 + 0.05 * i))
            await asyncio.sleep(1.6)
            cont = page.locator('#contBtn')
            if await cont.count(): await cont.click()
            await asyncio.sleep(0.5)
        st = await page.evaluate("() => { const G = window.__G(); return G ? { qi: G.qi, score: G.score, over: G.over } : null }")
        print('pindrop state', st)
        await page.screenshot(path='mg_pindrop.png')
        if await page.is_visible('#game'):
            await page.click('#quitBtn'); await asyncio.sleep(0.3); await page.click('#qYes'); await asyncio.sleep(0.5)
        await page.click('#toSetup'); await asyncio.sleep(0.3)

        print('== Draw the Country')
        await page.click('.mode[data-m="drawcountry"]')
        await page.click('#playBtn')
        await page.wait_for_selector('.drawcv', timeout=8000)
        for i in range(4):
            cv = page.locator('.drawcv')
            box = await cv.bounding_box()
            cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            await page.mouse.move(cx - 80, cy - 60)
            await page.mouse.down()
            import math
            for a in range(0, 370, 20):
                r = math.radians(a)
                await page.mouse.move(cx + 80 * math.cos(r), cy + 50 * math.sin(r))
            await page.mouse.up()
            await page.click('[data-a="done"]')
            await asyncio.sleep(1.6)
            cont = page.locator('#contBtn')
            if await cont.count(): await cont.click()
            await asyncio.sleep(0.5)
        st = await page.evaluate("() => { const G = window.__G(); return G ? { qi: G.qi, score: G.score, over: G.over } : null }")
        print('drawcountry state', st)
        await page.screenshot(path='mg_drawcountry.png')
        if await page.is_visible('#game'):
            await page.click('#quitBtn'); await asyncio.sleep(0.3); await page.click('#qYes'); await asyncio.sleep(0.5)
        await page.click('#toSetup'); await asyncio.sleep(0.3)

        print('== Trace the Border')
        await page.evaluate("() => document.querySelectorAll('#clist .pl input:not(:checked)').length")
        await page.click('#presets [data-p]' if False else 'body')  # no-op, keep selection broad
        await page.click('.mode[data-m="traceborder"]')
        await page.click('#playBtn')
        try:
            await page.wait_for_selector('.spatmap svg', timeout=12000)
            for i in range(4):
                svg = page.locator('.spatmap svg')
                if not await svg.count(): break
                box = await svg.bounding_box()
                cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                await page.mouse.move(cx - 60, cy - 60)
                await page.mouse.down()
                await page.mouse.move(cx, cy, steps=5)
                await page.mouse.move(cx + 60, cy + 60, steps=5)
                await page.mouse.up()
                done_btn = page.locator('[data-a="done"]')
                if await done_btn.count(): await done_btn.click()
                await asyncio.sleep(1.6)
                cont = page.locator('#contBtn')
                if await cont.count(): await cont.click()
                await asyncio.sleep(0.5)
            st = await page.evaluate("() => { const G = window.__G(); return G ? { qi: G.qi, score: G.score, over: G.over, total: G.total } : null }")
            print('traceborder state', st)
            await page.screenshot(path='mg_traceborder.png')
        except Exception as e:
            print('traceborder exception:', e)
            msg = await page.evaluate("() => (document.getElementById('tbMsg')||{}).textContent")
            print('tbMsg:', msg)
            await page.screenshot(path='mg_traceborder_fail.png')
        print('ERRORS:', errs or 'NONE')
        await br.close()
asyncio.run(main())
