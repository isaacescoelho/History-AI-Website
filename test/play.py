import asyncio, sys, json
from playwright.async_api import async_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1280
MODES = sys.argv[2].split(',') if len(sys.argv) > 2 else ['duel','castle','empire','race']
SECS = float(sys.argv[3]) if len(sys.argv) > 3 else 20
SMART = """(acc) => {
  const G = window.__G(); if (!G) return 'nog';
  const vis = el => el && el.offsetParent !== null;
  const q = s => [...document.querySelectorAll(s)].filter(vis);
  let b;
  if ((b = q('#fight')[0])) { b.click(); return 'fight'; }
  if (q('.chestb').length && !document.querySelector('.chestb.picked')) { q('.chestb')[1].click(); return 'chest'; }
  if ((b = q('.targets button')[0])) { b.click(); return 'target'; }
  if ((b = q('#keepFishing')[0])) { b.click(); return 'fish'; }
  if ((b = q('#contBtn')[0])) { b.click(); return 'cont'; }
  const ans = q('#answers .ans');
  if (ans.length && !document.querySelector('#answers.locked') && !document.querySelector('#frozen') && G.q) {
    const okI = G.q.opts.findIndex(o => o.ok);
    const i = Math.random() < acc ? okI : (okI + 1) % ans.length;
    ans[i].click(); return 'answer';
  }
  if ((b = q('#usePow')[0]) && !b.disabled) { b.click(); return 'power'; }
  if ((b = q('#shop .bld:not([disabled])')[0])) { b.click(); return 'buy'; }
  return 'idle';
}"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page(viewport={'width': W, 'height': 860})
        errs = []
        page.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.screenshot(path=f'p_setup_{W}.png')
        await page.evaluate("() => document.querySelectorAll('.cat[aria-pressed=false]').forEach(b => b.click())")
        for m in MODES:
            await page.click(f'.mode[data-m="{m}"]')
            await page.click('#playBtn')
            await asyncio.sleep(0.4)
            t = 0; shot = False; acts = {}
            while t < SECS:
                a = await page.evaluate(SMART, 0.85)
                acts[a] = acts.get(a, 0) + 1
                if m == 'castle' and t > 2 and acts.get('built', 0) < 2:
                    # build two towers through the UI
                    box = await page.locator('#cv').bounding_box()
                    if box:
                        sx = [190, 320][acts.get('built', 0)]; sy = [194, 56][acts.get('built', 0)]
                        await page.mouse.click(box['x'] + sx * box['width'] / 960, box['y'] + sy * box['height'] / 250)
                        await asyncio.sleep(0.2)
                        btn = page.locator('.buildmenu [data-b="archer"]')
                        if await btn.count(): await btn.click(); acts['built'] = acts.get('built', 0) + 1
                if not shot and t > SECS * 0.55 and await page.is_visible('#game'):
                    await page.screenshot(path=f'p_{m}_{W}.png'); shot = True
                if not await page.is_visible('#game'): break
                await asyncio.sleep(0.35); t += 0.35
            st = await page.evaluate("() => { const G = window.__G(); return G ? { paused: G.paused, over: G.over, n: G.stats.n, ok: G.stats.ok, clock: Math.round(G.clock/1000), reason: G.reason || null, extra: G.key === 'castle' ? { wave: G.wave, hp: G.hp, towers: G.slots.filter(s => s.t).length, killed: G.killed } : G.key === 'duel' ? { round: G.ri } : G.key === 'empire' ? { own: G.me.own, cash: Math.round(G.me.cash) } : G.key === 'race' ? { pos: G.me.pos } : null } : null }")
            print(m, json.dumps(acts), json.dumps(st))
            if not shot: await page.screenshot(path=f'p_{m}_{W}.png')
            if await page.is_visible('#game'):
                await page.click('#quitBtn'); await asyncio.sleep(0.3); await page.click('#qYes'); await asyncio.sleep(0.5)
            await page.screenshot(path=f'p_res_{m}_{W}.png', full_page=True)
            await page.click('#toSetup'); await asyncio.sleep(0.3)
        print('\n'.join(errs) or 'NO ERRORS')
        await br.close()
asyncio.run(main())
