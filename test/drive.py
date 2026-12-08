import asyncio, sys, random, json
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8765/index.html'
MODES = sys.argv[1].split(',') if len(sys.argv) > 1 else ['classic','gold','race','fish','castle','duel','empire']
SECS = float(sys.argv[2]) if len(sys.argv) > 2 else 14
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1280
async def drive(page, secs):
    t = 0
    while t < secs:
        acted = await page.evaluate("""() => {
          const vis = el => el && el.offsetParent !== null;
          const q = s => [...document.querySelectorAll(s)].filter(vis);
          const click = el => { el.click(); return true; };
          let b;
          if ((b = q('#fight')[0])) return click(b) && 'fight';
          if ((b = q('.chestb')[0]) && !document.querySelector('.chestb.picked')) return click(q('.chestb')[Math.floor(Math.random()*3)]) && 'chest';
          if ((b = q('.targets button')[0])) return click(b) && 'target';
          if ((b = q('#keepFishing')[0])) return click(b) && 'fish';
          if ((b = q('#contBtn')[0])) return click(b) && 'cont';
          const ans = q('#answers .ans');
          if (ans.length && !document.querySelector('#answers.locked') && !document.querySelector('#frozen')) { return click(ans[Math.floor(Math.random()*ans.length)]) && 'answer'; }
          if ((b = q('#usePow')[0]) && !b.disabled) return click(b) && 'power';
          return '';
        }""")
        await asyncio.sleep(0.45); t += 0.45
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': W, 'height': 900})
        errs = []
        page.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error','warning') else None)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        await page.goto(URL)
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.screenshot(path=f'setup_{W}.png', full_page=True)
        # enable all categories
        await page.evaluate("""() => { document.querySelectorAll('.cat[aria-pressed=false]').forEach(b => b.click()); }""")
        for m in MODES:
            await page.click(f'.mode[data-m="{m}"]')
            await page.click('#playBtn')
            await asyncio.sleep(0.5)
            await drive(page, SECS)
            await page.screenshot(path=f'game_{m}_{W}.png', full_page=True)
            if await page.is_visible('#game'):
                await page.click('#quitBtn'); await asyncio.sleep(0.3)
                await page.click('#qYes'); await asyncio.sleep(0.6)
            await page.screenshot(path=f'res_{m}_{W}.png', full_page=True)
            await page.click('#toSetup'); await asyncio.sleep(0.3)
        print('\n'.join(errs) or 'NO ERRORS')
        await br.close()
asyncio.run(main())
