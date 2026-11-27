import { ethers, network } from "hardhat";
import * as fs from "fs";

// Despliega VetaPassport y siembra dos cadenas de suministro reales con 4 actores:
//  1) Cobre: Chuquicamata → Ruta 5 → planta de cables Quilicura → obra Beauchef 850
//     (y un segundo despacho que queda EN TRÁNSITO a Concepción para aceptarlo en vivo).
//  2) Hormigón: cemento (La Calera) + árido (río Maipo) → planta Renca → obra Beauchef 850.
// Uso: npx hardhat run scripts/seed-mapa.ts --network fuji

const b32 = ethers.encodeBytes32String;
const doc = (s: string) => ethers.keccak256(ethers.toUtf8Bytes(s));
const g = (lat: number, lng: number) => [Math.round(lat * 1e6), Math.round(lng * 1e6)] as const;

async function main() {
  const provider = ethers.provider;
  const phrase = fs.readFileSync(".wallet-mnemonic.txt", "utf8").match(/Frase semilla: (.+)/)![1].trim();
  const w = (i: number) => ethers.HDNodeWallet.fromPhrase(phrase, undefined, `m/44'/60'/0'/0/${i}`).connect(provider);
  const [minera, transportista, fabricante, constructora] = [0, 1, 2, 3].map(w);
  const [deployer] = await ethers.getSigners();
  if (network.name === "hardhat") {
    // ensayo local: financiar a la minera desde la cuenta de prueba de Hardhat
    await (await deployer.sendTransaction({ to: minera.address, value: ethers.parseEther("10") })).wait();
  } else if (deployer.address !== minera.address) {
    throw new Error("La frase semilla no corresponde a PRIVATE_KEY");
  }

  const send = async (p: Promise<any>) => (await p).wait();

  // Fondos mínimos para que cada actor pague su gas
  for (const a of [transportista, fabricante, constructora]) {
    if ((await provider.getBalance(a.address)) < ethers.parseEther("0.01")) {
      await send(minera.sendTransaction({ to: a.address, value: ethers.parseEther("0.02") }));
    }
  }

  const passport = await ethers.deployContract("VetaPassport", [minera.address], minera);
  await passport.waitForDeployment();
  const addr = await passport.getAddress();
  console.log(`VetaPassport (${network.name}): ${addr}`);

  const R = {
    PRODUCER: await passport.PRODUCER_ROLE(), HANDLER: await passport.HANDLER_ROLE(),
    CERTIFIER: await passport.CERTIFIER_ROLE(),
  };
  await send(passport.grantRole(R.PRODUCER, minera.address));
  await send(passport.grantRole(R.CERTIFIER, minera.address));
  await send(passport.grantRole(R.HANDLER, transportista.address));
  await send(passport.grantRole(R.PRODUCER, fabricante.address));
  await send(passport.grantRole(R.HANDLER, fabricante.address));
  await send(passport.grantRole(R.HANDLER, constructora.address));

  const as = (s: any) => passport.connect(s) as any;
  const loc = (s: any, id: bigint, [lat, lng]: readonly [number, number], label: string) =>
    send(as(s).reportLocation(id, lat, lng, b32(label)));
  const nextId = async () => (await passport.nextId()) as bigint;

  // ── Cadena 1: cobre ────────────────────────────────────────────────────────
  const cobre = await nextId();
  await send(as(minera).registerLot(b32("COBRE CATODO"), 25_000_000n, doc("cert-cobre-chuqui"), "ipfs://demo/cobre"));
  await loc(minera, cobre, g(-22.3047, -68.902), "Mina Chuquicamata");
  const unAno = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  await send(as(minera).certify(cobre, doc("cert-origen-cochilco"), unAno));

  await send(as(minera).initiateTransfer(cobre, transportista.address));
  await send(as(transportista).acceptTransfer(cobre));
  await loc(transportista, cobre, g(-22.456, -68.9293), "Calama");
  await loc(transportista, cobre, g(-23.6509, -70.3975), "Antofagasta");
  await loc(transportista, cobre, g(-25.405, -70.485), "Taltal");
  await loc(transportista, cobre, g(-27.3668, -70.3323), "Copiapo");
  await loc(transportista, cobre, g(-29.9027, -71.2519), "La Serena");
  await loc(transportista, cobre, g(-31.911, -71.51), "Los Vilos");
  await send(as(transportista).initiateTransfer(cobre, fabricante.address));
  await send(as(fabricante).acceptTransfer(cobre));
  await loc(fabricante, cobre, g(-33.362, -70.728), "Planta cables Quilicura");
  await send(as(fabricante).updateStatus(cobre, 3, doc("orden-produccion-cables")));

  const cableObra = await nextId();
  await send(as(fabricante).split(cobre, [15_000_000n, 10_000_000n]));
  const cableSur = cableObra + 1n;
  console.log(`cobre=${cobre} cableObra=${cableObra} cableSur=${cableSur}`);

  await loc(fabricante, cableObra, g(-33.362, -70.728), "Planta cables Quilicura");
  await send(as(fabricante).initiateTransfer(cableObra, constructora.address));
  await loc(constructora, cableObra, g(-33.4372, -70.6506), "Centro Santiago");
  await send(as(constructora).acceptTransfer(cableObra));
  await loc(constructora, cableObra, g(-33.4578, -70.6634), "Obra Beauchef 850");
  await send(as(constructora).updateStatus(cableObra, 4, b32("Edificio B piso 3")));

  // Segundo despacho: queda en tránsito hacia Concepción (aceptarlo en vivo en la demo)
  await loc(fabricante, cableSur, g(-33.362, -70.728), "Planta cables Quilicura");
  await send(as(fabricante).initiateTransfer(cableSur, transportista.address));
  await loc(transportista, cableSur, g(-34.1708, -70.7444), "Rancagua");
  await loc(transportista, cableSur, g(-35.4264, -71.6554), "Talca");
  await loc(transportista, cableSur, g(-36.6066, -72.1034), "Chillan");

  // ── Cadena 2: hormigón ─────────────────────────────────────────────────────
  const cemento = await nextId();
  await send(as(fabricante).registerLot(b32("CEMENTO"), 40_000n, doc("cert-cemento"), "ipfs://demo/cemento"));
  await loc(fabricante, cemento, g(-32.787, -71.205), "Planta cemento La Calera");
  await loc(fabricante, cemento, g(-32.9, -71.0), "Ruta 5 Llay-Llay");
  const arido = await nextId();
  await send(as(fabricante).registerLot(b32("ARIDO"), 160_000n, doc("cert-arido"), "ipfs://demo/arido"));
  await loc(fabricante, arido, g(-33.62, -70.6), "Pozo arido Rio Maipo");
  await loc(fabricante, cemento, g(-33.405, -70.73), "Planta hormigon Renca");
  await loc(fabricante, arido, g(-33.405, -70.73), "Planta hormigon Renca");

  const hormigon = await nextId();
  await send(as(fabricante).merge([cemento, arido], b32("HORMIGON H30"), 200_000n, doc("dosificacion-h30"), "ipfs://demo/h30"));
  await loc(fabricante, hormigon, g(-33.405, -70.73), "Planta hormigon Renca");
  await send(as(fabricante).initiateTransfer(hormigon, constructora.address));
  await loc(constructora, hormigon, g(-33.4372, -70.6506), "Centro Santiago");
  await send(as(constructora).acceptTransfer(hormigon));
  await loc(constructora, hormigon, g(-33.4578, -70.6634), "Obra Beauchef 850");
  await send(as(constructora).updateStatus(hormigon, 4, b32("Losa Edificio B")));
  console.log(`cemento=${cemento} arido=${arido} hormigon=${hormigon}`);

  if (network.name === "hardhat") return;
  fs.writeFileSync("../frontend/deployment.json", JSON.stringify({
    network: network.name, chainId: Number((await provider.getNetwork()).chainId), address: addr,
    actors: { [minera.address]: "Codelco Chuquicamata", [transportista.address]: "Transportes Ruta 5",
      [fabricante.address]: "Fabricante Cables & Hormigón", [constructora.address]: "Constructora Beauchef" },
    lots: { cobre: Number(cobre), cableObra: Number(cableObra), cableSur: Number(cableSur), hormigon: Number(hormigon) },
  }, null, 2));
  console.log("frontend/deployment.json escrito");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
