import { ethers } from "hardhat";

export async function deployVeta() {
  const [admin, minera, fabricante, transportista, constructora, reciclador, certificador, extrano] =
    await ethers.getSigners();
  const passport = await ethers.deployContract("VetaPassport", [admin.address]);
  await passport.grantRole(await passport.PRODUCER_ROLE(), minera.address);
  await passport.grantRole(await passport.PRODUCER_ROLE(), fabricante.address);
  await passport.grantRole(await passport.HANDLER_ROLE(), transportista.address);
  await passport.grantRole(await passport.HANDLER_ROLE(), constructora.address);
  await passport.grantRole(await passport.RECYCLER_ROLE(), reciclador.address);
  await passport.grantRole(await passport.CERTIFIER_ROLE(), certificador.address);
  return { passport, admin, minera, fabricante, transportista, constructora, reciclador, certificador, extrano };
}
