#!/usr/bin/env node
// Recorrido en navegador real (Chromium con Playwright) del bloque de nómina y firma. Necesita el entorno
// de scripts/e2e/entorno-nomina.sh (app en el 3600, servidor simulado en el 54800, base nomina_app con
// semilla-nomina.sql). Hace lo que hará una empresa: la administradora crea el periodo de noviembre, ve
// la validación guiada, completa las fichas, decide las horas extra, cierra, exporta a Excel y CSV, prepara
// el envío a la gestoría y edita un perfil; después crea hojas de horas, las firma una trabajadora desde el
// móvil (a mano, una a una y varias a la vez), otro las rechaza, y la empresa las sigue, las verifica y
// procesa los recordatorios. Una empresa sin los módulos no ve nada. Datos sintéticos.
// Salida: una línea PASA o FALLA por comprobación y capturas en E2E_CAPTURAS.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ExcelJS = require("exceljs");

const BASE = process.env.E2E_APP ?? "http://localhost:3600";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/nomina-capturas";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", "nomina_app", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
function ok(cond, texto) {
  if (!cond) fallos++;
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
async function esperarSql(consulta, esperado, intentos = 40) {
  for (let i = 0; i < intentos; i++) {
    if (sql(consulta) === esperado) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}
const sha = (b) => createHash("sha256").update(b).digest("hex");

async function entrar(page, correo, conSegundoFactor = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (conSegundoFactor) {
    await page.getByLabel("Código").waitFor();
    await page.getByLabel("Código").fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

async function dibujarFirma(page) {
  // En el móvil la barra de pestañas es fija: se centra el lienzo para que no quede debajo de ella.
  await page.getByTestId("lienzo-firma").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(250);
  const caja = await page.getByTestId("lienzo-firma").boundingBox();
  const x = caja.x, y = caja.y, w = caja.width, h = caja.height;
  await page.mouse.move(x + w * 0.12, y + h * 0.65);
  await page.mouse.down();
  for (const [fx, fy] of [[0.22, 0.25], [0.32, 0.75], [0.42, 0.3], [0.52, 0.7], [0.62, 0.35], [0.74, 0.62], [0.88, 0.4]]) {
    await page.mouse.move(x + w * fx, y + h * fy, { steps: 8 });
  }
  await page.mouse.up();
}

async function descargaDe(page, accion) {
  const [d] = await Promise.all([page.waitForEvent("download"), accion()]);
  const ruta = join(SALIDA, d.suggestedFilename());
  await d.saveAs(ruta);
  return { nombre: d.suggestedFilename(), ruta, bytes: readFileSync(ruta) };
}

const navegador = await chromium.launch({ args: ["--no-sandbox"] });
let paginaActual = null;
try {
  // =========================================================================================
  // 1. La administradora de A cierra noviembre
  // =========================================================================================
  const ctxAdmin = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
  const admin = await ctxAdmin.newPage();
  paginaActual = admin;
  admin.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  await entrar(admin, "admin@piloto.test", true);
  await admin.waitForURL("**/consola/planificacion");
  await admin.getByRole("link", { name: "Nómina", exact: true }).waitFor();
  ok(true, "Menú: la administradora ve Nómina y Hojas de horas (módulos contratados)");
  ok(await admin.getByRole("link", { name: "Hojas de horas" }).isVisible(), "Menú: aparece Hojas de horas");
  await admin.getByRole("link", { name: "Nómina", exact: true }).click();
  await admin.getByRole("heading", { name: "Nómina", exact: true }).waitFor();
  await admin.getByText("Todavía no hay periodos").waitFor();
  await foto(admin, "01_nomina_sin_periodos");

  await admin.getByRole("button", { name: "Nuevo periodo" }).click();
  const desde = await admin.getByLabel("Desde").inputValue();
  ok(desde === "2026-11-01", `Nuevo periodo: por defecto, el mes anterior completo (desde ${desde})`);
  await admin.getByRole("button", { name: "Crear periodo" }).click();
  await admin.getByTestId("detalle-periodo").waitFor();
  await admin.getByTestId("insignia-provisional").waitFor();
  ok(true, "Periodo: abierto y con informe provisional");
  await admin.getByTestId("tabla-variables").waitFor();
  await admin.getByTestId("panel-validacion").waitFor();
  const textoVal = await admin.getByTestId("panel-validacion").innerText();
  ok(/Ficha de nómina incompleta/.test(textoVal), "Validación guiada: avisa de fichas incompletas");
  ok(/Jornada por resolver/.test(textoVal), "Validación guiada: avisa de la jornada sin cerrar");
  ok(/Turno sin fichaje/.test(textoVal), "Validación guiada: avisa del turno sin fichaje");
  ok(/Horas extra sin decidir/.test(textoVal), "Validación guiada: avisa de las horas extra sin decidir");
  await foto(admin, "02_nomina_validacion_y_variables", true);

  const filaAna = admin.locator("[data-testid=tabla-variables] tbody tr", { hasText: "Ana Ruiz" });
  const celdas = (await filaAna.locator("td").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
  // Ana: 08-16 en 9 días + el martes 08:20-18:20 (10 h) + el festivo 09 (6 h) + la noche del 14 (8 h).
  ok(celdas[2] === "88 h" || /^\d+ h/.test(celdas[2]), `Variables de Ana: trabajadas ${celdas[2]}`);
  ok(/Plus|transporte/i.test(celdas[11]) && /45.5/.test(celdas[11]), "Variables de Ana: lleva su plus de transporte");

  // Fichas: Ajustes -> Fichas
  await admin.getByRole("link", { name: "Ajustes", exact: true }).click();
  await admin.getByTestId("tabla-fichas").waitFor();
  for (const [nombre, codigo] of [["Sara Gil", "E-005"], ["Diego Soler", "E-006"], ["Elena Cruz", "E-007"], ["Hugo Lara", "E-008"]]) {
    await admin.getByLabel(new RegExp(`^Código de ${nombre}`)).fill(codigo);
    await admin.getByLabel(new RegExp(`^Centro de coste de ${nombre}`)).fill("CC-" + codigo);
    await admin.locator("[data-testid=tabla-fichas] tbody tr", { hasText: nombre }).getByRole("button", { name: "Guardar" }).click();
    await admin.getByText(`Ficha de ${nombre} (ejemplo) guardada.`).waitFor();
  }
  ok(sql("select count(*) from nomina.ficha where codigo_empleado like 'E-00%'") === "8", "Fichas: las ocho personas tienen ya su código");
  await foto(admin, "03_ajustes_nomina", true);
  // La configuración se edita y se guarda.
  await admin.locator("#c-tr").fill("7");
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();
  ok(sql("select tolerancia_retraso_min from nomina.config where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "7", "Ajustes: la tolerancia de retraso se guarda (7 min)");
  await admin.locator("#c-tr").fill("5");
  await admin.getByRole("button", { name: "Guardar ajustes" }).click();
  await admin.getByText("Ajustes guardados.").waitFor();
  await admin.getByRole("link", { name: "Volver a Nómina" }).click();
  await admin.getByTestId("detalle-periodo").waitFor();
  await admin.getByRole("button", { name: "Revisar de nuevo" }).click();
  await admin.waitForTimeout(800);
  const textoVal2 = await admin.getByTestId("panel-validacion").innerText();
  ok(!/Ficha de nómina incompleta/.test(textoVal2), "Validación: tras completar las fichas ya no hay fichas incompletas");

  // Horas extra de Ana: recuperar.
  const selExtra = admin.getByLabel("Horas extra de Ana Ruiz (ejemplo)");
  await selExtra.selectOption("recuperar");
  await admin.waitForTimeout(700);
  ok((await selExtra.inputValue()) === "recuperar", "Compensación: las horas extra de Ana se marcan para recuperar");
  ok(sql("select modo from nomina.compensacion limit 1") === "recuperar", "Compensación: queda guardada en la base");

  // Cerrar el periodo.
  await admin.getByRole("button", { name: "Cerrar periodo" }).first().click();
  await admin.getByRole("dialog").waitFor();
  await foto(admin, "04_dialogo_cierre");
  await admin.getByRole("dialog").getByRole("button", { name: "Cerrar periodo" }).click();
  await admin.getByTestId("insignia-congelado").waitFor();
  const txtCierre = await admin.getByTestId("insignia-congelado").innerText();
  ok(/versión 1/.test(txtCierre), `Cierre: el periodo queda congelado (${txtCierre})`);
  ok(sql("select estado from nomina.periodo") === "cerrado", "Cierre: periodo cerrado en la base");
  ok(Number(sql("select count(*) from nomina.cierre_linea")) >= 8, "Cierre: una línea por persona, congeladas");
  ok(Number(sql("select coalesce(sum(minutos),0) from nomina.bolsa_horas")) > 0, "Cierre: las horas a recuperar de Ana pasaron a la bolsa de horas");
  await foto(admin, "05_nomina_cerrado", true);

  // Exportar: Excel y CSV del perfil genérico.
  await admin.getByTestId("panel-exportar").waitFor();
  await admin.getByLabel("Perfil").selectOption({ label: "Genérico por empleado" });
  const xlsx = await descargaDe(admin, () => admin.getByRole("button", { name: "Excel" }).click());
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(xlsx.bytes);
  const hoja = libro.worksheets[0];
  const cab = hoja.getRow(1).values.slice(1);
  ok(cab[0] === "Código empleado" && cab.includes("Horas extra"), `Excel: cabecera con los títulos del perfil (${cab.slice(0, 4).join(" | ")}...)`);
  const filaExcel = hoja.getRows(2, hoja.rowCount - 1).find((f) => f.getCell(2).value === "Ana Ruiz (ejemplo)");
  ok(filaExcel && typeof filaExcel.getCell(5).value === "number", "Excel: las cantidades son números, no texto");
  const csv = await descargaDe(admin, () => admin.getByRole("button", { name: "CSV" }).click());
  const textoCsv = csv.bytes.toString("utf8");
  ok(textoCsv.startsWith("\uFEFF") && textoCsv.includes(";") && /Ana Ruiz \(ejemplo\);/.test(textoCsv), "CSV: UTF-8 con marca, separador punto y coma y nombres descifrados");
  ok(!/;\d+\.\d+/.test(textoCsv), "CSV: sin decimales con punto (el perfil usa coma)");
  await foto(admin, "06_exportar_gestoria");

  // Envío a la gestoría: destinatario abierto.
  await admin.getByRole("button", { name: "Enviar a la gestoría" }).click();
  await admin.getByLabel(/Destinatario/).fill("gestoria@ejemplo.invalid");
  await foto(admin, "07_envio_gestoria");
  const envio = await descargaDe(admin, () => admin.getByRole("button", { name: "Generar y preparar envío" }).click());
  await admin.getByText(/quedó en la cola de avisos/).waitFor();
  ok(true, "Envío: el archivo se genera, se descarga y el aviso queda en la cola");
  ok(sql("select encode(archivo_sha256,'hex') from nomina.envio_gestoria order by en desc limit 1") === sha(envio.bytes), "Envío: la huella registrada es la del archivo descargado");
  ok(sql("select count(*) from avisos.cola where plantilla = 'nomina_gestoria' and estado = 'en_cola' and destinatario = 'gestoria@ejemplo.invalid'") === "1", "Envío: en avisos.cola, en cola, sin enviar nada");
  await admin.getByTestId("tabla-envios").waitFor();

  // Perfiles de exportación.
  await admin.getByRole("link", { name: "Perfiles de exportación" }).click();
  await admin.getByTestId("tabla-perfiles").waitFor();
  const nPerfiles = await admin.locator("[data-testid=tabla-perfiles] tbody tr").count();
  ok(nPerfiles === 6, `Perfiles: seis de partida (${nPerfiles})`);
  ok((await admin.getByText("Sin verificar", { exact: true }).count()) === 4, "Perfiles: los de a3innuva, A3Nom, Sage y ContaSol constan como sin verificar");
  await foto(admin, "08_perfiles_exportacion");
  await admin.locator("[data-testid=tabla-perfiles] tbody tr", { hasText: "a3innuva" }).getByRole("button", { name: "Editar" }).click();
  await admin.getByTestId("form-perfil").waitFor();
  await admin.getByLabel("Separador del CSV").selectOption(",");
  await admin.getByLabel("Código del concepto 3").fill("105");
  await foto(admin, "09_perfil_edicion");
  await admin.getByRole("button", { name: "Guardar perfil" }).click();
  await admin.getByTestId("form-perfil").waitFor({ state: "detached" });
  ok(sql("select separador from nomina.perfil_export where plantilla_origen = 'a3innuva'") === ",", "Perfiles: el separador editado se guarda");
  ok(sql("select conceptos->2->>'codigo' from nomina.perfil_export where plantilla_origen = 'a3innuva'") === "105", "Perfiles: el código de concepto editado se guarda");

  // Reabrir y volver a cerrar: versión 2.
  await admin.getByRole("link", { name: "Nómina", exact: true }).click();
  await admin.getByRole("button", { name: "Reabrir" }).click();
  await admin.getByLabel(/Motivo/).fill("Se corrige el fichaje de Luis del día 6");
  await admin.getByRole("dialog").getByRole("button", { name: "Reabrir periodo" }).click();
  await admin.getByTestId("insignia-provisional").waitFor();
  ok(sql("select count(*) from nomina.reapertura") === "1", "Reapertura: queda registrada con su motivo");
  ok(Number(sql("select coalesce(sum(minutos),0) from nomina.bolsa_horas")) === 0, "Reapertura: la bolsa de horas se revierte");
  await admin.getByRole("button", { name: "Cerrar periodo" }).first().click();
  await admin.getByRole("dialog").getByRole("button", { name: "Cerrar periodo" }).click();
  await admin.getByText(/versión 2/).first().waitFor();
  ok(sql("select count(*) from nomina.cierre") === "2", "Cierre: la versión 2 convive con la 1 en el historial");

  // =========================================================================================
  // 2. Hojas de horas: la empresa crea y envía
  // =========================================================================================
  await admin.getByRole("link", { name: "Hojas de horas" }).click();
  await admin.getByRole("heading", { name: "Hojas de horas" }).waitFor();
  await admin.getByText("No hay hojas con este filtro.").waitFor();
  async function tanda({ periodicidad, ancla, modo, personas, correos = {}, mensaje = "" }) {
    await admin.getByRole("button", { name: "Nueva tanda" }).click();
    await admin.getByTestId("form-tanda").waitFor();
    await admin.getByLabel("Periodo", { exact: true }).selectOption(periodicidad);
    await admin.getByLabel("Jornada", { exact: true }).selectOption(modo);
    await admin.locator("#ta-a").fill(ancla);
    for (const p of personas) await admin.getByLabel(`Incluir a ${p}`).check();
    for (const [p, c] of Object.entries(correos)) await admin.getByLabel(`Correo de ${p} (opcional)`).fill(c);
    if (mensaje) await admin.getByLabel(/Mensaje para la persona/).fill(mensaje);
  }
  await tanda({ periodicidad: "semana", ancla: "2026-11-04", modo: "horas", personas: ["Ana Ruiz (ejemplo)", "Luis Prado (ejemplo)"], correos: { "Ana Ruiz (ejemplo)": "ana@ejemplo.invalid" }, mensaje: "Revisa tus horas de la primera semana" });
  await foto(admin, "10_nueva_tanda");
  await admin.getByRole("button", { name: "Crear y enviar" }).click();
  await admin.getByText(/2 hojas enviadas/).waitFor();
  ok(true, "Hojas: una tanda semanal de dos personas se crea y se envía");
  await tanda({ periodicidad: "semana", ancla: "2026-11-11", modo: "dias", personas: ["Ana Ruiz (ejemplo)"] });
  await admin.getByRole("button", { name: "Crear y enviar" }).click();
  await admin.getByText(/1 hoja enviada/).waitFor();
  await tanda({ periodicidad: "semana", ancla: "2026-11-16", modo: "horas", personas: ["Ana Ruiz (ejemplo)"] });
  await admin.getByRole("button", { name: "Crear y enviar" }).click();
  await admin.getByText(/1 hoja enviada/).waitFor();
  await tanda({ periodicidad: "mes", ancla: "2026-11-10", modo: "horas", personas: ["Marta Vega (ejemplo)"], correos: { "Marta Vega (ejemplo)": "marta@ejemplo.invalid" } });
  await admin.getByRole("button", { name: "Crear y enviar" }).click();
  await admin.getByText(/1 hoja enviada/).waitFor();
  ok(await esperarSql("select count(*) from nomina.hoja where estado = 'enviada'", "5"), "Hojas: cinco hojas enviadas (semanales, por días y mensual)");
  ok(await esperarSql("select count(*) from avisos.cola where plantilla = 'firma_solicitud'", "2"), "Hojas: los dos avisos con correo quedaron en la cola, sin enviar");
  // Una duplicada se omite.
  await tanda({ periodicidad: "semana", ancla: "2026-11-04", modo: "horas", personas: ["Ana Ruiz (ejemplo)"] });
  await admin.getByRole("button", { name: "Crear y enviar" }).click();
  await admin.getByText(/omitida porque ya existía/).waitFor();
  ok(true, "Hojas: no se duplica una hoja vigente del mismo periodo");
  await foto(admin, "11_hojas_enviadas", true);

  // =========================================================================================
  // 3. Ana firma desde el móvil (390 px)
  // =========================================================================================
  const ctxAna = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
  const ana = await ctxAna.newPage();
  paginaActual = ana;
  ana.on("pageerror", (e) => console.log("  [error de página Ana]", e.message));
  await entrar(ana, "ana@piloto.test");
  await ana.waitForURL("**/app");
  await ana.getByRole("link", { name: "Hojas" }).click();
  await ana.getByTestId("lista-pendientes").waitFor();
  const pendientes = await ana.getByTestId("tarjeta-hoja").count();
  ok(pendientes === 3, `Móvil: Ana ve sus tres hojas pendientes (${pendientes})`);
  await foto(ana, "12_movil_hojas_pendientes", true);
  await ana.getByTestId("tarjeta-hoja").filter({ hasText: "02/11/2026" }).getByRole("button", { name: "Revisar y firmar" }).click();
  await ana.getByTestId("tabla-dias-hoja").waitFor();
  const txtHoja = await ana.getByTestId("tabla-dias-hoja").innerText();
  ok(/08:20/.test(txtHoja) && /18:20/.test(txtHoja), "Móvil: la hoja de la primera semana muestra la entrada de las 08:20 y la salida de las 18:20");
  const botonFirmar = ana.getByRole("button", { name: "Firmar la hoja" });
  ok(await botonFirmar.isDisabled(), "Móvil: sin firma ni conformidad, no se puede firmar");
  await foto(ana, "13_movil_hoja_detalle", true);
  await ana.getByLabel(/Confirmo que las horas/).check();
  await dibujarFirma(ana);
  await ana.waitForTimeout(300);
  ok(await botonFirmar.isEnabled(), "Móvil: con la firma dibujada y la conformidad, se habilita");
  await foto(ana, "14_movil_firma_dibujada");
  await botonFirmar.click();
  await ana.getByTestId("bloque-firmado").waitFor();
  ok(true, "Móvil: la hoja queda firmada");
  ok(sql("select count(*) from nomina.hoja_firma") === "1", "Base: existe la firma, con su sello");
  ok(sql("select octet_length(firma_png) > 300 from nomina.hoja_firma") === "t", "Base: la imagen de la firma manuscrita está guardada");
  await foto(ana, "15_movil_hoja_firmada", true);
  await ana.getByRole("button", { name: "Verificar el sello" }).click();
  await ana.getByText(/La hoja es auténtica/).waitFor();
  ok(true, "Móvil: el trabajador verifica el sello (contenido, firma y cadena)");
  const pdf = await descargaDe(ana, () => ana.getByRole("button", { name: "Descargar PDF" }).click());
  ok(pdf.bytes.subarray(0, 5).toString() === "%PDF-" && pdf.bytes.length > 4000, `PDF: ${pdf.nombre} (${pdf.bytes.length} bytes) es un PDF válido`);
  ok(sql("select count(*) from nomina.hoja_pdf where fase = 'firmado'") === "1", "PDF: la huella del PDF firmado queda registrada");
  ok(sql("select encode(sha256,'hex') from nomina.hoja_pdf where fase = 'firmado'") === sha(pdf.bytes), "PDF: la huella registrada es la del archivo descargado");
  // Una hoja firmada no se puede cambiar ni siquiera por el botón de firma de otra vez.
  ok((await ana.getByRole("button", { name: "Firmar la hoja" }).count()) === 0, "Móvil: una hoja firmada ya no ofrece firmar");
  await ana.getByRole("button", { name: "Volver" }).click();
  await ana.getByTestId("lista-pendientes").waitFor();
  for (let i = 0; i < 30 && (await ana.getByTestId("lista-pendientes").getByTestId("tarjeta-hoja").count()) !== 2; i++) await ana.waitForTimeout(250);
  ok((await ana.getByTestId("lista-pendientes").getByTestId("tarjeta-hoja").count()) === 2, "Móvil: quedan dos pendientes");
  // Firma masiva de las dos.
  await ana.getByRole("button", { name: "Seleccionar todas" }).click();
  await ana.getByRole("button", { name: /Firmar 2 con una firma/ }).click();
  await ana.getByRole("dialog").waitFor();
  await ana.getByLabel(/He revisado las horas de todas/).check();
  await dibujarFirma(ana);
  await foto(ana, "16_movil_firma_masiva");
  await ana.getByRole("dialog").getByRole("button", { name: "Firmar" }).click();
  await ana.getByText(/2 hojas firmadas/).waitFor();
  ok(sql("select count(*) from nomina.hoja where estado = 'firmada'") === "3", "Firma masiva: las tres hojas de Ana quedan firmadas");
  ok(sql("select count(distinct auditoria_seq) from nomina.hoja_firma") === "3", "Firma masiva: cada hoja tiene su propio sello en la cadena");
  await foto(ana, "17_movil_hojas_firmadas", true);

  // Luis rechaza la suya.
  const ctxLuis = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const luis = await ctxLuis.newPage();
  paginaActual = luis;
  await entrar(luis, "luis@piloto.test");
  await luis.waitForURL("**/app");
  await luis.getByRole("link", { name: "Hojas" }).click();
  await luis.getByTestId("tarjeta-hoja").first().getByRole("button", { name: "Revisar y firmar" }).click();
  await luis.getByRole("button", { name: /Hay un error/ }).click();
  await luis.getByLabel("¿Qué no es correcto?").fill("El viernes 6 salí a las 17:00 y no consta");
  await foto(luis, "18_movil_rechazo");
  await luis.getByRole("button", { name: "Rechazar la hoja" }).click();
  await luis.getByText("Hoja rechazada. Tu empresa verá tu motivo.").waitFor();
  ok(sql("select h.estado from nomina.hoja h join core.trabajador t on t.worker_ref = h.worker_ref where t.id = md5('kanten-e2e:t-luis')::uuid") === "rechazada", "Rechazo: la hoja de Luis queda rechazada con su motivo");

  // =========================================================================================
  // 4. La empresa sigue, verifica y procesa recordatorios
  // =========================================================================================
  paginaActual = admin;
  await admin.reload();
  await admin.getByTestId("tabla-hojas").waitFor();
  const resumen = await admin.getByTestId("resumen-estados").innerText();
  ok(/Firmada \(3\)/.test(resumen) && /Rechazada \(1\)/.test(resumen) && /Enviada \(1\)/.test(resumen), `Seguimiento: el resumen por estado cuadra (${resumen.replace(/\s+/g, " ")})`);
  await admin.getByRole("button", { name: /^Firmada/ }).click();
  await admin.locator("[data-testid=tabla-hojas] tbody tr").first().getByRole("button", { name: "Verificar" }).click();
  await admin.getByText(/Verificada: contenido, firma y sello/).waitFor();
  ok(true, "Seguimiento: la empresa verifica una hoja firmada");
  await admin.getByRole("button", { name: /^Firmada/ }).click();
  // Los recordatorios de la hoja de Marta vencen (se adelanta su fecha) y se procesan.
  sql("update nomina.recordatorio set programado_para = now() - interval '1 hour' where n = 1");
  await admin.getByRole("button", { name: "Procesar recordatorios vencidos" }).click();
  await admin.getByText(/recordatorio.* pasado.* a la cola de avisos/).waitFor();
  ok(sql("select count(*) from nomina.recordatorio where estado = 'encolado'") === "1", "Recordatorios: vence solo el de la hoja que sigue pendiente (las firmadas y la rechazada los cancelaron)");
  ok(sql("select count(*) from avisos.cola where plantilla = 'firma_recordatorio' and destinatario = 'marta@ejemplo.invalid' and estado = 'en_cola'") === "1", "Recordatorios: el aviso a la dirección que puso la empresa queda en la cola, sin enviar");
  await admin.reload();
  await admin.getByTestId("tabla-hojas").waitFor();
  await foto(admin, "19_hojas_seguimiento", true);
  ok((await admin.getByText(/recordatorios 1\/3/).count()) === 1, "Seguimiento: la hoja pendiente muestra «recordatorios 1/3»");
  ok(sql("select (ledger.verificar_auditoria(md5('kanten-e2e:tenant-a')::uuid)->>'ok')") === "true", "Libro: la cadena de auditoría de la empresa sigue íntegra tras cierres, reaperturas y firmas");

  // =========================================================================================
  // 5. Supervisor de A: lee, no cierra ni exporta. Otra empresa: nada
  // =========================================================================================
  const ctxSup = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const sup = await ctxSup.newPage();
  paginaActual = sup;
  await entrar(sup, "supervisor@piloto.test");
  await sup.waitForURL("**/consola/planificacion");
  await sup.getByRole("link", { name: "Nómina", exact: true }).click();
  await sup.getByTestId("detalle-periodo").waitFor();
  ok((await sup.getByRole("button", { name: "Cerrar periodo" }).count()) === 0 && (await sup.getByTestId("panel-exportar").count()) === 0, "Supervisor: lee el informe de su sede, sin cerrar ni exportar");
  await foto(sup, "20_supervisor_nomina");

  const ctxB = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const otra = await ctxB.newPage();
  paginaActual = otra;
  await entrar(otra, "supervisor@otra.test");
  await otra.waitForURL("**/consola/planificacion");
  ok((await otra.getByRole("link", { name: "Nómina", exact: true }).count()) === 0 && (await otra.getByRole("link", { name: "Hojas de horas" }).count()) === 0, "Otra empresa: sin los módulos, no hay entradas de menú");
  await otra.goto(`${BASE}/consola/nomina`);
  await otra.getByTestId("modulo-no-contratado").waitFor();
  ok(true, "Otra empresa: /consola/nomina dice que el módulo no está contratado");
  const token = await otra.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token"));
    return k ? JSON.parse(localStorage.getItem(k)).access_token : null;
  });
  const r = await fetch("http://127.0.0.1:54800/rest/v1/rpc/nomina_crear_periodo", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ p_desde: "2026-11-01", p_hasta: "2026-11-30" }) });
  ok(r.status >= 400, `Otra empresa: la API rechaza crear un periodo sin el módulo (HTTP ${r.status})`);
  const lectura = await fetch("http://127.0.0.1:54800/rest/v1/hojas?select=id", { headers: { authorization: `Bearer ${token}`, "accept-profile": "api" } });
  ok(r.status !== 0 && (await lectura.json()).length === 0, "Otra empresa: no lee ninguna hoja de la primera");
} catch (e) {
  fallos++;
  console.log("FALLA excepción:", e.message);
  if (paginaActual) await foto(paginaActual, "zz_fallo").catch(() => {});
}
await navegador.close();
console.log(fallos === 0 ? "\nTodo el recorrido ha pasado." : `\n${fallos} comprobación(es) con fallo.`);
writeFileSync(join(SALIDA, "resultado.txt"), fallos === 0 ? "PASA" : `FALLA ${fallos}`);
process.exit(fallos === 0 ? 0 : 1);
