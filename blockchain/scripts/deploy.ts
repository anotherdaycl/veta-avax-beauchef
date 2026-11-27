import { ethers, network } from "hardhat";

// Despliega VetaPassport con quien despliega como admin y le da todos los roles
// para poder hacer la demo con una sola wallet. En producción cada rol va a una wallet distinta.
async function main() {
  const [deployer] = await ethers.getSigners();
  const passport = await ethers.deployContract("VetaPassport", [deployer.address]);
  await passport.waitForDeployment();
  for (const role of ["PRODUCER_ROLE", "HANDLER_ROLE", "CERTIFIER_ROLE", "RECYCLER_ROLE"]) {
    await (await passport.grantRole(await (passport as any)[role](), deployer.address)).wait();
  }
  console.log(`VetaPassport desplegado en ${network.name}: ${passport.target}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
