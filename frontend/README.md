# Veta — pasaporte de materiales on-chain (frontend)

Mapa del recorrido de cada lote, leído en vivo desde el contrato VetaPassport en Avalanche Fuji.
Sin backend: HTML + Leaflet + ethers.js. Se refresca cada 8 s.

## Abrir
```bash
cd frontend
node server.js
# abrir http://localhost:8787
```
`server.js` sirve la web y guarda PDFs en `documentos/<hash>.pdf` solo si su keccak256 coincide con el nombre (como IPFS).

## Demo en vivo (durante la presentación)
Con el mapa abierto en el lote #3 (cable en tránsito al sur):
```bash
cd blockchain
npx hardhat run scripts/en-vivo.ts --network fuji
```
En ~8 s el lote pasa a "Recibido" y aparece Concepción en el mapa. (Solo se puede hacer una vez; para repetir, volver a sembrar con `scripts/seed-mapa.ts`.)

## Volver a sembrar datos
`npx hardhat run scripts/seed-mapa.ts --network fuji` despliega un contrato nuevo, crea las dos cadenas (cobre y hormigón)
y reescribe `deployment.json`. Luego regenerar `config.js` (ver comando en el README principal).

## Verificar documentos
Botón **🔍 Verificar documento** (o arrastrar un archivo sobre la página). Calcula el keccak256 del archivo en el navegador
y lo busca entre los documentos y certificaciones registrados on-chain.
- `documentos-demo/Certificado_Origen_Cobre_Lote1.pdf` → ✅ auténtico (certificación del lote #1, con bloque y transacción).
- `documentos-demo/Certificado_Origen_Cobre_Lote1_ADULTERADO.pdf` → ❌ (solo cambia "99,99 %" por "99,98 %").
Registrar otro PDF: `PDF=ruta.pdf LOT=1 npx hardhat run scripts/certificar-pdf.ts --network fuji`.

## Core Wallet
1. Core Wallet (extensión de Chrome de Ava Labs).
2. Importar las wallets de demo en Core (claves en `blockchain/.wallets-demo.txt`, solo testnet).
3. "Conectar con Core": agrega/cambia a Avalanche Fuji automáticamente y muestra las acciones de esa wallet:
   aceptar lotes que vienen hacia ti, reportar ubicación GPS, marcar instalado.
Demo sugerida: importar **Transportes Ruta 5** y aceptar el lote #3 en vivo.

## Ver certificados (PDF)
Los PDFs se guardan en `documentos/<hash>.pdf` (direccionado por contenido, como IPFS). Al abrir "Ver PDF" el navegador
descarga el archivo, recalcula su keccak256 y lo compara con la huella de la certificación on-chain antes de mostrarlo.
Los lotes derivados (split/merge) muestran el certificado heredado de su origen.
Para agregar uno: registrar con `scripts/certificar-pdf.ts` y copiar el PDF a `documentos/<hash>.pdf`.


## Guion de demo por roles (≈3 min, cambiando de cuenta en Core)
1. **Codelco Chuquicamata** (Administrador · Productor · Certificador): *Registrar lote* → cobre cátodo, 25 t, Mina Chuquicamata,
   adjuntar `documentos-demo/Certificado_Origen_Cobre_Lote1.pdf` → firma 3 transacciones. Luego *Despachar a… Transportes Ruta 5*.
2. **Transportes Ruta 5**: *Aceptar recepción* → *Reportar ubicación* (Antofagasta…) → *Despachar a… Constructora Beauchef*.
3. **Constructora Beauchef** (Transporte/recepción · Reciclador): *Aceptar* → *Marcar instalado* (opcional: *Dar de baja* → *Reciclar*).
4. **Fabricante**: modo fraude oculto con *Ctrl+Shift+F* (sin botón visible) → despachar lote ajeno / recibir lote ajeno / certificado falso / cambiar origen → todos rechazados
   por el contrato (sin firmar ni gastar).
5. Cierre: *Verificar documento* con el PDF ADULTERADO (❌) y *Ver PDF* del lote nuevo (✅).
El lote 3 sigue pendiente para Transportes Ruta 5 (alternativa corta al paso 1).
