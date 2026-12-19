import assert from "node:assert/strict";
import { test } from "node:test";
import { contarPorEstado, correoPlausible, estadoSesion, filtrarEmpresas, hayMasFilas, listaDePlan, mensajePlataforma, minutosRestantes, ordenarSesiones, puedePedirDatos, rotuloAccion, textoBusquedaCuenta, validarAlta } from "./logica.ts";
import type { BusquedaCuenta, DatosAlta, FilaEmpresaPlan, SesionSoporte } from "./tipos.ts";

const P = (id: string, nombre: string, o: Partial<FilaEmpresaPlan> = {}): FilaEmpresaPlan => ({ tenant_id: id, nombre, pais: "ES", creada_en: "2026-01-10T10:00:00Z", sedes: 1, plan: "gratis", modalidad: null, estado: "activa", estado_gratis: "activa", motivo: null, estado_suscripcion: null, trabajadores: 12, ultima_actividad: "2026-12-18T10:00:00Z", ...o });
const S = (o: Partial<SesionSoporte> = {}): SesionSoporte => ({ id: "s", tenant_id: "t", empresa: "Aurora", ticket: "SOP-1", motivo: "Revisar una importación fallida", inicio: "2026-12-19T09:00:00Z", fin: "2026-12-19T11:00:00Z", consentimiento_en: "2026-12-19T08:59:00Z", cerrada_en: null, agente_soy_yo: true, ...o });
const AHORA = Date.parse("2026-12-19T10:00:00Z");
const ALTA_OK: DatosAlta = { nombre: "Empresa", admin: "3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12", versionTos: "v1", referencia: "contrato-2026-01", identificadorFiscal: "B12345678", pais: "ES", modulos: [] };

test("la lista muestra todas las empresas con su plan y su estado, ordenadas por nombre", () => {
  const l = listaDePlan([
    P("c", "Zeta", { estado: "lista_espera", estado_gratis: "lista_espera" }),
    P("a", "Árbol", { sedes: 3, estado: "durmiente", estado_gratis: "durmiente", motivo: "inactividad", trabajadores: 4 }),
    P("b", "Beta", { plan: "completo", modalidad: "anual", estado: "de_pago", estado_gratis: null, estado_suscripcion: "active", trabajadores: 40 }),
    P("d", "Delta", { plan: null, estado: "sin_datos", estado_gratis: null, trabajadores: 0, ultima_actividad: null }),
  ]);
  assert.deepEqual(l.map((x) => [x.nombre, x.estado]), [["Árbol", "durmiente"], ["Beta", "de_pago"], ["Delta", "sin_datos"], ["Zeta", "lista_espera"]]);
  assert.equal(l[0]!.sedes, 3);
  assert.equal(l[1]!.plan, "completo", "una empresa de pago muestra su plan, no solo las del plan Gratis");
  assert.equal(l[1]!.modalidad, "anual");
  assert.equal(l[1]!.estadoSuscripcion, "active");
  assert.equal(l[2]!.plan, null);
  assert.deepEqual(contarPorEstado(l), { activa: 0, prueba: 0, durmiente: 1, lista_espera: 1, de_pago: 1, sin_datos: 1 });
});

test("un estado que la pantalla no conoce no se hace pasar por uno conocido", () => {
  const l = listaDePlan([P("a", "A", { estado: "otro_estado_nuevo" as never })]);
  assert.equal(l[0]!.estado, "sin_datos");
});

