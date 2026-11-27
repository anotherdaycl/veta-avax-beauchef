import { ethers } from "hardhat";
import * as fs from "fs";

// Demo en vivo: el transportista acepta el lote 3 (cable en tránsito al sur) y reporta su llegada a Concepción.
// El mapa (frontend) se actualiza solo en ~8 s.
// Uso: npx hardhat run scripts/en-vivo.ts --network fuji
async function main() {
  const dep = JSON.parse(fs.readFileSync("../frontend/deployment.json", "utf8"));
  const phrase = fs.readFileSync(".wallet-mnemonic.txt", "utf8").match(/Frase semilla: (.+)/)![1].trim();
  const transportista = ethers.HDNodeWallet.fromPhrase(phrase, undefined, "m/44'/60'/0'/0/1").connect(ethers.provider);
  const passport = (await ethers.getContractAt("VetaPassport", dep.address)).connect(transportista) as any;
  const id = dep.lots.cableSur;
  let tx = await passport.acceptTransfer(id);
  await tx.wait();
  console.log(`Lote ${id} aceptado por Transportes Ruta 5 — ${tx.hash}`);
  tx = await passport.reportLocation(id, -36826993, -73049800, ethers.encodeBytes32String("Concepcion"));
  await tx.wait();
  console.log(`Ubicación Concepción reportada — ${tx.hash}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
