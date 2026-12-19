import assert from "node:assert/strict";
import { test } from "node:test";
import { abiertoPorDefecto, agrupar, atajoDe, buscar, destinoActivoApp, ENTRADAS_CONSOLA, entradaActiva, entradasConsola, enMasApp, GRUPOS_CONSOLA, masApp, normalizar } from "./navegacion.ts";

const TODOS = ["visitas", "activos", "cierre_nomina", "firma_hojas", "documentos_empleado", "asistente_ia", "cuadrantes", "equipo", "rondas", "rentabilidad", "pausas", "api_webhooks"];
const hrefs = (l: { href: string }[]) => l.map((e) => e.href);

const ENTRADAS_DISPATCHER = ENTRADAS_CONSOLA.filter((e) => e.roles?.length === 1 && e.roles[0] === "dispatcher");

test("el administrador con todos los módulos ve todas las entradas salvo las propias del dispatcher y ninguna se pierde respecto al menú anterior", () => {
  const v = entradasConsola({ rol: "admin_tenant", modulos: TODOS });
  assert.equal(v.length, ENTRADAS_CONSOLA.length - ENTRADAS_DISPATCHER.length);
  const antes = ["planificacion", "solicitudes", "fichaje", "plantillas", "contadores", "ausencias", "informes", "conocimiento", "asistente", "asistente/correo", "asistente/externo", "visitas", "clientes", "activos", "nomina", "nomina/finiquitos", "hojas", "documentos", "sedes", "personas", "equipos", "puestos", "altas"].map((x) => `/consola/${x}`);
  for (const h of [...antes, "/facturacion", "/consola/grupo"]) assert.ok(hrefs(v).includes(h), `falta ${h}`);
});

test("con solo los básicos no aparecen módulos ni lo exclusivo del administrador", () => {
  const v = hrefs(entradasConsola({ rol: "dispatcher", modulos: ["cuadrantes"] }));
  for (const h of ["/consola/visitas", "/consola/activos", "/consola/nomina", "/consola/hojas", "/consola/asistente", "/facturacion", "/consola/asistente/correo", "/consola/asistente/externo", "/consola/rondas", "/consola/rondas/informes", "/consola/incidencias", "/consola/pausas", "/consola/pausas/ajustes"]) assert.ok(!v.includes(h), `sobra ${h}`);
  for (const h of ["/consola/planificacion", "/consola/personas", "/consola/conocimiento", "/consola/sedes"]) assert.ok(v.includes(h), `falta ${h}`);
});

test("el supervisor ve nómina y hojas pero no el correo de avisos ni la facturación; el dispatcher no ve nómina", () => {
  const s = hrefs(entradasConsola({ rol: "supervisor", modulos: TODOS }));
  assert.ok(s.includes("/consola/nomina") && s.includes("/consola/hojas"));
  assert.ok(!s.includes("/consola/asistente/correo") && !s.includes("/consola/asistente/externo") && !s.includes("/facturacion"));
  assert.ok(!hrefs(entradasConsola({ rol: "dispatcher", modulos: TODOS })).includes("/consola/nomina"));
});

test("los grupos salen en el orden pedido y sin grupos vacíos", () => {
  const g = agrupar(entradasConsola({ rol: "admin_tenant", modulos: TODOS }));
  assert.deepEqual(g.map((x) => x.grupo), [...GRUPOS_CONSOLA]);
  const b = agrupar(entradasConsola({ rol: "dispatcher", modulos: [] }));
  assert.ok(!b.some((x) => x.grupo === "Documentos y nómina"));
  assert.ok(ENTRADAS_CONSOLA.every((e) => (GRUPOS_CONSOLA as readonly string[]).includes(e.grupo)));
});

