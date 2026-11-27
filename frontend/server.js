// Servidor local de la demo: sirve el front y actúa como repositorio de documentos
// direccionado por contenido (como IPFS). Un PDF solo se acepta si su keccak256 coincide
// con el nombre bajo el que se sube: PUT /documentos/<0xhash>.pdf
// Uso: node server.js   (http://localhost:8787)
const http = require("http");
const fs = require("fs");
const path = require("path");
const { keccak256 } = require("../blockchain/node_modules/ethers");

const ROOT = __dirname;
const PORT = 8787;
const MAX = 10 * 1024 * 1024;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".pdf": "application/pdf", ".svg": "image/svg+xml" };

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);

  if (req.method === "PUT") {
    const m = url.match(/^\/documentos\/(0x[0-9a-f]{64})\.pdf$/);
    if (!m) return end(res, 400, "ruta inválida");
    const chunks = [];
    let size = 0;
    req.on("data", (c) => { size += c.length; if (size > MAX) req.destroy(); else chunks.push(c); });
    req.on("end", () => {
      const buf = Buffer.concat(chunks);
      if (buf.subarray(0, 4).toString() !== "%PDF") return end(res, 415, "no es un PDF");
      if (keccak256(buf) !== m[1]) return end(res, 409, "la huella no coincide con el contenido");
      fs.writeFileSync(path.join(ROOT, "documentos", m[1] + ".pdf"), buf);
      end(res, 201, "guardado");
    });
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") return end(res, 405, "método no permitido");
  let file = path.normalize(path.join(ROOT, url === "/" ? "index.html" : url));
  if (!file.startsWith(ROOT) || path.basename(file).startsWith(".") || file.endsWith("server.js")) return end(res, 404, "no encontrado");
  fs.readFile(file, (err, data) => {
    if (err) return end(res, 404, "no encontrado");
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(req.method === "HEAD" ? undefined : data);
  });
}).listen(PORT, "127.0.0.1", () => console.log(`Veta en http://localhost:${PORT}`));

function end(res, code, msg) {
  res.writeHead(code, { "content-type": "text/plain; charset=utf-8" });
  res.end(msg);
}
