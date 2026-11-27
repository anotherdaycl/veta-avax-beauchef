# Certificado de origen profesional (marca ficticia "Minera Norte", documento de demostración)
import sys, io
import qrcode
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, Color
from reportlab.lib.utils import ImageReader

INK = HexColor("#1b2027"); MUTED = HexColor("#697382"); LINE = HexColor("#dce2ea")
B1 = HexColor("#005ad6"); B2 = HexColor("#64a0ff"); B3 = HexColor("#a5c8ff"); B4 = HexColor("#ccdcf5")
TINT = HexColor("#f0f4fa"); COPPER = HexColor("#b4643c")
W, H = A4
M = 48  # margen

VERIFY_URL = "https://testnet.snowtrace.io/address/0xbf9f7834afa0644a9D7ba1af71bDA88C663c1803"


LOGO = "../frontend/img/codelco.png"


def logo(c, x, y, s=1.0):
    # Logo de Codelco (auspiciador de la hackathon) + división
    c.drawImage(LOGO, x, y - 8, width=62, height=37.2, mask="auto")
    c.setStrokeColor(LINE); c.setLineWidth(0.8); c.line(x + 76, y - 6, x + 76, y + 28)
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 11); c.drawString(x + 88, y + 12, "División Chuquicamata")
    c.setFillColor(MUTED); c.setFont("Helvetica", 8); c.drawString(x + 88, y + 1, "Corporación Nacional del Cobre de Chile")
    return
    c.saveState()
    c.setFillColor(INK)
    p = c.beginPath(); p.moveTo(x, y); p.lineTo(x + 18 * s, y + 26 * s); p.lineTo(x + 36 * s, y); p.close()
    c.drawPath(p, fill=1, stroke=0)
    c.setFillColor(COPPER)
    p = c.beginPath(); p.moveTo(x + 14 * s, y); p.lineTo(x + 26 * s, y + 16 * s); p.lineTo(x + 38 * s, y); p.close()
    c.drawPath(p, fill=1, stroke=0)
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 15 * s); c.drawString(x + 46 * s, y + 10 * s, "MINERA NORTE")
    c.setFillColor(MUTED); c.setFont("Helvetica", 7.5 * s); c.drawString(x + 46 * s, y + 0.5 * s, "DIVISIÓN DEMO · EMPRESA FICTICIA")
    c.restoreState()


def geo(c, x, y, u):
    # Composición geométrica en azules (esquina)
    c.saveState()
    c.setFillColor(B2); c.wedge(x - u, y, x + u, y + 2 * u, 270, 90, stroke=0, fill=1)
    c.setFillColor(B1); c.circle(x + 1.5 * u, y + 1.5 * u, u / 2, stroke=0, fill=1)
    c.setFillColor(B3); c.wedge(x + u, y - u, x + 3 * u, y + u, 90, 90, stroke=0, fill=1)
    c.setFillColor(B4); c.wedge(x, y - 2 * u, x + 2 * u, y, 0, 90, stroke=0, fill=1)
    c.restoreState()


def qr_image(data):
    q = qrcode.QRCode(border=0, box_size=8); q.add_data(data); q.make(fit=True)
    img = q.make_image(fill_color="#1b2027", back_color="white")
    buf = io.BytesIO(); img.save(buf, format="PNG"); buf.seek(0)
    return ImageReader(buf)


