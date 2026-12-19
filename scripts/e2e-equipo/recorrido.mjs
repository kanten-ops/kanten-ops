#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) del bloque EQUIPO, contra la app de Next (4000),
// el servidor simulado con Realtime imitado (4001) y la base eq_e2e (scripts/e2e-equipo/preparar.sh). Datos sintéticos.
// Una línea PASA o FALLA por comprobación y capturas a deviceScaleFactor 2 en el directorio de salida.
//   1 plantilla y tarea con foto obligatoria   2 tarea completada desde el móvil y vista por el supervisor
//   3 misión con avance   4 aviso con acuse de lectura   5 chat entre dos personas en tiempo real
//   6 mensaje enviado sin red que llega una sola vez   7 formulario con respuestas exportadas   8 aislamiento entre dos empresas
import { execFileSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { leerXlsx } from "../../src/lib/xlsx.ts";
import { cuentaMenu } from "../e2e/menu.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:4000";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/equipo/capturas";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55200", "-U", "postgres", "-d", "eq_e2e", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
const ok = (cond, texto) => { if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); };
const cap = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Imagen de prueba (PNG con degradado, sin datos de nadie) para la foto de evidencia.
function png(w, h, rgb) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const trozo = (tipo, datos) => { const l = Buffer.alloc(4); l.writeUInt32BE(datos.length); const td = Buffer.concat([Buffer.from(tipo), datos]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4); cab[8] = 8; cab[9] = 2;
  const filas = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; filas[o] = (rgb[0] + x) & 255; filas[o + 1] = (rgb[1] + y) & 255; filas[o + 2] = rgb[2]; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cab), trozo("IDAT", deflateSync(filas)), trozo("IEND", Buffer.alloc(0))]);
}
const FOTO = join(SALIDA, "foto-prueba.png");
writeFileSync(FOTO, png(320, 240, [40, 90, 150]));

const browser = await chromium.launch();
const ctxEscritorio = () => browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
const ctxMovil = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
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
const modal = (page) => page.locator('[role="dialog"]');
const manana = () => { const d = new Date(Date.now() + 26 * 3600e3); return d.toISOString().slice(0, 11) + "10:00"; };
const marcarDestino = (page, nombre) => page.getByTestId("selector-destinos").getByLabel(nombre).first().check();

