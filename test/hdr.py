import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        for w in (390, 768):
            p = await br.new_page(viewport={'width': w, 'height': 700})
            await p.goto('http://127.0.0.1:8765/test.html'); await p.wait_for_selector('#loading', state='detached', timeout=20000)
            await p.screenshot(path=f'hdr_{w}.png', clip={'x': 0, 'y': 0, 'width': w, 'height': 260})
            await p.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
            await asyncio.sleep(0.3)
            await p.screenshot(path=f'bar_{w}.png')
        await br.close()
asyncio.run(main())