test("el buscador ignora tildes y mayúsculas, usa sinónimos y pone primero lo que empieza por la búsqueda", () => {
  const e = entradasConsola({ rol: "admin_tenant", modulos: TODOS });
  assert.equal(buscar(e, "nomina")[0]!.href, "/consola/nomina");
  assert.ok(hrefs(buscar(e, "vacaciones")).includes("/consola/ausencias"));
  assert.deepEqual(hrefs(buscar(e, "hojas")).slice(0, 1), ["/consola/hojas"]);
  assert.equal(buscar(e, "zzzz").length, 0);
  assert.equal(buscar(e, "").length, e.length);
  assert.equal(normalizar("  Facturación "), "facturacion");
});

test("la entrada activa es la de la ruta más larga", () => {
  const e = entradasConsola({ rol: "admin_tenant", modulos: TODOS });
  assert.equal(entradaActiva("/consola/nomina/finiquitos", e)?.href, "/consola/nomina/finiquitos");
  assert.equal(entradaActiva("/consola/nomina/cierre/2026-11", e)?.href, "/consola/nomina");
  assert.equal(entradaActiva("/consola/asistente/correo", e)?.href, "/consola/asistente/correo");
  assert.equal(entradaActiva("/consola/asistente/externo", e)?.href, "/consola/asistente/externo");
  assert.equal(entradaActiva("/facturacion/planes", e)?.href, "/facturacion");
  assert.equal(entradaActiva("/otra", e), null);
});

test("los atajos son únicos y llevan a su entrada", () => {
  const letras = ENTRADAS_CONSOLA.map((e) => e.atajo).filter(Boolean);
  assert.equal(new Set(letras).size, letras.length);
  assert.equal(atajoDe(ENTRADAS_CONSOLA, "P")?.href, "/consola/planificacion");
  assert.equal(atajoDe(ENTRADAS_CONSOLA, "ñ"), null);
});

test("la app tiene cuatro destinos fijos y todo lo demás cuelga de «Más», filtrado por módulo", () => {
  const todo = masApp(TODOS).flatMap((g) => g.destinos.map((d) => d.href)).sort();
  assert.deepEqual(todo, ["/app/activos", "/app/asistente", "/app/chat", "/app/conocimiento", "/app/cuenta", "/app/cuenta/derechos", "/app/cuenta/dispositivos", "/app/datos", "/app/documentos", "/app/formularios", "/app/hojas", "/app/panel", "/app/rondas", "/app/tablon", "/app/tareas", "/app/visitas"]);
  const basico = masApp([]).flatMap((g) => g.destinos.map((d) => d.href)).sort();
  assert.deepEqual(basico, ["/app/conocimiento", "/app/cuenta", "/app/cuenta/derechos", "/app/cuenta/dispositivos", "/app/datos", "/app/panel"]);
  assert.ok(!masApp([]).some((g) => g.grupo === "Documentos" || g.grupo === "Operaciones" || g.grupo === "Equipo"));
});

test("los destinos activos de la app", () => {
  assert.equal(destinoActivoApp("/app"), "/app");
  assert.equal(destinoActivoApp("/app/turno"), "/app/planificacion");
  assert.equal(destinoActivoApp("/app/turno/contadores"), "/app/planificacion");
  assert.equal(destinoActivoApp("/app/turno/ausencias"), "/app/solicitudes");
  assert.equal(destinoActivoApp("/app/intercambios"), "/app/planificacion");
  assert.equal(destinoActivoApp("/app/cuenta"), null);
  assert.equal(destinoActivoApp("/app/planificacion"), "/app/planificacion");
  assert.equal(destinoActivoApp("/app/fichaje/algo"), "/app/fichaje");
  assert.equal(enMasApp("/app/cuenta", []), true);
  assert.equal(enMasApp("/app/hojas", []), false);
  assert.equal(enMasApp("/app/hojas", TODOS), true);
});

test("el menú sale entero con pocas entradas y plegado con muchas", () => {
  assert.equal(abiertoPorDefecto(entradasConsola({ rol: "admin_tenant", modulos: ["cuadrantes"] })), true);
  assert.equal(abiertoPorDefecto(entradasConsola({ rol: "dispatcher", modulos: [] })), true);
  assert.equal(abiertoPorDefecto(entradasConsola({ rol: "admin_tenant", modulos: TODOS })), false);
});

