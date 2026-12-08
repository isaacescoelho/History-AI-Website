import asyncio, json, sys
from playwright.async_api import async_playwright
CODES = sys.argv[1].split(',')
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page()
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        out = await page.evaluate("""(codes) => {
          const {makeQ, itemsFor} = window.__T;
          const items = itemsFor(codes, ['cap','city','reg','fact']);
          const seen = new Set(); const lines = [];
          for (const it of items) { if (it.kind === 'hand') continue; const key = it.cc + it.kind; if (seen.has(key)) continue; seen.add(key);
            const q = makeQ(it); lines.push(`[${it.cc} ${it.kind}] ${q.text} => ${q.ans}  || ${q.opts.filter(o=>!o.ok).map(o=>o.t).join(' / ')}`); }
          return lines;
        }""", CODES)
        print('\n'.join(out))
        await br.close()
asyncio.run(main())
