# Turns illustrations/<slug>.svg into photos/dessin-<slug>.webp (1600 x 1200), with a browser
# (Playwright and Chrome) and Pillow. Run it after dessins.py: python3 illustrations/rendre.py [slug…]
import asyncio, io, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright

here = pathlib.Path(__file__).parent
slugs = sys.argv[1:] or sorted(p.stem for p in here.glob("*.svg"))

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        page = await browser.new_page(viewport={"width": 1600, "height": 1200})
        for slug in slugs:
            await page.set_content("<body style='margin:0'>" + (here / f"{slug}.svg").read_text())
            png = await page.screenshot()
            Image.open(io.BytesIO(png)).convert("RGB").save(here.parent / "photos" / f"dessin-{slug}.webp", quality=88, method=6)
            print("photos/dessin-" + slug + ".webp")
        await browser.close()

asyncio.run(main())