test("«Asistente externo» solo existe para el administrador con el módulo asistente_ia, en su grupo", () => {
  const e = (rol: "admin_tenant" | "supervisor", modulos: string[]) => entradasConsola({ rol, modulos }).find((x) => x.href === "/consola/asistente/externo");
  assert.equal(e("admin_tenant", TODOS)?.grupo, "Conocimiento y asistente");
  assert.equal(e("admin_tenant", ["cuadrantes"]), undefined);
  assert.equal(e("supervisor", TODOS), undefined);
});

test("Acceso y dispositivos es de quien gestiona (administrador y supervisor) y Mis dispositivos cuelga de Mi cuenta", () => {
  for (const r of ["admin_tenant", "supervisor"] as const) assert.ok(hrefs(entradasConsola({ rol: r, modulos: [] })).includes("/consola/acceso"));
  for (const r of ["dispatcher", "operario"] as const) assert.ok(!hrefs(entradasConsola({ rol: r, modulos: [] })).includes("/consola/acceso"));
  assert.ok(buscar(entradasConsola({ rol: "admin_tenant", modulos: [] }), "segundo factor").some((e) => e.href === "/consola/acceso"));
  const cuenta = masApp([]).find((g) => g.grupo === "Mi cuenta")!;
  assert.ok(cuenta.destinos.some((d) => d.href === "/app/cuenta/dispositivos"));
  assert.ok(enMasApp("/app/cuenta/dispositivos", []));
});

test("equipo: tareas, misiones, tablón, canales, formularios y plantillas solo con el módulo y según el rol", () => {
  const rutas = ["tareas", "misiones", "plantillas", "tablon", "canales", "formularios"].map((x) => `/consola/equipo/${x}`);
  const adm = hrefs(entradasConsola({ rol: "admin_tenant", modulos: TODOS }));
  for (const r of rutas) assert.ok(adm.includes(r), `falta ${r}`);
  const sin = hrefs(entradasConsola({ rol: "admin_tenant", modulos: ["cuadrantes"] }));
  for (const r of rutas) assert.ok(!sin.includes(r), `sobra ${r} sin el módulo`);
  const disp = hrefs(entradasConsola({ rol: "dispatcher", modulos: TODOS }));
  assert.ok(disp.includes("/consola/equipo/tareas") && disp.includes("/consola/equipo/formularios"));
  assert.ok(!disp.includes("/consola/equipo/tablon") && !disp.includes("/consola/equipo/canales"));
  const grupo = agrupar(entradasConsola({ rol: "admin_tenant", modulos: TODOS })).find((g) => g.grupo === "Equipo y comunicación");
  assert.equal(grupo?.entradas.length, 6);
  assert.equal(entradaActiva("/consola/equipo/tareas/ver", entradasConsola({ rol: "admin_tenant", modulos: TODOS }))?.href, "/consola/equipo/tareas");
  assert.equal(entradaActiva("/consola/equipos", entradasConsola({ rol: "admin_tenant", modulos: TODOS }))?.href, "/consola/equipos");
  assert.ok(hrefs(buscar(entradasConsola({ rol: "admin_tenant", modulos: TODOS }), "chat")).includes("/consola/equipo/canales"));
});

test("en la app, tareas, tablón, chat y formularios cuelgan de «Más» con el módulo equipo", () => {
  const g = masApp(["equipo"]).find((x) => x.grupo === "Equipo");
  assert.deepEqual(g?.destinos.map((d) => d.href), ["/app/tareas", "/app/tablon", "/app/chat", "/app/formularios"]);
  assert.equal(enMasApp("/app/chat", ["equipo"]), true);
  assert.equal(enMasApp("/app/chat", []), false);
  assert.equal(destinoActivoApp("/app/tareas"), null);
});

