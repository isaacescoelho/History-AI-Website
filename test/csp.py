import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test_csp.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.click('#hostBtn'); await page.fill('#hName', 'Tess'); await page.click('#hGo')
        t0 = time.time()
        await page.wait_for_selector('.toast', timeout=15000)
        print('toast after %.1fs:' % (time.time() - t0), await page.text_content('.toast'))
        print('host button:', await page.text_content('#hostBtn'), 'disabled' if await page.is_disabled('#hostBtn') else 'enabled')
        await page.click('#joinBtn'); await page.fill('#jCode', 'ABCDE'); await page.fill('#jName', 'Tess'); await page.click('#jGo')
        t0 = time.time()
        await page.wait_for_function("() => /switched off|reach/.test(document.getElementById('jMsg').textContent)", timeout=15000)
        print('join msg after %.1fs:' % (time.time() - t0), await page.text_content('#jMsg'))
        print('errors:', errs or 'none')
        await br.close()
asyncio.run(main())