try {
  await recorrido();
} catch (e) {
  fallos++;
  console.log(`FALLA excepción: ${e.stack?.split("\n").slice(0, 6).join(" | ")}`);
  for (const pg of PAGINAS) { try { console.log(`PÁGINA ${pg.url()}: ${(await pg.locator("main").innerText({ timeout: 3000 })).replace(/\s+/g, " ").slice(0, 700)}`); } catch { /* cerrada */ } }
}
await browser.close();
console.log(fallos === 0 ? "RESULTADO: todo en verde" : `RESULTADO: ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);

async function recorrido() {
  const ctxAdmin = await ctxEscritorio();
  const admin = await ctxAdmin.newPage();
  await entrar(admin, "admin@piloto.test", true);
  const menu = [await cuentaMenu(admin, /^Tareas\b/), await cuentaMenu(admin, "Misiones"), await cuentaMenu(admin, "Tablón de avisos"), await cuentaMenu(admin, "Canales y moderación"), await cuentaMenu(admin, "Formularios"), await cuentaMenu(admin, "Plantillas de tareas")];
  ok(menu.every((n) => n >= 1), `el menú de la consola enseña las seis entradas de Equipo y comunicación (${menu.join(",")})`);

  // ---- 1. Plantilla y tarea con foto obligatoria --------------------------------------------------
  await admin.goto(`${BASE}/consola/equipo/plantillas`);
  await admin.getByTestId("tabla-plantillas").waitFor();
  await cap(admin, "01a_plantillas_vacia");
  await admin.getByRole("button", { name: "Importar" }).first().click();
  await admin.getByTestId("tabla-plantillas").getByRole("row").nth(1).waitFor();
  ok((await admin.getByTestId("tabla-plantillas").getByRole("row").count()) >= 2, "se importa una plantilla estándar de la biblioteca por sector");
  await admin.getByTestId("nueva-plantilla").click();
  await modal(admin).getByLabel("Nombre").fill("Revisión de aseos (ejemplo)");
  await modal(admin).getByLabel("Sector").fill("limpieza");
  await modal(admin).getByLabel("Puntos de la lista (uno por línea)").fill("Reponer papel y jabón\nLimpiar espejos\nVaciar papeleras");
  await modal(admin).getByLabel("Foto obligatoria").check();
  await cap(admin, "01b_nueva_plantilla");
  await modal(admin).getByTestId("guardar-plantilla").click();
  await admin.getByText("Revisión de aseos (ejemplo)").first().waitFor();
  ok(sql("select count(*) from equipo.plantilla where nombre = 'Revisión de aseos (ejemplo)' and foto_obligatoria") === "1", "la plantilla con foto obligatoria queda guardada");

  await admin.goto(`${BASE}/consola/equipo/tareas`);
  await admin.getByTestId("nueva-tarea").click();
  await modal(admin).getByTestId("elegir-plantilla").selectOption({ label: "Revisión de aseos (ejemplo) (limpieza)" });
  await modal(admin).getByLabel("Fecha y hora límite").fill(manana());
  await marcarDestino(modal(admin), "Ana Ruiz");
  await cap(admin, "01c_nueva_tarea_desde_plantilla");
  await modal(admin).getByTestId("crear-tarea").click();
  await admin.getByTestId("fila-Revisión de aseos (ejemplo)").waitFor();
  ok(sql("select foto_obligatoria::text || ':' || (select count(*) from equipo.tarea_item i where i.tarea_id = t.id) from equipo.tarea t where titulo = 'Revisión de aseos (ejemplo)'") === "true:3", "la tarea nace de la plantilla con foto obligatoria y tres puntos");
  await cap(admin, "01d_tareas_consola");

  // ---- 2. La completa Ana desde el móvil y el supervisor la ve --------------------------------------
  const ctxAna = await ctxMovil();
  const ana = await ctxAna.newPage();
  await entrar(ana, "ana@piloto.test");
  await ana.getByTestId("tareas-hoy").waitFor();
  await cap(ana, "02a_movil_inicio_con_tareas");
  await ana.getByTestId("tareas-hoy").getByText("Revisión de aseos (ejemplo)").waitFor({ timeout: 10000 });
  ok(await ana.getByTestId("tareas-hoy").getByText("Revisión de aseos (ejemplo)").isVisible(), "las tareas del día aparecen en el Inicio del móvil de Ana");
  await ana.goto(`${BASE}/app/tareas`);
  await ana.getByTestId("tarea-Revisión de aseos (ejemplo)").getByRole("button").first().click();
  await ana.getByLabel("Reponer papel y jabón").click();
  await esperar(400);
  await ana.getByLabel("Limpiar espejos").click();
  await esperar(400);
  await ana.getByLabel("Vaciar papeleras").click();
  await esperar(400);
  await ana.getByTestId("completar-tarea").click();
  await cap(ana, "02b_movil_falta_foto");
  ok(await ana.getByText(/foto/i).first().isVisible(), "sin la foto obligatoria el móvil no deja completar");
  ok(sql("select count(*) from equipo.tarea_asignado where estado = 'hecha'") === "0", "y el servidor no la da por hecha");
  await ana.getByTestId("entrada-foto").first().setInputFiles(FOTO);
  await ana.locator("img[alt='Foto de la tarea']").first().waitFor();
  await cap(ana, "02c_movil_foto_anadida");
  await ana.getByTestId("completar-tarea").click();
  await esperar(1500);
  ok(sql("select count(*) from equipo.tarea_asignado where estado = 'hecha'") === "1", "con la foto, la tarea queda hecha en el servidor");
  ok(Number(sql("select count(*) from equipo.archivo")) >= 1, "la foto de evidencia quedó guardada con su huella");
  await cap(ana, "02d_movil_tarea_hecha");

  const ctxSup = await ctxEscritorio();
  const sup = await ctxSup.newPage();
  await entrar(sup, "supervisor@piloto.test");
  await sup.goto(`${BASE}/consola/equipo/tareas`);
  await sup.getByRole("button", { name: "Hechas", exact: true }).click();
  await sup.getByTestId("fila-Revisión de aseos (ejemplo)").getByText("Hecha").waitFor();
  ok(true, "el supervisor ve la tarea como hecha en su consola");
  await sup.getByTestId("fila-Revisión de aseos (ejemplo)").getByRole("button").first().click();
  await sup.getByTestId("detalle-tarea").waitFor();
  await cap(sup, "02e_supervisor_detalle_tarea");
  await sup.getByTestId("verificar").click();
  await sup.getByText("✔").first().waitFor();
  ok(sql("select count(*) from equipo.tarea_asignado where verificada_en is not null") === "1", "el supervisor da por buena la tarea y queda verificada");
  await sup.keyboard.press("Escape");

  // ---- 3. Misión con avance ---------------------------------------------------------------------
  await admin.goto(`${BASE}/consola/equipo/misiones`);
  await admin.getByTestId("nueva-mision").click();
  await modal(admin).getByLabel("Nombre").fill("Reforma local Cliente Ejemplo");
  await modal(admin).getByLabel("Descripción").fill("Trabajos de cierre de obra (ficticio)");
  await modal(admin).getByTestId("guardar-mision").click();
  await admin.getByTestId("mision-Reforma local Cliente Ejemplo").waitFor();
  for (const t of ["Retirar escombros", "Limpieza final de obra"]) {
    await admin.goto(`${BASE}/consola/equipo/tareas`);
    await admin.getByTestId("nueva-tarea").click();
    await modal(admin).getByLabel("Título").fill(t);
    await modal(admin).getByLabel("Misión").selectOption({ label: "Reforma local Cliente Ejemplo" });
    await marcarDestino(modal(admin), "Ana Ruiz");
    await modal(admin).getByTestId("crear-tarea").click();
    await admin.getByTestId(`fila-${t}`).waitFor();
  }
  ok(sql("select count(*) from equipo.tarea where mision_id is not null") === "2", "las dos tareas quedan dentro de la misión");
  await ana.goto(`${BASE}/app/tareas`);
  await ana.getByTestId("tarea-Retirar escombros").getByRole("button").first().click();
  await ana.getByTestId("completar-tarea").click();
  await esperar(1500);
  await admin.goto(`${BASE}/consola/equipo/misiones`);
  await admin.getByTestId("mision-Reforma local Cliente Ejemplo").getByText(/1\/2 tareas hechas/).waitFor();
  ok(true, "la misión muestra 1 de 2 tareas hechas");
  await admin.getByTestId("mision-Reforma local Cliente Ejemplo").getByRole("button").first().click();
  await admin.getByTestId("detalle-mision").waitFor();
  ok((await admin.getByTestId("avance-mision").innerText()).includes("50%"), "el detalle de la misión marca el 50% de avance");
  await admin.getByLabel("Nueva nota").fill("Revisado por el supervisor (ejemplo)");
  await admin.getByRole("button", { name: "Añadir" }).click();
  await admin.getByText("Revisado por el supervisor (ejemplo)").waitFor();
  await cap(admin, "03_mision_con_avance");
  await admin.keyboard.press("Escape");

  // ---- 4. Aviso con acuse de lectura ------------------------------------------------------------
  await admin.goto(`${BASE}/consola/equipo/tablon`);
  await admin.getByTestId("nuevo-aviso").click();
  await modal(admin).getByLabel("Título").fill("Cambio de horario del viernes (ejemplo)");
  await modal(admin).getByLabel("Mensaje").fill("El viernes se adelanta la entrada una hora. Datos ficticios.");
  await modal(admin).getByLabel("Importancia").selectOption("importante");
  await modal(admin).getByLabel("Acuse de lectura obligatorio").check();
  await modal(admin).getByLabel("Encolar correo").check();
  await cap(admin, "04a_nuevo_aviso");
  await modal(admin).getByTestId("publicar-aviso").click();
  await admin.getByText("Cambio de horario del viernes (ejemplo)").first().waitFor();
  ok(sql("select count(*) from equipo.aviso where acuse_obligatorio and estado = 'publicado'") === "1", "el aviso con acuse obligatorio queda publicado");
  ok(Number(sql("select count(*) from avisos.cola")) >= 1, "el correo queda en la cola avisos.cola sin enviarse");
  ok(sql("select count(*) from avisos.cola where estado = 'enviado'") === "0", "ningún correo se envía");
  await ana.goto(`${BASE}/app/tablon`);
  await ana.getByTestId("aviso-Cambio de horario del viernes (ejemplo)").waitFor();
  await ana.getByTestId("aviso-Cambio de horario del viernes (ejemplo)").getByRole("button").first().click();
  await cap(ana, "04b_movil_aviso_sin_acuse");
  await ana.getByTestId("acusar-aviso").click();
  await esperar(1500);
  ok(sql("select count(*) from equipo.aviso_destinatario where acuse_en is not null") === "1", "Ana acusa recibo y queda registrado con su hora");
  await cap(ana, "04c_movil_aviso_acusado");
  await admin.getByRole("button", { name: "Seguimiento" }).first().click();
  await admin.getByTestId("seguimiento-aviso").waitFor();
  await cap(admin, "04d_seguimiento_acuses");
  ok((await admin.getByTestId("seguimiento-aviso").locator("tbody tr").count()) >= 2, "el seguimiento lista a las personas con su lectura y acuse");
  await admin.keyboard.press("Escape");

  // ---- 5. Chat entre dos personas, en tiempo real -----------------------------------------------
  const ctxLuis = await ctxMovil();
  const luis = await ctxLuis.newPage();
  await entrar(luis, "luis@piloto.test");
  await luis.goto(`${BASE}/app/chat`);
  await ana.goto(`${BASE}/app/chat`);
  await ana.getByTestId("nuevo-directo").click();
  await ana.getByTestId("directorio").getByRole("button", { name: /Luis P\./ }).click();
  await ana.getByTestId("redactor").fill("Hola Luis, ¿traes tú el material? (ejemplo)");
  await ana.getByTestId("enviar-mensaje").click();
  await ana.getByTestId("mensaje").filter({ hasText: "traes tú el material" }).waitFor();
  await cap(ana, "05a_movil_ana_chat");
  await luis.getByTestId("lista-canales").getByText("Ana R.").first().waitFor({ timeout: 10000 });
  ok(true, "el directo aparece en la lista de Luis sin recargar");
  ok((await luis.getByTestId("no-leidos").first().innerText()) === "1", "Luis ve 1 mensaje sin leer");
  await cap(luis, "05b_movil_luis_no_leidos");
  await luis.getByTestId("lista-canales").getByText("Ana R.").first().click();
  await luis.getByTestId("mensaje").filter({ hasText: "traes tú el material" }).waitFor();
  await ana.getByTestId("redactor").fill("Te espero en la sede (ejemplo)");
  await ana.getByTestId("enviar-mensaje").click();
  const t0 = Date.now();
  await luis.getByTestId("mensaje").filter({ hasText: "Te espero en la sede" }).waitFor({ timeout: 6000 });
  ok(Date.now() - t0 < 6000, `el mensaje llega a la conversación abierta de Luis en tiempo real (${Date.now() - t0} ms)`);
  await luis.getByTestId("redactor").fill("Sí, voy con el carro (ejemplo)");
  await luis.getByTestId("enviar-mensaje").click();
  await ana.getByTestId("mensaje").filter({ hasText: "voy con el carro" }).waitFor({ timeout: 6000 });
  await cap(luis, "05c_movil_luis_conversacion");
  await cap(ana, "05d_movil_ana_respuesta");
  ok(sql("select count(*) from equipo.mensaje") === "3", "los tres mensajes están en el servidor");
  ok(sql("select count(*) from realtime.messages where payload::text like '%material%' or payload::text like '%carro%'") === "0", "las difusiones no llevan el texto de ningún mensaje");

  // ---- 6. Mensaje enviado sin red que llega una sola vez --------------------------------------------
  await ctxAna.setOffline(true);
  await ana.getByTestId("redactor").fill("Mensaje escrito sin red (ejemplo)");
  await ana.getByTestId("enviar-mensaje").click();
  await ana.getByTestId("mensaje").filter({ hasText: "Mensaje escrito sin red" }).waitFor();
  await cap(ana, "06a_movil_sin_red_pendiente");
  ok(sql("select count(*) from equipo.mensaje where texto = 'Mensaje escrito sin red (ejemplo)'") === "0", "sin red el mensaje se queda en el móvil, no en el servidor");
  await ctxAna.setOffline(false);
  await luis.getByTestId("mensaje").filter({ hasText: "Mensaje escrito sin red" }).waitFor({ timeout: 25000 });
  await esperar(2500);
  ok(sql("select count(*) from equipo.mensaje where texto = 'Mensaje escrito sin red (ejemplo)'") === "1", "al volver la red el mensaje llega una sola vez al servidor");
  ok((await luis.getByTestId("mensaje").filter({ hasText: "Mensaje escrito sin red" }).count()) === 1, "y una sola vez a la pantalla de Luis");
  ok((await ana.getByTestId("mensaje").filter({ hasText: "Mensaje escrito sin red" }).count()) === 1, "y no se duplica en la de Ana");
  await cap(ana, "06b_movil_sin_red_entregado");

  // ---- 7. Formulario con respuestas exportadas --------------------------------------------------
  await admin.goto(`${BASE}/consola/equipo/formularios`);
  await admin.getByTestId("nuevo-formulario").click();
  await modal(admin).getByLabel("Nombre").fill("Inspección de local (ejemplo)");
  const campos = [["Zona inspeccionada", "texto"], ["¿Todo en orden?", "si_no"], ["Foto de la zona", "foto"]];
  for (const [i, [et, tipo]] of campos.entries()) {
    await modal(admin).getByTestId("anadir-campo").click();
    await modal(admin).getByLabel(`Etiqueta ${i + 1}`).fill(et);
    await modal(admin).getByLabel(`Tipo ${i + 1}`).selectOption(tipo);
  }
  await cap(admin, "07a_constructor_formulario");
  await modal(admin).getByTestId("guardar-formulario").click();
  await admin.getByText("Inspección de local (ejemplo)").first().waitFor();
  await ana.goto(`${BASE}/app/formularios`);
  await ana.getByTestId("lista-formularios").getByRole("button", { name: /Inspección de local/ }).click();
  await ana.getByLabel("Zona inspeccionada").fill("Recepción y pasillos");
  await ana.getByLabel("Sí", { exact: true }).check();
  await ana.getByTestId("entrada-foto").first().setInputFiles(FOTO);
  await ana.locator("img[alt='Foto']").first().waitFor();
  await cap(ana, "07b_movil_formulario_relleno");
  await ana.getByTestId("enviar-formulario").click();
  await esperar(1500);
  ok(sql("select count(*) from equipo.respuesta") === "1", "la respuesta del formulario llega al servidor");
  await admin.goto(`${BASE}/consola/equipo/formularios`);
  await admin.getByRole("button", { name: "Respuestas" }).first().click();
  await admin.getByTestId("tabla-respuestas").getByText("Recepción y pasillos").waitFor();
  await cap(admin, "07c_respuestas_formulario");
  const [descarga] = await Promise.all([admin.waitForEvent("download"), admin.getByTestId("exportar-respuestas").click()]);
  const ruta = join(SALIDA, "respuestas-exportadas.xlsx");
  await descarga.saveAs(ruta);
  const hojas = await leerXlsx(new Uint8Array(readFileSync(ruta)));
  const texto = JSON.stringify(hojas);
  ok(descarga.suggestedFilename().endsWith(".xlsx") && texto.includes("Recepción y pasillos") && texto.includes("Zona inspeccionada"), `el Excel exportado (${descarga.suggestedFilename()}) trae las respuestas y las columnas del formulario`);

  // ---- Insignias y exportación del chat (moderación auditable) ---------------------------------
  await admin.goto(`${BASE}/consola/equipo/canales`);
  await admin.getByTestId("tabla-canales").waitFor();
  await cap(admin, "08a_canales_consola");

  // ---- 8. Aislamiento entre dos empresas ------------------------------------------------------------
  const ctxB = await ctxMovil();
  const opB = await ctxB.newPage();
  await entrar(opB, "operario@otra.test");
  await opB.goto(`${BASE}/app/tareas`);
  await opB.getByTestId("sin-tareas").waitFor();
  await opB.goto(`${BASE}/app/tablon`);
  await opB.getByTestId("sin-avisos").waitFor();
  await opB.goto(`${BASE}/app/chat`);
  await esperar(1200);
  ok((await opB.getByText("Ana R.").count()) === 0 && (await opB.getByText("Luis P.").count()) === 0, "el operario de la otra empresa no ve a nadie de la primera en su chat");
  await cap(opB, "09a_movil_otra_empresa_chat");
  const directoB = await opB.evaluate(async () => { const r = await fetch("/"); return r.status; });
  ok(directoB === 200, "la app de la otra empresa carga con normalidad");
  const ctxSupB = await ctxEscritorio();
  const supB = await ctxSupB.newPage();
  await entrar(supB, "supervisor@otra.test");
  await supB.goto(`${BASE}/consola/equipo/tareas`);
  await esperar(1500);
  ok((await supB.getByText("Revisión de aseos (ejemplo)").count()) === 0 && (await supB.getByText("Retirar escombros").count()) === 0, "el supervisor de la otra empresa no ve ninguna tarea de la primera");
  await cap(supB, "09b_consola_otra_empresa_tareas");
  await supB.goto(`${BASE}/consola/equipo/tablon`);
  await esperar(1200);
  ok((await supB.getByText("Cambio de horario del viernes (ejemplo)").count()) === 0, "ni sus avisos");
  ok(sql("select count(*) from equipo.mensaje m where m.tenant_id <> (select tenant_id from equipo.canal c where c.id = m.canal_id)") === "0", "ningún mensaje cuelga de un canal de otra empresa");
  ok(sql("select count(distinct tenant_id) from equipo.tarea") === "1", "todas las tareas pertenecen a una sola empresa");
}