test("las rondas aparecen solo con el módulo contratado, en Operaciones, y cada pantalla activa su entrada", () => {
  const sin = hrefs(entradasConsola({ rol: "admin_tenant", modulos: ["visitas"] }));
  assert.ok(!sin.some((h) => h.startsWith("/consola/rondas")));
  const con = entradasConsola({ rol: "supervisor", modulos: ["rondas"] });
  const rondas = con.filter((e) => e.href.startsWith("/consola/rondas"));
  assert.deepEqual(hrefs(rondas), ["/consola/rondas", "/consola/rondas/puntos", "/consola/rondas/rutas", "/consola/rondas/calendario", "/consola/rondas/incidencias", "/consola/rondas/informes"]);
  assert.ok(rondas.every((e) => e.grupo === "Operaciones" && e.modulo === "rondas"));
  assert.equal(entradaActiva("/consola/rondas/pantalla", con)?.href, "/consola/rondas");
  assert.equal(entradaActiva("/consola/rondas/informes", con)?.href, "/consola/rondas/informes");
  assert.ok(hrefs(buscar(con, "vigilancia")).includes("/consola/rondas"));
  assert.ok(hrefs(buscar(con, "placas nfc")).includes("/consola/rondas/puntos"));
  assert.equal(atajoDe(con, "r")?.href, "/consola/rondas");
});

test("la app del trabajador cuelga las rondas de «Más», dentro de Operaciones y solo con el módulo", () => {
  assert.ok(!masApp(["visitas"]).flatMap((g) => g.destinos.map((d) => d.href)).includes("/app/rondas"));
  const g = masApp(["rondas"]).find((x) => x.grupo === "Operaciones");
  assert.deepEqual(g?.destinos.map((d) => d.href), ["/app/rondas"]);
  assert.equal(enMasApp("/app/rondas/ejecutar", ["rondas"]), true);
  assert.equal(enMasApp("/app/rondas", []), false);
});

test("horas por cliente: solo con el módulo, el informe para los tres roles de gestión y el resto para administrador y supervisor", () => {
  const rent = (rol: "admin_tenant" | "supervisor" | "dispatcher" | "operario", modulos: string[]) => hrefs(entradasConsola({ rol, modulos })).filter((h) => h.startsWith("/consola/rentabilidad"));
  assert.deepEqual(rent("admin_tenant", ["rentabilidad"]), ["/consola/rentabilidad", "/consola/rentabilidad/servicios", "/consola/rentabilidad/imputacion", "/consola/rentabilidad/ajustes"]);
  assert.deepEqual(rent("supervisor", ["rentabilidad"]).length, 4);
  assert.deepEqual(rent("dispatcher", ["rentabilidad"]), ["/consola/rentabilidad", "/consola/rentabilidad/imputacion"]);
  assert.deepEqual(rent("operario", ["rentabilidad"]), []);
  assert.deepEqual(rent("admin_tenant", ["cuadrantes"]), []);
  assert.equal(atajoDe(ENTRADAS_CONSOLA, "w")?.href, "/consola/rentabilidad");
  assert.equal(entradaActiva("/consola/rentabilidad/imputacion", ENTRADAS_CONSOLA)?.href, "/consola/rentabilidad/imputacion");
  assert.ok(hrefs(buscar(entradasConsola({ rol: "admin_tenant", modulos: TODOS }), "margen")).includes("/consola/rentabilidad"));
});

