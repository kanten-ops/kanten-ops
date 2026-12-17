import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { purgar, subirEvidencia, type DepsFoto } from "./foto.ts";

const T = "11111111-1111-4111-8111-111111111111";
const S = "22222222-2222-4222-8222-222222222222";
const E = "33333333-3333-4333-8333-333333333333";
const jpeg = (n = 50) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...Array.from({ length: n }, (_, i) => i % 251)]);
const png = () => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function deps(extra: Partial<DepsFoto> = {}) {
  const log: string[] = [];
  const d: DepsFoto = {
    rpc: async (n, a) => { log.push(`${n}:${JSON.stringify(a).slice(0, 600)}`); return n === "foto_purga_pendientes" ? [{ tenant_id: T, event_id: E, ruta: "x/y/z.jpg" }] : { estado: "registrada" }; },
    subir: async (r) => { log.push(`subir:${r}`); },
    borrar: async (r) => { log.push(`borrar:${r}`); },
    ...extra,
  };
  return { d, log };
}

test("calcula el SHA-256 de los bytes recibidos, lo registra y guarda el objeto, en ese orden", async () => {
  const { d, log } = deps();
  const b = jpeg();
  const r = await subirEvidencia(d, "u1", `${T}/${S}/${E}.jpg`, b);
  assert.equal(r.estado, 200);
  assert.equal(r.cuerpo.sha256, createHash("sha256").update(b).digest("hex"));
  assert.match(log[0]!, /^foto_registrar_subida:/);
  assert.match(log[0]!, new RegExp(createHash("sha256").update(b).digest("hex")));
  assert.equal(log[1], `subir:${T}/${S}/${E}.jpg`);
});

test("una huella declarada que no coincide con los bytes se rechaza sin guardar nada", async () => {
  const { d, log } = deps();
  const r = await subirEvidencia(d, "u1", `${T}/${S}/${E}.jpg`, jpeg(), "a".repeat(64));
  assert.equal(r.estado, 422);
  assert.equal(log.length, 0);
});

test("solo JPEG para fotos y PNG para firmas, con sus tamaños máximos", async () => {
  const { d } = deps();
  assert.equal((await subirEvidencia(d, "u1", `${T}/${S}/${E}.jpg`, png())).estado, 415);
  assert.equal((await subirEvidencia(d, "u1", `${T}/${S}/${E}.firma.png`, jpeg())).estado, 415);
  assert.equal((await subirEvidencia(d, "u1", `${T}/${S}/${E}.firma.png`, png())).estado, 200);
  assert.equal((await subirEvidencia(d, "u1", `${T}/${S}/${E}.jpg`, jpeg(2_100_000))).estado, 413);
  assert.equal((await subirEvidencia(d, "u1", `${T}/${S}/${E}.firma.png`, new Uint8Array(250_000).fill(0x89))).estado, 413);
  assert.equal((await subirEvidencia(d, "u1", "../../etc/passwd", jpeg())).estado, 400);
});

test("si la base niega el permiso no se guarda el objeto", async () => {
  const { d, log } = deps({ rpc: async () => { throw new Error("Sin permiso para subir a esta sede"); } });
  const r = await subirEvidencia(d, "u1", `${T}/${S}/${E}.jpg`, jpeg());
  assert.equal(r.estado, 403);
  assert.ok(!log.some((l) => l.startsWith("subir")));
});

test("la purga borra de Storage y confirma cada objeto, y cuenta los fallos", async () => {
  const { d, log } = deps();
  const r = await purgar(d);
  assert.deepEqual(r.cuerpo, { borradas: 1, pendientes: 0, fallos: [] });
  assert.ok(log.some((l) => l === "borrar:x/y/z.jpg") && log.some((l) => l.startsWith("foto_purga_confirmar")));
  const { d: d2 } = deps({ borrar: async () => { throw new Error("no existe"); } });
  const r2 = await purgar(d2);
  assert.equal(r2.estado, 207);
  assert.equal(r2.cuerpo.pendientes, 1);
});