def build(path, ley):
    c = canvas.Canvas(path, pagesize=A4, invariant=1)
    c.setTitle("Certificado de Origen CO-2026-000147 (demo)"); c.setAuthor("Codelco División Chuquicamata (demo hackathon)")

    # Cabecera
    c.setFillColor(TINT); c.rect(0, H - 150, W, 150, fill=1, stroke=0)
    # Sello de la red: logo de Avalanche
    c.drawImage("../frontend/img/avax.png", W - M - 40, H - 74, 40, 40, mask="auto")
    c.setFillColor(MUTED); c.setFont("Helvetica", 7.5)
    c.drawRightString(W - M, H - 88, "Registrado en Avalanche")
    logo(c, M, H - 62)
    c.setFillColor(COPPER); c.setFont("Helvetica-Bold", 8.5); c.drawString(M, H - 98, "CERTIFICADO DE ORIGEN DE MATERIAL")
    c.setFillColor(INK); c.setFont("Helvetica", 22); c.drawString(M, H - 124, "Cátodo de cobre grado A")
    c.setFillColor(MUTED); c.setFont("Helvetica", 9.5); c.drawString(M, H - 140, "N° CO-2026-000147   ·   Emitido el 25 de noviembre de 2026   ·   Vigencia 12 meses")

    # Marca de agua discreta
    c.saveState(); c.setFillColor(Color(0.85, 0.88, 0.93, alpha=0.35)); c.setFont("Helvetica-Bold", 58)
    c.translate(W / 2, H / 2 - 60); c.rotate(32); c.drawCentredString(0, 0, "DOCUMENTO DEMO"); c.restoreState()

    # Bloque de datos en dos columnas
    def block(x, y, title, rows, colw):
        c.setFillColor(MUTED); c.setFont("Helvetica-Bold", 8); c.drawString(x, y, title.upper())
        c.setStrokeColor(LINE); c.setLineWidth(0.8); c.line(x, y - 6, x + colw, y - 6)
        yy = y - 24
        for k, v in rows:
            c.setFillColor(MUTED); c.setFont("Helvetica", 8.5); c.drawString(x, yy, k)
            c.setFillColor(INK); c.setFont("Helvetica", 10.5); c.drawString(x, yy - 13, v)
            yy -= 34
        return yy

    colw = (W - 2 * M - 28) / 2
    top = H - 195
    block(M, top, "Material", [
        ("Producto", "Cátodo de cobre electrolítico (Cu-CATH-1)"),
        ("Norma de referencia", "ASTM B115 / BS EN 1978"),
        ("Ley de cobre", ley),
        ("Cantidad", "25,0 toneladas métricas"),
        ("Lote de producción", "CAT-2026-11-0147"),
    ], colw)
    block(M + colw + 28, top, "Origen y trazabilidad", [
        ("Yacimiento", "Mina Chuquicamata, Calama, Región de Antofagasta"),
        ("País de origen", "Chile"),
        ("Pasaporte on-chain", "Lote #1 · VetaPassport"),
        ("Red", "Avalanche C-Chain (Fuji testnet)"),
        ("Contrato", "0xbf9f7834…C663c1803"),
    ], colw)

    # Declaración
    y = top - 205
    c.setFillColor(TINT); c.roundRect(M, y - 62, W - 2 * M, 70, 12, fill=1, stroke=0)
    c.setFillColor(INK); c.setFont("Helvetica", 9.5)
    text = c.beginText(M + 16, y - 14); text.setLeading(14)
    for line in [
        "Se certifica que el material individualizado fue extraído y procesado en el yacimiento indicado, cumpliendo",
        "la normativa ambiental y de seguridad vigente. La huella digital (keccak256) de este documento está registrada",
        "en la blockchain de Avalanche: cualquier modificación del archivo, por mínima que sea, queda en evidencia.",
    ]:
        text.textLine(line)
    c.drawText(text)

    # Firma + QR
    y2 = y - 150
    c.setStrokeColor(INK); c.setLineWidth(0.8); c.line(M, y2, M + 190, y2)
    c.setFillColor(INK); c.setFont("Helvetica", 10); c.drawString(M, y2 - 15, "Gerencia de Calidad")
    c.setFillColor(MUTED); c.setFont("Helvetica", 8.5); c.drawString(M, y2 - 28, "Codelco · División Chuquicamata")
    c.setFillColor(B1); c.setFont("Helvetica", 8.5); c.drawString(M, y2 - 44, "Firma digital: wallet 0xF6Ab…7E1f (Avalanche)")

    qs = 92
    c.drawImage(qr_image(VERIFY_URL), W - M - qs, y2 - 50, qs, qs)
    c.setFillColor(MUTED); c.setFont("Helvetica", 7.5)
    c.drawRightString(W - M - qs - 10, y2 + 20, "Verifica este certificado")
    c.drawRightString(W - M - qs - 10, y2 + 9, "en la blockchain escaneando")
    c.drawRightString(W - M - qs - 10, y2 - 2, "el código QR")

    # Pie
    c.setStrokeColor(LINE); c.line(M, 64, W - M, 64)
    c.setFillColor(MUTED); c.setFont("Helvetica", 7.5)
    c.drawString(M, 50, "Documento de demostración — Hackathon Beauchef AVAX, auspiciada por Codelco. Datos ficticios; no constituye un certificado oficial.")
    c.drawString(M, 38, "Veta · Pasaporte de materiales on-chain")
    c.drawRightString(W - M, 38, "Página 1 de 1")
    c.save()


out = sys.argv[1]
build(f"{out}/Certificado_Origen_Cobre_Lote1.pdf", "99,99 % Cu")
build(f"{out}/Certificado_Origen_Cobre_Lote1_ADULTERADO.pdf", "99,98 % Cu")
print("ok")