test("las pausas y sus incidencias solo salen con el módulo, con atajos propios y los ajustes solo para quien gestiona", () => {
  const con = entradasConsola({ rol: "admin_tenant", modulos: TODOS });
  assert.equal(atajoDe(con, "j")?.href, "/consola/incidencias");
  assert.equal(atajoDe(con, "q")?.href, "/consola/pausas");
  assert.equal(atajoDe(con, "v")?.href, "/consola/pausas/ajustes");
  assert.ok(!hrefs(entradasConsola({ rol: "admin_tenant", modulos: [] })).includes("/consola/incidencias"));
  const d = hrefs(entradasConsola({ rol: "dispatcher", modulos: TODOS }));
  assert.ok(d.includes("/consola/incidencias") && d.includes("/consola/pausas") && !d.includes("/consola/pausas/ajustes"));
  assert.equal(entradaActiva("/consola/pausas/ajustes", con)?.href, "/consola/pausas/ajustes");
});

test("la coordinación es del dispatcher: cinco entradas, el chat solo con el módulo, y nadie más las ve", () => {
  assert.equal(ENTRADAS_DISPATCHER.length, 5);
  const con = hrefs(entradasConsola({ rol: "dispatcher", modulos: ["equipo"] })).filter((h) => h.startsWith("/consola/coordinacion"));
  assert.deepEqual(con, ["/consola/coordinacion", "/consola/coordinacion/turnos", "/consola/coordinacion/incidencias", "/consola/coordinacion/rondas", "/consola/coordinacion/mensajes"]);
  const sin = hrefs(entradasConsola({ rol: "dispatcher", modulos: [] })).filter((h) => h.startsWith("/consola/coordinacion"));
  assert.ok(!sin.includes("/consola/coordinacion/mensajes") && sin.length === 4);
  for (const rol of ["admin_tenant", "supervisor", "operario"] as const) {
    assert.ok(!hrefs(entradasConsola({ rol, modulos: TODOS })).some((h) => h.startsWith("/consola/coordinacion")), rol);
  }
  assert.equal(entradaActiva("/consola/coordinacion/turnos", entradasConsola({ rol: "dispatcher", modulos: [] }))?.href, "/consola/coordinacion/turnos");
  assert.equal(entradaActiva("/consola/coordinacion", entradasConsola({ rol: "dispatcher", modulos: [] }))?.href, "/consola/coordinacion");
});

test("el grupo de empresas lo ve solo el administrador, sin exigir el módulo para aceptar una invitación", () => {
  assert.ok(hrefs(entradasConsola({ rol: "admin_tenant", modulos: [] })).includes("/consola/grupo"));
  for (const rol of ["supervisor", "dispatcher", "operario"] as const) assert.ok(!hrefs(entradasConsola({ rol, modulos: TODOS })).includes("/consola/grupo"), rol);
});

test("al dispatcher no se le ofrecen pantallas que la base le niega: contadores, ausencias e intercambios", () => {
  const d = hrefs(entradasConsola({ rol: "dispatcher", modulos: TODOS }));
  for (const h of ["/consola/contadores", "/consola/ausencias", "/consola/solicitudes"]) assert.ok(!d.includes(h), `sobra ${h}`);
  for (const rol of ["admin_tenant", "supervisor"] as const) {
    const v = hrefs(entradasConsola({ rol, modulos: [] }));
    for (const h of ["/consola/contadores", "/consola/ausencias", "/consola/solicitudes"]) assert.ok(v.includes(h), `${rol} pierde ${h}`);
  }
});

test("Privacidad y derechos está en los ajustes de la consola para todos los roles y «Cómo se usan mis datos» y «Mis derechos» cuelgan de Mi cuenta en la app", () => {
  for (const rol of ["admin_tenant", "supervisor", "dispatcher"] as const) {
    const e = entradasConsola({ rol, modulos: [] }).find((x) => x.href === "/consola/privacidad");
    assert.equal(e?.grupo, "Ajustes", rol);
  }
  const cuenta = masApp([]).find((g) => g.grupo === "Mi cuenta")!;
  assert.deepEqual(cuenta.destinos.map((d) => d.href), ["/app/cuenta", "/app/cuenta/dispositivos", "/app/datos", "/app/cuenta/derechos"]);
  assert.equal(enMasApp("/app/datos", []), true);
  assert.equal(enMasApp("/app/cuenta/derechos", []), true);
});
