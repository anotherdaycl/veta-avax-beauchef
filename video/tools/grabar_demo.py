# Graba la demo de Veta sobre Avalanche Fuji (transacciones reales) con capa de dirección.
# Uso: python grabar_demo.py <dir_salida> <archivo_wallets> <pdf_original> <pdf_adulterado>
import asyncio, json, os, re, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from rec import Recorder

OUT, WALLETS, PDF_OK, PDF_BAD = sys.argv[1:5]
URL = "http://localhost:8787/"
txt = open(WALLETS).read()
keys = re.findall(r"Clave privada: (0x[0-9a-fA-F]{64})", txt)
addrs = re.findall(r"Dirección: (0x[0-9a-fA-F]{40})", txt)
NAMES = ["Codelco Chuquicamata", "Transportes Ruta 5", "Fabricante Cables & Hormigón", "Constructora Beauchef"]
# Duración mínima de cada segmento = narración + margen
NARR = {k: float(v) for k, v in json.load(open(os.path.join(OUT, "..", "duraciones.json"))).items()}

RPC = os.environ.get("RPC", "https://api.avax-test.network/ext/bc/C/rpc")
CHAIN = int(os.environ.get("CHAIN", "43113"))
MOCK = """
window.__keys=%s; window.__addrs=%s; window.__i=0; window.__conn=false;
window.avalanche={_h:{}, on(ev,f){this._h[ev]=f;},
 async request({method,params}){const RPC='__RPC__';
  if(method==='eth_requestAccounts'){window.__conn=true; return [window.__addrs[window.__i]];}
  if(method==='eth_accounts') return window.__conn?[window.__addrs[window.__i]]:[];
  if(method==='eth_chainId') return '__CHAINHEX__';
  if(method==='wallet_switchEthereumChain') return null;
  if(method==='eth_sendTransaction'){const w=new ethers.Wallet(window.__keys[window.__i],new ethers.JsonRpcProvider(RPC,__CHAIN__,{staticNetwork:true}));const t=params[0];
     const r=await w.sendTransaction({to:t.to,data:t.data,gasLimit:t.gas}); return r.hash;}
  const res=await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}).then(r=>r.json());
  if(res.error){const e=new Error(res.error.message);e.code=res.error.code;e.data=res.error.data;throw e;} return res.result;}};
window.__setAcct=(i)=>{window.__i=i; window.avalanche._h.accountsChanged&&window.avalanche._h.accountsChanged([window.__addrs[i]]);};
""" % (json.dumps(keys), json.dumps(addrs))
MOCK = MOCK.replace("__RPC__", RPC).replace("__CHAINHEX__", hex(CHAIN)).replace("__CHAIN__", str(CHAIN))


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, channel="chrome")
        ctx = await b.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page = await ctx.new_page()
        await page.add_init_script(MOCK)
        await page.add_init_script(path=os.path.join(os.path.dirname(__file__), "overlay.js"))
        await page.goto(URL)
        await page.wait_for_timeout(9000)
        rec = Recorder(os.path.join(OUT, "frames"))
        await rec.start(page)
        await page.wait_for_timeout(600)

        async def move_click(loc, pause=0.35):
            await loc.scroll_into_view_if_needed()
            bb = await loc.bounding_box()
            x, y = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
            await page.mouse.move(x, y, steps=28)
            await asyncio.sleep(pause)
            await page.mouse.click(x, y)

        async def hover(loc):
            bb = await loc.bounding_box()
            await page.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2, steps=28)

        async def wait_toast(text, timeout=60):
            t0 = time.time()
            while time.time() - t0 < timeout:
                if text in await page.inner_html("#toasts"):
                    return True
                await asyncio.sleep(0.25)
            print("TIMEOUT toast", text)
            return False

        async def action(lot, label):
            await page.evaluate("document.getElementById('toasts').innerHTML=''")
            card = page.locator(".action", has_text=f"lote {lot} ").first
            await move_click(card.locator("button", has_text=label))

        async def segment(name, fn):
            rec.mark(name, "t0")
            t = time.time()
            await fn()
            rest = NARR[name] + 0.9 - (time.time() - t)
            if rest > 0:
                await asyncio.sleep(rest)
            rec.mark(name, "t1")
            print(f"{name}: {time.time() - t:.1f}s (narración {NARR[name]:.1f}s)", flush=True)

        try:
            await run_all(page, rec, segment, move_click, hover, wait_toast, action)
        finally:
            await rec.stop()
        await b.close()


