# Graba cada slide (con sus animaciones) a la duración de su narración.
# Uso: python grabar_slides.py <dir_salida> <duraciones.json>
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from rec import Recorder

OUT, DUR = sys.argv[1], json.load(open(sys.argv[2]))
SLIDES = os.path.join(os.path.dirname(__file__), "..", "slides", "index.html")
ORDER = [("s1_hook", 1), ("s2_necesidad", 2), ("s3_approach", 3), ("s4_beneficios", 4), ("s5_tecnologia", 5), ("s6_demo", 6), ("s7_cierre", 7)]
LEAD, TAIL = 0.6, {"s6_demo": 1.6, "s7_cierre": 3.0}


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, channel="chrome")
        page = await b.new_page(viewport={"width": 1920, "height": 1080})
        rec = Recorder(os.path.join(OUT, "frames"))
        await page.goto("file://" + os.path.abspath(SLIDES) + "?s=1")
        await page.wait_for_timeout(1500)
        await rec.start(page)
        for name, n in ORDER:
            await page.goto("file://" + os.path.abspath(SLIDES) + f"?s={n}")
            await page.evaluate("document.fonts.ready")
            rec.mark(name, "t0")
            await asyncio.sleep(LEAD + DUR[name] + TAIL.get(name, 1.0))
            rec.mark(name, "t1")
        await rec.stop()
        await b.close()

asyncio.run(main())
