// Pruebas de la herramienta de provisión de etiquetas NTAG 424 DNA (scripts/nfc/provision).
//
// Qué se comprueba y contra qué:
//   * El canal seguro EV2 contra vectores publicados de NXP AN12196 (y capturas de hardware real) tal como figuran en la batería de pruebas del paquete
//     `ntag424` 0.1.1, de Jannik Schürg (MIT OR Apache-2.0 declarada; su código se estudió y no se copió). Marca R en NFC_FICHAJE_SDM.md: fuente secundaria.
//   * El mismo canal contra una implementación independiente en Python (contraste_ev2.py, sobre `cryptography` y zlib), con casos aleatorios.
//   * La herramienta completa contra la etiqueta simulada a nivel de APDU: alta, repetición, reprovisión, cortes en cada orden, claves erróneas,
//     etiqueta ajena, respuestas alteradas, lector ausente y salida del programa. Los mensajes que emite la etiqueta se contrastan con el verificador
//     de TypeScript, con el de la app (src/fichaje/nfc.ts) y con el oráculo de Python de scripts/nfc/contraste.py.
//   * La capa PC/SC con una biblioteca falsa y, si se pide con OPS_PRUEBA_PCSC_VIRTUAL=1, con pcscd y un lector virtual de verdad.
// Todo dato es ficticio. No se prueba aquí el chip ni un lector físico.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { deHex, hex, kMeta, kPlaca, verificarMensaje } from "../supabase/functions/_shared/sdm.ts";
import { leerEtiqueta } from "../src/fichaje/nfc.ts";
import { ajustesNdefSdm, decodificarAjustes, diferenciasDeAjustes } from "./nfc/provision/ajustes.mjs";
import { AYUDA, main } from "./nfc/provision/cli.mjs";
import { ErrorEtiqueta, ErrorEtiquetaRetirada, ErrorLector, ErrorProtocolo, ErrorUso, SALIDA } from "./nfc/provision/errores.mjs";
import { cbcCifrar, clavesDeSesion, concat, crc32Nk, quitarRelleno, SesionEV2, u8 } from "./nfc/provision/ev2.mjs";
import { esClaveDeEnsayo, FuenteMaestra, versionDeEpoca } from "./nfc/provision/fuente-claves.mjs";
import { elegirLector } from "./nfc/provision/lector.mjs";
import { abrirSistemaPcsc, cargarBibliotecaPcsc, traducirErrorPcsc } from "./nfc/provision/lector-pcsc.mjs";
import { BASE_DE_ENSAYO, construirNdef, sdmDeUrl, urlDeNdef } from "./nfc/provision/ndef.mjs";
import { apduNativa, Ntag424 } from "./nfc/provision/ntag424.mjs";
import { provisionar } from "./nfc/provision/provision.mjs";
import { anotar } from "./nfc/provision/registro.mjs";
import { crearSistemaSimulado, ESCENARIOS } from "./nfc/provision/simulacion.mjs";
import { LectorSimulado, Ntag424Simulada, SistemaLectoresSimulado } from "./nfc/provision/tarjeta-simulada.mjs";

const h = (s) => u8(Buffer.from(s.replace(/\s+/g, ""), "hex"));
const MAESTRA = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
const REF = "11111111-1111-4111-8111-111111111111";
const BASE = "https://placa.opskron.invalid/n";
const fuente = () => new FuenteMaestra(deHex(MAESTRA));
const python = spawnSync("python3", ["-I", "-c", "import cryptography"], { encoding: "utf8" });
const sinPython = python.status !== 0 && "falta python3 con la librería cryptography";

/** Tarjeta que reproduce un guion de intercambios [APDU esperada, respuesta con estado] y falla si la herramienta se aparta de él. */
class Guion {
  constructor(pasos) {
    this.pasos = [...pasos];
    this.vistos = 0;
  }

  async transmitir(apdu) {
    const p = this.pasos.shift();
    assert.ok(p, `APDU inesperada tras el final del guion: ${hex(apdu)}`);
    assert.equal(hex(apdu).toUpperCase(), p[0].replace(/\s+/g, "").toUpperCase(), `APDU número ${this.vistos}`);
    this.vistos++;
    return h(p[1]);
  }

