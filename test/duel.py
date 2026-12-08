import asyncio, sys
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1280
H = int(sys.argv[2]) if len(sys.argv) > 2 else 860
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1)
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.click('.cat[data-k="map"]')
        await page.click('.mode[data-m="duel"]'); await page.click('#playBtn'); await asyncio.sleep(0.5)
        await page.screenshot(path=f'd_intro_{W}.png')
        await page.click('#fight'); await asyncio.sleep(3.2)
        await page.screenshot(path=f'd_mid_{W}.png')
        await page.evaluate("() => { const G = window.__G(); const i = G.q.opts.findIndex(o => o.ok); document.querySelectorAll('#answers .ans')[i].click(); }")
        await asyncio.sleep(0.4)
        await page.screenshot(path=f'd_after_{W}.png')
        print(errs or 'NO ERRORS')
        await br.close()
asyncio.run(main())
