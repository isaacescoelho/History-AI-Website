import asyncio, time
from playwright.async_api import async_playwright
from mp import wait_for, st, newp
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        host = await newp(br, 'host'); p2 = await newp(br, 'p2')
        p2.on('console', lambda m: print('p2>', m.text) if 'DBG' in m.text else None)
        host.on('console', lambda m: print('host>', m.text) if 'DBG' in m.text else None)
        await host.click('#hostBtn'); await host.fill('#hName', 'Host'); await host.click('#hGo')
        await host.wait_for_selector('#lobby:not([hidden])')
        code = (await st(host))['room']['code']
        await p2.click('#joinBtn'); await p2.fill('#jCode', code); await p2.fill('#jName', 'Eli'); await p2.click('#jGo')
        await p2.wait_for_selector('#lobby:not([hidden])', timeout=15000)
        await host.evaluate("() => { const R = window.__MP().ROOM; const o = R.onMsg.bind(R); R.onMsg = m => { console.log('DBG host got', JSON.stringify(m).slice(0, 120)); o(m); }; }")
        await wait_for(lambda: host.evaluate("() => document.querySelectorAll('[data-kick]').length === 1"))
        await host.click('[data-kick]')
        await wait_for(lambda: p2.evaluate("() => !document.getElementById('setup').hidden"), 6)
        print('kicked; rejoining', time.strftime('%X'))
        await p2.click('#joinBtn'); await p2.fill('#jCode', code); await p2.fill('#jName', 'Eli'); await p2.click('#jGo')
        for i in range(16):
            s = await p2.evaluate("() => { const c = window.__MP().CLIENT; return c ? { joined: !!c.joined, conns: c.net.clients.map(x => x.connected), msg: document.getElementById('jMsg').textContent, modal: !document.getElementById('modal').hidden } : 'none' }")
            print(i, s)
            await asyncio.sleep(1)
        await br.close()
asyncio.run(main())
