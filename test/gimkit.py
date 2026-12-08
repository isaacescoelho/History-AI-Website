"""Play-test the five Gimkit-style modes solo vs bots."""
import asyncio, sys, json
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1280
MODES = sys.argv[2].split(',') if len(sys.argv) > 2 else ['cashup', 'lava', 'zombies', 'boss', 'platform']
SECS = float(sys.argv[3]) if len(sys.argv) > 3 else 20
SMART = """(acc) => {
  const G = window.__G(); if (!G) return 'nog';
  const vis = el => el && el.offsetParent !== null;
  const q = s => [...document.querySelectorAll(s)].filter(vis);
  let b;
  if ((b = q('#contBtn')[0])) { b.click(); return 'cont'; }
  const ans = q('#answers .ans');
  if (ans.length && !document.querySelector('#answers.locked') && !document.querySelector('#frozen') && G.q) {
    const okI = G.q.opts.findIndex(o => o.ok);
    const i = Math.random() < acc ? okI : (okI + 1) % ans.length;
    ans[i].click(); return 'answer';
  }
  if ((b = q('#cuShop .bld:not([disabled])')[0])) { b.click(); return 'buy'; }
  return 'idle';
}"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': W, 'height': 900})
        errs = []
        page.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        for m in MODES:
            await page.click(f'.mode[data-m="{m}"]')
            await page.click('#playBtn')
            await asyncio.sleep(0.4)
            t = 0; acts = {}
            while t < SECS:
                a = await page.evaluate(SMART, 0.85)
                acts[a] = acts.get(a, 0) + 1
                if not await page.is_visible('#game'): break
                await asyncio.sleep(0.35); t += 0.35
            st = await page.evaluate("() => { const G = window.__G(); return G ? { over: G.over, reason: G.reason||null, n: G.stats.n, ok: G.stats.ok } : null }")
            print(m, json.dumps(acts), json.dumps(st))
            await page.screenshot(path=f'gk_{m}_{W}.png')
            if await page.is_visible('#game'):
                await page.click('#quitBtn'); await asyncio.sleep(0.3)
                if await page.locator('#qYes').count(): await page.click('#qYes')
                await asyncio.sleep(0.5)
            await page.screenshot(path=f'gk_res_{m}_{W}.png', full_page=True)
            if await page.locator('#toSetup').count(): await page.click('#toSetup'); await asyncio.sleep(0.3)
        print('\n'.join(errs) or 'NO ERRORS')
        await br.close()
asyncio.run(main())
