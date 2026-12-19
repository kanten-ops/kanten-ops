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
  for (const u of ["https://hooks.ejemplo.test/x", "https://api.gestoria.es:8443/hook?x=1", "https://a.b.c.example.com/"]) assert.equal(comprobarUrl(u).ok, true, u);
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
