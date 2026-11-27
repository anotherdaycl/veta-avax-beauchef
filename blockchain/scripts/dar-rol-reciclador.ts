import { ethers } from "hardhat";
import * as fs from "fs";

// Otorga RECYCLER_ROLE a la Constructora (cierra el ciclo: de baja → reciclado). Firma el admin (Codelco Chuquicamata).
async function main() {
  const dep = JSON.parse(fs.readFileSync("../frontend/deployment.json", "utf8"));
  const constructora = Object.entries(dep.actors).find(([, n]) => n === "Constructora Beauchef")![0];
  const passport = await ethers.getContractAt("VetaPassport", dep.address);
  const tx = await passport.grantRole(await passport.RECYCLER_ROLE(), constructora);
  await tx.wait();
  console.log(`RECYCLER_ROLE → ${constructora} (${tx.hash})`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