test("el filtro ignora tildes y mayúsculas, busca por identificador y combina con el estado", () => {
  const l = listaDePlan([P("id-111", "Árbol Verde"), P("id-222", "Limpiezas Sol", { estado: "durmiente" })]);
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
  assert.equal(estadoSesion(S({ inicio: "2026-12-19T10:00:25Z" }), AHORA), "abierta", "una sesión abierta hace un instante no es futura aunque el reloj de la pantalla vaya 30 s por detrás");
  assert.equal(estadoSesion(S({ inicio: "2026-12-19T10:01:00Z" }), AHORA), "futura");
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

test("la búsqueda de cuenta para el alta dice qué falta sin repetir el correo", () => {
  const b = (o: Partial<BusquedaCuenta>): BusquedaCuenta => ({ existe: true, usuario: "u", confirmada: true, tiene_rol: false, libre_para_alta: true, ...o });
  assert.equal(textoBusquedaCuenta(b({})).tipo, "ok");
  assert.equal(textoBusquedaCuenta(b({ existe: false, usuario: null, confirmada: null, tiene_rol: null, libre_para_alta: false })).tipo, "info");
  assert.match(textoBusquedaCuenta(b({ tiene_rol: true, libre_para_alta: false })).texto, /ya tiene un rol/);
  assert.match(textoBusquedaCuenta(b({ confirmada: false, libre_para_alta: true })).texto, /no confirmó su correo/);
  assert.match(textoBusquedaCuenta(b({ tiene_rol: true, confirmada: false, libre_para_alta: false })).texto, /ya tiene un rol/, "el rol pesa más que la confirmación");
  for (const o of [{}, { existe: false }, { tiene_rol: true }]) assert.doesNotMatch(textoBusquedaCuenta(b(o)).texto, /@/);
});

test("solo se gasta una búsqueda de cuenta con algo que parece un correo", () => {
  assert.equal(correoPlausible("admin@empresa.com"), true);
  assert.equal(correoPlausible("  admin@empresa.com "), true);
  for (const x of ["", "admin", "admin@", "@empresa.com", "admin@empresa", "a b@empresa.com"]) assert.equal(correoPlausible(x), false, x);
});

test("hay otra página de auditoría solo si la última vino llena", () => {
  assert.equal(hayMasFilas(100, 100), true);
  assert.equal(hayMasFilas(99, 100), false);
  assert.equal(hayMasFilas(0, 100), false);
});

test("los errores de soporte se explican en castellano", () => {
  assert.match(mensajePlataforma("42501", "consentimiento_del_cliente", "x"), /administrador de la empresa/);
  assert.match(mensajePlataforma("42501", "soporte_no_abierto", "x"), /no está abierta/);
  assert.match(mensajePlataforma("P0001", "limite_busquedas", "x"), /demasiadas búsquedas/);
  assert.match(mensajePlataforma("22023", "duracion_no_valida", "x"), /1 a 8 horas/);
});

test("el nombre visible del agente es de 2 a 60 caracteres y de una sola línea", async () => {
  const { validarNombreAgente, mensajePlataforma } = await import("./logica.ts");
  assert.equal(validarNombreAgente("Marta Soporte"), null);
  assert.equal(validarNombreAgente("  Ma  "), null, "los espacios de los bordes no cuentan");
  assert.notEqual(validarNombreAgente("M"), null);
  assert.notEqual(validarNombreAgente(" M "), null);
  assert.equal(validarNombreAgente("x".repeat(60)), null);
  assert.notEqual(validarNombreAgente("x".repeat(61)), null);
  assert.notEqual(validarNombreAgente("Marta\nSoporte"), null, "el servidor rechaza los saltos de línea");
  assert.notEqual(validarNombreAgente("Marta\u202eSoporte"), null, "y los caracteres de dirección");
  assert.match(mensajePlataforma("P0001", "limite_cambios_agente", "x"), /registro de agente/);
});

test("registrar al agente llama a las funciones del servidor sin enviar la cuenta: sale del token", async () => {
  const { superadminApi } = await import("./api.ts");
  const llamadas: { fn: string; args: Record<string, unknown> }[] = [];
  const c = { rpc: async (fn: string, args: Record<string, unknown>) => { llamadas.push({ fn, args }); return { data: null, error: null }; } } as never;
  await superadminApi.agenteActual(c);
  await superadminApi.registrarAgente(c, "  Marta Soporte ", false);
  assert.deepEqual(llamadas, [
    { fn: "plataforma_agente_actual", args: {} },
    { fn: "plataforma_agente_registrar", args: { p_nombre: "Marta Soporte", p_disponible: false } },
  ]);
});
