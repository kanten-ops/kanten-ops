import assert from "node:assert/strict";
import { test } from "node:test";
import { contarPorEstado, estadoSesion, filtrarEmpresas, fusionarEmpresas, mensajePlataforma, minutosRestantes, ordenarSesiones, puedePedirDatos, rotuloAccion, validarAlta } from "./logica.ts";
import type { DatosAlta, EmpresaBasica, EmpresaGratis, SesionSoporte } from "./tipos.ts";

const B = (id: string, nombre: string, sedes = 1): EmpresaBasica => ({ id, nombre, sedes: Array.from({ length: sedes }, (_, i) => ({ id: `${id}-s${i}`, nombre: `Sede ${i}` })) });
const G = (id: string, o: Partial<EmpresaGratis> = {}): EmpresaGratis => ({ tenant_id: id, nombre: id, plan: "gratis", estado_gratis: "activa", motivo: null, ultima_actividad: "2026-12-18T10:00:00Z", trabajadores: 12, bytes_aprox: 0, fotos_bytes: 0, coste_estimado_eur_mes: 0, ...o });
const S = (o: Partial<SesionSoporte> = {}): SesionSoporte => ({ id: "s", tenant_id: "t", empresa: "Aurora", ticket: "SOP-1", motivo: "Revisar una importación fallida", inicio: "2026-12-19T09:00:00Z", fin: "2026-12-19T11:00:00Z", consentimiento_en: "2026-12-19T08:59:00Z", cerrada_en: null, agente_soy_yo: true, ...o });
const AHORA = Date.parse("2026-12-19T10:00:00Z");
const ALTA_OK: DatosAlta = { nombre: "Empresa", admin: "3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12", versionTos: "v1", referencia: "contrato-2026-01", identificadorFiscal: "B12345678", pais: "ES", modulos: [] };

test("la lista une las empresas con lo que se sabe de su plan y no afirma lo que no sabe", () => {
  const l = fusionarEmpresas(
    [B("c", "Zeta"), B("a", "Árbol", 3), B("b", "Beta"), B("d", "Delta")],
    [G("a", { estado_gratis: "durmiente", motivo: "inactividad", trabajadores: 4 }), G("b", { plan: "completo", estado_gratis: null }), G("c", { estado_gratis: "lista_espera" })],
  );
  assert.deepEqual(l.map((x) => [x.nombre, x.estado]), [["Árbol", "durmiente"], ["Beta", "de_pago"], ["Delta", "sin_datos"], ["Zeta", "lista_espera"]]);
  assert.equal(l[0]!.sedes, 3);
  assert.equal(l[0]!.trabajadores, 4);
  assert.equal(l[2]!.trabajadores, null, "una empresa sin datos de plan no tiene un número de trabajadores inventado");
  assert.equal(l[2]!.plan, null);
  assert.deepEqual(contarPorEstado(l), { activa: 0, prueba: 0, durmiente: 1, lista_espera: 1, de_pago: 1, sin_datos: 1 });
});

test("un estado del plan Gratis que no se conoce no se hace pasar por uno conocido", () => {
  const l = fusionarEmpresas([B("a", "A")], [G("a", { estado_gratis: "otro_estado_nuevo" })]);
  assert.equal(l[0]!.estado, "sin_datos");
});

test("el filtro ignora tildes y mayúsculas, busca por identificador y combina con el estado", () => {
  const l = fusionarEmpresas([B("id-111", "Árbol Verde"), B("id-222", "Limpiezas Sol")], [G("id-111"), G("id-222", { estado_gratis: "durmiente" })]);
  assert.deepEqual(filtrarEmpresas(l, "arbol", "").map((x) => x.id), ["id-111"]);
  assert.deepEqual(filtrarEmpresas(l, "ID-222", "").map((x) => x.id), ["id-222"]);
  assert.deepEqual(filtrarEmpresas(l, "", "durmiente").map((x) => x.id), ["id-222"]);
  assert.deepEqual(filtrarEmpresas(l, "arbol", "durmiente"), []);
  assert.equal(filtrarEmpresas(l, "", "").length, 2);
});

