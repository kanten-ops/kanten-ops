// Pruebas del protocolo de etiqueta NFC (NTAG 424 DNA, SDM/SUN) con el simulador de scripts/nfc/simulador.mjs.
// Vectores: los de NXP AN12196 y los de sdm-backend (MIT) de supabase/tests/vectors/sdm_v1.json, y un contraste con el oráculo independiente
// (scripts/sdm_oraculo.py sobre `cryptography`) que se salta si no hay python3 con esa librería. El simulador usa la misma implementación de
// supabase/functions/_shared/sdm.ts que el servicio de confianza, de modo que lo que valida aquí lo valida allí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { deHex, verificarMensaje, kMeta, kPlaca } from "../supabase/functions/_shared/sdm.ts";
import { EtiquetaSimulada, urlDeMensaje } from "./nfc/simulador.mjs";
import { leerEtiqueta } from "../src/fichaje/nfc.ts";

const vectores = JSON.parse(readFileSync(new URL("../supabase/tests/vectors/sdm_v1.json", import.meta.url), "utf8"));
const MAESTRA = "00112233445566778899aabbccddeeff";
const UID = "04c10000000001";
const REF = "11111111-1111-4111-8111-111111111111";

async function verificar(sdm, { maestra = MAESTRA, uid = UID, epoca = 1 } = {}) {
  const m = deHex(maestra);
  return verificarMensaje(sdm, await kMeta(m), (u) => kPlaca(m, u, epoca, 2));
}

test("el verificador acepta el ejemplo público de NXP (AN12196) y los de sdm-backend", async () => {
  for (const v of vectores.sdm_publicos) {
    const r = await verificarMensaje(`${v.picc}:${v.mac}`, deHex(v.k_meta), async () => deHex(v.k_file));
    // El segundo ejemplo de sdm-backend lleva datos de entrada al MAC (SDMMACInputOffset): esa variante no es la que usa OpskrOn.
    if (v.entrada === "") {
      assert.ok(r.valido, v.nombre);
      assert.equal(r.valido && Buffer.from(r.uid).toString("hex"), v.uid, v.nombre);
      assert.equal(r.valido && r.contador, v.contador, v.nombre);
    }
  }
  const an = vectores.sdm_publicos.find((v) => v.nombre === "an12196_sun1");
  assert.equal(an.picc, "ef963ff7828658a599f3041510671e88");
  assert.equal(an.mac, "94eed9ee65337086");
  assert.equal(an.contador, 61);
});

test("cada toque del simulador sube el contador y emite un mensaje que verifica con su UID y su contador", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID, ref: REF });
  const vistos = new Set();
  for (let i = 1; i <= 20; i++) {
    const { sdm, contador } = await t.toque();
    assert.equal(contador, i);
    assert.match(sdm, /^[0-9a-f]{32}:[0-9a-f]{16}$/);
    assert.ok(!vistos.has(sdm), "dos lecturas no emiten el mismo mensaje");
    vistos.add(sdm);
    const r = await verificar(sdm);
    assert.ok(r.valido);
    assert.equal(Buffer.from(r.uid).toString("hex"), UID);
    assert.equal(r.contador, i);
  }
});

test("la URL de la etiqueta lleva e y m, y el identificador de la etiqueta en la ruta; el lector del teléfono la entiende", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID, ref: REF });
  const { sdm, url } = await t.toque();
  assert.equal(url, urlDeMensaje(sdm, { ref: REF }));
  assert.match(url, new RegExp(`^https://placa\\.opskron\\.invalid/n/${REF}\\?e=[0-9a-f]{32}&m=[0-9a-f]{16}$`));
  assert.deepEqual(leerEtiqueta(url), { sdm, ref: REF });
  const sinRef = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID });
  const l = leerEtiqueta((await sinRef.toque()).url);
  assert.ok(l && l.ref === null);
});

test("cualquier alteración de un dígito del mensaje lo invalida (PICCData o MAC)", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID });
  const { sdm } = await t.toque();
  const [picc, mac] = sdm.split(":");
  for (let i = 0; i < picc.length + mac.length; i++) {
    const pos = i < picc.length ? i : i + 1;
    const c = sdm[pos];
    const malo = sdm.slice(0, pos) + (c === "0" ? "1" : "0") + sdm.slice(pos + 1);
    const r = await verificar(malo);
    assert.equal(r.valido, false, `posición ${pos}`);
  }
});

