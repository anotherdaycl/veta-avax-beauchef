import { time, loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import { ethers } from "hardhat";
import { deployVeta } from "./fixtures";

const S = { Created: 0, InTransit: 1, Received: 2, Processed: 3, Installed: 4, Decommissioned: 5, Recycled: 6, Consumed: 7 };
const b32 = (s: string) => ethers.encodeBytes32String(s);
const DOC = ethers.keccak256(ethers.toUtf8Bytes("doc"));
// Límite de gas por bloque de la C-Chain de Avalanche (conservador)
const AVAX_BLOCK_GAS = 15_000_000n;

// PRNG determinista para que cada corrida sea reproducible
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(xs: T[]) => xs[Math.floor(next() * xs.length)],
    chance: (p: number) => next() < p,
  };
}

async function gasOf(txp: Promise<any>) {
  const r = await (await txp).wait();
  return r!.gasUsed as bigint;
}

describe("VetaPassport — estrés", function () {
  this.timeout(600_000);

  describe("límites de gas", function () {
    it("split al máximo (MAX_SPLIT) cabe holgado en un bloque de Avalanche; MAX_SPLIT+1 revierte", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      const max = Number(await passport.MAX_SPLIT());
      await passport.connect(minera).registerLot(b32("COBRE"), 10n ** 30n, DOC, "ipfs://" + "x".repeat(46));
      const gas = await gasOf(passport.connect(minera).split(1, Array(max).fill(1000)));
      console.log(`      split x${max}: ${gas} gas`);
      expect(gas).to.be.lessThan(AVAX_BLOCK_GAS / 2n);
      await expect(passport.connect(minera).split(1, Array(max + 1).fill(1)))
        .to.be.revertedWithCustomError(passport, "InvalidItemCount");
    });

    it("merge al máximo (MAX_MERGE) cabe en un bloque; MAX_MERGE+1 revierte", async function () {
      const { passport, fabricante } = await loadFixture(deployVeta);
      const max = Number(await passport.MAX_MERGE());
      for (let i = 0; i < max + 1; i++) await passport.connect(fabricante).registerLot(b32("IN"), 5, DOC, "");
      const ids = Array.from({ length: max + 1 }, (_, i) => i + 1);
      await expect(passport.connect(fabricante).merge(ids, b32("OUT"), 1, DOC, ""))
        .to.be.revertedWithCustomError(passport, "InvalidItemCount");
      const gas = await gasOf(passport.connect(fabricante).merge(ids.slice(0, max), b32("OUT"), 1, DOC, ""));
      console.log(`      merge x${max}: ${gas} gas`);
      expect(gas).to.be.lessThan(AVAX_BLOCK_GAS / 2n);
      expect((await passport.getLot(max + 2)).parents.length).to.equal(max);
    });

    it("el costo de registrar NO crece con el tamaño del sistema (1.000 lotes)", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      const N = 1000;
      const gases: bigint[] = [];
      for (let i = 0; i < N; i++) {
        gases.push(await gasOf(passport.connect(minera).registerLot(b32("ACERO"), 1000, DOC, "ipfs://lote")));
      }
      expect(await passport.nextId()).to.equal(N + 1);
      // el primero paga inicializar nextId desde 1 → comparar desde el 2°
      const first = gases[1], last = gases[N - 1];
      console.log(`      registro #2: ${first} gas, registro #${N}: ${last} gas`);
      expect(last).to.equal(first);
      expect((await passport.getLot(N)).owner).to.equal(minera.address);
    });

    it("URI muy larga (2 KB) se guarda íntegra", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      const uri = "ipfs://" + "q".repeat(2048);
      await passport.connect(minera).registerLot(b32("X"), 1, DOC, uri);
      expect((await passport.getLot(1)).uri).to.equal(uri);
    });
  });

  describe("volumen", function () {
    it("300 traspasos de ida y vuelta: historial completo y paginación exacta", async function () {
      const { passport, minera, transportista, constructora } = await loadFixture(deployVeta);
      await passport.connect(minera).registerLot(b32("COBRE"), 1, DOC, "");
      const actores = [minera, transportista, constructora];
      let owner = 0;
      const ROUNDS = 150; // cada ronda = initiate + accept
      for (let i = 0; i < ROUNDS; i++) {
        const to = (owner + 1) % 3;
        await passport.connect(actores[owner]).initiateTransfer(1, actores[to].address);
        await passport.connect(actores[to]).acceptTransfer(1);
        owner = to;
      }
      const len = Number(await passport.historyLength(1));
      expect(len).to.equal(1 + ROUNDS * 2);

      // Recorrer todo el historial en páginas de 100 y validar consistencia
      const all: any[] = [];
      for (let off = 0; off < len; off += 100) all.push(...(await passport.getHistory(1, off, 100)));
      expect(all.length).to.equal(len);
      for (let i = 1; i < len; i += 2) {
        expect(all[i].status).to.equal(S.InTransit);
        expect(all[i + 1].status).to.equal(S.Received);
        expect(all[i + 1].counterparty).to.equal(all[i].actor); // quien recibe registra a quien entregó
      }
      expect((await passport.getLot(1)).owner).to.equal(actores[owner].address);

      await expect(passport.getHistory(1, 0, 101)).to.be.revertedWithCustomError(passport, "PageTooLarge");
      expect((await passport.getHistory(1, len, 10)).length).to.equal(0);
      expect((await passport.getHistory(1, len - 3, 100)).length).to.equal(3);
    });

    it("500 reportes GPS: paginación exacta y costo constante", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      await passport.connect(minera).registerLot(b32("COBRE"), 1, DOC, "");
      const r = rng(99);
      const pts: [number, number][] = [];
      const gases: bigint[] = [];
      for (let i = 0; i < 500; i++) {
        const p: [number, number] = [r.int(-90_000_000, 90_000_000), r.int(-180_000_000, 180_000_000)];
        pts.push(p);
        gases.push(await gasOf(passport.connect(minera).reportLocation(1, p[0], p[1], b32("p" + i))));
      }
      expect(await passport.locationCount(1)).to.equal(500);
      const all: any[] = [];
      for (let off = 0; off < 500; off += 100) all.push(...(await passport.getLocations(1, off, 100)));
      all.forEach((l, i) => {
        expect(Number(l.lat)).to.equal(pts[i][0]);
        expect(Number(l.lng)).to.equal(pts[i][1]);
      });
      const [mn, mx] = [gases.slice(1).reduce((a, b) => (a < b ? a : b)), gases.slice(1).reduce((a, b) => (a > b ? a : b))];
      console.log(`      reporte GPS: ${mn}–${mx} gas`);
      expect(mx - mn).to.be.lessThan(1500n); // solo varía por bytes de calldata (~1%)
    });

    it("cadena de procedencia de 120 generaciones se recorre hasta el origen", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      const GEN = 120;
      await passport.connect(minera).registerLot(b32("COBRE"), 2n ** 200n, DOC, "");
      let current = 1n;
      for (let g = 0; g < GEN; g++) {
        const q = (await passport.getLot(current)).quantity;
        await passport.connect(minera).split(current, [q / 2n, q - q / 2n]);
        current = (await passport.nextId()) - 2n; // primer hijo
      }
      let steps = 0, id = current;
      while (true) {
        const lot = await passport.getLot(id);
        if (lot.parents.length === 0) break;
        id = lot.parents[0];
        steps++;
      }
      expect(id).to.equal(1n);
      expect(steps).to.equal(GEN);
      expect((await passport.getLot(current)).quantity).to.equal(2n ** 200n / 2n ** BigInt(GEN));
    });

    it("conservación de masa: 400 splits aleatorios nunca crean ni pierden material", async function () {
      const { passport, minera } = await loadFixture(deployVeta);
      const r = rng(42);
      const TOTAL = 10n ** 24n;
      await passport.connect(minera).registerLot(b32("LITIO"), TOTAL, DOC, "");
      const vivos = new Map<bigint, bigint>([[1n, TOTAL]]);
      for (let i = 0; i < 400; i++) {
        const candidatos = [...vivos.entries()].filter(([, q]) => q >= 2n);
        if (candidatos.length === 0) break;
        const [id, q] = r.pick(candidatos);
        const n = r.int(2, Math.min(8, Number(q > 8n ? 8n : q)));
        // cortes aleatorios que suman <= q
        const qs: bigint[] = [];
        let restante = q;
        for (let k = 0; k < n; k++) {
          const maxk = restante - BigInt(n - k - 1);
          const v = k === n - 1 && r.chance(0.5) ? maxk : 1n + (BigInt(Math.floor(r.next() * 1e9)) * (maxk - 1n)) / 1_000_000_000n;
          qs.push(v);
          restante -= v;
        }
        const firstChild = await passport.nextId();
        await passport.connect(minera).split(id, qs);
        const sum = qs.reduce((a, b) => a + b, 0n);
        if (q - sum === 0n) vivos.delete(id);
        else vivos.set(id, q - sum);
        qs.forEach((v, k) => vivos.set(firstChild + BigInt(k), v));
      }
      // Verificar contra la cadena: suma de todos los lotes = TOTAL
      let suma = 0n;
      const n = Number(await passport.nextId());
      for (let id = 1; id < n; id++) {
        const lot = await passport.getLot(id);
        suma += lot.quantity;
        expect(lot.quantity).to.equal(vivos.get(BigInt(id)) ?? 0n);
        if (lot.quantity === 0n) expect(lot.status).to.equal(S.Consumed);
      }
      console.log(`      ${n - 1} lotes generados; suma = total ✔`);
      expect(suma).to.equal(TOTAL);
    });
  });

  describe("simulación aleatoria contra modelo espejo", function () {
    // Cada operación aleatoria (válida o no) se predice con un modelo en JS que replica
    // las reglas del contrato. Si el modelo dice "debe fallar", el contrato debe revertir;
    // si dice "debe funcionar", debe funcionar y el estado debe coincidir exactamente.
    type MLot = { owner: string; pending: string; status: number; before: number; qty: bigint; hist: number; parents: bigint[] };

    for (const seed of [1, 7, 2026]) {
      it(`600 operaciones caóticas (semilla ${seed}) sin divergencias`, async function () {
        const f = await deployVeta();
        const { passport, admin } = f;
        const signers = await ethers.getSigners();
        const extra = signers[8]; // handler cuyo rol se otorga/revoca durante la simulación
        const HANDLER = await passport.HANDLER_ROLE();
        const roles = new Map<string, Set<string>>();
        const give = (a: string, role: string) => (roles.get(a) ?? roles.set(a, new Set()).get(a)!).add(role);
        give(f.minera.address, "P"); give(f.fabricante.address, "P");
        give(f.transportista.address, "H"); give(f.constructora.address, "H");
        give(f.reciclador.address, "R"); give(f.certificador.address, "C");
        const has = (a: string, r: string) => roles.get(a)?.has(r) ?? false;
        const isActor = (a: string) => has(a, "P") || has(a, "H") || has(a, "R");
        const actors = [f.minera, f.fabricante, f.transportista, f.constructora, f.reciclador, f.certificador, f.extrano, extra];

        const r = rng(seed);
        const lots = new Map<bigint, MLot>();
        let nextId = 1n;
        let paused = false;
        const stats = { ok: 0, rev: 0 } as any;
        const Z = ethers.ZeroAddress;
        const active = (l: MLot) => l.status !== S.Recycled && l.status !== S.Consumed;

        const pickId = () => {
          if (lots.size === 0 || r.chance(0.07)) return r.pick([0n, nextId, nextId + 9n]);
          return r.pick([...lots.keys()]);
        };
        const pickCaller = (id: bigint, prefer?: string) => {
          const l = lots.get(id);
          const pref = prefer ?? l?.owner;
          if (pref && r.chance(0.75)) return actors.find((a) => a.address === pref) ?? r.pick(actors);
          return r.pick(actors);
        };

        const run = async (name: string, shouldPass: boolean, send: () => Promise<any>, apply: () => void) => {
          const label = `${name} → esperado ${shouldPass ? "OK" : "REVERT"}`;
          if (shouldPass) {
            try { await (await send()).wait(); } catch (e: any) { throw new Error(`${label}, pero revirtió: ${e.message}`); }
            apply();
            stats.ok++;
          } else {
            let reverted = false;
            try { await (await send()).wait(); } catch { reverted = true; }
            if (!reverted) throw new Error(`${label}, pero se ejecutó`);
            stats.rev++;
          }
          stats[name] = (stats[name] ?? 0) + 1;
        };

        const compareAll = async () => {
          expect(await passport.nextId()).to.equal(nextId);
          for (const [id, m] of lots) {
            const c = await passport.getLot(id);
            const ctx = `lote ${id}`;
            expect(c.owner, ctx).to.equal(m.owner);
            expect(c.pendingOwner, ctx).to.equal(m.pending);
            expect(Number(c.status), ctx).to.equal(m.status);
            expect(c.quantity, ctx).to.equal(m.qty);
            expect([...c.parents], ctx).to.deep.equal(m.parents);
            expect(Number(await passport.historyLength(id)), ctx).to.equal(m.hist);
            expect(Number(await passport.locationCount(id)), ctx).to.equal((m as any).locs ?? 0);
          }
        };

        const newLot = (owner: string, qty: bigint, parents: bigint[] = []) => {
          lots.set(nextId, { owner, pending: Z, status: S.Created, before: S.Created, qty, hist: 1, parents });
          return nextId++;
        };

        for (let step = 0; step < 600; step++) {
          const op = r.int(0, 99);

          if (op < 14) {
            const who = r.chance(0.7) ? r.pick([f.minera, f.fabricante]) : r.pick(actors);
            const qty = r.chance(0.08) ? 0n : BigInt(r.int(1, 1_000_000));
            await run("registrar", !paused && has(who.address, "P") && qty > 0n,
              () => passport.connect(who).registerLot(b32("MAT"), qty, DOC, "ipfs://x"),
              () => newLot(who.address, qty));
          } else if (op < 32) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id);
            const to = r.chance(0.08) ? Z : r.pick(actors).address;
            const ok = !paused && !!l && l.owner === who.address && active(l) && l.pending === Z &&
              to !== Z && to !== who.address && isActor(to);
            await run("iniciar traspaso", ok, () => passport.connect(who).initiateTransfer(id, to),
              () => { l!.pending = to; l!.before = l!.status; l!.status = S.InTransit; l!.hist++; });
          } else if (op < 50) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id, l?.pending !== Z ? l?.pending : undefined);
            const ok = !paused && !!l && l.pending !== Z && l.pending === who.address && isActor(who.address);
            await run("aceptar traspaso", ok, () => passport.connect(who).acceptTransfer(id),
              () => {
                l!.owner = who.address; l!.pending = Z;
                l!.status = l!.before === S.Decommissioned ? S.Decommissioned : S.Received; l!.hist++;
              });
          } else if (op < 55) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id);
            const ok = !paused && !!l && l.owner === who.address && l.pending !== Z;
            await run("cancelar traspaso", ok, () => passport.connect(who).cancelTransfer(id),
              () => { l!.pending = Z; l!.status = l!.before; l!.hist++; });
          } else if (op < 67) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id);
            const st = r.chance(0.85) ? r.pick([S.Processed, S.Installed, S.Decommissioned]) : r.int(0, 7);
            const ok = !paused && !!l && l.owner === who.address && active(l) && l.pending === Z &&
              l.status !== S.Decommissioned && [S.Processed, S.Installed, S.Decommissioned].includes(st);
            await run("actualizar estado", ok, () => passport.connect(who).updateStatus(id, st, DOC),
              () => { l!.status = st; l!.hist++; });
          } else if (op < 72) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id);
            const ok = !paused && has(who.address, "R") && !!l && l.owner === who.address && l.status === S.Decommissioned;
            await run("reciclar", ok, () => passport.connect(who).recycle(id, DOC),
              () => { l!.status = S.Recycled; l!.hist++; });
          } else if (op < 84) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id);
            const n = r.chance(0.1) ? r.pick([0, 1, 21]) : r.int(2, 6);
            const base = l && l.qty > 0n ? l.qty : 10n;
            const qs = Array.from({ length: n }, () =>
              r.chance(0.05) ? 0n : 1n + BigInt(Math.floor(r.next() * Number(base > 2n ** 50n ? 2n ** 50n : base))) / BigInt(n));
            const sum = qs.reduce((a, b) => a + b, 0n);
            const ok = !paused && !!l && l.owner === who.address && n >= 2 && n <= 20 && active(l) &&
              l.pending === Z && qs.every((q) => q > 0n) && sum <= l.qty;
            await run("dividir", ok, () => passport.connect(who).split(id, qs), () => {
              l!.qty -= sum;
              qs.forEach((q) => newLot(who.address, q, [id]));
              if (l!.qty === 0n) { l!.status = S.Consumed; l!.hist++; }
            });
          } else if (op < 92) {
            const who = r.pick(actors);
            const propios = [...lots.entries()].filter(([, l]) => l.owner === who.address).map(([id]) => id);
            const n = r.chance(0.1) ? r.pick([0, 1, 21]) : r.int(2, 4);
            const ids: bigint[] = Array.from({ length: n }, () =>
              propios.length && r.chance(0.85) ? r.pick(propios) : pickId());
            const qty = r.chance(0.05) ? 0n : BigInt(r.int(1, 5000));
            const unique = new Set(ids).size === ids.length;
            const ok = !paused && n >= 2 && n <= 20 && qty > 0n && unique && ids.every((id) => {
              const l = lots.get(id);
              return !!l && l.owner === who.address && active(l) && l.pending === Z;
            });
            await run("combinar", ok, () => passport.connect(who).merge(ids, b32("MIX"), qty, DOC, ""), () => {
              newLot(who.address, qty, [...ids]);
              ids.forEach((id) => { const l = lots.get(id)!; l.status = S.Consumed; l.hist++; });
            });
          } else if (op < 94) {
            const id = pickId(), l = lots.get(id), who = pickCaller(id, l?.pending !== Z && r.chance(0.5) ? l?.pending : undefined);
            const lat = r.chance(0.1) ? 95_000_000 : r.int(-90_000_000, 90_000_000);
            const lng = r.int(-180_000_000, 180_000_000);
            const ok = !paused && !!l && (l.owner === who.address || l.pending === who.address) && active(l) && lat <= 90_000_000;
            await run("reportar GPS", ok, () => passport.connect(who).reportLocation(id, lat, lng, b32("gps")),
              () => { (l as any).locs = ((l as any).locs ?? 0) + 1; });
          } else if (op < 96) {
            const id = pickId(), who = r.chance(0.7) ? f.certificador : r.pick(actors);
            const latest = await time.latest();
            const until = latest + (r.chance(0.15) ? 0 : r.int(10, 10_000));
            const ok = !paused && has(who.address, "C") && lots.has(id) && until > latest + 1;
            await run("certificar", ok, () => passport.connect(who).certify(id, DOC, until), () => {});
          } else if (op < 98) {
            // Otorgar o quitar rol de handler a "extra" (puede dejar traspasos colgando)
            if (has(extra.address, "H")) {
              await run("revocar rol", true, () => passport.connect(admin).revokeRole(HANDLER, extra.address),
                () => roles.get(extra.address)!.delete("H"));
            } else {
              await run("otorgar rol", true, () => passport.connect(admin).grantRole(HANDLER, extra.address),
                () => give(extra.address, "H"));
            }
          } else {
            const quiere = r.chance(0.5);
            const who = r.chance(0.85) ? admin : r.pick(actors);
            const ok = who.address === admin.address && quiere !== paused;
            await run(quiere ? "pausar" : "reanudar", ok,
              () => (quiere ? passport.connect(who).pause() : passport.connect(who).unpause()),
              () => { paused = quiere; });
          }

          if (step % 100 === 99) await compareAll();
        }
        await compareAll();
        console.log(`      semilla ${seed}: ${stats.ok} ok / ${stats.rev} revertidas, ${lots.size} lotes`);
        expect(stats.ok).to.be.greaterThan(80);
        expect(stats.rev).to.be.greaterThan(100);
      });
    }
  });
});