test("el alta correcta no tiene problemas y cada campo malo se señala por separado", () => {
  assert.deepEqual(validarAlta(ALTA_OK), {});
  const p = validarAlta({ nombre: "  ", admin: "no", versionTos: "", referencia: "ab", identificadorFiscal: "12", pais: "es", modulos: [] });
  assert.deepEqual(Object.keys(p).sort(), ["admin", "identificadorFiscal", "nombre", "pais", "referencia", "versionTos"]);
  assert.deepEqual(Object.keys(validarAlta({ ...ALTA_OK, referencia: "x".repeat(201) })), ["referencia"]);
  assert.deepEqual(validarAlta({ ...ALTA_OK, identificadorFiscal: "ES-B1234567" }), {}, "con guiones y prefijo de país también vale");
  assert.deepEqual(Object.keys(validarAlta({ ...ALTA_OK, nombre: "x".repeat(201) })), ["nombre"]);
});

test("los errores del alta se explican", () => {
  assert.match(mensajePlataforma("23505", "referencia_de_alta_repetida", "x"), /una sola empresa/);
  assert.match(mensajePlataforma("23505", "cuenta_con_rol", "x"), /ya tiene un rol/);
  assert.match(mensajePlataforma("42501", null, "x"), /superadministrador/);
  assert.equal(mensajePlataforma(null, null, "Otro"), "Otro");
});

test("una sesión de soporte solo está abierta dentro de su ventana y sin cierre anticipado", () => {
  assert.equal(estadoSesion(S(), AHORA), "abierta");
  assert.equal(estadoSesion(S({ fin: "2026-12-19T10:00:00Z" }), AHORA), "caducada", "el instante exacto del fin ya no está abierta");
  assert.equal(estadoSesion(S({ inicio: "2026-12-19T10:00:01Z" }), AHORA), "futura");
  assert.equal(estadoSesion(S({ cerrada_en: "2026-12-19T09:30:00Z" }), AHORA), "cerrada", "cerrada antes de caducar ya no da acceso");
  assert.equal(minutosRestantes(S(), AHORA), 60);
  assert.equal(minutosRestantes(S({ cerrada_en: "2026-12-19T09:30:00Z" }), AHORA), 0);
});

test("sin sesión abierta, o siendo de otro agente, la consola ni siquiera pide datos de la empresa", () => {
  assert.equal(puedePedirDatos(S(), AHORA), true);
  assert.equal(puedePedirDatos(S({ agente_soy_yo: false }), AHORA), false);
  assert.equal(puedePedirDatos(S({ fin: "2026-12-19T09:59:00Z" }), AHORA), false);
  assert.equal(puedePedirDatos(S({ cerrada_en: "2026-12-19T09:30:00Z" }), AHORA), false);
  assert.equal(puedePedirDatos(S({ inicio: "2026-12-19T12:00:00Z", fin: "2026-12-19T14:00:00Z" }), AHORA), false);
});

test("las sesiones abiertas van primero y luego las más recientes", () => {
  const o = ordenarSesiones([
    S({ id: "vieja", inicio: "2026-12-10T09:00:00Z", fin: "2026-12-10T10:00:00Z" }),
    S({ id: "abierta" }),
    S({ id: "reciente", inicio: "2026-12-18T09:00:00Z", fin: "2026-12-18T10:00:00Z" }),
  ], AHORA);
  assert.deepEqual(o.map((x) => x.id), ["abierta", "reciente", "vieja"]);
});

test("las acciones de auditoría tienen rótulo y una desconocida se muestra tal cual", () => {
  assert.equal(rotuloAccion("plataforma.alta_cliente"), "Alta de empresa");
  assert.equal(rotuloAccion("soporte.leer"), "Lectura con sesión de soporte");
  assert.equal(rotuloAccion("otra.cosa"), "otra.cosa");
});
