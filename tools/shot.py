"""Render a local SVG or HTML file to PNG with headless Chrome: shot.py in.svg out.png [width] [height]"""
import asyncio, sys
from playwright.async_api import async_playwright
async def main(src, out, w=1680, h=1260):
    async with async_playwright() as pw:
        br = await pw.chromium.launch(headless=True, args=['--no-sandbox'])
        p = await br.new_page(viewport={'width': w, 'height': h})
        if src.endswith('.svg'):
            await p.set_content('<!DOCTYPE html><html><body style="margin:0">' + open(src).read() + '</body></html>')
        else:
            await p.goto('file://' + src)
        await p.wait_for_timeout(300)
        await p.screenshot(path=out, clip={'x': 0, 'y': 0, 'width': w, 'height': h}, timeout=60000); await br.close()
a = sys.argv
asyncio.run(main(a[1], a[2], int(a[3]) if len(a) > 3 else 1680, int(a[4]) if len(a) > 4 else 1260))
