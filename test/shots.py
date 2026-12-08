import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': 1280, 'height': 860})
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.click('[data-z="Europe"]'); await asyncio.sleep(0.6)
        await page.click('[data-p="European Union"]'); await asyncio.sleep(0.2)
        await page.screenshot(path='s_setup_eu.png')
        await page.click('#studyBtn'); await asyncio.sleep(0.3)
        await page.screenshot(path='s_study.png')
        print(errs or 'NO ERRORS')
        await br.close()
asyncio.run(main())
