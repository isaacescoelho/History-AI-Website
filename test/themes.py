"""Screenshot the setup screen and a question in each website style."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8765/test.html'
STY = sys.argv[1].split(',') if len(sys.argv) > 1 else ['atlas', 'midnight', 'explorer', 'arcade', 'jungle', 'candy']
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        for st in STY:
            ctx = await br.new_context(viewport={'width': 1280, 'height': 800})
            p = await ctx.new_page(); errs = []
            p.on('pageerror', lambda e: errs.append(str(e)))
            await p.add_init_script(f"localStorage.setItem('atlas-arena-v1', JSON.stringify({{style:'{st}', motion:'reduced'}}))")
            await p.goto(URL); await p.wait_for_selector('#loading', state='detached', timeout=20000); await p.wait_for_timeout(900)
            await p.screenshot(path=f'th_{st}_setup.png')
            await p.evaluate("() => window.scrollTo(0, 1200)"); await p.wait_for_timeout(200)
            await p.screenshot(path=f'th_{st}_setup2.png')
            await p.click('.mode[data-m="gold"]'); await p.click('#playBtn')
            await p.wait_for_selector('#answers .ans', timeout=10000); await p.wait_for_timeout(400)
            await p.screenshot(path=f'th_{st}_game.png')
            print(st, errs or 'ok')
            await ctx.close()
        await br.close()
asyncio.run(main())