async def run_all(page, rec, segment, move_click, hover, wait_toast, action):
        # 1 · Mapa y trazabilidad
        async def d1():
            await page.evaluate("__cap('01 · Trazabilidad', 'Cable de cobre instalado en Beauchef 850', '1.343 km · 4 actores · 23 eventos firmados en Avalanche')")
            await page.wait_for_timeout(900)
            await page.evaluate("__hl('#summary', 3200)")
            await hover(page.locator("#summary"))
            await page.wait_for_timeout(2600)
            await move_click(page.locator("#play"))
            await page.wait_for_timeout(9500)
            await page.evaluate("__hl('.timeline', 3000)")
            await hover(page.locator(".timeline"))
            await page.evaluate("document.querySelector('aside .scroll').scrollTo({top: 700, behavior: 'smooth'})")
            await page.wait_for_timeout(2500)
            await page.evaluate("document.querySelector('aside .scroll').scrollTo({top: 0, behavior: 'smooth'})")
        await segment("d1_mapa", d1)

        # 2 · Procedencia con mezcla
        async def d2():
            await page.evaluate("__cap('02 · Procedencia', 'Hormigón H30 = cemento La Calera + árido río Maipo', 'El árbol de origen se conserva aunque el material se mezcle')")
            await move_click(page.locator("#lddbtn"))
            await page.wait_for_timeout(1200)
            await move_click(page.locator(".lot-opt", has_text="Lote 6"))
            await page.wait_for_timeout(1800)
            await page.evaluate("__hl('.legend', 3000)")
            await hover(page.locator(".legend"))
        await segment("d2_hormigon", d2)

        # 3 · Certificado PDF verificado
        async def d3():
            await page.evaluate("__cap('03 · Certificado de origen', 'Veta recalcula la huella del PDF', 'y la compara con la firmada por Codelco en Avalanche')")
            await move_click(page.locator("#lddbtn"))
            await page.wait_for_timeout(900)
            await move_click(page.locator(".lot-opt", has_text="Lote 2"))
            await page.wait_for_timeout(1500)
            await move_click(page.locator(".stat.cert-stat button"))
            await page.wait_for_timeout(4500)
            await page.evaluate("__hl('#pmeta', 3500)")
            await page.evaluate("__big('✓ Huella coincide', 'ok', 2200)")
            await page.wait_for_timeout(4000)
            await move_click(page.locator("#pclose"))
        await segment("d3_pdf", d3)

        # 4 · PDF adulterado
        async def d4():
            await page.evaluate("__cap('04 · Anti-adulteración', 'Ley de cobre 99,99 % → 99,98 %', 'Un solo dígito cambia la huella completa')")
            await move_click(page.locator("#verify"))
            await page.wait_for_timeout(700)
            await page.set_input_files("#vfile", PDF_OK)
            await page.wait_for_timeout(3200)
            await page.set_input_files("#vfile", PDF_BAD)
            await page.wait_for_timeout(1200)
            await page.evaluate("__big('✕ Documento adulterado', 'bad', 2400)")
            await page.wait_for_timeout(3000)
            await move_click(page.locator("#vclose"))
        await segment("d4_adulterado", d4)

        # 5 · Codelco registra un lote en vivo
        state = {}

        async def d5():
            await page.evaluate("__cap('05 · En vivo en Avalanche Fuji', 'Codelco Chuquicamata registra un lote', 'Roles leídos del contrato · 3 firmas con Core Wallet')")
            await move_click(page.locator("#mmc"))
            await page.wait_for_timeout(2500)
            await page.evaluate("__hl('.roles', 2600)")
            await page.wait_for_timeout(2000)
            await move_click(page.locator("#tnew"))
            await page.wait_for_timeout(900)
            await page.select_option("#fmat", "COBRE CATODO")
            await move_click(page.locator("#fqty"))
            await page.fill("#fqty", "")
            await page.keyboard.type("25", delay=180)
            await page.select_option("#forig", "0")
            await page.set_input_files("#fpdf", PDF_OK)
            await page.wait_for_timeout(900)
            await move_click(page.locator("#fok"))
            t0 = time.time()
            while time.time() - t0 < 60:
                if re.search(r"Certificar lote \d+</b> confirmada|Certificar lote \d+ confirmada", await page.inner_html("#toasts")):
                    break
                await asyncio.sleep(0.3)
            await page.wait_for_function("selected === Math.max(...lots.keys())", timeout=60000)
            state["lot"] = await page.evaluate("selected")
            print("lote nuevo:", state["lot"], flush=True)
            await page.wait_for_timeout(800)
            await page.evaluate(f"__big('Lote {state['lot']} registrado en Avalanche', 'ok', 2200)")
            await page.wait_for_timeout(2400)
        await segment("d5_registro", d5)
        lot = state["lot"]

        # 6 · Despacho → Transportes acepta, reporta y despacha
        async def d6():
            await page.evaluate("__cap('06 · Custodia en dos pasos', 'Despacho → el receptor acepta con su propia firma', 'Transportes Ruta 5 recibe, reporta GPS y despacha')")
            await action(lot, "Despachar a")
            await page.wait_for_timeout(900)
            await page.evaluate("document.getElementById('toasts').innerHTML=''")
            await move_click(page.locator(".pick button", has_text="Transportes Ruta 5"))
            await wait_toast(f"Despachar lote {lot} a Transportes Ruta 5</b> confirmada", 60)
            await page.evaluate("__setAcct(1); __acct('Transportes Ruta 5')")
            await page.wait_for_timeout(2600)
            await action(lot, "Aceptar recepción")
            await wait_toast(f"Aceptar lote {lot}</b> confirmada", 60)
            await action(lot, "Reportar ubicación")
            await page.wait_for_timeout(800)
            await page.select_option("#fplace", label="Antofagasta")
            await page.wait_for_timeout(500)
            await page.evaluate("document.getElementById('toasts').innerHTML=''")
            await move_click(page.locator("#fok"))
            await wait_toast(f"Ubicación lote {lot}</b> confirmada", 60)
            await action(lot, "Despachar a")
            await page.wait_for_timeout(900)
            await page.evaluate("document.getElementById('toasts').innerHTML=''")
            await move_click(page.locator(".pick button", has_text="Constructora Beauchef"))
            await wait_toast(f"Despachar lote {lot} a Constructora Beauchef</b> confirmada", 60)
        await segment("d6_transporte", d6)

        # 7 · Constructora recibe e instala
        async def d7():
            await page.evaluate("__setAcct(3); __acct('Constructora Beauchef')")
            await page.evaluate("__cap('07 · De la mina a la obra', 'Constructora Beauchef recibe e instala', 'Recorrido completo, verificable por cualquiera')")
            await page.wait_for_timeout(2600)
            await action(lot, "Aceptar recepción")
            await wait_toast(f"Aceptar lote {lot}</b> confirmada", 60)
            await action(lot, "Reportar ubicación")
            await page.wait_for_timeout(800)
            await page.select_option("#fplace", label="Obra Beauchef 850")
            await page.evaluate("document.getElementById('toasts').innerHTML=''")
            await move_click(page.locator("#fok"))
            await wait_toast(f"Ubicación lote {lot}</b> confirmada", 60)
            await action(lot, "Marcar instalado")
            await wait_toast(f"Instalar lote {lot}</b> confirmada", 60)
            await page.evaluate("__big('Instalado en obra ✓', 'ok', 2000)")
            await page.wait_for_timeout(2200)
            await move_click(page.locator("#play"))
            await page.wait_for_timeout(9500)
        await segment("d7_obra", d7)

        # 8 · Intento de fraude
        async def d8():
            await page.evaluate("__setAcct(2); __acct('Fabricante (intento de fraude)')")
            await page.evaluate("__cap('08 · Intento de fraude', 'Mover un lote ajeno · certificado falso', 'El contrato lo rechaza: la regla vive en la blockchain')")
            await page.wait_for_timeout(2400)
            await page.keyboard.press("Control+Shift+F")
            await page.wait_for_timeout(1200)
            await move_click(page.locator(".pick button").nth(0))
            await page.wait_for_timeout(2600)
            await page.evaluate("__big('✕ Rechazado por el contrato', 'bad', 2000)")
            await page.wait_for_timeout(2600)
            await move_click(page.locator(".pick button", has_text="certificado falso"))
            await page.wait_for_timeout(3200)
        await segment("d8_fraude", d8)

        await page.evaluate("__capOff()")
        await move_click(page.locator("#fclose"))
        await page.wait_for_timeout(1500)
        json.dump({"lot": lot}, open(os.path.join(OUT, "estado.json"), "w"))

asyncio.run(main())
