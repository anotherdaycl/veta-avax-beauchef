import { time, loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import { ethers } from "hardhat";

// Status del contrato
const S = { Created: 0, InTransit: 1, Received: 2, Processed: 3, Installed: 4, Decommissioned: 5, Recycled: 6, Consumed: 7 };
const b32 = (s: string) => ethers.encodeBytes32String(s);
const DOC = ethers.keccak256(ethers.toUtf8Bytes("certificado-origen.pdf"));

import { deployVeta } from "./fixtures";

describe("VetaPassport — funcional", function () {
  async function conLote() {
    const f = await deployVeta();
    await f.passport.connect(f.minera).registerLot(b32("COBRE"), 1000, DOC, "ipfs://cobre");
    return { ...f, id: 1n };
  }

  describe("registro", function () {
    it("solo productores registran", async function () {
      const { passport, extrano, constructora } = await loadFixture(deployVeta);
      for (const s of [extrano, constructora]) {
        await expect(passport.connect(s).registerLot(b32("X"), 1, DOC, ""))
          .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
      }
    });

    it("rechaza cantidad 0", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      await expect(passport.connect(minera).registerLot(b32("X"), 0, DOC, ""))
        .to.be.revertedWithCustomError(passport, "InvalidQuantity");
    });

    it("guarda datos, dueño e historial inicial", async function () {
      const { passport, minera } = await loadFixture(conLote);
      const lot = await passport.getLot(1);
      expect(lot.owner).to.equal(minera.address);
      expect(lot.quantity).to.equal(1000);
      expect(lot.materialType).to.equal(b32("COBRE"));
      expect(lot.uri).to.equal("ipfs://cobre");
      expect(lot.status).to.equal(S.Created);
      expect(await passport.historyLength(1)).to.equal(1);
    });

    it("lotes inexistentes revierten", async function () {
      const { passport } = await loadFixture(conLote);
      await expect(passport.getLot(0)).to.be.revertedWithCustomError(passport, "LotNotFound");
      await expect(passport.getLot(2)).to.be.revertedWithCustomError(passport, "LotNotFound");
    });
  });

  describe("traspaso en dos pasos", function () {
    it("flujo completo: inicia, acepta y deja historial", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).initiateTransfer(id, transportista.address))
        .to.emit(passport, "TransferInitiated").withArgs(id, minera.address, transportista.address);
      let lot = await passport.getLot(id);
      expect(lot.owner).to.equal(minera.address);
      expect(lot.status).to.equal(S.InTransit);

      await expect(passport.connect(transportista).acceptTransfer(id))
        .to.emit(passport, "TransferAccepted").withArgs(id, minera.address, transportista.address);
      lot = await passport.getLot(id);
      expect(lot.owner).to.equal(transportista.address);
      expect(lot.status).to.equal(S.Received);

      const h = await passport.getHistory(id, 0, 10);
      expect(h.map((r: any) => Number(r.status))).to.deep.equal([S.Created, S.InTransit, S.Received]);
      expect(h[2].actor).to.equal(transportista.address);
      expect(h[2].counterparty).to.equal(minera.address);
    });

    it("rechaza destinatarios inválidos", async function () {
      const { passport, minera, extrano, certificador, id } = await loadFixture(conLote);
      for (const to of [ethers.ZeroAddress, minera.address, extrano.address, certificador.address]) {
        await expect(passport.connect(minera).initiateTransfer(id, to))
          .to.be.revertedWithCustomError(passport, "InvalidRecipient");
      }
    });

    it("solo el dueño inicia; solo el destinatario acepta", async function () {
      const { passport, minera, transportista, constructora, id } = await loadFixture(conLote);
      await expect(passport.connect(transportista).initiateTransfer(id, constructora.address))
        .to.be.revertedWithCustomError(passport, "NotLotOwner");
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await expect(passport.connect(constructora).acceptTransfer(id))
        .to.be.revertedWithCustomError(passport, "NotPendingOwner");
      await expect(passport.connect(minera).initiateTransfer(id, constructora.address))
        .to.be.revertedWithCustomError(passport, "TransferPending");
    });

    it("no se puede aceptar dos veces", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await passport.connect(transportista).acceptTransfer(id);
      await expect(passport.connect(transportista).acceptTransfer(id))
        .to.be.revertedWithCustomError(passport, "NoPendingTransfer");
    });

    it("cancelar restaura el estado previo", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await passport.connect(minera).updateStatus(id, S.Processed, ethers.ZeroHash);
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await passport.connect(minera).cancelTransfer(id);
      const lot = await passport.getLot(id);
      expect(lot.status).to.equal(S.Processed);
      expect(lot.pendingOwner).to.equal(ethers.ZeroAddress);
      await expect(passport.connect(transportista).acceptTransfer(id))
        .to.be.revertedWithCustomError(passport, "NoPendingTransfer");
      await expect(passport.connect(minera).cancelTransfer(id))
        .to.be.revertedWithCustomError(passport, "NoPendingTransfer");
    });

    it("si el receptor pierde su rol en tránsito, no puede aceptar", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await passport.revokeRole(await passport.HANDLER_ROLE(), transportista.address);
      await expect(passport.connect(transportista).acceptTransfer(id))
        .to.be.revertedWithCustomError(passport, "InvalidRecipient");
      await passport.connect(minera).cancelTransfer(id);
      expect((await passport.getLot(id)).owner).to.equal(minera.address);
    });
  });

  describe("ciclo de vida y reciclaje", function () {
    it("solo permite estados Processed/Installed/Decommissioned", async function () {
      const { passport, minera, id } = await loadFixture(conLote);
      for (const s of [S.Created, S.InTransit, S.Received, S.Recycled, S.Consumed]) {
        await expect(passport.connect(minera).updateStatus(id, s, ethers.ZeroHash))
          .to.be.revertedWithCustomError(passport, "InvalidStatus");
      }
      await expect(passport.connect(minera).updateStatus(id, 8, ethers.ZeroHash)).to.be.reverted;
    });

    it("no actualiza estado mientras está en tránsito", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await expect(passport.connect(minera).updateStatus(id, S.Processed, ethers.ZeroHash))
        .to.be.revertedWithCustomError(passport, "TransferPending");
    });

    it("de punta a punta: mina → obra → baja → reciclador", async function () {
      const { passport, minera, constructora, reciclador, id } = await loadFixture(conLote);
      await passport.connect(minera).initiateTransfer(id, constructora.address);
      await passport.connect(constructora).acceptTransfer(id);
      await passport.connect(constructora).updateStatus(id, S.Installed, b32("Torre A piso 3"));
      await passport.connect(constructora).updateStatus(id, S.Decommissioned, ethers.ZeroHash);
      await expect(passport.connect(constructora).updateStatus(id, S.Installed, ethers.ZeroHash))
        .to.be.revertedWithCustomError(passport, "InvalidStatus");
      await passport.connect(constructora).initiateTransfer(id, reciclador.address);
      await passport.connect(reciclador).acceptTransfer(id);
      expect((await passport.getLot(id)).status).to.equal(S.Decommissioned);
      await expect(passport.connect(reciclador).recycle(id, ethers.ZeroHash))
        .to.emit(passport, "LotRecycled");
      expect(await passport.recycledCount(reciclador.address)).to.equal(1);
      // Reciclado es terminal
      await expect(passport.connect(reciclador).initiateTransfer(id, constructora.address))
        .to.be.revertedWithCustomError(passport, "LotInactive");
      await expect(passport.connect(reciclador).recycle(id, ethers.ZeroHash))
        .to.be.revertedWithCustomError(passport, "NotDecommissioned");
    });

    it("no recicla sin rol ni sin estar de baja", async function () {
      const { passport, minera, reciclador, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).recycle(id, ethers.ZeroHash))
        .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
      await passport.connect(minera).initiateTransfer(id, reciclador.address);
      await passport.connect(reciclador).acceptTransfer(id);
      await expect(passport.connect(reciclador).recycle(id, ethers.ZeroHash))
        .to.be.revertedWithCustomError(passport, "NotDecommissioned");
    });
  });

  describe("split y merge", function () {
    it("split conserva cantidad y enlaza procedencia", async function () {
      const { passport, minera, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).split(id, [300, 200])).to.emit(passport, "LotSplit");
      expect((await passport.getLot(id)).quantity).to.equal(500);
      const c1 = await passport.getLot(2), c2 = await passport.getLot(3);
      expect(c1.quantity + c2.quantity).to.equal(500);
      expect(c1.parents).to.deep.equal([1n]);
      expect(c1.materialType).to.equal(b32("COBRE"));
      await passport.connect(minera).split(id, [250, 250]);
      const p = await passport.getLot(id);
      expect(p.quantity).to.equal(0);
      expect(p.status).to.equal(S.Consumed);
      await expect(passport.connect(minera).split(id, [1, 1]))
        .to.be.revertedWithCustomError(passport, "LotInactive");
    });

    it("split rechaza entradas inválidas", async function () {
      const { passport, minera, transportista, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).split(id, [1000]))
        .to.be.revertedWithCustomError(passport, "InvalidItemCount");
      await expect(passport.connect(minera).split(id, [500, 501]))
        .to.be.revertedWithCustomError(passport, "InvalidQuantity");
      await expect(passport.connect(minera).split(id, [500, 0]))
        .to.be.revertedWithCustomError(passport, "InvalidQuantity");
      await expect(passport.connect(transportista).split(id, [1, 1]))
        .to.be.revertedWithCustomError(passport, "NotLotOwner");
      // overflow de la suma: revierte por pánico aritmético
      await expect(passport.connect(minera).split(id, [ethers.MaxUint256, 2n])).to.be.reverted;
    });

    it("merge crea producto nuevo y consume insumos", async function () {
      const { passport, fabricante } = await loadFixture(deployVeta);
      await passport.connect(fabricante).registerLot(b32("CEMENTO"), 100, DOC, "");
      await passport.connect(fabricante).registerLot(b32("ARIDO"), 300, DOC, "");
      await expect(passport.connect(fabricante).merge([1, 2], b32("HORMIGON"), 400, DOC, "ipfs://h"))
        .to.emit(passport, "LotsMerged");
      const h = await passport.getLot(3);
      expect(h.parents).to.deep.equal([1n, 2n]);
      expect(h.materialType).to.equal(b32("HORMIGON"));
      expect((await passport.getLot(1)).status).to.equal(S.Consumed);
      expect((await passport.getLot(2)).status).to.equal(S.Consumed);
    });

    it("merge rechaza duplicados, ajenos, inactivos y en tránsito", async function () {
      const { passport, minera, fabricante, transportista } = await loadFixture(deployVeta);
      await passport.connect(fabricante).registerLot(b32("A"), 1, DOC, "");
      await passport.connect(fabricante).registerLot(b32("B"), 1, DOC, "");
      await passport.connect(minera).registerLot(b32("C"), 1, DOC, "");
      await passport.connect(fabricante).registerLot(b32("D"), 1, DOC, "");
      const m = (ids: number[]) => passport.connect(fabricante).merge(ids, b32("X"), 1, DOC, "");
      await expect(m([1, 1])).to.be.revertedWithCustomError(passport, "DuplicateLot");
      await expect(m([1, 3])).to.be.revertedWithCustomError(passport, "NotLotOwner");
      await expect(m([1, 99])).to.be.revertedWithCustomError(passport, "LotNotFound");
      await expect(m([1])).to.be.revertedWithCustomError(passport, "InvalidItemCount");
      await expect(passport.connect(fabricante).merge([1, 2], b32("X"), 0, DOC, ""))
        .to.be.revertedWithCustomError(passport, "InvalidQuantity");
      await passport.connect(fabricante).initiateTransfer(4, transportista.address);
      await expect(m([1, 4])).to.be.revertedWithCustomError(passport, "TransferPending");
      await m([1, 2]);
      await expect(m([1, 4])).to.be.revertedWithCustomError(passport, "LotInactive");
    });
  });

  describe("ubicación", function () {
    const CHUQUI = [-22290000, -68900000];
    it("dueño y receptor en tránsito reportan; extraños no", async function () {
      const { passport, minera, transportista, constructora, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).reportLocation(id, CHUQUI[0], CHUQUI[1], b32("Mina")))
        .to.emit(passport, "LocationReported").withArgs(id, minera.address, CHUQUI[0], CHUQUI[1], b32("Mina"));
      await expect(passport.connect(transportista).reportLocation(id, 0, 0, b32("x")))
        .to.be.revertedWithCustomError(passport, "NotLotOwner");
      await passport.connect(minera).initiateTransfer(id, transportista.address);
      await passport.connect(transportista).reportLocation(id, -23650000, -70400000, b32("Antofagasta"));
      await expect(passport.connect(constructora).reportLocation(id, 0, 0, b32("x")))
        .to.be.revertedWithCustomError(passport, "NotLotOwner");
      const locs = await passport.getLocations(id, 0, 10);
      expect(locs.length).to.equal(2);
      expect(locs[1].actor).to.equal(transportista.address);
      expect(locs[1].lat).to.equal(-23650000);
      expect(locs[1].label).to.equal(b32("Antofagasta"));
    });

    it("valida rango de coordenadas (bordes incluidos)", async function () {
      const { passport, minera, id } = await loadFixture(conLote);
      for (const [lat, lng] of [[90000000, 180000000], [-90000000, -180000000]]) {
        await passport.connect(minera).reportLocation(id, lat, lng, b32("borde"));
      }
      for (const [lat, lng] of [[90000001, 0], [-90000001, 0], [0, 180000001], [0, -180000001], [2147483647, -2147483648]]) {
        await expect(passport.connect(minera).reportLocation(id, lat, lng, b32("x")))
          .to.be.revertedWithCustomError(passport, "InvalidCoordinates");
      }
    });

    it("no reporta en lotes inactivos ni con pausa", async function () {
      const { passport, admin, minera, id } = await loadFixture(conLote);
      await passport.connect(admin).pause();
      await expect(passport.connect(minera).reportLocation(id, 0, 0, b32("x")))
        .to.be.revertedWithCustomError(passport, "EnforcedPause");
      await passport.connect(admin).unpause();
      await passport.connect(minera).split(id, [500, 500]);
      await expect(passport.connect(minera).reportLocation(id, 0, 0, b32("x")))
        .to.be.revertedWithCustomError(passport, "LotInactive");
    });
  });

  describe("certificaciones", function () {
    it("certifica, vence y se revoca", async function () {
      const { passport, certificador, id } = await loadFixture(conLote);
      expect(await passport.isCertified(id)).to.equal(false);
      const vence = (await time.latest()) + 1000;
      await passport.connect(certificador).certify(id, DOC, vence);
      expect(await passport.isCertified(id)).to.equal(true);
      await time.increaseTo(vence);
      expect(await passport.isCertified(id)).to.equal(false);

      await passport.connect(certificador).certify(id, DOC, (await time.latest()) + 1000);
      expect(await passport.isCertified(id)).to.equal(true);
      await passport.connect(certificador).revokeCertification(id, 1);
      expect(await passport.isCertified(id)).to.equal(false);
      await expect(passport.connect(certificador).revokeCertification(id, 1))
        .to.be.revertedWithCustomError(passport, "AlreadyRevoked");
      await expect(passport.connect(certificador).revokeCertification(id, 2))
        .to.be.revertedWithCustomError(passport, "CertificationNotFound");
    });

    it("solo certificadores certifican; solo el emisor o admin revoca", async function () {
      const { passport, admin, minera, certificador, id } = await loadFixture(conLote);
      await expect(passport.connect(minera).certify(id, DOC, (await time.latest()) + 100))
        .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
      await expect(passport.connect(certificador).certify(id, DOC, await time.latest()))
        .to.be.revertedWithCustomError(passport, "InvalidValidity");
      await passport.connect(certificador).certify(id, DOC, (await time.latest()) + 100);
      await passport.connect(certificador).certify(id, DOC, (await time.latest()) + 100);
      await expect(passport.connect(minera).revokeCertification(id, 0))
        .to.be.revertedWithCustomError(passport, "NotCertifier");
      await passport.connect(admin).revokeCertification(id, 0);
      expect((await passport.getCertifications(id))[0].revoked).to.equal(true);
    });
  });

  describe("pausa y administración", function () {
    it("pausa bloquea toda escritura y se reanuda", async function () {
      const { passport, admin, minera, transportista, certificador, extrano, id } = await loadFixture(conLote);
      await expect(passport.connect(extrano).pause())
        .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
      await passport.connect(admin).pause();
      const E = "EnforcedPause";
      await expect(passport.connect(minera).registerLot(b32("X"), 1, DOC, "")).to.be.revertedWithCustomError(passport, E);
      await expect(passport.connect(minera).initiateTransfer(id, transportista.address)).to.be.revertedWithCustomError(passport, E);
      await expect(passport.connect(minera).updateStatus(id, S.Processed, ethers.ZeroHash)).to.be.revertedWithCustomError(passport, E);
      await expect(passport.connect(minera).split(id, [1, 1])).to.be.revertedWithCustomError(passport, E);
      await expect(passport.connect(certificador).certify(id, DOC, (await time.latest()) + 100)).to.be.revertedWithCustomError(passport, E);
      // Lectura sigue funcionando
      expect((await passport.getLot(id)).owner).to.equal(minera.address);
      await passport.connect(admin).unpause();
      await passport.connect(minera).initiateTransfer(id, transportista.address);
    });

    it("solo el admin otorga roles", async function () {
      const { passport, minera, extrano } = await loadFixture(deployVeta);
      await expect(passport.connect(minera).grantRole(await passport.PRODUCER_ROLE(), extrano.address))
        .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
    });

    it("un rol revocado deja de operar", async function () {
      const { passport, minera } = await loadFixture(conLote);
      await passport.revokeRole(await passport.PRODUCER_ROLE(), minera.address);
      await expect(passport.connect(minera).registerLot(b32("X"), 1, DOC, ""))
        .to.be.revertedWithCustomError(passport, "AccessControlUnauthorizedAccount");
      // Pero sigue siendo dueño de su lote y puede actualizar su estado
      await passport.connect(minera).updateStatus(1, S.Processed, ethers.ZeroHash);
    });
  });
});
