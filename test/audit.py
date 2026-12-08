import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True, args=['--no-sandbox'])
        page = await br.new_page()
        errs=[]; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://127.0.0.1:8765/test.html')
        await page.wait_for_selector('#loading', state='detached', timeout=20000)
        await page.wait_for_function('() => window.__D.R', timeout=20000)
        res = await page.evaluate("""() => {
          const {makeQ, itemsFor} = window.__T, D = window.__D;
          const all = D.list.map(c => c.c);
          const items = itemsFor(all, ['cap','city','reg','fact','flag','map','land','money','size','nbr']);
          const probs = []; const counts = {}; let total = 0; const nulls = {};
          for (const it of items) for (let k = 0; k < 4; k++) {
            const q = makeQ(it); total++;
            if (!q) { nulls[it.kind] = (nulls[it.kind]||0)+1; if (nulls[it.kind] < 6) probs.push(['NULL', it.kind, it.cc, it.arg]); continue; }
            counts[q.cat] = (counts[q.cat]||0)+1;
            const texts = q.opts.map(o => (o.t||'').trim());
            const want = it.kind === 'lock' ? 2 : 4; if (it.kind === 'nbrBoth' && q.opts.length === 3) continue;
            if (q.opts.length !== want) probs.push(['NOPTS', it.kind, it.cc, q.text, texts.join(' | ')]);
            if (new Set(texts.map(t=>t.toLowerCase())).size !== texts.length) probs.push(['DUP', it.kind, it.cc, q.text, texts.join(' | ')]);
            if (q.opts.filter(o=>o.ok).length !== 1) probs.push(['OK', it.kind, it.cc, q.text]);
            if (/undefined|null|NaN/.test(q.text + texts.join())) probs.push(['UNDEF', it.kind, it.cc, q.text, texts.join(' | ')]);
            if (texts.some(t => !t)) probs.push(['EMPTY', it.kind, it.cc, q.text]);
          }
          const uniq = {}; for (const p of probs) { const k = p.join('~'); uniq[k] = p; }
          return { items: items.length, total, counts, nulls, probs: Object.values(uniq).slice(0, 80), nprob: Object.keys(uniq).length };
        }""")
        print(json.dumps({k: res[k] for k in ['items','total','counts','nulls','nprob']}, indent=1))
        for pr in res['probs']: print(pr)
        print('pageerrors', errs)
        await br.close()
asyncio.run(main())
