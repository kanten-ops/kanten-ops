#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) de los módulos de activos y
// visitas, contra la app de Next (puerto 3500), el servidor simulado (54700) y la base act_kanten
// (scripts/e2e-activos/preparar.sh). Datos sintéticos. Una línea PASA o FALLA por comprobación y capturas
// a deviceScaleFactor 2 en el directorio de salida.
//   Parte 1 (activos): alta con firmas, importación de Excel, escaneo, préstamo, devolución, parte de avería con foto
//   y firma, acuse y resolución, préstamo vencido, seguimiento mensual, exportaciones, trabajo sin red, aislamiento.
//   Parte 2 (visitas): clientes, inmueble, servicio, programación, ruta, visita completa sin red con fotos y firma,
//   informe público abierto sin sesión, PDF, portal del cliente y detección de alteración.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3500";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/activos";
const FIX = "/tmp/claude-0/s/079110742797/scratchpad/activos/fix";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const PARTE = process.argv[2] ?? "todo";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", "act_kanten", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
function ok(cond, texto) { if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); }
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const POS = { latitude: 37.3839, longitude: -5.958 };
const ctxEscritorio = (extra = {}) => browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true, ...extra });
const ctxMovil = (extra = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid",
  geolocation: POS, permissions: ["geolocation", "camera"], ...extra });

async function entrar(page, correo, mfa = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código").waitFor();
    await page.getByLabel("Código").fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
  await page.waitForURL(/\/(consola|app)/, { timeout: 20000 });
}

/** Dibuja un trazo en el lienzo de firma número n del diálogo abierto. */
async function firmar(page, n) {
  const c = page.getByTestId("lienzo-firma").nth(n);
  await c.scrollIntoViewIfNeeded();
  const b = await c.boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 20 + i * 12, b.y + b.height / 2 + Math.sin(i) * 25, { steps: 2 });
  await page.mouse.up();
}
const dentroDelModal = (page) => page.locator('[role="dialog"]');

