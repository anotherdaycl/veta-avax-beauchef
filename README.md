<div align="center">

<img src="frontend/img/avax.svg" width="56" alt="Avalanche" />

# Veta

**Pasaporte de materiales on-chain**

Trazabilidad verificable del origen de los materiales, desde la mina hasta la obra, sobre Avalanche.

[Demo en vivo](https://veta-avax-beauchef.vercel.app) · [Video](#video) · [Contrato en Snowtrace](https://testnet.snowtrace.io/address/0xbf9f7834afa0644a9D7ba1af71bDA88C663c1803) · [Cómo correrlo](#cómo-correrlo)

![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Avalanche Fuji](https://img.shields.io/badge/Avalanche-Fuji%20testnet-E84142?logo=avalanche&logoColor=white)
![Tests](https://img.shields.io/badge/tests-37%20pasando-2ea44f)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-v5-4E5EE4?logo=openzeppelin&logoColor=white)

*Hackathon Beauchef · FCFM Universidad de Chile × Avalanche*

</div>

---

## El problema

Hoy el origen de un material se prueba con papeles: certificados en PDF que se pueden editar, guías de despacho que
nadie cruza y registros repartidos entre la minera, el transportista, el fabricante y la constructora. Nadie tiene la
historia completa, y cuando algo falla no hay cómo saber dónde.

| | Lo que cuesta hoy |
|---|---|
| **Fallas de calidad en construcción** | 15–25 % del costo de un proyecto en Chile. En una obra de US$20 M, entre US$3 y 5 M. |
| **Inspección técnica (ITO)** | 3–5 % del proyecto solo en verificar papeles y faenas. En US$20 M, US$0,6–1 M. |
| **Cobre sin trazabilidad** | Chile exportó ~US$54 mil millones en cobre en 2025, y la LME ya excluye marcas que no prueban origen responsable. |

## La solución

Veta le da a cada lote de material un **pasaporte digital en Avalanche**. Cada actor firma con su wallet lo que hace con
el lote, y nadie puede reescribir lo que firmó otro.

- **Registro de origen**: la minera o el fabricante crea el lote con material, cantidad, ubicación y documentos.
- **Custodia en dos pasos**: el lote cambia de manos solo cuando el receptor *acepta* con su propia firma.
- **Ubicación GPS**: el transportista reporta posiciones; el mapa muestra el recorrido real.
- **Certificados a prueba de adulteración**: el PDF se guarda por su huella (keccak256) y la huella queda firmada
  on-chain. Si alguien cambia una coma, la verificación falla.
- **Procedencia completa**: lotes divisibles (split) y combinables (merge), con árbol de origen hasta la mina.
- **Fin de vida**: baja y reciclaje quedan registrados.

## Demo

**App:** [veta-avax-beauchef.vercel.app](https://veta-avax-beauchef.vercel.app)

Lo que puedes hacer sin instalar nada:

1. Elegir un lote en el desplegable y ver su recorrido en el mapa (mina → transporte → fábrica → obra).
2. **Verificar documento**: arrastrar un PDF sobre la página. Prueba con los dos archivos de
   [`frontend/documentos-demo/`](frontend/documentos-demo/): el original sale ✅ auténtico; el adulterado (solo cambia
   "99,99 %" por "99,98 %") sale ❌.
3. **Ver PDF** de una certificación: el navegador descarga el archivo, recalcula su huella y la compara con la firmada
   en Avalanche antes de mostrarlo.

Para firmar acciones (registrar, despachar, aceptar, certificar) se necesita
[Core Wallet](https://core.app) en la red **Avalanche Fuji** y una cuenta con rol en el contrato.

## Video

El video de la presentación (3:50) está en [`video/Veta_demo_Hackathon_Beauchef.mp4`](video/Veta_demo_Hackathon_Beauchef.mp4). Se hizo con este mismo repo: slides en HTML, narración con ElevenLabs, grabación automática de la app en Fuji con Playwright y montaje con ffmpeg (ver [`video/`](video/)).

## Arquitectura

```mermaid
flowchart LR
  subgraph Actores["Actores con wallet Core"]
    M["Minera<br/>PRODUCER · CERTIFIER"]
    T["Transportista<br/>HANDLER"]
    F["Fabricante<br/>PRODUCER"]
    C["Constructora<br/>HANDLER · RECYCLER"]
  end
  subgraph Chain["Avalanche C-Chain"]
    MP[("VetaPassport")]
  end
  subgraph Nav["Navegador"]
    UI["Veta<br/>HTML + Leaflet + ethers.js"]
    V["Verificador<br/>keccak256 local"]
  end
  D[("Documentos<br/>direccionados por hash")]

  M -- firma tx --> MP
  T -- firma tx --> MP
  F -- firma tx --> MP
  C -- firma tx --> MP
  UI -- lee estado y eventos --> MP
  UI -- PDF por huella --> D
  V -- compara huella --> MP
```

- **Sin backend propio**: la app lee directo del RPC público de Avalanche. El estado vive en la cadena.
- **Documentos fuera de la cadena, huella dentro**: solo el hash del PDF va on-chain (barato y privado); el archivo se
  guarda con su hash como nombre, igual que IPFS.
- **Gas acotado**: split y merge tienen tope de 20 para que cualquier operación quepa en un bloque.

## Contrato: `VetaPassport`

[`blockchain/contracts/VetaPassport.sol`](blockchain/contracts/VetaPassport.sol)
· Desplegado en Fuji: [`0xbf9f…1803`](https://testnet.snowtrace.io/address/0xbf9f7834afa0644a9D7ba1af71bDA88C663c1803)

| Rol | Quién | Puede |
|---|---|---|
| `PRODUCER` | Minera, fabricante | Registrar lotes, dividir y combinar |
| `HANDLER` | Transportista, constructora | Recibir y despachar lotes, reportar ubicación |
| `CERTIFIER` | Laboratorio, certificadora | Certificar con documento y vencimiento, revocar |
| `RECYCLER` | Gestor de residuos | Reciclar lotes dados de baja |
| `PAUSER` | Administración | Pausa de emergencia |

| Función | Qué hace |
|---|---|
| `registerLot` | Crea un lote con material, cantidad, unidad, origen, hash y URI de documento |
| `initiateTransfer` / `acceptTransfer` / `cancelTransfer` | Traspaso de custodia en dos pasos |
| `reportLocation` | Lat/lng en microgrados (int32), validado por rango |
| `updateStatus` | Creado → En tránsito → Recibido → Procesado → Instalado → Dado de baja (terminal); split/merge marcan el padre como Consumido |
| `split` / `merge` | Divide (≤20) o combina (≤20) lotes conservando la cantidad y el árbol `parents` |
| `certify` / `revokeCertification` / `isCertified` | Certificaciones con huella del PDF y vencimiento |
| `recycle` | Marca como Reciclado un lote dado de baja |
| `getLot` / `getHistory` / `getLocations` / `getCertifications` | Lectura, con paginación (≤100) |

Errores custom en vez de strings (más baratos y claros), `AccessControl` y `Pausable` de OpenZeppelin v5.

### Pruebas

37 tests en Hardhat (`npm test`):

- **Unitarios** ([`VetaPassport.ts`](blockchain/test/VetaPassport.ts)): cada regla y cada error.
- **Estrés** ([`VetaPassport.stress.ts`](blockchain/test/VetaPassport.stress.ts)):
  gas máximo de split/merge contra el límite de bloque de Avalanche, 1.000 registros con costo constante, 300 traspasos
  con paginación, cadena de procedencia de 120 generaciones, conservación de masa en 400 splits aleatorios, y
  3 × 600 operaciones aleatorias (válidas e inválidas) contra un modelo espejo en JS.
- **Hallazgo**: un split de 50 costaba 15,7 M de gas y no cabía en un bloque. Se bajó el tope a 20 y se dejó de copiar
  la URI a los hijos: 5,0 M.

## Cómo correrlo

Requisitos: Node 18+.

```bash
# 1. Contrato
cd blockchain
npm install
npm test                      # 37 tests
cp .env.example .env          # PRIVATE_KEY de una wallet SOLO de pruebas, con AVAX de Fuji
npm run deploy:fuji

# Sembrar datos de demo (4 actores, cadenas de cobre y hormigón) y reescribir frontend/deployment.json
npx hardhat run scripts/seed-mapa.ts --network fuji

# 2. App
cd ../frontend
node server.js                # http://localhost:8787 (sirve la app y acepta subir PDFs por huella)
```

AVAX de prueba: [faucet de Builder Hub](https://build.avax.network/console/primary-network/faucet).
Más detalle de la app, guion de demo por roles y modo fraude en [`frontend/README.md`](frontend/README.md).

## Estructura

```
.
├── frontend/                     App web (Veta)
│   ├── index.html                Mapa, lotes, verificador, acciones con Core Wallet
│   ├── config.js                 Dirección + ABI mínima (generado desde deployment.json)
│   ├── documentos/               PDFs certificados, nombrados por su keccak256
│   ├── documentos-demo/          Certificado original y adulterado para probar el verificador
│   └── server.js                 Servidor local con subida de PDFs verificada por huella
├── blockchain/                   Contrato, tests y scripts (Hardhat)
│   ├── contracts/VetaPassport.sol
│   ├── test/
│   └── scripts/                  deploy, seed, demo en vivo, certificar PDF, generar certificado
├── video/                        Video final, slides, guion, narración y herramientas de grabación/montaje
├── vercel.json                   Publicación estática de frontend/
└── LICENSE
```

## Seguridad y alcance

- Proyecto de hackathon desplegado **solo en testnet** (Fuji). No usar con fondos reales sin auditoría.
- Las claves de las wallets de demo no están en el repositorio (`.env` y `.wallets-*.txt` están en `.gitignore`).
- En la versión publicada en Vercel no hay servidor de archivos: al certificar se firma la huella on-chain y el PDF se
  verifica arrastrándolo. Para producción, el repositorio de documentos va en IPFS o almacenamiento con hash.
- Los nombres de empresas en los datos de demo son ilustrativos.

## Créditos

Mapas con Leaflet y teselas de Esri. Logos de Avalanche, FCFM y Codelco usados en el contexto de la hackathon.

## Licencia

[MIT](LICENSE) © 2026 Ignacio Peredo
