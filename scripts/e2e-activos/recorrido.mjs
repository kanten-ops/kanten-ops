#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) de los módulos de activos y
// visitas, contra la app de Next (puerto 3500), el servidor simulado (54700) y la base act_ops
// (scripts/e2e-activos/preparar.sh). Datos sintéticos. Una línea PASA o FALLA por comprobación y capturas
// a deviceScaleFactor 2 en el directorio de salida.
//   Parte 1 (activos): alta con firmas, importación de Excel, escaneo, préstamo, devolución, parte de avería con foto
//   y firma, acuse y resolución, préstamo vencido, seguimiento mensual, exportaciones, trabajo sin red, aislamiento.
//   Parte 2 (visitas): clientes, inmueble, servicio, programación, ruta, visita completa sin red con fotos y firma,
//   informe público abierto sin sesión, PDF, portal del cliente y detección de alteración.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { escribirXlsx } from "../../src/lib/xlsx.ts";
import { escribirY4m } from "../e2e-fichaje/qr-y4m.mjs";
import { cuentaMenu } from "../e2e/menu.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3500";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/activos";
const FIX = "/tmp/claude-0/s/079110742797/scratchpad/activos/fix";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const PARTE = process.argv[2] ?? "todo";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", "act_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
function ok(cond, texto) { if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); }
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const POS = { latitude: 37.3839, longitude: -5.958 };
const ctxEscritorio = (extra = {}) => browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true, ...extra });
const ctxMovil = (extra = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid",
  geolocation: POS, permissions: ["geolocation", "camera"], ...extra });

const PAGINAS = [];
async function entrar(page, correo, mfa = false) {
  PAGINAS.push(page);
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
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
  if (PARTE === "todo" || PARTE === "segunda") await parteSegunda();
} catch (e) {
  fallos++;
  console.log(`FALLA excepción: ${e.stack?.split("\n").slice(0, 6).join(" | ")}`);
  for (const pg of PAGINAS) { try { console.log(`PÁGINA ${pg.url()}: ${(await pg.locator("main").innerText({ timeout: 3000 })).replace(/\s+/g, " ").slice(0, 700)}`); } catch { /* cerrada */ } }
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
  ok((await cuentaMenu(admin, "Activos y almacén")) === 1, "el menú de la consola enseña Activos y almacén");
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
  await admin.getByText(/10 filas leídas/).waitFor();
  ok((await admin.getByTestId("resumen-importacion").innerText()).includes("10 filas leídas"), "el Excel en el formato de la hoja se lee: 10 filas");
  await foto(admin, "a03_importar_excel_comprobacion", true);
  ok((await admin.getByTestId("ya-existen").innerText()).includes("1 de esas filas ya existen"), "la comprobación avisa de que una de las 10 filas (el cortacésped dado de alta a mano) ya existe");
  await admin.getByRole("button", { name: "Importar todo" }).click();
  await admin.getByText("Importados 9 elementos.").waitFor();
  ok((await admin.getByTestId("omitidas").innerText()).includes("Ya existe en el inventario de la sede (AC-000001)"), "la fila repetida se omite con su motivo y su código");
  ok(sql("select count(*) from act.activo") === "10", "la importación crea solo los 9 nuevos (10 en total): lo que ya existía no se duplica");
  ok(sql("select count(*) from act.categoria") === "6", "y las categorías del Excel (6 con Maquinaria)");
  ok(sql("select estado from act.activo where nombre = 'Cortacésped sin marca'") === "averia", "el estado Avería del Excel se traduce");
  // Importar el mismo archivo otra vez no duplica nada.
  await admin.getByLabel("Archivo de Excel (.xlsx)").setInputFiles(join(FIX, "inventario_ejemplo.xlsx"));
  await admin.getByTestId("ya-existen").waitFor();
  ok((await admin.getByTestId("ya-existen").innerText()).includes("10 de esas filas ya existen en el inventario de la sede (0 son nuevas)"), "al importar otra vez el mismo Excel, las 10 filas figuran como ya existentes (0 nuevas)");
  ok(await admin.getByRole("button", { name: "Importar todo" }).isDisabled(), "y no se ofrece importar nada nuevo");
  await foto(admin, "a03b_reimportar_detecta_existentes", true);
  ok(sql("select count(*) from act.activo") === "10", "el inventario sigue con 10 elementos");
  await admin.getByTestId("actualizar-existentes").check();
  await admin.getByRole("button", { name: "Importar todo" }).click();
  await admin.getByText("Actualizados 10 elementos que ya existían.").waitFor();
  ok(sql("select count(*) from act.activo") === "10", "actualizar lo existente tampoco crea elementos");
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
  for (let i = 0; i < 40 && sql("select count(*) from act.incidencia") === "0"; i++) await esperar(500);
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

  // ---- Marca de la empresa y logotipo (se sirve desde Storage por la función pública) ----
  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByTestId("consola-visitas").waitFor();
  await admin.getByRole("tab", { name: "Marca y reglas" }).click();
  await admin.getByTestId("ajustes-visitas").waitFor();
  await admin.getByLabel("Nombre en el informe", { exact: true }).fill("Empresa Piloto Simulada");
  await admin.getByLabel("Logotipo", { exact: true }).setInputFiles(join(FIX, "antes.jpg"));
  await esperar(500);
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();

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
  ok((await m.getByLabel(/Sede que lo atiende/).locator("option:checked").innerText()) === "Sede Centro", "el inmueble nuevo toma por defecto la sede activa de la consola (Sede Centro), con el selector visible");
  await foto(admin, "v02_inmueble_form");
  await m.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: "Casa Ejemplo" }).first().waitFor();
  ok(sql("select count(*) from act.inmueble") === "1", "el cliente final y su inmueble se guardan con coordenadas");
  ok(sql("select s.nombre from act.inmueble i join core.sede s on s.id = i.sede_id") === "Sede Centro", "y quedan en la sede activa, no en la última");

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
    begin select id, tenant_id into s, t from act.servicio limit 1; select worker_ref into w from core.trabajador where id = md5('ops-e2e:t-ana')::uuid; sede := md5('ops-e2e:sede-centro')::uuid;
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
  await pub.locator("header img").first().waitFor({ timeout: 15000 });
  ok(true, "con su logotipo, servido desde Storage por la función publico-visita-archivo (sin sesión)");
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