  get restantes() {
    return this.pasos.length;
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// 1. Canal seguro EV2 contra vectores publicados (AN12196) y capturas de hardware real
// ---------------------------------------------------------------------------------------------------------------------------------------

test("claves de sesión: dos ejemplos de AN12196 (SV1 y SV2 incluidos)", async () => {
  const ceros = new Uint8Array(16);
  let k = await clavesDeSesion(ceros, h("B98F4C50CF1C2E084FD150E33992B048"), h("91517975190DCEA6104948EFA3085C1B"));
  assert.equal(hex(k.enc).toUpperCase(), "7A93D6571E4B180FCA6AC90C9A7488D4");
  assert.equal(hex(k.mac).toUpperCase(), "FC4AF159B62E549B5812394CAB1918CC");
  k = await clavesDeSesion(ceros, h("13C5DB8A5930439FC3DEF9A4C675360F"), h("B9E2FC789B64BF237CCCAA20EC7E6E48"));
  assert.equal(hex(k.enc).toUpperCase(), "1309C877509E5A215007FF0ED19CA564");
  assert.equal(hex(k.mac).toUpperCase(), "4C6626F5E72EA694202139295C7A7FC7");
});

test("CRC32 de ChangeKey: sin inversión final, vector de AN12196 (789DFADC)", () => {
  assert.equal(hex(crc32Nk(h("F3847D627727ED3BC9C4CC050489B966"))).toUpperCase(), "789DFADC");
});

const SELECCION = "00A4040007D276000085010100";
const TRANSCRIPCIONES = [
  { nombre: "AN12196 clave 0", clave: 0, rndA: "13C5DB8A5930439FC3DEF9A4C675360F", p1: "A04C124213C186F22399D33AC2A30215", p2: "90AF00002035C3E05A752E0144BAC0DE51C1F22C56B34408A23D8AEA266CAB947EA8E0118D00", r2: "3FA64DB5446D1F34CD6EA311167F5E4985B89690C04A05F17FA7AB2F08120663", ti: "9D00C4DF", enc: "1309C877509E5A215007FF0ED19CA564", mac: "4C6626F5E72EA694202139295C7A7FC7" },
  { nombre: "AN12196 clave 3", clave: 3, rndA: "B98F4C50CF1C2E084FD150E33992B048", p1: "B875CEB0E66A6C5CD00898DC371F92D1", p2: "90AF000020FF0306E47DFBC50087C4D8A78E88E62DE1E8BE457AA477C707E2F0874916A8B100", r2: "0CC9A8094A8EEA683ECAAC5C7BF20584206D0608D477110FC6B3D5D3F65C3A6A", ti: "7614281A", enc: "7A93D6571E4B180FCA6AC90C9A7488D4", mac: "FC4AF159B62E549B5812394CAB1918CC" },
  { nombre: "captura de hardware 1", clave: 0, rndA: "A5F7C97067CC7C6B0C373F15028021EE", p1: "457B8458856FA7D114513E5A65A37405", p2: "90AF000020BD8315EF8B1AFF79FB51287D1E93DCE49EE4EC2EEFD5285A499B9EDC5921992200", r2: "94A3D20D1035D7FF691B611360578F7765EC56EC456739A4533FDBA50F9CDFBB", ti: "704B5F99" },
  { nombre: "captura de hardware 2", clave: 0, rndA: "040313D1647757509A5F3C4569EA913C", p1: "7CB5AD158827AF5DE233EE71DC818E85", p2: "90AF000020B83C7073C1534C2DDE8332DE5C7B026D7D8B581282F46DDFDC04AD788674710700", r2: "B052367408D89B6A90C2236AB3DE952CD688A29E06D659F3FC651884ED688C91" },
];

for (const t of TRANSCRIPCIONES) {
  test(`AuthenticateEV2First reproduce la transcripción «${t.nombre}» byte a byte`, async () => {
    const g = new Guion([[`90710000020${t.clave}0000`, `${t.p1}91AF`], [t.p2, `${t.r2}9100`]]);
    const nt = new Ntag424(g);
    assert.equal(await nt.autenticar(t.clave, new Uint8Array(16), { rndA: h(t.rndA) }), true);
    assert.equal(g.restantes, 0);
    if (t.ti) assert.equal(hex(nt.sesion.ti).toUpperCase(), t.ti);
    if (t.enc) {
      assert.equal(hex(nt.sesion.enc).toUpperCase(), t.enc);
      assert.equal(hex(nt.sesion.mac).toUpperCase(), t.mac);
    }
  });
}

test("una autenticación con la clave equivocada (91AE en la segunda parte) devuelve false y una respuesta alterada se rechaza", async () => {
  const t = TRANSCRIPCIONES[0];
  const rechazo = new Ntag424(new Guion([[`9071000002000000`, `${t.p1}91AF`], [t.p2, "91AE"]]));
  assert.equal(await rechazo.autenticar(0, new Uint8Array(16), { rndA: h(t.rndA) }), false);
  assert.equal(rechazo.autenticada, false);
  const alterada = t.r2.replace(/^../, (b) => ((parseInt(b, 16) ^ 1).toString(16).padStart(2, "0")).toUpperCase());
  const ntFalsa = new Ntag424(new Guion([[`9071000002000000`, `${t.p1}91AF`], [t.p2, `${alterada}9100`]]));
  await assert.rejects(() => ntFalsa.autenticar(0, new Uint8Array(16), { rndA: h(t.rndA) }), (e) => e instanceof ErrorProtocolo && e.codigo === "autenticacion_de_etiqueta_no_valida");
});

test("MAC de orden y de respuesta de GetFileSettings: vector de AN12196 y dos capturas de hardware", async () => {
  const s = new SesionEV2({ enc: new Uint8Array(16), mac: h("8248134A386E86EB7FAF54A52E536CB6"), ti: h("7A21085E"), ranura: 0 });
  assert.equal(hex(await s.macDeOrden(0xf5, Uint8Array.of(2), new Uint8Array(0))).toUpperCase(), "6597A457C8CD442C");
  // Capturas reales: la sesión se abre con la transcripción y la orden lleva el MAC que la etiqueta aceptó; su respuesta trae otro que se verifica.
  for (const [t, orden, respuesta] of [
    [TRANSCRIPCIONES[3], "90F50000090285E97C38B1770C3500", "0000E0EE0001007CAB66A4CE70ABAD9100"],
    [{ clave: 0, rndA: "0636412AC9A3F204063279F3925EA41D", p1: "EB757B98C848A60815F57A76CC9E9417", p2: "90AF000020996C39A0A5278C1E99E9E4EC580FDC1BF76004238FCE41D0C7F8820299BEB50B00", r2: "EBCF5E825E7464D9D67CAC08883C342E03C2AAC12415EBFEFE200FEDB8DAB70F" }, "90F5000009027E0C693A682D1DA600", "0000E0EE000100F325B6B92B9F5E729100"],
  ]) {
    const g = new Guion([["9071000002000000", `${t.p1}91AF`], [t.p2, `${t.r2}9100`], [orden, respuesta]]);
    const nt = new Ntag424(g);
    assert.ok(await nt.autenticar(0, new Uint8Array(16), { rndA: h(t.rndA) }));
    const a = await nt.leerAjustesFichero(2);
    assert.equal(g.restantes, 0);
    assert.deepEqual(a.derechos, { lectura: 0xe, escritura: 0xe, lecturaEscritura: 0xe, cambio: 0 }, "valores de fábrica del fichero NDEF");
    assert.equal(a.tamano, 256);
    assert.equal(a.sdm, null);
    assert.equal(nt.sesion.ctr, 1);
  }
});

test("GetCardUID de AN12196: MAC de la orden, MAC y descifrado de la respuesta", async () => {
  const s = new SesionEV2({ enc: h("2B4D963C014DC36F24F69A50A394F875"), mac: h("379D32130CE61705DD5FD8C36B95D764"), ti: h("DF055522"), ranura: 0 });
  const nt = new Ntag424(new Guion([["9051000008 8E2C155ADDA99BE3 00", "70756055688505B52A5E26E59E329CD6595F672298EA41B7 9100"]]));
  nt.sesion = s;
  assert.equal(hex(await nt.obtenerUidTarjeta()).toUpperCase(), "04958CAA5C5E80");
  assert.equal(s.ctr, 1);
});

test("WriteData en modo completo de AN12196: IV, cifrado, MAC de la orden y MAC de la respuesta", async () => {
  const s = new SesionEV2({ enc: h("7A93D6571E4B180FCA6AC90C9A7488D4"), mac: h("FC4AF159B62E549B5812394CAB1918CC"), ti: h("7614281A"), ranura: 0 });
  const cifrado = s.cifrarOrden(h("0102030405060708090A"));
  assert.equal(hex(cifrado).toUpperCase(), "6B5E6804909962FC4E3FF5522CF0F843");
  assert.equal(hex(await s.macDeOrden(0x8d, h("03 000000 0A0000"), cifrado)).toUpperCase(), "6C0C53315B9C73AA");
  assert.deepEqual(await s.verificarRespuesta(0x00, h("C26D236E4A7C046D")), new Uint8Array(0));
  assert.equal(s.ctr, 1);
});

test("escritura NDEF multibloque de AN12196: el cifrado de 128 bytes con el bloque de relleno completo reproduce los 144 publicados", () => {
  const s = new SesionEV2({ enc: h("1309C877509E5A215007FF0ED19CA564"), mac: h("4C6626F5E72EA694202139295C7A7FC7"), ti: h("9D00C4DF"), ranura: 0 });
  const planoConRelleno = h(
    "0051D1014D550463686F6F73652E75726C2E636F6D2F6E7461673432343F653D303030303030303030303030303030303030303030303030303030303030303026633D3030303030303030303030303030303000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000",
  );
  const datos = quitarRelleno(planoConRelleno);
  assert.equal(datos.length, 128, "128 bytes: múltiplo de 16, y aun así el relleno añade un bloque entero");
  assert.equal(
    hex(s.cifrarOrden(datos)).toUpperCase(),
    "421C73A27D827658AF481FDFF20A5025B559D0E3AA21E58D347F343CFFC768BFE596C706BC00F2176781D4B0242642A0FF5A42C461AAF894D9A1284B8C76BCFA658ACD40555D362E08DB15CF421B51283F9064BCBE20E96CAE545B407C9D651A3315B27373772E5DA2367D2064AE054AF996C6F1F669170FA88CE8C4E3A4A7BBBEF0FD971FF532C3A802AF745660F2B4",
  );
});

test("ChangeKey: las dos órdenes publicadas en AN12196 (clave 2 con XOR y CRC; clave 0 sin MAC) salen idénticas", async () => {
  const sesion = (ctr) => {
    const s = new SesionEV2({ enc: h("4CF3CB41A22583A61E89B158D252FC53"), mac: h("5529860B2FC5FB6154B7F28361D30BF9"), ti: h("7614281A"), ranura: 0 });
    s.ctr = ctr;
    return s;
  };
  const uno = new Ntag424(new Guion([["90C4000029022CF362B7BF4311FF3BE1DAA295E8C68DE09050560D19B9E16C2393AE9CD1FAC75D0CE20BCD1D06E600", "203BB55D1089D5879100"]]));
  uno.sesion = sesion(2);
  await uno.cambiarClave(2, h("F3847D627727ED3BC9C4CC050489B966"), new Uint8Array(16), 1);
  assert.equal(uno.sesion.ctr, 3);
  const cero = new Ntag424(new Guion([["90C400002900C0EB4DEEFEDDF0B513A03A95A75491818580503190D4D05053FF75668A01D6FDA6610234BDED643200", "9100"]]));
  cero.sesion = sesion(3);
  await cero.cambiarClave(0, h("5004BF991F408672B1EF00F08F9E8647"), null, 1);
  assert.equal(cero.sesion, null, "cambiar la clave 0 cierra la sesión");
});

test("GetVersion de AN12196 (tres tramas) y selección de la aplicación NDEF como en las capturas de hardware", async () => {
  const g = new Guion([[SELECCION, "9000"], ["9060000000", "04040830001105 91AF"], ["90AF000000", "04040201021105 91AF"], ["90AF000000", "04968CAA5C5E80CD65935D402118 9100"]]);
  const nt = new Ntag424(g);
  await nt.seleccionarAplicacion();
  const v = await nt.obtenerVersion();
  assert.equal(hex(v.uid).toUpperCase(), "04968CAA5C5E80");
  assert.equal(v.hw.tipo, 0x04);
  assert.equal(g.restantes, 0);
});

test("plantilla NDEF: con la URL de AN12196 los desplazamientos son los publicados (PICCData 0x20, MAC 0x43)", () => {
  const n = construirNdef({ base: "https://choose.url.com/ntag424" });
  assert.equal(n.offPicc, 0x20);
  assert.equal(n.offMac, 0x43);
  assert.equal(n.offEntradaMac, n.offMac, "entrada del MAC vacía");
  assert.equal(hex(n.bytes.slice(0, 7)), "0051d1014d5504");
  assert.equal(n.bytes.length, 2 + 0x51);
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 2. Contraste independiente con Python
// ---------------------------------------------------------------------------------------------------------------------------------------

test("contraste con el oráculo EV2 de Python: sesión, MAC, cifrado, ChangeKey, ChangeFileSettings, CRC y ajustes SDM coinciden en 200 casos aleatorios", { skip: sinPython }, async () => {
  const rnd = (n) => Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(n))).toString("hex");
  const casos = [];
  const esperados = [];
  for (let i = 0; i < 20; i++) {
    const kx = rnd(16);
    const rA = rnd(16);
    const rB = rnd(16);
    casos.push({ tipo: "sesion", kx, rnd_a: rA, rnd_b: rB });
    const k = await clavesDeSesion(h(kx), h(rA), h(rB));
    esperados.push({ enc: hex(k.enc), mac: hex(k.mac) });
    casos.push({ tipo: "auth2", kx, rnd_a: rA, rnd_b: rB });
    esperados.push({ apdu: hex(apduNativa(0xaf, cbcCifrar(h(kx), new Uint8Array(16), concat(h(rA), h(rB).slice(1), h(rB).slice(0, 1))))) });
    const sesion = new SesionEV2({ enc: k.enc, mac: k.mac, ti: h(rnd(4)), ranura: 0 });
    sesion.ctr = i * 997;
    const ti = hex(sesion.ti);
    const cab = rnd(1 + (i % 4));
    const datos = rnd(i % 33);
    casos.push({ tipo: "mac_orden", mac: hex(k.mac), ins: 0x40 + i, ctr: sesion.ctr, ti, cab, datos });
    esperados.push({ mac: hex(await sesion.macDeOrden(0x40 + i, h(cab), h(datos))) });
    casos.push({ tipo: "mac_respuesta", mac: hex(k.mac), rc: 0, ctr: sesion.ctr + 1, ti, datos });
    esperados.push({ mac: hex(await sesion.macDeRespuesta(0, h(datos))) });
    casos.push({ tipo: "cifrar_orden", enc: hex(k.enc), ti, ctr: sesion.ctr, datos });
    esperados.push({ cifrado: hex(sesion.cifrarOrden(h(datos))) });
    casos.push({ tipo: "crc32nk", datos });
    esperados.push({ crc: hex(crc32Nk(h(datos))) });
    const ajustes = { off_picc: 20 + i, off_entrada_mac: 70 + i, off_mac: 70 + i };
    casos.push({ tipo: "ajustes_sdm", ...ajustes });
    esperados.push({ datos: hex(ajustesNdefSdm({ offPicc: ajustes.off_picc, offEntradaMac: ajustes.off_entrada_mac, offMac: ajustes.off_mac })) });
    for (const ranura of [0, 1 + (i % 4)]) {
      const nueva = rnd(16);
      const vieja = rnd(16);
      let capturada;
      const nt = new Ntag424({ async transmitir(apdu) { capturada = hex(apdu); return h(ranura === 0 ? "9100" : `${hex(await sesion.macDeRespuesta(0, new Uint8Array(0)))}9100`); } });
      nt.sesion = new SesionEV2({ enc: k.enc, mac: k.mac, ti: sesion.ti, ranura: 0 });
      nt.sesion.ctr = sesion.ctr;
      await nt.cambiarClave(ranura, h(nueva), h(vieja), 1 + i);
      casos.push({ tipo: "cambiar_clave", enc: hex(k.enc), mac: hex(k.mac), ti, ctr: sesion.ctr, ranura, nueva, vieja, version: 1 + i });
      esperados.push({ apdu: capturada });
    }
    const dat = rnd(15);
    let cap2;
    const nt2 = new Ntag424({ async transmitir(apdu) { cap2 = hex(apdu); return h(`${hex(await sesion.macDeRespuesta(0, new Uint8Array(0)))}9100`); } });
    nt2.sesion = new SesionEV2({ enc: k.enc, mac: k.mac, ti: sesion.ti, ranura: 0 });
    nt2.sesion.ctr = sesion.ctr;
    await nt2.cambiarAjustesFichero(2, h(dat));
    casos.push({ tipo: "cambiar_ajustes", enc: hex(k.enc), mac: hex(k.mac), ti, ctr: sesion.ctr, fichero: 2, datos: dat });
    esperados.push({ apdu: cap2 });
  }
  const r = spawnSync("python3", ["-I", new URL("./nfc/provision/contraste_ev2.py", import.meta.url).pathname], { input: JSON.stringify(casos), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const salida = JSON.parse(r.stdout);
  assert.equal(salida.length, casos.length);
  assert.equal(casos.length, 200, `casos: ${casos.length}`);
  salida.forEach((s, i) => assert.deepEqual(s, esperados[i], `caso ${i} (${casos[i].tipo})`));
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 3. Herramienta completa contra la etiqueta simulada
// ---------------------------------------------------------------------------------------------------------------------------------------

async function provisionarSimulada(o = {}) {
  const tarjeta = o.tarjeta ?? new Ntag424Simulada();
  const f = o.fuente ?? fuente();
  const r = await provisionar({ tarjeta, fuente: f, base: BASE, ref: REF, epoca: 1, ...o.parametros });
  return { tarjeta, r, fuente: f };
}

test("alta completa: las cinco claves son las derivadas, versión 1, fichero NDEF con la URL y SDM, y el mensaje que emite lo valida el servidor", async () => {
  const { tarjeta, r } = await provisionarSimulada();
  assert.equal(r.estado, "provisionada");
  assert.equal(r.uid, hex(tarjeta.uid));
  assert.equal(r.version_clave, 1);
  assert.equal(r.contador_verificacion, 1);
  const esperadas = await fuente().claves(tarjeta.uid, 1);
  tarjeta.claves.forEach((c, n) => assert.equal(hex(c), hex(esperadas[n]), `clave ${n}`));
  assert.deepEqual(tarjeta.versionesClave, [1, 1, 1, 1, 1]);
  const plantilla = construirNdef({ base: BASE, ref: REF });
  assert.equal(hex(tarjeta.ficheros[2].datos.slice(0, plantilla.bytes.length)), hex(plantilla.bytes).slice(0, plantilla.bytes.length * 2));
  const a = decodificarAjustes(tarjeta.ajustesCodificados(2));
  assert.deepEqual(diferenciasDeAjustes(a, plantilla), []);
  assert.equal(a.derechos.lectura, 0xe, "lectura libre: cualquier teléfono abre la URL");
  assert.equal(a.derechos.escritura, 0xf);
  assert.equal(a.derechos.lecturaEscritura, 0);
  assert.equal(a.sdm.metaLectura, 1);
  assert.equal(a.sdm.lecturaFichero, 2);
  assert.equal(r.pasos.length, 10);
});

test("lo que lee un teléfono: la URL, el mensaje que entiende la app y el verificador del servidor, con el contador subiendo de uno en uno", async () => {
  const { tarjeta } = await provisionarSimulada();
  const nt = new Ntag424(tarjeta);
  const maestra = deHex(MAESTRA);
  const vistos = new Set();
  for (let i = 2; i < 8; i++) {
    await nt.seleccionarAplicacion();
    const url = urlDeNdef(await nt.leerFicheroNdef());
    assert.match(url, new RegExp(`^${BASE.replace(/\./g, "\\.")}/${REF}\\?e=[0-9A-F]{32}&m=[0-9A-F]{16}$`), "la etiqueta emite el espejo en mayúsculas");
    const lectura = leerEtiqueta(url);
    assert.ok(lectura && lectura.ref === REF, "la app separa el mensaje y el identificador de la placa");
    assert.equal(lectura.sdm, sdmDeUrl(url));
    const r = await verificarMensaje(lectura.sdm, await kMeta(maestra), (u) => kPlaca(maestra, u, 1, 2));
    assert.ok(r.valido);
    assert.equal(r.contador, i, "la verificación del alta usó la lectura 1");
    assert.equal(hex(r.uid), hex(tarjeta.uid));
    assert.ok(!vistos.has(lectura.sdm));
    vistos.add(lectura.sdm);
  }
  // Dos lecturas seguidas del mismo fichero sin otra orden en medio suben el contador una sola vez (regla de la hoja técnica).
  await nt.seleccionarAplicacion();
  const antes = tarjeta.contadorSdm;
  await tarjeta.transmitir(Uint8Array.of(0x00, 0xa4, 0x00, 0x0c, 0x02, 0xe1, 0x04));
  await tarjeta.transmitir(Uint8Array.of(0x00, 0xb0, 0x00, 0x00, 0x20));
  await tarjeta.transmitir(Uint8Array.of(0x00, 0xb0, 0x00, 0x20, 0x20));
  assert.equal(tarjeta.contadorSdm, antes + 1);
});

test("los mensajes que emite la etiqueta provisionada los valida también el oráculo independiente de Python (scripts/nfc/contraste.py)", { skip: sinPython }, async () => {
  const { tarjeta } = await provisionarSimulada();
  const nt = new Ntag424(tarjeta);
  const casos = [];
  const contadores = [];
  for (let i = 0; i < 12; i++) {
    await nt.seleccionarAplicacion();
    const sdm = sdmDeUrl(urlDeNdef(await nt.leerFicheroNdef()));
    casos.push({ maestra: MAESTRA, uid: hex(tarjeta.uid), epoca: 1, sdm });
    contadores.push(i + 2);
    const pos = sdm.length - 1 - (i % 16);
    casos.push({ maestra: MAESTRA, uid: hex(tarjeta.uid), epoca: 1, sdm: sdm.slice(0, pos) + (sdm[pos] === "a" ? "b" : "a") + sdm.slice(pos + 1) });
    contadores.push(null);
  }
  const r = spawnSync("python3", ["-I", new URL("./nfc/contraste.py", import.meta.url).pathname], { input: JSON.stringify(casos), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  JSON.parse(r.stdout).forEach((s, i) => {
    assert.equal(s.valido, contadores[i] !== null, `caso ${i}`);
    if (contadores[i] !== null) assert.equal(s.contador, contadores[i]);
  });
});

test("repetir la orden sobre una etiqueta ya provisionada no cambia nada salvo el contador de lectura", async () => {
  const { tarjeta, fuente: f } = await provisionarSimulada();
  const foto = () => JSON.stringify({ k: tarjeta.claves.map(hex), v: tarjeta.versionesClave, f: [1, 2, 3].map((n) => [tarjeta.ficheros[n].opcion, tarjeta.ficheros[n].derechos, hex(tarjeta.ficheros[n].datos), tarjeta.ficheros[n].sdm]) });
  const antes = foto();
  const r = await provisionarSimulada({ tarjeta, fuente: f });
  assert.equal(r.r.estado, "ya_provisionada");
  assert.equal(foto(), antes);
  assert.equal(r.r.contador_verificacion, 2);
  assert.equal(tarjeta.fallosDeAutenticacion, 1, "un solo rechazo: la clave de fábrica, antes de abrir con la nueva");
});

test("reprovisión: con --epoca-anterior pasa de la época 1 a la 2, las claves y versiones cambian y los mensajes de la 1 dejan de valer", async () => {
  const { tarjeta, fuente: f } = await provisionarSimulada();
  const r = await provisionarSimulada({ tarjeta, fuente: f, parametros: { epoca: 2, epocaAnterior: 1 } });
  assert.equal(r.r.estado, "provisionada");
  assert.deepEqual(tarjeta.versionesClave, [2, 2, 2, 2, 2]);
  const e2 = await f.claves(tarjeta.uid, 2);
  tarjeta.claves.forEach((c, n) => assert.equal(hex(c), hex(e2[n])));
  const nt = new Ntag424(tarjeta);
  await nt.seleccionarAplicacion();
  const sdm = sdmDeUrl(urlDeNdef(await nt.leerFicheroNdef()));
  assert.ok((await f.verificar(sdm, 2)).valido);
  assert.equal((await f.verificar(sdm, 1)).valido, false);
});

test("etiqueta con otras claves: se rechaza con un mensaje claro, tras solo dos intentos y sin tocar nada", async () => {
  const ajena = new FuenteMaestra(deHex("ffeeddccbbaa99887766554433221100"));
  const { tarjeta } = await provisionarSimulada({ fuente: ajena });
  const antes = JSON.stringify(tarjeta.claves.map(hex));
  const fallosAntes = tarjeta.fallosDeAutenticacion;
  await assert.rejects(
    () => provisionarSimulada({ tarjeta }),
    (e) => e instanceof ErrorEtiqueta && e.codigo === "claves_desconocidas" && e.salida === SALIDA.ETIQUETA && /ya está provisionada con otras claves/.test(e.message) && /no prueba más claves/.test(e.message),
  );
  assert.equal(JSON.stringify(tarjeta.claves.map(hex)), antes);
  assert.equal(tarjeta.fallosDeAutenticacion - fallosAntes, 2, "exactamente dos autenticaciones rechazadas");
});

test("etiqueta que no es una NTAG 424 DNA: se dice sin tocarla", async () => {
  await assert.rejects(
    () => provisionarSimulada({ tarjeta: new Ntag424Simulada({ tipo: "otra" }) }),
    (e) => e instanceof ErrorEtiqueta && e.codigo === "no_es_ntag424" && /no es una NTAG 424 DNA/.test(e.message),
  );
});

test("una época anterior igual a la nueva, o fuera de 1 a 255, se rechaza antes de tocar la etiqueta", async () => {
  const t = new Ntag424Simulada();
  await assert.rejects(() => provisionar({ tarjeta: t, fuente: fuente(), base: BASE, epoca: 3, epocaAnterior: 3 }), (e) => e instanceof ErrorUso && e.codigo === "epoca_repetida");
  await assert.rejects(() => provisionar({ tarjeta: t, fuente: fuente(), base: BASE, epoca: 0 }), (e) => e.codigo === "epoca_no_valida");
  await assert.rejects(() => provisionar({ tarjeta: t, fuente: fuente(), base: BASE, epoca: 256 }), (e) => e.codigo === "epoca_no_valida");
  assert.equal(t.transmisiones, 0);
  assert.equal(versionDeEpoca(255), 255);
});

test("una lectura de verificación con contador 0 (la etiqueta no incrementó) se rechaza", async () => {
  const t = new Ntag424Simulada();
  const rara = conAlteracion(t, (apdu, r) => {
    if (apdu[0] === 0x00 && apdu[1] === 0xa4 && apdu[3] === 0x0c && t.ficheros[2].sdm) t.contadorSdm = -1; // la siguiente lectura emite el contador 0
    return r;
  });
  await assert.rejects(() => provisionarSimulada({ tarjeta: rara }), (e) => e.codigo === "verificacion_fallida" && /contador de lecturas de la etiqueta no avanza/.test(e.message));
});

test("una clave con una versión que no es ni la de partida ni la nueva detiene la provisión sin cambiar más claves", async () => {
  const t = new Ntag424Simulada();
  t.versionesClave[3] = 9;
  await assert.rejects(() => provisionarSimulada({ tarjeta: t }), (e) => e.codigo === "version_de_clave_inesperada" && /La clave 3/.test(e.message));
  assert.deepEqual(t.versionesClave, [0, 0, 0, 9, 1], "solo cambió la clave 4, que va antes");
});

test("ya provisionada con otra configuración: se avisa y solo se rehace con --reconfigurar", async () => {
  const { tarjeta, fuente: f } = await provisionarSimulada();
  await assert.rejects(
    () => provisionarSimulada({ tarjeta, fuente: f, parametros: { base: "https://placa.opskron.invalid/otra" } }),
    (e) => e.codigo === "ya_provisionada_con_diferencias" && /--reconfigurar/.test(e.message) && /dirección configurada/.test(e.message),
  );
  const r = await provisionarSimulada({ tarjeta, fuente: f, parametros: { base: "https://placa.opskron.invalid/otra", reconfigurar: true } });
  assert.equal(r.r.estado, "provisionada");
  assert.equal(r.r.contador_verificacion, 1, "SDM se vuelve a activar: el contador empieza otra vez");
});

test("cortes: se aparta la etiqueta en CADA orden, con la orden sin aplicar y aplicada, y al volver a apoyarla la provisión termina bien", async () => {
  const total = (await provisionarSimulada()).tarjeta.transmisiones;
  assert.ok(total >= 28 && total <= 40, `órdenes de una alta: ${total}`);
  let cortes = 0;
  for (const aplicar of [false, true]) {
    for (let n = 0; n < total; n++) {
      const t = new Ntag424Simulada();
      t.programarCorte({ despuesDe: n, aplicar });
      await assert.rejects(() => provisionarSimulada({ tarjeta: t }), (e) => e instanceof ErrorEtiquetaRetirada, `corte ${n} aplicar=${aplicar}`);
      cortes++;
      t.acercar();
      const r = await provisionarSimulada({ tarjeta: t });
      assert.ok(["provisionada", "ya_provisionada"].includes(r.r.estado), `reanudación tras el corte ${n}`);
      assert.deepEqual(t.versionesClave, [1, 1, 1, 1, 1], `versiones tras el corte ${n} aplicar=${aplicar}`);
      const claves = await fuente().claves(t.uid, 1);
      t.claves.forEach((c, k) => assert.equal(hex(c), hex(claves[k]), `clave ${k} tras el corte ${n}`));
      assert.ok(t.ficheros[2].sdm, "SDM activo");
    }
  }
  assert.equal(cortes, 2 * total);
});

test("dos cortes seguidos (también durante la reanudación) tampoco dejan la etiqueta inservible", async () => {
  for (const [a, b] of [[9, 4], [12, 12], [16, 3], [20, 9], [22, 1]]) {
    const t = new Ntag424Simulada();
    t.programarCorte({ despuesDe: a, aplicar: false });
    await assert.rejects(() => provisionarSimulada({ tarjeta: t }), ErrorEtiquetaRetirada);
    t.acercar();
    t.programarCorte({ despuesDe: b, aplicar: true });
    await assert.rejects(() => provisionarSimulada({ tarjeta: t }), ErrorEtiquetaRetirada);
    t.acercar();
    assert.ok((await provisionarSimulada({ tarjeta: t })).r.contador_verificacion >= 1);
    assert.deepEqual(t.versionesClave, [1, 1, 1, 1, 1]);
  }
});

test("una etiqueta que ya se retiró antes de empezar da un error de retirada, no un fallo del protocolo", async () => {
  const t = new Ntag424Simulada();
  t.retirar();
  await assert.rejects(() => provisionarSimulada({ tarjeta: t }), (e) => e instanceof ErrorEtiquetaRetirada && e.salida === SALIDA.RETIRADA);
});

/** Envuelve la etiqueta para alterar una respuesta concreta: `cambiar(apdu, respuesta)` devuelve la respuesta que se verá. */
function conAlteracion(tarjeta, cambiar) {
  return { atr: tarjeta.atr, transmitir: async (apdu) => cambiar(apdu, await tarjeta.transmitir(apdu)) };
}

test("una respuesta con el MAC alterado se detecta en cada orden protegida, y un error de la etiqueta se explica en español", async () => {
  // GetKeyVersion (90 64) con un bit del MAC cambiado.
  const t1 = new Ntag424Simulada();
  const dañada = conAlteracion(t1, (apdu, r) => {
    if (apdu[1] !== 0x64) return r;
    const c = r.slice();
    c[c.length - 3] ^= 0x01;
    return c;
  });
  await assert.rejects(() => provisionarSimulada({ tarjeta: dañada }), (e) => e instanceof ErrorProtocolo && e.codigo === "mac_de_respuesta_no_valido" && e.salida === SALIDA.PROTOCOLO);
  // ChangeFileSettings rechazado por la etiqueta con 917E.
  const t2 = new Ntag424Simulada();
  const rechazo = conAlteracion(t2, (apdu, r) => (apdu[1] === 0x5f ? Uint8Array.of(0x91, 0x7e) : r));
  await assert.rejects(() => provisionarSimulada({ tarjeta: rechazo }), (e) => e.codigo === "estado_917E" && /cambiar los ajustes del fichero 2/.test(e.message) && /longitud de la orden errónea \(917E\)/.test(e.message));
});

test("un lector que mezcla etiquetas (UID autenticado distinto del de la versión) detiene la provisión", async () => {
  const t = new Ntag424Simulada();
  const otra = new Ntag424Simulada();
  let alteradas = 0;
  // La tercera trama de GetVersion (14 bytes y estado) lleva el UID: se sustituye por el de otra etiqueta.
  const mezclada = conAlteracion(t, (apdu, r) => {
    if (apdu[0] !== 0x90 || apdu[1] !== 0xaf || r.length !== 16) return r;
    alteradas++;
    const c = r.slice();
    c.set(otra.uid, 0);
    return c;
  });
  await assert.rejects(() => provisionarSimulada({ tarjeta: mezclada }), (e) => e.codigo === "uid_distinto" && /más de una etiqueta/.test(e.message));
  assert.equal(alteradas, 1);
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 4. Clave maestra, lectores y capa PC/SC
// ---------------------------------------------------------------------------------------------------------------------------------------

test("la clave maestra viene del entorno, se valida y nunca sale en texto, JSON ni mensajes de error", () => {
  for (const [entorno, codigo] of [[{}, "maestra_ausente"], [{ OPS_SDM_MAESTRA: "  " }, "maestra_ausente"], [{ OPS_SDM_MAESTRA: "1234" }, "maestra_no_valida"], [{ OPS_SDM_MAESTRA: "zz".repeat(16) }, "maestra_no_valida"], [{ OPS_SDM_MAESTRA: "00".repeat(16) }, "maestra_de_ensayo"], [{ OPS_SDM_MAESTRA: "7a".repeat(16) }, "maestra_de_ensayo"], [{ OPS_SDM_MAESTRA: "00112233445566778899aabbccddeeff" }, "maestra_de_ensayo"]]) {
    assert.throws(() => FuenteMaestra.desdeEntorno(entorno), (e) => e instanceof ErrorUso && e.codigo === codigo && !e.message.includes((entorno.OPS_SDM_MAESTRA ?? "").trim() || "\u0000"), codigo);
  }
  assert.ok(FuenteMaestra.desdeEntorno({ OPS_SDM_MAESTRA: "00".repeat(16) }, { permitirDeEnsayo: true }));
  const f = fuente();
  assert.ok(!JSON.stringify(f).includes(MAESTRA));
  assert.ok(!String(f).includes(MAESTRA));
  assert.ok(!JSON.stringify({ f }).includes(MAESTRA));
  assert.ok(esClaveDeEnsayo(new Uint8Array(16)) && !esClaveDeEnsayo(deHex(MAESTRA)));
});

test("elección de lector: descarta la ranura SAM, prefiere el de tarjetas sin contacto y pide aclarar si hay duda", () => {
  const l = (...n) => n.map((nombre) => ({ nombre }));
  assert.equal(elegirLector(l("ACS ACR1552 1S CL Reader PICC 0", "ACS ACR1552 1S CL Reader SAM 0")).nombre, "ACS ACR1552 1S CL Reader PICC 0");
  assert.equal(elegirLector(l("Lector A", "Lector B"), "b").nombre, "Lector B");
  assert.equal(elegirLector(l("D-Logic uFR Nano", "Lector de DNI")).nombre, "D-Logic uFR Nano");
  assert.throws(() => elegirLector([]), (e) => e instanceof ErrorLector && e.codigo === "sin_lector" && /No hay ningún lector conectado/.test(e.message) && e.salida === SALIDA.LECTOR);
  assert.throws(() => elegirLector(l("A", "B")), (e) => e.codigo === "varios_lectores" && /--lector/.test(e.message));
  assert.throws(() => elegirLector(l("A", "B"), "zz"), (e) => e.codigo === "lector_no_encontrado");
  assert.throws(() => elegirLector(l("Lector 1", "Lector 2"), "lector"), (e) => e.codigo === "varios_lectores");
});

test("errores de la biblioteca PC/SC traducidos: retirada, lector en uso, servicio ausente, sin lectores, permiso y tiempo", () => {
  const caso = (mensaje) => traducirErrorPcsc(new Error(mensaje));
  for (const m of ["SCardTransmit error: Card was removed.(0x80100069)", "SCardTransmit error: Card was reset.(0x80100068)", "SCardTransmit error: The smart card is not responding to a reset.(0x80100066)", "SCardTransmit error: No smart card inserted.(0x8010000c)"]) {
    const e = caso(m);
    assert.ok(e instanceof ErrorEtiquetaRetirada && e.codigo === "etiqueta_retirada" && /Vuelve a apoyarla/.test(e.message), m);
  }
  assert.equal(caso("SCardConnect error: Sharing violation.(0x8010000b)").codigo, "lector_en_uso");
  assert.equal(caso("SCardEstablishContext error: Service not available.(0x8010001d)").codigo, "pcsc_no_disponible");
  assert.equal(caso("SCardListReaders error: Cannot find a smart card reader.(0x8010002e)").codigo, "sin_lector");
  assert.equal(caso("SCardEstablishContext error: Access denied.(0x8010006a)").codigo, "pcsc_sin_permiso");
  assert.equal(caso("SCardTransmit error: Timeout.(0x8010000a)").codigo, "tiempo_agotado");
  const otro = caso("SCardX error: Algo raro.(0x80100099)");
  assert.equal(otro.codigo, "pcsc_error");
  assert.match(otro.message, /0x80100099/);
  assert.ok(caso("Card Reader not connected") instanceof ErrorLector);
});

/** Biblioteca falsa con la misma forma que @pokusew/pcsclite, incluida su manía de no volver a conectar si cree que ya lo está. */
function bibliotecaFalsa({ lectores, etiqueta, presente = true }) {
  return () => {
    const pcsc = new EventEmitter();
    pcsc.close = () => {};
    setImmediate(() => {
      for (const nombre of lectores) {
        const r = new EventEmitter();
        Object.assign(r, { name: nombre, state: 0, connected: false, SCARD_SHARE_SHARED: 2, SCARD_STATE_PRESENT: 0x20, SCARD_LEAVE_CARD: 0 });
        r.connect = (o, cb) => {
          if (r.connected) return cb();
          r.connected = true;
          cb(null, 2);
        };
        r.disconnect = (d, cb) => {
          r.connected = false;
          cb();
        };
        r.transmit = (datos, largo, protocolo, cb) => {
          if (!Number.isInteger(protocolo)) throw new Error("Third argument must be an integer");
          if (etiqueta.retirada) return cb(new Error("SCardTransmit error: Card was removed.(0x80100069)"));
          etiqueta.transmitir(u8(datos)).then((x) => cb(null, Buffer.from(x)), (e) => cb(e));
        };
        pcsc.emit("reader", r);
        setImmediate(() => r.emit("status", presente ? { state: 0x22, atr: Buffer.from("3B8180018080", "hex") } : { state: 0x12 }));
      }
    });
    return pcsc;
  };
}

test("capa PC/SC con una biblioteca falsa: lista lectores, espera la etiqueta, provisiona, traduce la retirada y se recupera de una conexión a medias", async () => {
  const etiqueta = new Ntag424Simulada();
  const sistema = await abrirSistemaPcsc({ cargar: () => bibliotecaFalsa({ lectores: ["ACS ACR1552 1S CL Reader PICC 0", "ACS ACR1552 1S CL Reader SAM 0"], etiqueta }), comprobarServicio: () => {}, esperaMs: 30 });
  const lectores = await sistema.listar();
  assert.equal(lectores.length, 2);
  const lector = elegirLector(lectores);
  assert.equal(lector.nombre, "ACS ACR1552 1S CL Reader PICC 0");
  assert.equal(await lector.esperarEtiqueta(500), true);
  assert.deepEqual([...(await lector.conectar()).atr], [...h("3B8180018080")]);
  // Una conexión que quedó abierta (etiqueta apartada a mitad de una orden) no impide conectar de nuevo.
  const tarjeta = await lector.conectar();
  const r = await provisionar({ tarjeta, fuente: fuente(), base: BASE, epoca: 1 });
  assert.equal(r.estado, "provisionada");
  etiqueta.retirada = true;
  await assert.rejects(() => tarjeta.transmitir(Uint8Array.of(0x00, 0xa4, 0x04, 0x00, 0x00)), (e) => e instanceof ErrorEtiquetaRetirada);
  await tarjeta.desconectar();
  await sistema.cerrar();
});

test("capa PC/SC: sin etiqueta en el tiempo dado, esperarEtiqueta devuelve false; y si falta la biblioteca nativa lo dice con instrucciones", async () => {
  const sistema = await abrirSistemaPcsc({ cargar: () => bibliotecaFalsa({ lectores: ["Lector"], etiqueta: new Ntag424Simulada(), presente: false }), comprobarServicio: () => {}, esperaMs: 30 });
  const [l] = await sistema.listar();
  assert.equal(await l.hayEtiqueta(), false);
  assert.equal(await l.esperarEtiqueta(150), false);
  const instalada = existsSync(new URL("./nfc/provision/node_modules/@pokusew/pcsclite", import.meta.url).pathname);
  if (instalada) assert.equal(typeof cargarBibliotecaPcsc(), "function");
  else assert.throws(() => cargarBibliotecaPcsc(), (e) => e.codigo === "pcsc_sin_biblioteca" && /npm install/.test(e.message));
  await assert.rejects(() => abrirSistemaPcsc({ cargar: () => { throw new ErrorLector("pcsc_sin_biblioteca", "x"); } }), (e) => e.codigo === "pcsc_sin_biblioteca");
});

test("PC/SC real: provisión, retirada y reanudación con pcscd y un lector virtual (OPS_PRUEBA_PCSC_VIRTUAL=1)", { skip: process.env.OPS_PRUEBA_PCSC_VIRTUAL !== "1" && "define OPS_PRUEBA_PCSC_VIRTUAL=1 con pcscd y vsmartcard-vpcd en marcha y npm install en scripts/nfc/provision", timeout: 90000 }, () => {
  // En un proceso aparte: el enlace nativo mantiene vivo el bucle de eventos y el ejecutor de pruebas no terminaría.
  const r = spawnSync(process.execPath, ["--no-warnings", new URL("./nfc/provision/integracion-pcsc.mjs", import.meta.url).pathname], { encoding: "utf8", timeout: 80000 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { alta: "provisionada", error_al_cortar: "etiqueta_retirada", reanudacion: "provisionada", versiones: [1, 1, 1, 1, 1] });
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 5. Registro y programa
// ---------------------------------------------------------------------------------------------------------------------------------------

function salidas() {
  const o = { salida: "", errores: "" };
  return { o, deps: { salida: (t) => (o.salida += t), errores: (t) => (o.errores += t), ahora: () => new Date("2026-12-19T10:00:00Z") } };
}

test("registro: solo guarda campos permitidos, con permisos 0600, y descarta cualquier clave que se cuele", () => {
  const dir = mkdtempSync(join(tmpdir(), "ops-prov-"));
  try {
    const ruta = join(dir, "sub", "reg.jsonl");
    anotar(ruta, { orden: "provisionar", resultado: "provisionada", uid: "04aabbccddeeff", epoca: 1, clave: "no debe salir", maestra: MAESTRA, claves: ["x"], contador_verificacion: 1 }, { ahora: () => new Date("2026-12-19T10:00:00Z") });
    anotar(ruta, { orden: "provisionar", resultado: "error", codigo: "claves_desconocidas" });
    const texto = readFileSync(ruta, "utf8");
    assert.equal(texto.trim().split("\n").length, 2);
    assert.ok(!texto.includes(MAESTRA) && !texto.includes("no debe salir") && !texto.includes("maestra") && !texto.includes('"claves"'));
    assert.equal(JSON.parse(texto.split("\n")[0]).fecha, "2026-12-19T10:00:00.000Z");
    assert.equal(spawnSync("stat", ["-c", "%a", ruta], { encoding: "utf8" }).stdout.trim(), "600");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Ejecuta el programa con un sistema de lectores dado y una clave maestra en el entorno. Devuelve código, salida y registro. */
async function ejecutar(argv, { sistema, entorno = { OPS_SDM_MAESTRA: MAESTRA }, base = BASE } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "ops-prov-"));
  const { o, deps } = salidas();
  try {
    const registro = join(dir, "registro.jsonl");
    const args = [...argv];
    if (args[0] === "provisionar" && !args.includes("--base") && !args.includes("--simulado")) args.push("--base", base);
    if (!args.includes("--registro")) args.push("--registro", registro);
    const codigo = await main(args, { ...deps, entorno, abrirPcsc: async () => sistema });
    const reg = existsSync(registro) ? readFileSync(registro, "utf8") : "";
    return { codigo, ...o, registro: reg, lineas: reg.trim() === "" ? [] : reg.trim().split("\n").map((l) => JSON.parse(l)) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const sistemaCon = (...etiquetas) => new SistemaLectoresSimulado([new LectorSimulado("ACS ACR1552 1S CL Reader PICC 0", { etiquetas })]);

test("programa: alta de tres etiquetas seguidas con un lector PC/SC (simulado), registro por etiqueta y ningún secreto en la salida ni en el registro", async () => {
  const etiquetas = [new Ntag424Simulada(), new Ntag424Simulada(), new Ntag424Simulada()];
  const r = await ejecutar(["provisionar", "--cuantas", "3", "--lote", "LOTE-7", "--operario", "Ana"], { sistema: sistemaCon(...etiquetas) });
  assert.equal(r.codigo, 0, r.errores);
  assert.equal(r.lineas.length, 3);
  r.lineas.forEach((l, i) => {
    assert.equal(l.resultado, "provisionada");
    assert.equal(l.uid, hex(etiquetas[i].uid));
    assert.equal(l.lote, "LOTE-7");
    assert.equal(l.operario, "Ana");
    assert.equal(l.version_clave, 1);
    assert.equal(l.lector, "ACS ACR1552 1S CL Reader PICC 0");
  });
  assert.match(r.salida, /Etiqueta 3 de 3/);
  assert.match(r.salida, /RESULTADO: PROVISIONADA y verificada/);
  // Ningún secreto: ni la maestra ni ninguna de las claves derivadas aparecen en la salida, los errores o el registro.
  const secretos = [MAESTRA];
  for (const e of etiquetas) for (const k of await fuente().claves(e.uid, 1)) secretos.push(hex(k), hex(k).toUpperCase());
  for (const s of secretos) for (const texto of [r.salida, r.errores, r.registro]) assert.ok(!texto.toLowerCase().includes(s.toLowerCase()), "un secreto apareció en la salida");
});

test("programa: formato JSON, una línea por etiqueta en la salida estándar y el progreso en la de errores", async () => {
  const r = await ejecutar(["provisionar", "--json"], { sistema: sistemaCon(new Ntag424Simulada()) });
  assert.equal(r.codigo, 0);
  const l = JSON.parse(r.salida.trim());
  assert.equal(l.resultado, "provisionada");
  assert.equal(l.contador_verificacion, 1);
  assert.match(r.errores, /NTAG 424 DNA reconocida/);
});

test("programa: cada fallo previsto sale con su código y un mensaje en español que dice qué hacer", async () => {
  const sinLector = await ejecutar(["provisionar"], { sistema: new SistemaLectoresSimulado([]) });
  assert.equal(sinLector.codigo, SALIDA.LECTOR);
  assert.match(sinLector.errores, /No hay ningún lector conectado\. Conecta el lector USB/);
  assert.equal(sinLector.lineas.length, 0, "sin lector no hay etiqueta de la que anotar nada");
  const sin = await ejecutar(["provisionar", "--espera", "1"], { sistema: new SistemaLectoresSimulado([new LectorSimulado("Lector")]) });
  assert.equal(sin.codigo, SALIDA.RETIRADA);
  assert.match(sin.errores, /No se apoyó ninguna etiqueta/);
  assert.equal(sin.lineas.at(-1).resultado, "error");

  const ajena = new Ntag424Simulada();
  await provisionar({ tarjeta: ajena, fuente: new FuenteMaestra(deHex("ffeeddccbbaa99887766554433221100")), base: BASE, epoca: 1 });
  const otras = await ejecutar(["provisionar"], { sistema: sistemaCon(ajena) });
  assert.equal(otras.codigo, SALIDA.ETIQUETA);
  assert.match(otras.errores, /ya está provisionada con otras claves/);
  assert.equal(otras.lineas.at(-1).codigo, "claves_desconocidas");
  assert.ok(otras.lineas.at(-1).uid, "el registro anota el UID de la etiqueta rechazada");

  const noNtag = await ejecutar(["provisionar"], { sistema: sistemaCon(new Ntag424Simulada({ tipo: "otra" })) });
  assert.equal(noNtag.codigo, SALIDA.ETIQUETA);
  assert.match(noNtag.errores, /no es una NTAG 424 DNA/);
});

test("programa: una etiqueta que se aparta a mitad se espera de nuevo y la provisión continúa; a la tercera retirada seguida se rinde", async () => {
  const t = new Ntag424Simulada();
  t.programarCorte({ despuesDe: 11, aplicar: false });
  const lector = new LectorSimulado("Lector", { etiquetas: [t], reapoyar: true });
  const r = await ejecutar(["provisionar"], { sistema: new SistemaLectoresSimulado([lector]) });
  assert.equal(r.codigo, 0, r.errores);
  assert.match(r.salida, /se apartó del lector.*intento 1 de 3/s);
  assert.deepEqual(t.versionesClave, [1, 1, 1, 1, 1]);

  const tozuda = new Ntag424Simulada();
  const cortando = new LectorSimulado("Lector", { etiquetas: [tozuda], reapoyar: true });
  const original = cortando.conectar.bind(cortando);
  cortando.conectar = async () => {
    tozuda.programarCorte({ despuesDe: 5, aplicar: false });
    return original();
  };
  const f = await ejecutar(["provisionar"], { sistema: new SistemaLectoresSimulado([cortando]) });
  assert.equal(f.codigo, SALIDA.RETIRADA);
  assert.match(f.errores, /3 veces seguidas/);
  assert.equal(f.lineas.at(-1).codigo, "etiqueta_retirada_repetida");
});

test("programa: errores de uso con su mensaje (clave por línea de órdenes, entorno sin clave, orden o escenario desconocidos, base obligatoria, números)", async () => {
  const sistema = sistemaCon(new Ntag424Simulada());
  const comprobar = async (argv, codigoEsperado, patron, extra = {}) => {
    const r = await ejecutar(argv, { sistema, ...extra });
    assert.equal(r.codigo, codigoEsperado, `${argv.join(" ")} → ${r.errores}`);
    assert.match(r.errores, patron, argv.join(" "));
    return r;
  };
  await comprobar(["provisionar", "--maestra", MAESTRA], SALIDA.USO, /no se pasa por línea de órdenes/);
  await comprobar(["provisionar", `--clave=${MAESTRA}`], SALIDA.USO, /no se pasa por línea de órdenes/);
  await comprobar(["provisionar"], SALIDA.USO, /Falta la clave maestra del cliente.*OPS_SDM_MAESTRA/, { entorno: {} });
  await comprobar(["provisionar"], SALIDA.USO, /32 cifras hexadecimales/, { entorno: { OPS_SDM_MAESTRA: "abc" } });
  await comprobar(["provisionar"], SALIDA.USO, /clave de ensayo/, { entorno: { OPS_SDM_MAESTRA: "00".repeat(16) } });
  await comprobar(["volar"], SALIDA.USO, /no existe/);
  await comprobar(["provisionar", "--no-existe"], SALIDA.USO, /Opción desconocida/);
  await comprobar(["provisionar", "--epoca"], SALIDA.USO, /Falta el valor/);
  await comprobar(["provisionar", "--epoca", "0"], SALIDA.USO, /entre 1 y 255/);
  await comprobar(["provisionar", "--epoca", "abc"], SALIDA.USO, /número entero/);
  await comprobar(["provisionar", "--cuantas", "2", "--ref", "x"], SALIDA.USO, /--ref identifica una sola placa/);
  await comprobar(["provisionar", "--simular", "retirada"], SALIDA.USO, /solo se usa junto a --simulado/);
  await comprobar(["provisionar", "--simulado", "--simular", "volcan"], SALIDA.USO, /Escenario desconocido/);
  await comprobar(["provisionar", "--base", "http://x.com"], SALIDA.USO, /https:\/\//);
  await comprobar(["provisionar", "--base", "https://x.com/?a=1"], SALIDA.USO, /parámetros/);
  const sinBase = await main(["provisionar", "--registro", join(tmpdir(), "no-se-crea.jsonl")], { ...salidas().deps, entorno: { OPS_SDM_MAESTRA: MAESTRA }, abrirPcsc: async () => sistema });
  assert.equal(sinBase, SALIDA.USO);
  const { o, deps } = salidas();
  assert.equal(await main([], deps), SALIDA.USO);
  assert.equal(await main(["ayuda"], { ...deps }), SALIDA.OK);
  assert.match(o.salida, /Herramienta de provisión de etiquetas NTAG 424 DNA/);
  assert.ok(AYUDA.includes("Códigos de salida"));
});

test("programa: detectar lista los lectores y la etiqueta sin tocarla; verificar valida el mensaje de una etiqueta ya provisionada", async () => {
  const t = new Ntag424Simulada();
  const d = await ejecutar(["detectar"], { sistema: sistemaCon(t), entorno: {} });
  assert.equal(d.codigo, 0, d.errores);
  assert.match(d.salida, /Lectores encontrados \(1\)/);
  assert.match(d.salida, new RegExp(`UID ${hex(t.uid).toUpperCase()}`));
  assert.match(d.salida, /ATR: 3B8180018080/);
  assert.deepEqual(t.versionesClave, [0, 0, 0, 0, 0]);
  const sinL = await ejecutar(["detectar"], { sistema: new SistemaLectoresSimulado([]), entorno: {} });
  assert.equal(sinL.codigo, SALIDA.LECTOR);

  const sinProvisionar = await ejecutar(["verificar"], { sistema: sistemaCon(new Ntag424Simulada()) });
  assert.equal(sinProvisionar.codigo, SALIDA.PROTOCOLO);
  const buena = new Ntag424Simulada();
  await provisionar({ tarjeta: buena, fuente: fuente(), base: BASE, epoca: 1 });
  const v = await ejecutar(["verificar"], { sistema: sistemaCon(buena) });
  assert.equal(v.codigo, 0, v.errores);
  assert.match(v.salida, /válido para el servidor/);
  assert.equal(v.lineas[0].resultado, "valida");
  const otraEpoca = new Ntag424Simulada();
  await provisionar({ tarjeta: otraEpoca, fuente: fuente(), base: BASE, epoca: 2 });
  const mal = await ejecutar(["verificar"], { sistema: sistemaCon(otraEpoca) });
  assert.equal(mal.codigo, SALIDA.PROTOCOLO);
  assert.match(mal.salida, /NO valida/);
  const bien2 = await ejecutar(["verificar", "--epoca", "2"], { sistema: sistemaCon(otraEpoca) });
  assert.equal(bien2.codigo, 0);
});

test("programa: --simulado recorre los seis escenarios preparados y cada uno acaba como se anuncia", async () => {
  const esperado = { "sin-lector": SALIDA.LECTOR, "sin-etiqueta": SALIDA.RETIRADA, "no-ntag": SALIDA.ETIQUETA, "otras-claves": SALIDA.ETIQUETA, "ya-provisionada": 0, retirada: 0 };
  assert.deepEqual(Object.keys(esperado).sort(), Object.keys(ESCENARIOS).sort());
  for (const [escenario, codigo] of Object.entries(esperado)) {
    const r = await ejecutar(["provisionar", "--simulado", "--simular", escenario, "--espera", "1"], { entorno: {} });
    assert.equal(r.codigo, codigo, `${escenario}: ${r.errores}${r.salida}`);
  }
  const normal = await ejecutar(["provisionar", "--simulado", "--cuantas", "2"], { entorno: {} });
  assert.equal(normal.codigo, 0);
  assert.equal(normal.lineas.length, 2);
  assert.ok(normal.lineas.every((l) => l.simulado === true));
  assert.match(normal.salida, /clave maestra de ensayo pública/);
});

test("el programa de verdad (proceso aparte): practica sin hardware, rechaza la clave por argumentos y no imprime la clave del entorno", () => {
  const dir = mkdtempSync(join(tmpdir(), "ops-prov-"));
  try {
    const exe = new URL("./nfc/provision/aprovisionar.mjs", import.meta.url).pathname;
    const ok = spawnSync(process.execPath, ["--no-warnings", exe, "provisionar", "--simulado", "--registro", join(dir, "r.jsonl")], { encoding: "utf8", env: { ...process.env, OPS_SDM_MAESTRA: MAESTRA } });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /PROVISIONADA y verificada/);
    assert.ok(!ok.stdout.includes(MAESTRA) && !ok.stderr.includes(MAESTRA));
    assert.ok(!readFileSync(join(dir, "r.jsonl"), "utf8").includes(MAESTRA));
    const mal = spawnSync(process.execPath, ["--no-warnings", exe, "provisionar", "--maestra", MAESTRA], { encoding: "utf8", env: { ...process.env, OPS_SDM_MAESTRA: "" } });
    assert.equal(mal.status, SALIDA.USO);
    assert.ok(!mal.stderr.includes(MAESTRA), "ni siquiera repite la clave que se le pasó mal");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("simulación: crearSistemaSimulado rechaza un escenario desconocido y la etiqueta simulada exige un UID de 7 bytes", async () => {
  await assert.rejects(() => crearSistemaSimulado({ escenario: "volcan", fuente: fuente() }), /desconocido/);
  assert.throws(() => new Ntag424Simulada({ uid: new Uint8Array(4) }), /7 bytes/);
  assert.equal(BASE_DE_ENSAYO, "https://placa.opskron.invalid/n");
});
