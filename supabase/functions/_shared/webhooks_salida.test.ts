// Pruebas de los webhooks salientes: firma y verificación, comprobación de direcciones y reparto de una tanda con un doble de red.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cabeceraFirma, comprobarUrl, cuerpoEntrega, enviarEntrega, esIpNoPublica, hmacHex, procesarTanda, verificarFirma,
  type DependenciasEnvio, type EntregaPendiente,
} from "./webhooks_salida.ts";

const S1 = "whsec_" + "a".repeat(64);
const S2 = "whsec_" + "b".repeat(64);
const entrega = (c: Partial<EntregaPendiente> = {}): EntregaPendiente => ({
  id: "11111111-1111-4111-8111-111111111111", url: "https://hooks.ejemplo.test/a", evento: "periodo.cerrado", payload: { periodo_id: "p1", huella: "ab" },
  creada_en: "2026-12-19T10:00:00.000Z", intentos: 0, secretos: [S1], ...c,
});

test("HMAC-SHA256: vector conocido (RFC 4231, caso 2)", async () => {
  assert.equal(await hmacHex("Jefe", "what do ya want for nothing?"), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
});

test("la firma cubre la marca de tiempo y el cuerpo; quien recibe la verifica", async () => {
  const cuerpo = cuerpoEntrega(entrega());
  const h = await cabeceraFirma([S1], 1_800_000_000, cuerpo);
  assert.match(h, /^t=1800000000,v1=[0-9a-f]{64}$/);
  assert.deepEqual(await verificarFirma(h, cuerpo, S1, 1_800_000_100), { ok: true });
  assert.equal((await verificarFirma(h, cuerpo + " ", S1, 1_800_000_100)).motivo, "firma_no_coincide", "un byte más en el cuerpo la rompe");
  assert.equal((await verificarFirma(h, cuerpo, S2, 1_800_000_100)).motivo, "firma_no_coincide", "otro secreto no vale");
  assert.equal((await verificarFirma(h.replace("t=1800000000", "t=1800000001"), cuerpo, S1, 1_800_000_100)).motivo, "firma_no_coincide", "cambiar la marca de tiempo la rompe");
  assert.equal((await verificarFirma(h, cuerpo, S1, 1_800_001_000)).motivo, "marca_de_tiempo_fuera_de_tolerancia", "una firma antigua se rechaza (repetición)");
  assert.equal((await verificarFirma(h, cuerpo, S1, 1_799_999_000)).motivo, "marca_de_tiempo_fuera_de_tolerancia", "y una del futuro");
  assert.equal((await verificarFirma("basura", cuerpo, S1, 1)).motivo, "cabecera_mal_formada");
  assert.equal((await verificarFirma("t=1800000000", cuerpo, S1, 1_800_000_000)).motivo, "cabecera_mal_formada", "sin v1");
});

test("con dos secretos (rotación con solape) basta con que uno coincida", async () => {
  const cuerpo = "{}";
  const h = await cabeceraFirma([S2, S1], 1_800_000_000, cuerpo);
  assert.equal(h.split("v1=").length - 1, 2);
  assert.equal((await verificarFirma(h, cuerpo, S1, 1_800_000_000)).ok, true, "el receptor que aún tiene el secreto viejo");
  assert.equal((await verificarFirma(h, cuerpo, S2, 1_800_000_000)).ok, true, "y el que ya tiene el nuevo");
});

test("el cuerpo lleva id, evento, fecha y datos, y ningún secreto", () => {
  const c = JSON.parse(cuerpoEntrega(entrega({ secretos: [S1] })));
  assert.deepEqual(Object.keys(c), ["id", "evento", "creado_en", "datos"]);
  assert.ok(!JSON.stringify(c).includes("whsec_"));
});

test("direcciones: solo https público", () => {
  for (const u of ["https://hooks.ejemplo.test/x", "https://api.gestoria.es/hook?x=1", "https://a.b.c.example.com/", "https://hooks.ejemplo.test:443/x", "https://hooks.ejemplo.test./x"]) assert.equal(comprobarUrl(u).ok, true, u);
  const malas: [string, string][] = [
    ["http://hooks.ejemplo.test/x", "solo_https"], ["https://localhost/x", "direccion_no_publica"], ["https://127.0.0.1/x", "direccion_no_publica"],
    ["https://10.1.2.3/x", "direccion_no_publica"], ["https://192.168.0.5/x", "direccion_no_publica"], ["https://172.16.0.1/x", "direccion_no_publica"],
    ["https://169.254.169.254/latest/meta-data", "direccion_no_publica"], ["https://[::1]/x", "direccion_no_publica"], ["https://[fe80::1]/x", "direccion_no_publica"],
    ["https://servidor.local/x", "direccion_no_publica"], ["https://intranet/x", "direccion_no_publica"], ["https://metadata.google.internal/x", "direccion_no_publica"],
    ["https://usuario:clave@hooks.ejemplo.test/x", "url_con_credenciales"], ["no es una url", "url_mal_formada"], ["https://2130706433/x", "direccion_no_publica"],
    ["https://0x7f000001/x", "direccion_no_publica"], ["ftp://hooks.ejemplo.test/x", "solo_https"],
  ];
  for (const [u, m] of malas) assert.deepEqual(comprobarUrl(u), { ok: false, motivo: m }, u);
  assert.equal(esIpNoPublica("8.8.8.8"), false);
  assert.equal(esIpNoPublica("100.64.0.1"), true, "CGNAT");
  assert.equal(esIpNoPublica("::ffff:127.0.0.1"), true, "IPv4 mapeada en IPv6");
  assert.equal(esIpNoPublica("2606:4700:4700::1111"), false);
  assert.equal(esIpNoPublica("fd00::1"), true);
});

test("direcciones: solo el puerto 443 (revisión de seguridad, M-2)", () => {
  for (const u of ["https://hooks.ejemplo.test:22/x", "https://hooks.ejemplo.test:6379/", "https://hooks.ejemplo.test:8443/x", "https://hooks.ejemplo.test:80/x",
    "https://hooks.ejemplo.test:65535/x"]) assert.deepEqual(comprobarUrl(u), { ok: false, motivo: "puerto_no_permitido" }, u);
  assert.deepEqual(comprobarUrl("https://hooks.ejemplo.test:443/x"), { ok: true, host: "hooks.ejemplo.test" }, "el 443 explícito vale");
  assert.equal(comprobarUrl("https://bad.cafe/x").ok, true, "un dominio hecho solo de letras hexadecimales no es una dirección");
});

test("direcciones: el punto final del nombre no esquiva las comprobaciones", () => {
  assert.deepEqual(comprobarUrl("https://hooks.ejemplo.test./x"), { ok: true, host: "hooks.ejemplo.test" }, "se comprueba y se resuelve sin el punto");
  for (const u of ["https://localhost./x", "https://metadata.google.internal./x", "https://servidor.local./x", "https://127.0.0.1./x", "https://intranet./x"]) {
    assert.equal(comprobarUrl(u).ok, false, u);
  }
});

test("direcciones: formas raras de escribir una IPv4 (URL() las normaliza y se rechazan)", () => {
  for (const u of ["https://127.1/x", "https://0x7f.1/x", "https://0177.0.0.1/x", "https://2130706433/x", "https://017700000001/x", "https://0x7f000001/x",
    "https://127.0.0.1:22/x", "https://[::ffff:7f00:1]/x", "https://[::ffff:127.0.0.1]/x", "https://[0:0:0:0:0:ffff:7f00:1]/x", "https://[::FFFF:A9FE:A9FE]/x"]) {
    assert.equal(comprobarUrl(u).ok, false, u);
  }
  assert.equal(comprobarUrl("https://93.184.216.34/x").ok, false, "ni una IP pública escrita como número: se usa un nombre");
});

test("IPv6: la dirección se interpreta en bytes, en cualquier forma de escribirla", () => {
  const no = [
    "::ffff:7f00:1", "::ffff:a9fe:a9fe", "::ffff:127.0.0.1", "0:0:0:0:0:ffff:7f00:1", "::FFFF:7F00:1", "0000:0000:0000:0000:0000:ffff:0a00:0001", "::ffff:8.8.8.8",
    "fe80::1", "fe90::1", "fea0::1", "feb0::1", "febf:ffff::1", "fec0::1",
    "::", "::1", "0:0:0:0:0:0:0:1", "::7f00:1", "::a00:1", "::8.8.8.8",
    "64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "64:ff9b::8.8.8.8", "64:ff9b:1::1",
    "2002:7f00:1::", "2002:a9fe:a9fe::1", "2002::1",
    "100::1", "100:0:0:0:ffff:ffff:ffff:ffff",
    "fc00::1", "fd12:3456::1", "fdff::1", "ff02::1", "ff00::", "2001:db8::1", "2001::1", "3fff::1", "5f00::1",
    "no-es-una-ip:", "1:2:3:4:5:6:7:8:9", "1::2::3", "fe80::1%eth0", "::g", "1:2:3:4:5:6:7",
  ];
  for (const ip of no) assert.equal(esIpNoPublica(ip), true, ip);
  const si = ["2606:4700:4700::1111", "2001:4860:4860::8888", "2a00:1450:4001:81e::200e", "2620:fe::fe", "[2606:4700:4700::1111]", "2001:db9::1", "1::1"];
  for (const ip of si) assert.equal(esIpNoPublica(ip), false, ip);
});

test("IPv4 reservadas: todos los rangos de la lista", () => {
  const no = ["0.0.0.0", "0.1.2.3", "10.0.0.1", "10.255.255.255", "100.64.0.1", "100.127.255.255", "127.0.0.1", "127.255.255.254", "169.254.169.254", "172.16.0.1",
    "172.31.255.255", "192.0.0.1", "192.0.0.255", "192.0.2.1", "192.168.1.1", "198.18.0.1", "198.19.255.255", "198.51.100.7", "203.0.113.9", "224.0.0.1", "239.255.255.255",
    "240.0.0.1", "255.255.255.255", "256.1.1.1", "1.2.3"];
  for (const ip of no) assert.equal(esIpNoPublica(ip), true, ip);
  const si = ["1.1.1.1", "8.8.8.8", "93.184.216.34", "100.63.255.255", "100.128.0.1", "172.15.255.255", "172.32.0.1", "192.0.1.1", "192.0.3.1", "192.169.0.1", "198.17.255.255",
    "198.20.0.1", "198.51.101.1", "203.0.114.1", "223.255.255.255"];
  for (const ip of si) assert.equal(esIpNoPublica(ip), false, ip);
});

test("rebinding: se vuelve a resolver justo antes de conectar y el conjunto de direcciones debe ser el mismo", async () => {
  // Primera respuesta pública, segunda privada: no se envía.
  let n = 0;
  const cambia = red({ resolver: async () => (++n === 1 ? ["93.184.216.34"] : ["127.0.0.1"]) });
  assert.deepEqual(await enviarEntrega(cambia, entrega()), { status: 0, error: "direccion_no_publica" });
  assert.equal(cambia.enviados.length, 0);
  // Segunda respuesta pública pero distinta: tampoco.
  n = 0;
  const otra = red({ resolver: async () => (++n === 1 ? ["93.184.216.34"] : ["8.8.8.8"]) });
  assert.deepEqual(await enviarEntrega(otra, entrega()), { status: 0, error: "direccion_cambiante" });
  assert.equal(otra.enviados.length, 0);
  // Mismo conjunto en otro orden: se envía.
  n = 0;
  const igual = red({ resolver: async () => (++n === 1 ? ["93.184.216.34", "8.8.8.8"] : ["8.8.8.8", "93.184.216.34"]) });
  assert.deepEqual(await enviarEntrega(igual, entrega()), { status: 200, error: null });
  assert.equal(igual.enviados.length, 1);
  // La segunda resolución falla: no se envía.
  n = 0;
  const cae = red({ resolver: async () => { if (++n === 2) throw new Error("SERVFAIL"); return ["93.184.216.34"]; } });
  assert.deepEqual(await enviarEntrega(cae, entrega()), { status: 0, error: "no_se_pudo_resolver" });
  assert.equal(cae.enviados.length, 0);
  // Resuelve dos veces por entrega, ni una más.
  let veces = 0;
  await enviarEntrega(red({ resolver: async () => { veces++; return ["93.184.216.34"]; } }), entrega());
  assert.equal(veces, 2);
});

test("una entrega sin secreto legible no sale, y no sale sin firma", async () => {
  const d = red();
  assert.deepEqual(await enviarEntrega(d, entrega({ secretos: [] })), { status: 0, error: "secreto_ilegible" });
  assert.equal(d.enviados.length, 0);
});

function red(p: Partial<DependenciasEnvio> & { respuestas?: Record<string, number> } = {}): DependenciasEnvio & { enviados: { url: string; cab: Record<string, string>; cuerpo: string }[]; anotado: [string, number, string | null][] } {
  const enviados: { url: string; cab: Record<string, string>; cuerpo: string }[] = [];
  const anotado: [string, number, string | null][] = [];
  return {
    enviados, anotado,
    tomar: p.tomar ?? (async () => []),
    registrar: p.registrar ?? (async (id, st, er) => { anotado.push([id, st, er]); return st >= 200 && st < 300 ? "entregada" : "pendiente"; }),
    resolver: p.resolver ?? (async () => ["93.184.216.34"]),
    post: p.post ?? (async (url, cab, cuerpo) => { enviados.push({ url, cab, cuerpo }); return p.respuestas?.[url] ?? 200; }),
    ahoraS: p.ahoraS ?? (() => 1_800_000_000),
  };
}

test("envío: cabeceras, cuerpo firmado y 2xx sin error", async () => {
  const d = red();
  const r = await enviarEntrega(d, entrega({ secretos: [S2, S1] }));
  assert.deepEqual(r, { status: 200, error: null });
  const e = d.enviados[0]!;
  assert.equal(e.cab["x-opskron-evento"], "periodo.cerrado");
  assert.equal(e.cab["x-opskron-entrega"], "11111111-1111-4111-8111-111111111111");
  assert.equal(e.cab["content-type"], "application/json");
  assert.equal((await verificarFirma(e.cab["x-opskron-firma"]!, e.cuerpo, S1, 1_800_000_010)).ok, true);
  assert.equal((await verificarFirma(e.cab["x-opskron-firma"]!, e.cuerpo, S2, 1_800_000_010)).ok, true);
});

test("envío: errores de destino, redirecciones, red y resolución, sin enviar nada cuando la dirección no vale", async () => {
  assert.deepEqual(await enviarEntrega(red({ respuestas: { "https://hooks.ejemplo.test/a": 500 } }), entrega()), { status: 500, error: "http_500" });
  assert.deepEqual(await enviarEntrega(red({ respuestas: { "https://hooks.ejemplo.test/a": 302 } }), entrega()), { status: 302, error: "redireccion_no_seguida" });
  assert.deepEqual(await enviarEntrega(red({ post: async () => { throw Object.assign(new Error("x"), { name: "TimeoutError" }); } }), entrega()), { status: 0, error: "tiempo_agotado" });
  assert.deepEqual(await enviarEntrega(red({ post: async () => { throw new Error("conexión rechazada"); } }), entrega()), { status: 0, error: "error_de_red" });
  const d = red({ resolver: async () => ["10.0.0.7"] });
  assert.deepEqual(await enviarEntrega(d, entrega()), { status: 0, error: "direccion_no_publica" });
  assert.equal(d.enviados.length, 0, "un nombre público que resuelve a una IP privada no se contacta");
  const mixto = red({ resolver: async () => ["93.184.216.34", "127.0.0.1"] });
  assert.equal((await enviarEntrega(mixto, entrega())).error, "direccion_no_publica", "basta una IP privada entre las resueltas");
  assert.equal((await enviarEntrega(red({ resolver: async () => [] }), entrega())).error, "no_se_pudo_resolver");
  assert.equal((await enviarEntrega(red({ resolver: async () => { throw new Error("NXDOMAIN"); } }), entrega())).error, "no_se_pudo_resolver");
  const http = red();
  assert.equal((await enviarEntrega(http, entrega({ url: "http://hooks.ejemplo.test/a" }))).error, "solo_https");
  assert.equal(http.enviados.length, 0);
});

test("tanda: toma, envía y anota cada entrega; una caída no detiene a las demás", async () => {
  const lote = [entrega({ id: "e1" }), entrega({ id: "e2", url: "https://caida.ejemplo.test/x" }), entrega({ id: "e3", url: "https://b.ejemplo.test/x" }),
    entrega({ id: "e4", url: "https://interna.local/x" }), entrega({ id: "e5" }), entrega({ id: "e6" })];
  const d = red({ tomar: async (max) => lote.slice(0, max), respuestas: { "https://caida.ejemplo.test/x": 503 } });
  const r = await procesarTanda(d, 25);
  assert.deepEqual(r, { tomadas: 6, entregadas: 4, fallidas: 2 });
  assert.equal(d.anotado.length, 6, "cada entrega queda anotada, la buena y la mala");
  assert.deepEqual(d.anotado.find((a) => a[0] === "e2"), ["e2", 503, "http_503"]);
  assert.deepEqual(d.anotado.find((a) => a[0] === "e4"), ["e4", 0, "direccion_no_publica"]);
  assert.equal(d.enviados.length, 5, "la de la dirección interna no salió");
  assert.deepEqual(await procesarTanda(red(), 25), { tomadas: 0, entregadas: 0, fallidas: 0 });
});