try {
  if (PARTE === "todo" || PARTE === "activos") await parteActivos();
  if (PARTE === "todo" || PARTE === "visitas") await parteVisitas();
} catch (e) {
  fallos++;
  console.log(`FALLA excepción: ${e.stack?.split("\n").slice(0, 6).join(" | ")}`);
}
await browser.close();
console.log(fallos === 0 ? "RESULTADO: todo en verde" : `RESULTADO: ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);

// =====================================================================================================
async function parteActivos() {
  // ---- Administradora: inventario vacío, alta con firmas, importación ----
  const ctx = await ctxEscritorio();
  const admin = await ctx.newPage();
  await entrar(admin, "admin@piloto.test", true);
  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByTestId("consola-activos").waitFor();
  ok(await admin.getByText("Control de activos").first().isVisible(), "la consola de activos abre con el módulo contratado");
  ok(await admin.getByRole("link", { name: "Activos y almacén" }).isVisible(), "el menú de la consola enseña Activos y almacén");
  await foto(admin, "a01_consola_activos_vacia");

  await admin.getByRole("button", { name: "Nuevo elemento" }).click();
  const m = dentroDelModal(admin);
  await m.getByLabel("Nombre del elemento o equipo").fill("Cortacésped autopropulsado");
  await m.getByLabel("Categoría nueva").fill("Maquinaria");
  await m.getByLabel("Ubicación nueva").fill("Almacén");
  await m.getByLabel("Marca", { exact: true }).fill("Marca de ejemplo");
  await m.getByLabel("Modelo / ref.").fill("Modelo X1");
  await m.getByLabel("Quién lo entrega").fill("Proveedor Ejemplo");
  await m.getByLabel("Autorizado por").fill("Responsable Ejemplo");
  await m.getByLabel("Nombre de quien entrega").fill("Proveedor Ejemplo");
  await m.getByLabel("Nombre de el trabajador que recibe").fill("Administradora Ejemplo");
  await firmar(admin, 0);
  await firmar(admin, 1);
  await foto(admin, "a02_alta_con_firmas");
  await m.getByRole("button", { name: "Dar de alta" }).click();
  await admin.getByTestId("tabla-inventario").waitFor();
  ok(await admin.getByText("AC-000001").first().isVisible(), "el alta crea el elemento con su código AC-000001");
  ok(sql("select count(*) from act.firma") === "2", "las dos firmas táctiles quedaron guardadas");
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'activo.alta'") === "1", "el alta quedó anotada en el libro inalterable");

  // Sin firmas no se da de alta (regla de la hoja en papel)
  await admin.getByRole("button", { name: "Nuevo elemento" }).click();
  await dentroDelModal(admin).getByLabel("Nombre del elemento o equipo").fill("Sin firmas");
  await dentroDelModal(admin).getByRole("button", { name: "Dar de alta" }).click();
  ok(await dentroDelModal(admin).getByText("Faltan las firmas").isVisible(), "sin firmas el alta se rechaza con un mensaje claro");
  await dentroDelModal(admin).getByRole("button", { name: "Cancelar" }).click();

  // Importación desde Excel en el formato de la hoja de inventario
  await admin.getByRole("tab", { name: "Importar y exportar" }).click();
  await admin.getByLabel("Archivo de Excel (.xlsx)").setInputFiles(join(FIX, "inventario_ejemplo.xlsx"));
  await admin.getByTestId("resumen-importacion").waitFor();
  ok((await admin.getByTestId("resumen-importacion").innerText()).includes("10 filas leídas"), "el Excel en el formato de la hoja se lee: 10 filas");
  await foto(admin, "a03_importar_excel_comprobacion", true);
  await admin.getByRole("button", { name: /Importar 10 elementos/ }).click();
  await admin.getByText("Importados 10 elementos.").waitFor();
  ok(sql("select count(*) from act.activo") === "11", "la importación crea los 10 elementos (11 en total)");
  ok(sql("select count(*) from act.categoria") === "6", "y las categorías del Excel (6 con Maquinaria)");
  ok(sql("select estado from act.activo where nombre = 'Cortacésped sin marca'") === "averia", "el estado Avería del Excel se traduce");
  await admin.getByRole("tab", { name: "Inventario" }).click();
  await admin.getByTestId("tabla-inventario").waitFor();
  await foto(admin, "a04_inventario_importado", true);
  await admin.getByLabel("Buscar").fill("rastrillo");
  ok((await admin.getByTestId("tabla-inventario").locator("tbody tr").count()) === 1, "el buscador filtra el inventario");
  await admin.getByLabel("Buscar").fill("");

  // ---- Operaria en el móvil: escanea, préstamo, devolución, parte de avería ----
  const ctxM = await ctxMovil();
  const ana = await ctxM.newPage();
  await entrar(ana, "ana@piloto.test");
  await ana.goto(`${BASE}/app/activos`);
  await ana.getByTestId("app-activos").waitFor();
  await foto(ana, "m01_almacen_movil");
  await ana.getByTestId("boton-escanear").click();
  await ana.getByTestId("escaner").waitFor();
  await foto(ana, "m02_escaner");
  await ana.getByLabel("Código de la etiqueta").fill("AC-000001");
  await ana.getByRole("button", { name: "Abrir" }).click();
  await ana.getByTestId("detalle-activo").waitFor();
  ok((await ana.getByRole("heading", { level: 1 }).innerText()).includes("Cortacésped autopropulsado"), "al escanear el código se abre la ficha del elemento");
  ok(await ana.getByTestId("etiqueta-qr").isVisible(), "la ficha muestra la etiqueta QR del elemento");
  await foto(ana, "m03_ficha_elemento", true);

  await ana.getByRole("button", { name: "Salida o préstamo" }).click();
  let md = dentroDelModal(ana);
  await md.getByLabel("Destino / para qué comunidad o tarea").fill("Comunidad Ejemplo");
  await md.getByLabel("Autorizado por").fill("Responsable Ejemplo");
  const prevista = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await md.getByLabel("Fecha prevista de devolución").fill(prevista);
  await firmar(ana, 0); await firmar(ana, 1);
  await foto(ana, "m04_prestamo_firmas");
  await md.getByRole("button", { name: "Registrar salida" }).click();
  await ana.getByText("Préstamo registrado.").waitFor();
  await esperar(1200);
  ok(sql("select count(*) from act.prestamo where estado = 'abierto'") === "1", "el préstamo llegó al servidor desde la bandeja");
  await ana.getByRole("heading", { name: "Préstamos abiertos" }).waitFor();
  ok(await ana.getByRole("button", { name: "Devolver" }).isVisible(), "aparece el botón Devolver");
  await foto(ana, "m05_prestamo_abierto", true);

  await ana.getByRole("button", { name: "Devolver" }).click();
  md = dentroDelModal(ana);
  await md.getByLabel("Regular: con algún daño menor").check();
  await md.getByLabel("Observaciones al devolver").fill("Rueda con holgura");
  await firmar(ana, 0); await firmar(ana, 1);
  await md.getByRole("button", { name: "Registrar devolución" }).click();
  await ana.getByText("Devolución registrada.").waitFor();
  await esperar(1200);
  ok(sql("select estado || '/' || estado_devolucion from act.prestamo") === "devuelto/regular", "la devolución con estado quedó registrada");
  ok(sql("select estado from act.activo where codigo = 'AC-000001'") === "regular", "el elemento pasa a Regular");

  await ana.getByRole("button", { name: "Parte de avería, daño o pérdida" }).click();
  md = dentroDelModal(ana);
  await md.getByLabel("Avería: no funciona o se apaga").check();
  await md.getByLabel("¿Qué ocurrió exactamente?").fill("Se apaga durante el uso y la tracción no funciona");
  await md.getByLabel("¿Dónde ocurrió?").fill("Zona verde");
  await md.getByLabel(/Requiere acción urgente/).check();
  await md.getByLabel("Foto del daño").setInputFiles(join(FIX, "averia.jpg"));
  await md.getByAltText("Foto del parte").waitFor();
  await firmar(ana, 0);
  await foto(ana, "m06_parte_averia");
  await md.getByRole("button", { name: "Enviar parte" }).click();
  await ana.getByText("Parte enviado.").waitFor();
  await esperar(1500);
  ok(sql("select tipo || '/' || urgente || '/' || (foto_id is not null) || '/' || (firma_id is not null) from act.incidencia") === "averia/true/true/true", "el parte de avería llegó urgente, con foto y firma");
  ok(sql("select estado from act.activo where codigo = 'AC-000001'") === "averia", "el elemento queda en avería");
  await foto(ana, "m07_ficha_con_parte", true);

  // ---- Trabajo sin red: préstamo registrado offline y enviado al volver ----
  await ana.goto(`${BASE}/app/activos/ver?c=AC-000007`);
  await ana.getByTestId("detalle-activo").waitFor();
  await ctxM.setOffline(true);
  await ana.getByRole("button", { name: "Salida o préstamo" }).click();
  md = dentroDelModal(ana);
  await md.getByLabel("Destino / para qué comunidad o tarea").fill("Obra sin cobertura");
  await firmar(ana, 0); await firmar(ana, 1);
  await md.getByRole("button", { name: "Registrar salida" }).click();
  await ana.getByText(/Guardado en el móvil/).waitFor();
  await ana.getByTestId("aviso-bandeja").waitFor();
  ok((await ana.getByTestId("aviso-bandeja").innerText()).includes("1 operación guardada"), "sin red el préstamo queda guardado en el móvil");
  ok(sql("select count(*) from act.prestamo where estado = 'abierto'") === "0", "y todavía no está en el servidor");
  await foto(ana, "m08_sin_red_guardado", true);
  await ctxM.setOffline(false);
  await ana.evaluate(() => window.dispatchEvent(new Event("online")));
  for (let i = 0; i < 20 && sql("select count(*) from act.prestamo where estado = 'abierto'") === "0"; i++) await esperar(700);
  ok(sql("select count(*) from act.prestamo where estado = 'abierto'") === "1", "al volver la red el préstamo se envía solo");

  // ---- Responsable en la consola: partes, acuse, resolución, vencidos, verificación ----
  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByTestId("consola-activos").waitFor();
  await admin.getByRole("tab", { name: "Partes de incidencia" }).click();
  await admin.getByTestId("lista-partes").waitFor();
  ok((await admin.getByTestId("lista-partes").innerText()).includes("URGENTE"), "la consola enseña el parte urgente");
  await foto(admin, "a05_partes");
  await admin.getByTestId("lista-partes").getByRole("link").first().click();
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByRole("button", { name: "Acusar recibo" }).click();
  await dentroDelModal(admin).getByLabel("Nombre del responsable").fill("Administradora Ejemplo");
  await firmar(admin, 0);
  await dentroDelModal(admin).getByRole("button", { name: "Firmar acuse" }).click();
  await admin.getByText("Acuse firmado.").waitFor();
  await admin.getByRole("button", { name: "Resolver" }).click();
  await dentroDelModal(admin).getByLabel("Qué se hizo").fill("Cambiada la correa de tracción");
  await dentroDelModal(admin).getByLabel("Coste (opcional)").fill("45.50");
  await dentroDelModal(admin).getByRole("button", { name: "Resolver" }).click();
  await admin.getByText("Parte resuelto.").waitFor();
  ok(sql("select estado from act.incidencia") === "resuelta", "acuse y resolución del parte");
  ok(sql("select estado from act.activo where codigo = 'AC-000001'") === "bueno", "tras resolver el elemento vuelve a Bueno");
  await admin.getByRole("button", { name: "Verificar cadena del libro" }).click();
  await admin.getByText(/Cadena íntegra/).waitFor();
  ok(true, "la cadena del elemento se verifica contra el libro");
  await foto(admin, "a06_historial_y_verificacion", true);
  const [descarga] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("button", { name: "Hoja en PDF" }).first().click()]);
  const rutaPdf = join(SALIDA, "a07_hoja_almacen.pdf");
  await descarga.saveAs(rutaPdf);
  ok(readFileSync(rutaPdf).subarray(0, 5).toString() === "%PDF-", "la hoja del movimiento se descarga como PDF");

  sql("update act.prestamo set prevista = current_date - 4 where estado = 'abierto'");
  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByTestId("consola-activos").waitFor();
  await admin.getByRole("alert").filter({ hasText: "vencido" }).waitFor();
  ok(true, "un préstamo pasado de fecha enciende el aviso rojo de vencidos");
  await foto(admin, "a08_prestamo_vencido");
  await admin.getByRole("tab", { name: "Préstamos" }).click();
  ok((await admin.getByTestId("tabla-prestamos").innerText()).includes("Vencido 4 d"), "la tabla de préstamos marca los 4 días de retraso");

  await admin.getByRole("tab", { name: "Seguimiento mensual" }).click();
  await admin.getByTestId("tabla-seguimiento").waitFor();
  await admin.getByLabel("Requiere acción: Cortacésped autopropulsado").first().check();
  await admin.getByLabel("Acción solicitada: Cortacésped autopropulsado").first().fill("Revisión completa");
  await admin.getByLabel("Acción solicitada: Cortacésped autopropulsado").first().blur();
  await esperar(600);
  ok(sql("select requiere_accion::text || accion from act.seguimiento_nota") === "trueRevisión completa", "el seguimiento mensual guarda la acción solicitada");
  await foto(admin, "a09_seguimiento_mensual");

  await admin.getByRole("tab", { name: "Importar y exportar" }).click();
  const [xl] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("button", { name: /^Excel/ }).click()]);
  const rutaXl = join(SALIDA, "a10_inventario_exportado.xlsx");
  await xl.saveAs(rutaXl);
  ok(statSync(rutaXl).size > 2000 && readFileSync(rutaXl).subarray(0, 2).toString() === "PK", "el inventario se exporta a Excel");
  const [inv] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("button", { name: "Informe del inventario en PDF" }).click()]);
  await inv.saveAs(join(SALIDA, "a11_informe_inventario.pdf"));
  ok(readFileSync(join(SALIDA, "a11_informe_inventario.pdf")).subarray(0, 5).toString() === "%PDF-", "el informe del inventario se exporta a PDF");
  const [etq] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("button", { name: "Etiquetas QR en PDF" }).click()]);
  await etq.saveAs(join(SALIDA, "a12_etiquetas.pdf"));
  ok(readFileSync(join(SALIDA, "a12_etiquetas.pdf")).subarray(0, 5).toString() === "%PDF-", "las etiquetas QR se exportan a PDF");
  await foto(admin, "a13_importar_exportar", true);

  // ---- Aislamiento: la otra empresa no ve nada ----
  const ctxB = await ctxEscritorio();
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await b.goto(`${BASE}/consola/activos`);
  await b.getByTestId("consola-activos").waitFor();
  await esperar(800);
  ok((await b.getByText("No hay elementos").count()) > 0 || (await b.getByTestId("tabla-inventario").count()) === 0, "la otra empresa no ve ningún elemento");
  await b.goto(`${BASE}/consola/activos/ver?c=AC-000001`);
  await b.getByText(/No encuentro ese código/).waitFor();
  ok(true, "ni abriendo el código de otra empresa");
  await ctxB.close(); await ctxM.close(); await ctx.close();
}

// =====================================================================================================
async function parteVisitas() {
  const ctx = await ctxEscritorio();
  const admin = await ctx.newPage();
  await entrar(admin, "admin@piloto.test", true);

  // ---- Cliente final, inmueble, servicio y programación ----
  await admin.goto(`${BASE}/consola/clientes`);
  await admin.getByTestId("consola-clientes").waitFor();
  await foto(admin, "v01_clientes_vacio");
  await admin.getByRole("button", { name: "Nuevo cliente" }).click();
  await dentroDelModal(admin).getByLabel("Nombre", { exact: true }).fill("Casa Ejemplo");
  await dentroDelModal(admin).getByLabel("Teléfono").fill("600 111 222");
  await dentroDelModal(admin).getByRole("button", { name: "Guardar" }).click();
  await admin.getByTestId("tarjeta-cliente").waitFor();
  await admin.getByRole("button", { name: "Nuevo inmueble" }).click();
  let m = dentroDelModal(admin);
  await m.getByLabel("Nombre del inmueble").fill("Casa Ejemplo");
  await m.getByLabel("Dirección").fill("Calle Prueba 71, 41006 Sevilla");
  await m.getByLabel("Latitud").fill("37.3839");
  await m.getByLabel("Longitud").fill("-5.958");
  await m.getByLabel("Radio de llegada (m)").fill("150");
  await foto(admin, "v02_inmueble_form");
  await m.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: "Casa Ejemplo" }).first().waitFor();
  ok(sql("select count(*) from act.inmueble") === "1", "el cliente final y su inmueble se guardan con coordenadas");

  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByTestId("consola-visitas").waitFor();
  await admin.getByRole("tab", { name: "Servicios y listas de tareas" }).click();
  await admin.getByRole("button", { name: "Nuevo servicio" }).click();
  m = dentroDelModal(admin);
  await m.getByLabel("Nombre del servicio").fill("Mantenimiento de piscina");
  await m.getByLabel("Lista de tareas (una por línea)").fill("Limpiar la superficie\nAspirar el suelo de la piscina\nCesta del skimmer vacía\nCepillar paredes y suelo\nCesta de la bomba vacía");
  await m.getByLabel(/Lecturas o mediciones/).fill("pH;;7,0;7,6;obligatoria");
  await foto(admin, "v03_servicio_form");
  await m.getByRole("button", { name: "Guardar" }).click();
  await admin.getByTestId("tarjeta-servicio").waitFor();
  ok(sql("select jsonb_array_length(tareas) || '/' || jsonb_array_length(mediciones) from act.servicio") === "5/1", "el servicio guarda su lista de 5 tareas y 1 lectura");

  await admin.getByRole("tab", { name: "Programación recurrente" }).click();
  await admin.getByRole("button", { name: "Nueva programación" }).click();
  m = dentroDelModal(admin);
  await m.getByLabel("Técnico").selectOption({ label: "Ana Ruiz (ejemplo)" });
  for (const d of ["L", "M", "X", "J", "V", "S", "D"]) await m.getByLabel(d, { exact: true }).check();
  await foto(admin, "v04_programacion_form");
  await m.getByRole("button", { name: "Programar y crear visitas" }).click();
  await admin.getByTestId("tabla-programaciones").waitFor();
  ok(Number(sql("select count(*) from act.visita")) >= 55, "la programación semanal crea las visitas de los próximos 60 días");
  // Otra visita de hoy, más lejos, para comprobar el orden por cercanía.
  sql(`do $$ declare c uuid := gen_random_uuid(); i uuid := gen_random_uuid(); v uuid := gen_random_uuid(); s uuid; w uuid; sede uuid; t uuid;
    begin select id, tenant_id into s, t from act.servicio limit 1; select worker_ref into w from core.trabajador where id = md5('kanten-e2e:t-ana')::uuid; sede := md5('kanten-e2e:sede-centro')::uuid;
    insert into act.cliente_final (id, tenant_id, nombre) values (c, t, 'Comunidad Lejana');
    insert into act.inmueble (id, tenant_id, cliente_id, sede_id, nombre, direccion, latitud, longitud, radio_m) values (i, t, c, sede, 'Comunidad Lejana', 'Avenida Lejos 3', 37.45, -5.90, 150);
    perform act.crear_visita(t, v, null, i, s, w, current_date, '08:00'); end $$;`);
  await admin.getByRole("tab", { name: "Agenda" }).click();
  await admin.getByTestId("tabla-visitas").waitFor();
  await foto(admin, "v05_agenda_visitas");

  // ---- Técnica en el móvil: ruta del día ----
  const ctxM = await ctxMovil();
  const ana = await ctxM.newPage();
  await entrar(ana, "ana@piloto.test");
  await ana.goto(`${BASE}/app/visitas`);
  await ana.getByTestId("app-visitas").waitFor();
  await ana.getByTestId("resumen-ruta").waitFor();
  await ana.getByRole("button", { name: "Ordenar desde mi ubicación" }).click();
  await esperar(1500);
  const orden = await ana.locator("ol li strong").allInnerTexts();
  ok(orden[0]?.includes("Casa Ejemplo") && orden[1]?.includes("Comunidad Lejana"), `la ruta va ordenada por cercanía: ${orden.join(" | ")}`);
  await foto(ana, "v06_ruta_del_dia_movil");
  await ana.getByRole("button", { name: "Por hora" }).click();
  const porHora = await ana.locator("ol li strong").allInnerTexts();
  ok(porHora[0]?.includes("Comunidad Lejana"), "ordenada por hora, la de las 08:00 va primero");
  await ana.getByRole("button", { name: "Por cercanía" }).click();
  await ana.getByRole("link", { name: /Casa Ejemplo/ }).click();
  await ana.getByTestId("ejecutar-visita").waitFor();
  await foto(ana, "v07_visita_antes_de_llegar");

  // ---- Visita completa SIN RED ----
  await ctxM.setOffline(true);
  await ana.getByTestId("boton-llegada").click();
  await ana.getByText(/Llegada a las/).waitFor();
  ok((await ana.getByText(/Llegada a las/).innerText()).includes("en el inmueble"), "sin red, la llegada se comprueba contra el inmueble (dentro)");
  await ana.locator("#foto-antes").setInputFiles(join(FIX, "antes.jpg"));
  await ana.getByAltText("Foto de antes").waitFor();
  const checks = ana.locator('input[type="checkbox"]');
  for (let i = 0; i < 5; i++) await checks.nth(i).check();
  await ana.locator("#m-ph").fill("7,9");
  await ana.locator("#m-ph").blur();
  await ana.getByText("Fuera de rango").waitFor();
  await ana.locator("#foto-despues").setInputFiles(join(FIX, "despues.jpg"));
  await ana.getByAltText("Foto de después").waitFor();
  await ana.locator("#inc-texto").fill("La bomba hace ruido al arrancar");
  await ana.getByLabel("Urgente").check();
  await ana.locator("#inc-foto").setInputFiles(join(FIX, "incidencia.jpg"));
  await esperar(800);
  await ana.getByRole("button", { name: "Añadir incidencia" }).click();
  await ana.locator("#nota").fill("Todo correcto salvo el ruido de la bomba");
  await ana.locator("#nota-cliente").fill("Gracias, muy bien");
  await ana.locator("#firmante").fill("Cliente Ejemplo");
  await foto(ana, "v08_visita_en_curso_sin_red", true);
  await firmar(ana, 0);
  ok(await ana.getByTestId("boton-cerrar").isEnabled(), "con fotos, lecturas y tareas el botón de cierre se activa");
  await foto(ana, "v09_cierre_con_firma", true);
  await ana.getByTestId("boton-cerrar").click();
  await ana.getByTestId("visita-cerrada").waitFor();
  ok((await ana.getByTestId("visita-cerrada").innerText()).includes("cuando vuelva la red"), "cerrada sin red: el informe se generará al volver la red");
  ok(sql("select count(*) from act.visita where estado = 'cerrada'") === "0", "el servidor todavía no sabe nada");
  ok(Number((await ana.getByTestId("aviso-bandeja").innerText()).match(/(\d+) operaciones/)?.[1] ?? 0) >= 9, "la bandeja guarda todas las operaciones de la visita");
  await foto(ana, "v10_cerrada_pendiente_de_envio");
  await ctxM.setOffline(false);
  await ana.evaluate(() => window.dispatchEvent(new Event("online")));
  for (let i = 0; i < 40 && sql("select count(*) from act.informe") === "0"; i++) await esperar(700);
  ok(sql("select count(*) from act.informe") === "1", "al volver la red se envía todo en orden y se genera el informe");
  ok(sql("select count(*) from act.visita_foto where not descartada") === "2", "las dos fotos llegaron");
  ok(sql("select geocerca from act.visita where estado = 'cerrada'") === "dentro", "la llegada comprobada consta en el servidor");
  const token = sql("select token from act.enlace_informe limit 1");
  await ana.getByTestId("enlace-informe").waitFor({ timeout: 20000 });
  ok(true, "el móvil enseña el enlace al informe cuando el servidor lo confirma");
  await foto(ana, "v11_informe_listo_movil");

  // ---- Informe público, sin sesión ----
  const ctxP = await ctxEscritorio();
  const pub = await ctxP.newPage();
  await pub.goto(`${BASE}/v/?t=${token}`);
  await pub.getByTestId("informe-visita").waitFor();
  await pub.getByAltText("Foto de antes").waitFor();
  ok((await pub.getByTestId("informe-empresa").innerText()) === "Empresa Piloto Simulada", "el informe abre sin sesión con el nombre de la empresa");
  ok((await pub.getByTestId("informe-tareas").locator("li").count()) === 5, "con las cinco tareas");
  ok((await pub.getByTestId("verificacion").innerText()).includes("Integridad del documento"), "con el sello de integridad");
  ok((await pub.getByText("Fuera de rango").count()) > 0, "y la lectura fuera de rango marcada");
  ok((await pub.getByText("La bomba hace ruido").count()) > 0, "y la incidencia con su urgencia");
  await foto(pub, "v12_informe_publico_escritorio", true);
  const [pdf] = await Promise.all([pub.waitForEvent("download"), pub.getByTestId("boton-pdf").click()]);
  const rutaPdf = join(SALIDA, "v13_informe_visita.pdf");
  await pdf.saveAs(rutaPdf);
  ok(readFileSync(rutaPdf).subarray(0, 5).toString() === "%PDF-" && statSync(rutaPdf).size > 20000, "el informe se descarga como PDF con las fotos");
  const ctxPM = await ctxMovil();
  const pubM = await ctxPM.newPage();
  await pubM.goto(`${BASE}/v/?t=${token}`);
  await pubM.getByTestId("informe-visita").waitFor();
  await pubM.getByAltText("Foto de antes").waitFor();
  await foto(pubM, "v14_informe_publico_movil", true);
  const inventado = await ctxP.newPage();
  await inventado.goto(`${BASE}/v/?t=ZZZZZZZZZZZZZZZZZZZZZZZZZZZZ`);
  await inventado.getByTestId("informe-no-existe").waitFor();
  ok(true, "un enlace inventado no abre nada");
  ok((await ctxP.cookies()).length === 0, "el informe público no usa sesión ni cookies");

  // ---- Consola: detalle, verificación, portal ----
  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByTestId("tabla-visitas").waitFor();
  await admin.getByRole("link", { name: /\d\d\/\d\d\/\d{4}/ }).first().click().catch(() => {});
  const idVisita = sql("select id from act.visita where estado = 'cerrada'");
  await admin.goto(`${BASE}/consola/visitas/ver?id=${idVisita}`);
  await admin.getByTestId("detalle-visita").waitFor();
  await admin.getByTestId("informe-visita").waitFor();
  await admin.getByRole("button", { name: "Verificar integridad" }).click();
  await admin.getByText(/Íntegro: la huella coincide/).waitFor();
  ok(true, "el responsable verifica la integridad contra el libro");
  await foto(admin, "v15_consola_detalle_visita", true);
  await admin.goto(`${BASE}/consola/clientes`);
  await admin.getByTestId("tarjeta-cliente").first().waitFor();
  await admin.getByTestId("tarjeta-cliente").filter({ hasText: "Casa Ejemplo" }).getByRole("button", { name: "Enlace del portal" }).click();
  const enlace = await admin.getByTestId("enlace-portal").inputValue();
  await foto(admin, "v16_enlace_portal");
  const portal = await ctxP.newPage();
  await portal.goto(enlace);
  await portal.getByTestId("portal-cliente").waitFor();
  ok((await portal.getByTestId("portal-cliente").innerText()).includes("Historial de visitas de Casa Ejemplo"), "el portal del cliente final abre con su enlace");
  ok((await portal.getByText("Ver informe").count()) === 1, "lista la visita realizada con su informe");
  ok(!(await portal.getByTestId("portal-cliente").innerText()).includes("Comunidad Lejana"), "y no enseña los inmuebles de otros clientes");
  await foto(portal, "v17_portal_cliente", true);
  await portal.getByText("Ver informe").click();
  await portal.getByTestId("informe-visita").waitFor();
  ok(true, "desde el portal se abre el informe");

  // ---- Alteración detectada y enlace anulado ----
  sql("alter table act.visita_foto disable trigger proteger; update act.visita_foto set momento = 'antes' where momento = 'despues'; alter table act.visita_foto enable trigger proteger;");
  await pub.reload();
  await pub.getByTestId("verificacion").waitFor();
  ok((await pub.getByTestId("verificacion").innerText()).includes("Documento alterado"), "si alguien altera una foto después de cerrar, el informe lo marca como alterado");
  await foto(pub, "v18_informe_alterado");
  sql("alter table act.visita_foto disable trigger proteger; update act.visita_foto set momento = 'despues' where id = (select id from act.visita_foto order by tomada_en desc limit 1); alter table act.visita_foto enable trigger proteger;");
  await admin.goto(`${BASE}/consola/visitas/ver?id=${idVisita}`);
  await admin.getByRole("button", { name: "Generar otro enlace" }).click();
  await admin.getByText(/Enlace regenerado/).waitFor();
  await pub.reload();
  await pub.getByTestId("informe-no-existe").waitFor();
  ok(true, "al regenerar el enlace el anterior deja de abrir el informe");

  // ---- Aislamiento entre empresas ----
  const ctxB = await ctxEscritorio();
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await b.goto(`${BASE}/consola/visitas`);
  await b.getByTestId("consola-visitas").waitFor();
  await esperar(800);
  ok((await b.getByText("No hay visitas en este periodo").count()) === 1, "la otra empresa no ve ninguna visita");
  await b.goto(`${BASE}/consola/visitas/ver?id=${idVisita}`);
  await b.getByText(/No encuentro esa visita/).waitFor();
  ok(true, "ni abriendo el identificador de una visita ajena");
  await ctxB.close(); await ctxPM.close(); await ctxP.close(); await ctxM.close(); await ctx.close();
}
