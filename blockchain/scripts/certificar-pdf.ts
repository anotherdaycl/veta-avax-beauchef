import { ethers } from "hardhat";
import * as fs from "fs";

// Registra on-chain la huella (keccak256) de un PDF como certificación de un lote.
// Uso: PDF=../frontend/documentos-demo/Certificado_Origen_Cobre_Lote1.pdf LOT=1 npx hardhat run scripts/certificar-pdf.ts --network fuji
async function main() {
  const dep = JSON.parse(fs.readFileSync("../frontend/deployment.json", "utf8"));
  const bytes = fs.readFileSync(process.env.PDF!);
  const hash = ethers.keccak256(bytes);
  const passport = await ethers.getContractAt("VetaPassport", dep.address);
  const unAno = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  const tx = await passport.certify(BigInt(process.env.LOT!), hash, unAno);
  const r = await tx.wait();
  console.log(`hash ${hash}\ncertificado lote ${process.env.LOT} en bloque ${r!.blockNumber} — ${tx.hash}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