test("claves por etiqueta: otro UID, otra época u otra clave maestra no verifican", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID, epoca: 1 });
  const { sdm } = await t.toque();
  assert.ok((await verificar(sdm, { epoca: 1 })).valido);
  assert.equal((await verificar(sdm, { epoca: 2 })).valido, false, "una época que la etiqueta no tiene");
  assert.equal((await verificar(sdm, { maestra: "ff".repeat(16) })).valido, false, "la clave maestra de otro cliente");
  // La clave de metadatos no depende del UID (hay que descifrar antes de conocerlo), pero la de fichero sí: un mensaje de otra etiqueta
  // del mismo cliente verifica con su propio UID y no con el de otra.
  const otra = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: "04c10000000002", epoca: 1 });
  const x = await otra.toque();
  const r = await verificar(x.sdm);
  assert.ok(r.valido);
  assert.equal(Buffer.from(r.uid).toString("hex"), "04c10000000002");
  const e2 = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID, epoca: 2 });
  assert.ok((await verificar((await e2.toque()).sdm, { epoca: 2 })).valido);
});

test("un clon (o una URL copiada) repite el contador: el servidor lo reconoce porque el contador es el mismo", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID });
  await t.toque();
  const clon = t.clon();
  const original = await t.toque();
  const copia = await clon.toque();
  assert.equal(original.contador, copia.contador);
  assert.notEqual(original.sdm, copia.sdm, "el relleno aleatorio cambia el cifrado, pero no el contador que descubre el servidor");
  assert.equal((await verificar(original.sdm)).contador, (await verificar(copia.sdm)).contador);
});

test("el contador de 24 bits se agota y la etiqueta deja de emitir", async () => {
  const t = await EtiquetaSimulada.crear({ maestra: MAESTRA, uid: UID, contador: 0xfffffe });
  const u = await t.toque();
  assert.equal(u.contador, 0xffffff);
  assert.equal((await verificar(u.sdm)).contador, 0xffffff);
  await assert.rejects(() => t.toque(), /agotado/);
});

test("el simulador exige claves y UID de la longitud de una NTAG 424 DNA", async () => {
  await assert.rejects(() => EtiquetaSimulada.crear({ maestra: "00", uid: UID }), /16 bytes/);
  await assert.rejects(() => EtiquetaSimulada.crear({ maestra: MAESTRA, uid: "0411" }), /7 bytes/);
});

const python = spawnSync("python3", ["-I", "-c", "import cryptography"], { encoding: "utf8" });
test("contraste con el oráculo independiente (python y cryptography): coincide en 120 mensajes y en sus alteraciones", { skip: python.status !== 0 && "falta python3 con la librería cryptography" }, async () => {
  const casos = [];
  const esperado = [];
  for (let k = 0; k < 6; k++) {
    const maestra = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).toString("hex");
    const uid = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(7))).toString("hex");
    const epoca = 1 + (k % 3);
    const t = await EtiquetaSimulada.crear({ maestra, uid, epoca, contador: k * 1000 });
    for (let i = 0; i < 10; i++) {
      const { sdm, contador } = await t.toque();
      casos.push({ maestra, uid, epoca, sdm });
      esperado.push({ valido: true, contador, uid });
      // Mismo mensaje con un dígito del MAC cambiado.
      const pos = sdm.length - 1 - (i % 16);
      casos.push({ maestra, uid, epoca, sdm: sdm.slice(0, pos) + (sdm[pos] === "a" ? "b" : "a") + sdm.slice(pos + 1) });
      esperado.push({ valido: false });
    }
  }
  const r = spawnSync("python3", ["-I", new URL("./nfc/contraste.py", import.meta.url).pathname], { input: JSON.stringify(casos), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const salida = JSON.parse(r.stdout);
  assert.equal(salida.length, casos.length);
  salida.forEach((s, i) => {
    assert.equal(s.valido, esperado[i].valido, `caso ${i}`);
    if (esperado[i].valido) { assert.equal(s.contador, esperado[i].contador); assert.equal(s.uid, esperado[i].uid); }
  });
});
