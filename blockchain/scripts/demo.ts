import { ethers } from "hardhat";

// Uso: CONTRACT=0x... npx hardhat run scripts/demo.ts --network fuji
// Registra un lote de cobre, lo certifica y lo divide en 3 despachos.
async function main() {
  const passport = await ethers.getContractAt("VetaPassport", process.env.CONTRACT!);
  const b32 = ethers.encodeBytes32String;
  const doc = ethers.keccak256(ethers.toUtf8Bytes("certificado-origen-cobre.pdf"));

  const id = await passport.nextId();
  await (await passport.registerLot(b32("COBRE"), 25_000_000n, doc, "ipfs://demo-cobre")).wait();
  console.log(`lote ${id} registrado (25 t de cobre)`);

  const unAno = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  await (await passport.certify(id, doc, unAno)).wait();
  console.log(`certificado: ${await passport.isCertified(id)}`);

  const tx = await passport.split(id, [10_000_000n, 10_000_000n, 5_000_000n]);
  await tx.wait();
  console.log(`dividido en lotes ${id + 1n}, ${id + 2n}, ${id + 3n} — tx ${tx.hash}`);

  const h = await passport.getHistory(id, 0, 10);
  console.log(`historial lote ${id}:`, h.map((r: any) => Number(r.status)));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
