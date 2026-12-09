"""Check the 8 new modes (3 map games + 5 Gimkit) across all 6 styles for console errors."""
import asyncio, sys
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8765/test.html'
STY = sys.argv[1].split(',') if len(sys.argv) > 1 else ['atlas', 'midnight', 'explorer', 'arcade', 'jungle', 'candy']
NEWMODES = ['pindrop', 'drawcountry', 'traceborder', 'cashup', 'lava', 'zombies', 'boss', 'platform']
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        for st in STY:
            ctx = await br.new_context(viewport={'width': 1280, 'height': 860})
            p = await ctx.new_page(); errs = []
            p.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
            p.on('pageerror', lambda e: errs.append(str(e)))
            await p.add_init_script(f"localStorage.setItem('atlas-arena-v1', JSON.stringify({{style:'{st}', motion:'reduced'}}))")
            await p.goto(URL); await p.wait_for_selector('#loading', state='detached', timeout=20000)
            for m in NEWMODES:
                await p.click(f'.mode[data-m="{m}"]')
                await p.click('#playBtn')
                await asyncio.sleep(1.2)
                if not await p.is_visible('#game'):
                    errs.append(f'{m}: game screen never appeared')
                else:
                    await p.screenshot(path=f'nt_{st}_{m}.png')
                    if await p.locator('#quitBtn').count(): await p.click('#quitBtn')
                    if await p.locator('#qYes').count(): await p.click('#qYes')
                    await asyncio.sleep(0.3)
                if await p.locator('#toSetup').count(): await p.click('#toSetup'); await asyncio.sleep(0.2)
            print(st, errs or 'ok')
            await ctx.close()
        await br.close()
asyncio.run(main())