// =====================================================================================================
// Segunda entrega: hojas de movimientos y seguimiento, reservas, escaneo con cámara en vivo, llegada con la llave del
// teléfono, marca y reglas, Storage con su política y la limitación de frecuencia del enlace público.
async function parteSegunda() {
  const API = "http://localhost:54700";
  const KEY = readFileSync(join(SALIDA, "servidor.log"), "utf8").match(/CLAVE_ANONIMA=(\S+)/)[1];
  const local = (horas) => new Date(Date.now() + horas * 3_600_000).toLocaleString("sv-SE", { timeZone: "Europe/Madrid" }).slice(0, 16).replace(" ", "T");

  // ---- 1. Libro de Excel con las tres hojas ----
  const rutaXlsx = join(FIX, "libro_tres_hojas.xlsx");
  writeFileSync(rutaXlsx, escribirXlsx([
    { nombre: "Inventario", filas: [["INVENTARIO DE HERRAMIENTAS"], ["#", "CATEGORÍA", "DESCRIPCIÓN DEL ELEMENTO", "MARCA / MODELO", "ESTADO", "CANT.", "UBICACIÓN", "RESP. ENTREGA", "OBSERVACIONES"],
      [1, "Energía", "Generador portátil", "Marca Ejemplo", "Bueno", 3, "Almacén", "Responsable Ejemplo", ""], [2, "Herramienta manual", "Taladro percutor", "Marca Ejemplo", "Bueno", 1, "Banco de trabajo", "Responsable Ejemplo", ""]] },
    { nombre: "Movimientos y Préstamos", filas: [["REGISTRO DE MOVIMIENTOS"], ["Anotar cada movimiento"], [],
      ["FECHA", "TIPO DE MOVIMIENTO", "HERRAMIENTA / EQUIPO", "CANT.", "QUIÉN LO LLEVA / DEVUELVE", "AUTORIZADO POR", "FECHA DEVOLUCIÓN", "ESTADO AL DEVOLVER", "OBSERVACIONES / MOTIVO"],
      ["10/03/2025", "Alta / Inventario inicial", "Generador portátil", 3, "", "Responsable Ejemplo", "", "", "Alta del inventario"],
      ["12/03/2025", "Préstamo", "Taladro percutor", 1, "Persona Ejemplo", "Responsable Ejemplo", "15/03/2025", "", ""],
      ["14/03/2025", "Devolución", "Taladro percutor", 1, "Persona Ejemplo", "", "", "Regular", "Mandril con holgura"],
      ["16/03/2025", "Préstamo", "Generador portátil", 1, "Otra Persona Ejemplo", "Responsable Ejemplo", "30/12/2026", "", "Obra de la calle Prueba"],
      ["17/03/2025", "Avería / Incidencia", "Taladro percutor", 1, "", "", "", "Malo", "No arranca"],
      ["18/03/2025", "Baile", "Taladro percutor", 1, "", "", "", "", ""],
      ["19/03/2025", "Préstamo", "Elemento que no existe", 1, "Persona Ejemplo", "", "", "", ""],
      ["——", "——", "——", "——", "——", "——", "——", "——", "——"]] },
    { nombre: "Seguimiento Mensual", filas: [["SEGUIMIENTO MENSUAL"], ["Rellenar una vez al mes"], ["Mes / Año:", null, null, null, "marzo / 2025"],
      ["HERRAMIENTA / EQUIPO", "ESTADO INICIO MES", "ESTADO FIN MES", "CAMBIO DETECTADO", "REQUIERE ACCIÓN", "ACCIÓN SOLICITADA", "ATENDIDO (Sí/No)", "OBSERVACIONES"],
      ["Taladro percutor", "Bueno", "Regular", "Bueno → Regular", "Sí", "Cambiar el mandril", "No", "Holgura"], ["Generador portátil", "——", "——", "——", "——", "——", "——", "——"]] },
  ]));
  const ctx = await ctxEscritorio();
  const admin = await ctx.newPage();
  await entrar(admin, "admin@piloto.test", true);
  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByTestId("consola-activos").waitFor();
  await admin.getByRole("tab", { name: "Importar y exportar" }).click();
  await admin.getByLabel("Archivo de Excel (.xlsx)").setInputFiles(rutaXlsx);
  await admin.getByTestId("resumen-importacion").waitFor();
  await admin.getByTestId("resumen-movimientos").waitFor();
  ok((await admin.getByTestId("resumen-movimientos").innerText()).includes("7 movimientos leídos"), "el libro trae la hoja de movimientos: 7 filas leídas (la fila de relleno no cuenta)");
  ok((await admin.getByTestId("resumen-seguimiento").innerText()).includes("1 fila con algo"), "y la de seguimiento con la fila que dice algo");
  ok((await admin.getByLabel(/Mes del seguimiento/).inputValue()) === "2025-03", "el mes del seguimiento sale de la hoja («marzo / 2025»)");
  await foto(admin, "s01_importar_tres_hojas", true);
  await admin.getByRole("button", { name: "Importar todo" }).click();
  await admin.getByText("Importados 2 elementos.").waitFor();
  await admin.getByText(/Importados 5 movimientos \(2 préstamos, 1 incidencias\)/).waitFor();
  await admin.getByText(/Importadas 1 fila de seguimiento de 03 \/ 2025/).waitFor();
  ok((await admin.getByTestId("omitidas").innerText()).includes("2 filas no se importaron"), "las dos filas que no casan se informan con su motivo");
  ok((await admin.getByTestId("omitidas").innerText()).includes("Tipo de movimiento no reconocido") && (await admin.getByTestId("omitidas").innerText()).includes("no está en el inventario"), "tipo desconocido y elemento ausente");
  await foto(admin, "s02_importacion_hecha", true);
  ok(sql("select count(*) from act.movimiento where origen = 'importacion'") === "5", "cinco movimientos importados, marcados como tales");
  ok(sql("select count(*) from act.movimiento where origen = 'importacion' and firma_entrega_id is null and firma_recibe_id is null and auditoria_seq is not null") === "5", "sin firmas inventadas y todos anclados en el libro");
  ok(sql("select count(*) from act.prestamo where estado = 'abierto' and nombre_externo = 'Otra Persona Ejemplo'") === "1", "el préstamo sin devolver queda abierto");
  ok(sql("select count(*) from act.prestamo where estado = 'devuelto' and estado_devolucion = 'regular' and nombre_externo = 'Persona Ejemplo'") === "1", "el devuelto se cierra con el estado de la hoja");
  ok(sql("select cantidad || '/' || estado from act.activo where nombre = 'Generador portátil'") === "3.00/bueno", "la historia no cambia las existencias");
  ok(sql("select count(*) from act.seguimiento_nota where mes = '2025-03-01' and requiere_accion and accion = 'Cambiar el mandril'") === "1", "el seguimiento de marzo de 2025 queda guardado");
  const codGen = sql("select codigo from act.activo where nombre = 'Generador portátil'");
  const codTal = sql("select codigo from act.activo where nombre = 'Taladro percutor'");
  await admin.goto(`${BASE}/consola/activos/ver?c=${codTal}`);
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByRole("button", { name: "Verificar cadena del libro" }).click();
  await admin.getByText(/Cadena íntegra/).waitFor();
  ok(true, "la cadena del taladro, con sus movimientos importados, se verifica");

  // ---- 2. Reservas ----
  const ctxM = await ctxMovil();
  const ana = await ctxM.newPage();
  await entrar(ana, "ana@piloto.test");
  await ana.goto(`${BASE}/app/activos/ver?c=${codGen}`);
  await ana.getByTestId("detalle-activo").waitFor();
  await ana.getByTestId("boton-reservar").click();
  await ana.getByTestId("form-reserva").waitFor();
  await ana.locator("#rs-cant").fill("1");
  await ana.locator("#rs-dest").fill("Obra de la calle Prueba");
  await foto(ana, "s03_reservar_movil");
  await dentroDelModal(ana).getByRole("button", { name: "Reservar", exact: true }).click();
  await ana.getByText("Reserva registrada.").waitFor();
  for (let i = 0; i < 30 && sql("select count(*) from act.reserva") === "0"; i++) await esperar(500);
  ok(sql("select count(*) from act.reserva where estado = 'reservada' and cantidad = 1 and worker_ref = (select worker_ref from core.trabajador where id = md5('ops-e2e:t-ana')::uuid)") === "1", "Ana reserva desde el móvil una unidad del generador, a su nombre");
  await ana.getByTestId("lista-reservas").waitFor({ timeout: 15000 }).catch(() => {});
  await foto(ana, "s04_ficha_con_reserva_movil", true);

  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByTestId("consola-activos").waitFor();
  await admin.getByRole("tab", { name: "Reservas" }).click();
  await admin.getByTestId("panel-reservas").waitFor();
  await admin.getByTestId("nueva-reserva").click();
  let m = dentroDelModal(admin);
  await m.locator("#rs-act").selectOption({ label: `${codGen} · Generador portátil` });
  await m.locator("#rs-cant").fill("2");
  await m.locator("#rs-quien").selectOption("externo");
  await m.locator("#rs-ext").fill("Cliente de la obra");
  await m.getByRole("button", { name: "Reservar", exact: true }).click();
  await m.getByText(/No hay suficientes unidades libres en ese periodo \(quedan 1\)/).waitFor();
  ok(true, "dos unidades más en el mismo periodo no caben (3 en total, 1 prestada y 1 reservada): la base lo rechaza con las que quedan");
  await foto(admin, "s05_conflicto_de_reserva");
  await m.locator("#rs-cant").fill("1");
  await m.getByRole("button", { name: "Reservar", exact: true }).click();
  await admin.getByText("Reserva registrada.").waitFor();
  ok(sql("select count(*) from act.reserva where estado = 'reservada'") === "2", "con una sola unidad sí cabe");
  // Un préstamo no se come lo reservado.
  await admin.goto(`${BASE}/consola/activos/ver?c=${codGen}`);
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByRole("button", { name: "Salida o préstamo" }).click();
  m = dentroDelModal(admin);
  await m.locator("#sa-cant").fill("1");
  await m.locator("#sa-quien").selectOption("externo");
  await m.locator("#sa-ext").fill("Alguien sin reserva");
  await m.locator("#sa-prev").fill(new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10));
  await firmar(admin, 0); await firmar(admin, 1);
  await m.getByRole("button", { name: "Registrar salida" }).click();
  await m.getByText(/reservadas para otras personas en ese periodo/).waitFor();
  ok(true, "un préstamo que llegaría hasta después de las reservas choca con ellas y se rechaza");
  await m.getByRole("button", { name: "Cancelar" }).click();
  // Entrega de una reserva: empieza dentro de una hora.
  await admin.goto(`${BASE}/consola/activos`);
  await admin.getByRole("tab", { name: "Reservas" }).click();
  await admin.getByTestId("nueva-reserva").click();
  m = dentroDelModal(admin);
  await m.locator("#rs-act").selectOption({ label: `${codGen} · Generador portátil` });
  await m.locator("#rs-cant").fill("1");
  await m.locator("#rs-desde").fill(local(1));
  await m.locator("#rs-hasta").fill(local(3));
  await m.locator("#rs-quien").selectOption("externo");
  await m.locator("#rs-ext").fill("Cliente de la entrega");
  await m.getByRole("button", { name: "Reservar", exact: true }).click();
  await admin.getByText("Reserva registrada.").waitFor();
  await admin.getByTestId("reserva").filter({ hasText: "Cliente de la entrega" }).getByRole("button", { name: "Entregar" }).click();
  await admin.getByTestId("form-entregar-reserva").waitFor();
  await firmar(admin, 0); await firmar(admin, 1);
  await foto(admin, "s06_entregar_reserva");
  await dentroDelModal(admin).getByRole("button", { name: "Entregar", exact: true }).click();
  await admin.getByText(/Reserva entregada: queda un préstamo abierto/).waitFor();
  ok(sql("select count(*) from act.reserva r join act.prestamo p on p.reserva_id = r.id where r.estado = 'en_curso' and p.estado = 'abierto' and p.nombre_externo = 'Cliente de la entrega'") === "1", "entregar lo reservado crea el préstamo ligado a la reserva");
  await admin.goto(`${BASE}/consola/activos/ver?c=${codGen}`);
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByTestId("estado-reserva").first().waitFor();
  await admin.locator("[data-alerta]").filter({ hasText: "Cliente de la entrega" }).filter({ has: admin.getByRole("button", { name: "Devolver" }) }).getByRole("button", { name: "Devolver" }).click();
  await firmar(admin, 0); await firmar(admin, 1);
  await dentroDelModal(admin).getByRole("button", { name: "Registrar devolución" }).click();
  await admin.getByText("Devolución registrada.").waitFor();
  for (let i = 0; i < 20 && sql("select count(*) from act.reserva where estado = 'completada'") === "0"; i++) await esperar(300);
  ok(sql("select count(*) from act.reserva where estado = 'completada'") === "1", "al devolver, la reserva se completa");
  // Ana cancela la suya desde el móvil.
  await ana.goto(`${BASE}/app/activos/ver?c=${codGen}`);
  await ana.getByTestId("lista-reservas").waitFor();
  await ana.getByTestId("reserva").getByRole("button", { name: "Cancelar" }).first().click();
  await ana.getByLabel("Motivo (opcional)").fill("Ya no hace falta");
  await dentroDelModal(ana).getByRole("button", { name: "Cancelar la reserva" }).click();
  for (let i = 0; i < 30 && sql("select count(*) from act.reserva where estado = 'cancelada'") === "0"; i++) await esperar(500);
  ok(sql("select count(*) from act.reserva where estado = 'cancelada' and motivo_cancelacion = 'Ya no hace falta'") === "1", "Ana cancela su reserva desde el móvil, con su motivo");
  await admin.goto(`${BASE}/consola/activos/ver?c=${codGen}`);
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByRole("button", { name: "Verificar cadena del libro" }).click();
  await admin.getByText(/Cadena íntegra/).waitFor();
  ok(sql(`select count(*) from act.movimiento m join act.activo a on a.id = m.activo_id where a.codigo = '${codGen}' and m.tipo in ('reserva', 'cancelacion_reserva')`) === "4", "reservas y cancelación quedan en la cadena (3 reservas y 1 cancelación) y la cadena se verifica");
  await foto(admin, "s07_ficha_cadena_con_reservas", true);

  // ---- 3. Escaneo con la cámara en vivo ----
  const y4m = join(SALIDA, "etiqueta_qr.y4m");
  escribirY4m(y4m, `/app/activos/ver?c=${codGen}`);
  const navCam = await chromium.launch({ args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`] });
  const ctxCam = await navCam.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", permissions: ["camera"] });
  const cam = await ctxCam.newPage();
  await entrar(cam, "ana@piloto.test");
  await cam.goto(`${BASE}/app/activos`);
  await cam.getByTestId("boton-escanear").click();
  await cam.getByTestId("escaner").waitFor();
  ok((await cam.getByTestId("error-camara").count()) === 0, "la cámara falsa se abre sin errores y se ve el vídeo");
  await cam.waitForURL(/\/app\/activos\/ver\?c=AC-/, { timeout: 30000 });
  await cam.getByTestId("detalle-activo").waitFor();
  ok(cam.url().includes(`c=${codGen}`) && (await cam.getByRole("heading", { name: "Generador portátil" }).isVisible()), "el lector detecta el QR del vídeo con jsQR y abre la ficha del generador");
  await foto(cam, "s08_ficha_tras_escanear_en_vivo");
  await ctxCam.close(); await navCam.close();

  // ---- 4. Marca, llegada con la llave del teléfono y reglas ----
  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByTestId("consola-visitas").waitFor();
  await admin.getByRole("tab", { name: "Marca y reglas" }).click();
  await admin.getByTestId("ajustes-visitas").waitFor();
  await admin.getByLabel("Nombre en el informe", { exact: true }).fill("Servicios Ejemplo");
  await admin.getByLabel("Teléfono", { exact: true }).fill("600 000 000");
  await admin.getByLabel("Logotipo", { exact: true }).setInputFiles(join(FIX, "antes.jpg"));
  await esperar(600);
  await foto(admin, "s09_ajustes_marca_y_reglas", true);
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();
  ok(sql("select marca_nombre || '|' || (marca_logo_id is not null) from act.ajuste") === "Servicios Ejemplo|true", "la marca y el logotipo se guardan (el logotipo, en Storage)");
  ok(sql("select almacen from act.archivo where id = (select marca_logo_id from act.ajuste)") === "storage", "el logotipo está en Storage");
  await admin.getByRole("tab", { name: "Servicios y listas de tareas" }).click();
  await admin.getByRole("button", { name: "Nuevo servicio" }).click();
  m = dentroDelModal(admin);
  await m.getByLabel("Nombre del servicio").fill("Revisión rápida");
  await m.getByLabel("Lista de tareas (una por línea)").fill("Revisar el cuadro eléctrico");
  await m.getByLabel("Fotos de antes (mínimo)").fill("0");
  await m.getByLabel("Fotos de después (mínimo)").fill("0");
  await m.getByRole("button", { name: "Guardar" }).click();
  await admin.getByTestId("tarjeta-servicio").filter({ hasText: "Revisión rápida" }).waitFor();
  for (let n = 0; n < 2; n++) {
    await admin.getByRole("button", { name: "Visita puntual" }).click();
    m = dentroDelModal(admin);
    await m.locator("#vp-srv").selectOption({ label: "Revisión rápida" });
    await m.getByLabel("Técnico").selectOption({ label: "Ana Ruiz (ejemplo)" });
    await m.getByRole("button", { name: "Programar", exact: true }).click();
    await m.waitFor({ state: "detached" });
  }
  const visitas = sql("select v.id from act.visita v join act.servicio s on s.id = v.servicio_id where s.nombre = 'Revisión rápida' order by v.creada_en").split("\n");
  ok(visitas.length === 2, "dos visitas de hoy con el servicio nuevo asignadas a Ana");

  const ctxL = await ctxMovil();
  const llave = await ctxL.newPage();
  const cdp = await ctxL.newCDPSession(llave);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await entrar(llave, "ana@piloto.test");
  await llave.goto(`${BASE}/app/visitas/ejecutar?id=${visitas[0]}`);
  await llave.getByTestId("ejecutar-visita").waitFor();
  await llave.getByTestId("activar-llave").waitFor();
  await foto(llave, "s10_activar_llave_antes_de_llegar");
  await llave.getByTestId("boton-activar-llave").click();
  await llave.getByTestId("activar-llave").waitFor({ state: "detached", timeout: 20000 });
  ok(sql("select count(*) from fich.passkey where revocada_en is null") === "1", "Ana activa la llave del teléfono (autenticador virtual): solo se guarda la clave pública");
  await llave.getByTestId("boton-llegada").click();
  await llave.getByText(/Llegada a las/).waitFor();
  ok((await llave.getByText(/Llegada a las/).innerText()).includes("firmada con la llave del teléfono"), "la llegada se firma con la llave y el móvil lo dice");
  for (let i = 0; i < 40 && sql(`select llegada_garantia is null from act.visita where id = '${visitas[0]}'`) === "t"; i++) await esperar(500);
  ok(sql(`select llegada_garantia || '|' || geocerca_origen || '|' || geocerca || '|' || (llegada_prueba_id is not null) from act.visita where id = '${visitas[0]}'`) === "5|servidor|dentro|true", "el servidor guarda garantía 5: llave con verificación de usuario y posición dentro, evaluada por él");
  ok(sql(`select evento_id::text from fich.passkey_prueba where id = (select llegada_prueba_id from act.visita where id = '${visitas[0]}')`) === visitas[0], "y marca la prueba como usada, para que el fichaje no la reutilice");
  await llave.locator('input[type="checkbox"]').first().check();
  await foto(llave, "s11_visita_con_llave_en_curso", true);
  await llave.getByTestId("boton-cerrar").click();
  await llave.getByTestId("enlace-informe").waitFor({ timeout: 25000 });
  const tokenL = sql(`select e.token from act.enlace_informe e join act.informe i on i.id = e.informe_id where i.visita_id = '${visitas[0]}' and e.revocado_en is null`);
  const ctxP = await ctxEscritorio();
  const pub = await ctxP.newPage();
  await pub.goto(`${BASE}/v/?t=${tokenL}`);
  await pub.getByTestId("informe-visita").waitFor();
  await pub.getByTestId("texto-llegada").waitFor();
  ok((await pub.getByTestId("texto-llegada").innerText()).includes("con la llave del teléfono, dentro del inmueble (garantía 5 de 5)"), "el informe público dice cómo se comprobó la llegada");
  ok((await pub.getByTestId("informe-empresa").innerText()) === "Servicios Ejemplo", "con la marca de la empresa");
  await pub.locator("header img").first().waitFor({ timeout: 15000 });
  ok(true, "y su logotipo, servido desde Storage por la función pública");
  ok((await pub.getByTestId("verificacion").innerText()).includes("Integridad del documento"), "con la integridad verificada");
  await foto(pub, "s12_informe_publico_con_llave", true);

  // Reglas: la empresa exige la llave; sin red no se puede llegar.
  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByRole("tab", { name: "Marca y reglas" }).click();
  await admin.getByTestId("exigir-llave").check();
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();
  ok(sql("select llegada_exige_llave from act.ajuste") === "t", "el administrador exige la llave para llegar");
  await llave.goto(`${BASE}/app/visitas/ejecutar?id=${visitas[1]}`);
  await llave.getByTestId("ejecutar-visita").waitFor();
  await llave.getByTestId("boton-llegada").waitFor();
  await esperar(800);
  await ctxL.setOffline(true);
  await llave.getByTestId("boton-llegada").click();
  await llave.getByText(/exige la llave del teléfono/).waitFor();
  ok(sql(`select estado from act.visita where id = '${visitas[1]}'`) === "programada", "sin red y con la regla activa, la llegada se rechaza en el móvil");
  await foto(llave, "s13_llave_obligatoria_sin_red");
  await ctxL.setOffline(false);
  await llave.evaluate(() => window.dispatchEvent(new Event("online")));
  await esperar(1200);
  await llave.getByTestId("boton-llegada").click();
  await llave.getByText(/Llegada a las/).waitFor({ timeout: 20000 });
  for (let i = 0; i < 40 && sql(`select llegada_garantia is null from act.visita where id = '${visitas[1]}'`) === "t"; i++) await esperar(500);
  ok(sql(`select llegada_garantia from act.visita where id = '${visitas[1]}'`) === "5", "con red y con la llave, la llegada se acepta (garantía 5)");
  await admin.getByTestId("exigir-llave").uncheck();
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();

  // ---- 5. Storage: política por empresa y archivos alterados ----
  const rq = await require("playwright").request.newContext();
  const login = async (correo) => (await (await rq.post(`${API}/auth/v1/token?grant_type=password`, { headers: { apikey: KEY, "content-type": "application/json" }, data: { email: correo, password: CLAVE } })).json()).access_token;
  const tokenB = await login("supervisor@otra.test");
  const rutaA = sql("select ruta from act.archivo where almacen = 'storage' order by creado_en limit 1");
  ok((await rq.get(`${API}/storage/v1/object/authenticated/act-archivos/${rutaA}`, { headers: { apikey: KEY, authorization: `Bearer ${tokenB}` } })).status() === 403, "otra empresa no descarga un archivo del cubo (403 por la política)");
  ok([401, 403].includes((await rq.get(`${API}/storage/v1/object/authenticated/act-archivos/${rutaA}`, { headers: { apikey: KEY, authorization: `Bearer ${KEY}` } })).status()), "sin sesión tampoco");
  const tenantA = rutaA.split("/")[0];
  ok((await rq.post(`${API}/storage/v1/object/act-archivos/${tenantA}/${"1".repeat(8)}-1111-4111-8111-${"1".repeat(12)}.jpg`, { headers: { apikey: KEY, authorization: `Bearer ${tokenB}`, "content-type": "image/jpeg" }, data: Buffer.from([0xff, 0xd8, 0xff, 1]) })).status() === 403, "otra empresa no sube a la carpeta de esta");
  ok((await rq.delete(`${API}/storage/v1/object/act-archivos/${rutaA}`, { headers: { apikey: KEY, authorization: `Bearer ${await login("admin@piloto.test")}` } })).status() === 403, "ni siquiera esta empresa borra: el cubo es de solo inserción");
  // Archivo alterado: la huella de la fila ya no coincide con los bytes del cubo.
  const huellaReal = async (id) => {
    const { createHash } = await import("node:crypto");
    const ruta = sql(`select ruta from act.archivo where id = '${id}'`);
    const r = await rq.get(`${API}/storage/v1/object/authenticated/act-archivos/${ruta}`, { headers: { apikey: KEY, authorization: `Bearer ${await login("admin@piloto.test")}` } });
    return createHash("sha256").update(await r.body()).digest("hex");
  };
  const ponerHuella = (id, hex) => sql(`alter table act.archivo disable trigger user; update act.archivo set huella = ${hex ? `decode('${hex}', 'hex')` : "sha256('otra cosa'::bytea)"} where id = '${id}'; alter table act.archivo enable trigger user;`);
  const fotoInc = sql("select foto_id from act.incidencia where foto_id is not null limit 1");
  const codInc = sql("select a.codigo from act.incidencia i join act.activo a on a.id = i.activo_id where i.foto_id is not null limit 1");
  const realInc = await huellaReal(fotoInc);
  ok(sql(`select encode(huella, 'hex') from act.archivo where id = '${fotoInc}'`) === realInc, "la huella guardada en la fila coincide con los bytes del cubo (la sube el cliente y la comprueba quien la lee)");
  ponerHuella(fotoInc, null);
  await admin.goto(`${BASE}/consola/activos/ver?c=${codInc}`);
  await admin.getByTestId("detalle-activo").waitFor();
  await admin.getByTestId("archivo-alterado").waitFor({ timeout: 15000 });
  ok(true, "la consola avisa de que una foto no coincide con su huella (archivo alterado) en vez de enseñarla");
  await foto(admin, "s14_archivo_alterado", true);
  ponerHuella(fotoInc, realInc);
  const tokenFoto = sql("select e.token from act.enlace_informe e join act.informe i on i.id = e.informe_id where e.revocado_en is null and i.contenido -> 'fotos' -> 0 is not null limit 1");
  const fotoPub = sql("select (i.contenido -> 'fotos' -> 0 ->> 'archivo') from act.informe i join act.enlace_informe e on e.informe_id = i.id where e.revocado_en is null and i.contenido -> 'fotos' -> 0 is not null limit 1");
  const respOk = await rq.get(`${API}/functions/v1/publico-visita-archivo?t=${tokenFoto}&a=${fotoPub}`, { headers: { "x-real-ip": "198.51.100.61" } });
  ok(respOk.status() === 200 && respOk.headers()["content-type"] === "image/jpeg", "la función pública sirve la foto del informe con su tipo");
  const realPub = await huellaReal(fotoPub);
  ponerHuella(fotoPub, null);
  const respMal = await rq.get(`${API}/functions/v1/publico-visita-archivo?t=${tokenFoto}&a=${fotoPub}`, { headers: { "x-real-ip": "198.51.100.62" } });
  ok(respMal.status() === 422, "si los bytes no coinciden con la huella, la función pública no los sirve (422)");
  ponerHuella(fotoPub, realPub);
  const respOtra = await rq.get(`${API}/functions/v1/publico-visita-archivo?t=${tokenFoto}&a=${fotoInc}`, { headers: { "x-real-ip": "198.51.100.63" } });
  ok(respOtra.status() === 404, "un archivo que no es del informe no se sirve con ese enlace (404)");

  // ---- 6. Limitación de frecuencia del enlace público ----
  const cab = (ip) => ({ apikey: KEY, authorization: `Bearer ${KEY}`, "content-profile": "pub_visitas", "content-type": "application/json", "x-real-ip": ip });
  const IP = "198.51.100.50";
  let nulos = 0;
  for (let i = 0; i < 20; i++) { const r = await rq.post(`${API}/rest/v1/rpc/informe`, { headers: cab(IP), data: { p_token: "x".repeat(30) } }); if (r.status() === 200 && (await r.text()) === "null") nulos++; }
  ok(nulos === 20, "veinte intentos con enlaces inventados devuelven nulo, sin dar pistas");
  const r21 = await rq.post(`${API}/rest/v1/rpc/informe`, { headers: cab(IP), data: { p_token: "y".repeat(30) } });
  ok(r21.status() === 429 && (await r21.text()).includes("PT429"), "el siguiente recibe 429");
  const tokenBueno = sql("select token from act.enlace_informe where revocado_en is null limit 1");
  ok((await rq.post(`${API}/rest/v1/rpc/informe`, { headers: cab(IP), data: { p_token: tokenBueno } })).status() === 429, "y desde esa dirección ni el enlace verdadero abre");
  ok((await rq.get(`${API}/functions/v1/publico-visita-archivo?t=${tokenBueno}&a=${fotoPub}`, { headers: { "x-real-ip": IP } })).status() === 429, "ni la función de archivos");
  ok((await rq.post(`${API}/rest/v1/rpc/informe`, { headers: cab("198.51.100.51"), data: { p_token: tokenBueno } })).status() === 200, "otra dirección no se ve afectada");
  await pub.reload();
  await pub.getByTestId("informe-visita").waitFor();
  ok(true, "y el informe público sigue abriendo en el navegador de siempre");
  ok(Number(sql(`select count(*) from act.intento_publico where cliente = '${IP}' and fallido`)) === 20, "los intentos fallidos quedan anotados por dirección");

  // ---- 7. Sede del inmueble y técnicos de esa sede ----
  await admin.goto(`${BASE}/consola/clientes`);
  await admin.getByTestId("tarjeta-cliente").first().waitFor();
  await admin.getByTestId("tarjeta-cliente").filter({ hasText: "Casa Ejemplo" }).getByRole("button", { name: "Nuevo inmueble" }).click();
  m = dentroDelModal(admin);
  await m.getByLabel("Nombre del inmueble").fill("Nave Norte");
  await m.getByLabel(/Sede que lo atiende/).selectOption({ label: "Sede Norte" });
  await m.getByRole("button", { name: "Guardar" }).click();
  await m.waitFor({ state: "detached" });
  ok(sql("select s.nombre from act.inmueble i join core.sede s on s.id = i.sede_id where i.nombre = 'Nave Norte'") === "Sede Norte", "un inmueble de otra sede se crea en la sede elegida con el selector");
  await admin.goto(`${BASE}/consola/visitas`);
  await admin.getByTestId("consola-visitas").waitFor();
  await admin.getByRole("tab", { name: "Programación recurrente" }).click();
  await admin.getByRole("button", { name: "Nueva programación" }).click();
  m = dentroDelModal(admin);
  await m.locator("#pg-inm").selectOption({ label: "Nave Norte" });
  const trabNorte = await m.locator("#sel-trab option").allInnerTexts();
  ok(!trabNorte.some((t) => t.includes("Ana Ruiz")), `con el inmueble de la Sede Norte la lista de técnicos no ofrece a quienes son de la Sede Centro (${trabNorte.join(" | ")})`);
  await m.locator("#pg-inm").selectOption({ label: "Casa Ejemplo" });
  const trabCentro = await m.locator("#sel-trab option").allInnerTexts();
  ok(trabCentro.some((t) => t.includes("Ana Ruiz")), "y con el de la Sede Centro sí ofrece a Ana");
  await foto(admin, "s15_tecnicos_por_sede_del_inmueble");
  await m.getByRole("button", { name: "Cancelar" }).click();
  // La sede activa de la consola manda en el valor por defecto.
  await admin.getByLabel("Sede", { exact: true }).selectOption({ label: "Sede Norte" });
  await admin.getByRole("link", { name: "Clientes e inmuebles" }).click();
  await admin.getByTestId("tarjeta-cliente").first().waitFor();
  await admin.getByTestId("tarjeta-cliente").filter({ hasText: "Casa Ejemplo" }).getByRole("button", { name: "Nuevo inmueble" }).click();
  ok((await dentroDelModal(admin).getByLabel(/Sede que lo atiende/).locator("option:checked").innerText()) === "Sede Norte", "con la Sede Norte activa en la cabecera, el inmueble nuevo la toma por defecto");
  await dentroDelModal(admin).getByRole("button", { name: "Cancelar" }).click();

  await ctxL.close(); await ctxP.close(); await ctxM.close(); await ctx.close();
}
