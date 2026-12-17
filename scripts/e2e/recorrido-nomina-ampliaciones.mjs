#!/usr/bin/env node
// Recorrido en navegador real (Chromium con Playwright) de la segunda entrega de nómina y firma: calendario
// oficial por comunidad, estado del planificador, nóminas en bloque al portal del empleado, plantilla creada
// desde un contrato Word, contratos con firma en orden (persona y después empresa), rechazo, justificante,
// verificación y finiquito parcial con Excel y PDF. Necesita el entorno de scripts/e2e/entorno-nomina.sh
// con la semilla de semilla-nomina.sql recién cargada (puertos 3600 y 54800). Datos sintéticos.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ExcelJS = require("exceljs");
const JSZip = require("jszip");

const BASE = process.env.E2E_APP ?? "http://localhost:3600";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/nomina-capturas-2";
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
  await page.getByTestId("lienzo-firma").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(250);
  const { x, y, width: w, height: h } = await page.getByTestId("lienzo-firma").boundingBox();
  await page.mouse.move(x + w * 0.12, y + h * 0.65);
  await page.mouse.down();
  for (const [fx, fy] of [[0.22, 0.25], [0.32, 0.75], [0.42, 0.3], [0.52, 0.7], [0.62, 0.35], [0.74, 0.62], [0.88, 0.4]]) await page.mouse.move(x + w * fx, y + h * fy, { steps: 8 });
  await page.mouse.up();
}
async function descargaDe(page, accion) {
  const [d] = await Promise.all([page.waitForEvent("download"), accion()]);
  const ruta = join(SALIDA, d.suggestedFilename());
  await d.saveAs(ruta);
  return { nombre: d.suggestedFilename(), ruta, bytes: readFileSync(ruta) };
}
const pdfSintetico = (texto) => Buffer.from(`%PDF-1.4\n% ${texto}\n${"Nómina sintética de ejemplo. ".repeat(12)}\n%%EOF`, "utf8");
const esperar = async (cond, intentos = 60) => { for (let i = 0; i < intentos; i++) { if (await cond()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };
const PNG = "iVBORw0KGgoAAAANSUhEUgAAADAAAAAYCAAAAACZliEAAAABlUlEQVR4nGNgYOcTlVHWMrSwd/MNiU7KLCiva+2ZPGvhivXb9h45fenmg+fvvv5h5hKUkFfTNbF28mTgFZFW0jQwt3P1CY5KzMgvq23pnjRzwfJ1W/ccPnXxxv1nb7/8ZuIUEJdT1TG2cvTwD2OQUtTQN7N18Q6KTEjPK61p7po4Y/6ytVt2Hzp54fq9p28+/2Lk4BeTVdE2snRw9wuNSWZQ1zO1cfYKjIhPyy2pbuqcMH3e0jWbdx08cf7a3SevP/3EcDEDyF0B4XGpOcVVjR390+YuWb1p54Hj567eefzq44//bBguZgC5KzYlu6iyob1v6pzFqzbu2H/s7JXbj15++P6PlUcYw8UMIHdlFVbUt/VOmb1o5Ybt+46euXzr4Yv33/6ycAtJKmC4mIGIkERxMQMRIYniYgYiQhLFxQxEhCSKixmICEkUFzMQEZIoLmYgIiRRXMxAREiiuJiBiJBEcTEDESGJ4mIGIkISxcUMRIQkiosZiAhJFBczEBGSKC5mICIkUVzMQERIoriYgYiQRHExANYnMR8EGYVaAAAAAElFTkSuQmCC";

const navegador = await chromium.launch({ args: ["--no-sandbox"] });
let paginaActual = null;
try {
  // =========================================================================================
  // 1. Ajustes: calendario oficial por comunidad y estado del planificador
  // =========================================================================================
  const ctxAdmin = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
  const admin = await ctxAdmin.newPage();
  paginaActual = admin;
  admin.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  await entrar(admin, "admin@piloto.test", true);
  await admin.waitForURL("**/consola/planificacion");
  ok((await admin.getByRole("link", { name: "Documentos", exact: true }).count()) === 1 && (await admin.getByRole("link", { name: "Finiquitos", exact: true }).count()) === 1, "Menú: la administradora ve Documentos y Finiquitos");

  await admin.goto(`${BASE}/consola/nomina/ajustes`);
  await admin.getByTestId("tabla-comunidades").waitFor();
  await admin.getByLabel("Comunidad de Sede Centro").selectOption({ label: "Comunidad de Madrid" });
  await admin.getByText("Comunidad de Sede Centro guardada.").waitFor();
  ok(sql("select comunidad from nomina.config_sede where sede_id = md5('kanten-e2e:sede-centro')::uuid") === "ES-MD", "Calendario: la comunidad de la sede queda guardada");
  await admin.locator("#cal-a").selectOption("2026");
  await admin.locator("#cal-c").selectOption("ES-MD");
  await admin.getByTestId("tabla-calendario").waitFor();
  const textoCal = await admin.locator("#calendario").innerText();
  ok(/BOE-A-2025-21667/.test(textoCal) && /Basado en datos de la Agencia Estatal Boletín Oficial del Estado/.test(textoCal), "Calendario: se muestra la fuente (BOE-A-2025-21667) y la cita exigida por las condiciones de reutilización");
  await foto(admin, "01_ajustes_calendario", false);
  await admin.getByRole("button", { name: "Cargar el calendario de 2026" }).click();
  await admin.getByText(/festivos nuevos, .* respetados por estar puestos a mano/).waitFor();
  ok(Number(sql("select count(*) from nomina.festivo where fuente = 'BOE-A-2025-21667' and sede_id = md5('kanten-e2e:sede-centro')::uuid")) >= 10, "Calendario: los festivos de Madrid de 2026 quedan en la sede, con su fuente");
  ok(sql("select count(*) from nomina.festivo where fecha = '2026-11-09' and fuente is null") === "1", "Calendario: el festivo local puesto a mano no se pisa");
  ok(sql("select count(*) from nomina.festivo where fuente is not null and sede_id = md5('kanten-e2e:sede-norte')::uuid") === "0", "Calendario: la otra sede no recibe nada");
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'nomina.calendario.importar'") === "1", "Calendario: la carga queda en la cadena de auditoría");
  await admin.locator("#planificador").scrollIntoViewIfNeeded();
  await admin.getByTestId("estado-planificador").waitFor();
  const plan = await admin.getByTestId("estado-planificador").innerText();
  ok(/pg_cron: no instalado/.test(plan) && /nomina\.programar_tareas/.test(plan), "Planificador: sin pg_cron lo dice y explica cómo programarlo");
  await foto(admin, "02_ajustes_planificador");
  await admin.getByRole("button", { name: "Procesar los vencidos ahora" }).click();
  await admin.getByText(/recordatorios de hojas y 0 de documentos/).waitFor();
  ok(true, "Planificador: se puede procesar a mano");

  // =========================================================================================
  // 2. Nóminas en bloque al portal del empleado
  // =========================================================================================
  await admin.goto(`${BASE}/consola/documentos`);
  await admin.getByRole("button", { name: "Subir nóminas en bloque" }).click();
  await admin.getByTestId("form-nominas").waitFor();
  await admin.waitForFunction(() => !document.querySelector("#nb-f")?.disabled);
  await admin.locator("#nb-f").setInputFiles([
    { name: "E-001_2026-11.pdf", mimeType: "application/pdf", buffer: pdfSintetico("ana") },
    { name: "nomina E-002 noviembre.pdf", mimeType: "application/pdf", buffer: pdfSintetico("luis") },
    { name: "desconocido.pdf", mimeType: "application/pdf", buffer: pdfSintetico("nadie") },
    { name: "falso.pdf", mimeType: "application/pdf", buffer: Buffer.from("esto no es un pdf ".repeat(20)) },
  ]);
  await admin.getByTestId("tabla-emparejadas").waitFor();
  const emp = await admin.getByTestId("tabla-emparejadas").innerText();
  ok(/No se encontró el código de empleado/.test(emp) && /No es un PDF/.test(emp), "Nóminas: los archivos sin código y los que no son PDF se señalan");
  ok((await admin.getByLabel("Persona de E-001_2026-11.pdf").inputValue()) !== "" && (await admin.getByLabel("Persona de nomina E-002 noviembre.pdf").inputValue()) !== "", "Nóminas: los dos archivos con código se emparejan solos con su persona");
  await admin.locator("#nb-t").fill("Nómina de noviembre 2026");
  await foto(admin, "03_nominas_en_bloque");
  await admin.getByRole("button", { name: "Publicar 2" }).click();
  await admin.getByText(/2 nóminas publicadas/).waitFor();
  ok(sql("select count(*) from nomina.documento where tipo = 'nomina'") === "2", "Nóminas: dos documentos publicados");
  ok(sql("select count(*) from nomina.documento where tipo = 'nomina' and huella = sha256(contenido)") === "2", "Nóminas: cada archivo guarda su huella SHA-256");
  await foto(admin, "04_documentos_lista", true);

  // =========================================================================================
  // 3. Plantilla desde un contrato Word, aplicada con firma en orden
  // =========================================================================================
  const z = new JSZip();
  const p = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  z.file("word/document.xml", `<?xml version="1.0"?><w:document><w:body>${p("CONTRATO DE TRABAJO")}${p("Entre {{empresa}} y {{nombre}}, con código de empleado {{codigo_empleado}}, en la sede {{sede}}.")}${p("Salario pactado: {{salario}}.")}${p("En Madrid, a {{fecha}}.")}</w:body></w:document>`);
  const docx = await z.generateAsync({ type: "nodebuffer" });
  await admin.getByRole("tab", { name: "Plantillas" }).click();
  await admin.locator("#pl-f").setInputFiles({ name: "contrato-tipo.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: docx });
  await admin.getByTestId("form-plantilla").waitFor();
  const texto = await admin.locator("#pt-x").inputValue();
  ok(/CONTRATO DE TRABAJO\nEntre \{\{empresa\}\} y \{\{nombre\}\}/.test(texto), "Plantilla: el texto del Word se extrae con sus marcadores");
  await foto(admin, "05_plantilla_desde_contrato");
  await admin.getByRole("button", { name: "Guardar plantilla" }).click();
  await admin.getByText(/Plantilla «contrato-tipo» guardada \(versión 1, 6 marcadores\)/).waitFor();
  ok(sql("select count(*) from nomina.plantilla where nombre = 'contrato-tipo' and vigente and origen_sha256 = decode('" + sha(docx) + "', 'hex')") === "1", "Plantilla: guardada con la huella del archivo de origen");
  await admin.getByRole("button", { name: "Aplicar a personas" }).click();
  await admin.getByTestId("form-aplicar").waitFor();
  await admin.locator("#ap-salario").fill("1.500 euros brutos al mes");
  await admin.getByLabel("Incluir a Ana Ruiz (ejemplo)").check();
  await admin.getByLabel("Incluir a Luis Prado (ejemplo)").check();
  await admin.getByLabel(/Primero la persona y después la empresa/).check();
  await admin.locator("#ap-ne").fill("Rosa Gil, gerente");
  await foto(admin, "06_aplicar_plantilla_firma_en_orden");
  await admin.getByRole("button", { name: "Generar y publicar 2" }).click();
  await admin.getByText(/2 documentos generados y publicados desde «contrato-tipo» \(versión 1\)/).waitFor({ timeout: 60000 });
  ok(sql("select count(*) from nomina.documento where tipo = 'contrato' and estado = 'pendiente_firma' and plantilla_version = 1") === "2", "Contratos: dos contratos generados con la versión de la plantilla, pendientes de firma");
  ok(sql("select string_agg(orden || rol, ',' order by orden) from nomina.documento_firmante f join nomina.documento d on d.id = f.documento_id where d.tipo = 'contrato' and d.worker_ref = (select worker_ref from core.trabajador where id = md5('kanten-e2e:t-ana')::uuid)") === "1trabajador,2empresa", "Contratos: firman primero la persona y después la empresa");
  ok(sql("select count(*) from nomina.documento where tipo = 'contrato' and substring(contenido from 1 for 5) = '\\x255044462d'") === "2", "Contratos: cada uno es un PDF generado en el navegador");
  await admin.getByRole("tab", { name: "Documentos" }).click();
  await admin.getByTestId("tabla-documentos").waitFor();
  ok((await admin.getByRole("button", { name: "Firmar por la empresa" }).count()) === 0, "Orden: la empresa no ve «Firmar» mientras la persona no haya firmado");
  // Por la API, con la sesión de la administradora: tampoco la deja adelantarse.
  const token = await admin.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token"));
    return k ? JSON.parse(localStorage.getItem(k)).access_token : null;
  });
  const idAna = sql("select d.id from nomina.documento d join core.trabajador t on t.worker_ref = d.worker_ref where d.tipo = 'contrato' and t.id = md5('kanten-e2e:t-ana')::uuid");
  const intento = await fetch("http://127.0.0.1:54800/rest/v1/rpc/documento_firmar", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ p_ids: [idAna], p_firma_png: PNG }) });
  const cuerpo = await intento.json();
  ok(intento.status === 200 && cuerpo[0]?.estado === "omitida" && cuerpo[0]?.motivo === "turno", `Orden: por la API, la empresa que firma antes de la persona recibe «turno» (${JSON.stringify(cuerpo)})`);
  ok(sql("select count(*) from nomina.documento_firmante where estado = 'firmado'") === "0", "Orden: no se registró ninguna firma");
  await foto(admin, "07_contratos_pendientes", true);

  // =========================================================================================
  // 4. Ana (móvil): nómina, firma del contrato
  // =========================================================================================
  const ctxAna = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
  const ana = await ctxAna.newPage();
  paginaActual = ana;
  ana.on("pageerror", (e) => console.log("  [error de página ana]", e.message));
  await entrar(ana, "ana@piloto.test");
  await ana.waitForURL("**/app");
  await ana.getByRole("link", { name: "Documentos" }).click();
  await ana.getByTestId("lista-por-firmar").waitFor();
  ok((await ana.getByTestId("lista-por-firmar").getByTestId("tarjeta-documento").count()) === 1, "Móvil: «Te toca firmar» muestra el contrato");
  await foto(ana, "08_movil_documentos", true);
  // La nómina.
  await ana.getByTestId("tarjeta-documento").filter({ hasText: "Nómina de noviembre 2026" }).getByRole("button", { name: "Ver" }).click();
  await ana.getByRole("button", { name: "Descargar el PDF" }).waitFor();
  const nom = await descargaDe(ana, () => ana.getByRole("button", { name: "Descargar el PDF" }).click());
  ok(nom.bytes.subarray(0, 5).toString() === "%PDF-" && sha(nom.bytes) === sql("select encode(huella, 'hex') from nomina.documento where tipo = 'nomina' and worker_ref = (select worker_ref from core.trabajador where id = md5('kanten-e2e:t-ana')::uuid)"), "Móvil: Ana descarga su nómina y es el mismo archivo que subió la empresa (misma huella)");
  ok(await esperar(() => sql("select visto_en is not null from nomina.documento where tipo = 'nomina' and worker_ref = (select worker_ref from core.trabajador where id = md5('kanten-e2e:t-ana')::uuid)") === "t"), "Móvil: queda el acuse de lectura de la nómina");
  ok(sql("select count(*) from nomina.documento where tipo = 'nomina' and visto_en is null") === "1", "Móvil: la nómina de Luis sigue sin abrir");
  await ana.getByRole("button", { name: "Volver" }).click();
  // El contrato.
  await ana.getByTestId("lista-por-firmar").getByRole("button", { name: "Abrir" }).click();
  await ana.getByTestId("bloque-firmantes").waitFor();
  const firm = await ana.getByTestId("bloque-firmantes").innerText();
  ok(/Rosa Gil, gerente: espera su turno/.test(firm), "Móvil: Ana ve que la empresa firma después");
  await ana.getByRole("button", { name: "Firmar el documento" }).click();
  await ana.getByTestId("dialogo-firma-documentos").waitFor();
  await ana.getByLabel(/he leído este documento/).check();
  await dibujarFirma(ana);
  await foto(ana, "09_movil_firma_contrato");
  await ana.getByRole("dialog").getByRole("button", { name: "Firmar" }).click();
  await ana.getByText(/1 documento firmado\. Cada firma queda sellada/).waitFor();
  ok(sql("select count(*) from nomina.documento_firmante where estado = 'firmado' and rol = 'trabajador'") === "1", "Firma: la de Ana queda registrada");
  ok(sql("select estado from nomina.documento where id = '" + idAna + "'") === "pendiente_firma", "Firma: el contrato sigue pendiente de la empresa");
  ok(sql("select count(*) from nomina.documento_evento where documento_id = '" + idAna + "' and tipo = 'turno'") === "2", "Firma: al firmar Ana, el turno pasa a la empresa (evento de aviso)");

  // =========================================================================================
  // 5. La empresa firma después, genera el justificante y verifica
  // =========================================================================================
  paginaActual = admin;
  await admin.reload();
  await admin.getByTestId("tabla-documentos").waitFor();
  ok((await admin.getByRole("button", { name: "Firmar por la empresa" }).count()) === 1, "Empresa: «Firmar por la empresa» aparece solo en el contrato cuya persona ya firmó");
  await admin.getByRole("button", { name: "Firmar por la empresa" }).click();
  await admin.getByTestId("dialogo-firma-documentos").waitFor();
  await admin.getByLabel(/he leído este documento/).check();
  await dibujarFirma(admin);
  await admin.getByRole("dialog").getByRole("button", { name: "Firmar" }).click();
  await admin.getByText(/1 documento firmado \(1 con todas las firmas\)/).waitFor();
  ok(sql("select estado from nomina.documento where id = '" + idAna + "'") === "firmado", "Empresa: con la segunda firma el contrato queda firmado");
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'nomina.documento.firma'") === "2", "Empresa: las dos firmas están selladas en la cadena de auditoría");
  ok(sql("select (select hash_firma from nomina.documento_firmante where documento_id = '" + idAna + "' and orden = 1) = (select hash_prev from nomina.documento_firmante where documento_id = '" + idAna + "' and orden = 2)") === "t", "Empresa: la firma de la empresa enlaza con la huella de la de Ana");
  const fila = admin.locator("[data-testid=tabla-documentos] tbody tr").filter({ hasText: "contrato-tipo" }).filter({ hasText: "Firmado" });
  const just = await descargaDe(admin, () => fila.getByRole("button", { name: "Justificante" }).click());
  ok(just.bytes.subarray(0, 5).toString() === "%PDF-" && just.bytes.length > 5000, `Justificante: ${just.nombre} (${just.bytes.length} bytes) es un PDF válido`);
  ok(sql("select encode(sha256, 'hex') from nomina.documento_justificante") === sha(just.bytes), "Justificante: la huella registrada es la del archivo descargado");
  await fila.getByRole("button", { name: "Verificar" }).click();
  await admin.getByText(/Verificado: archivo, 2 firmas, orden y sellos del libro coinciden/).waitFor();
  ok(true, "Verificación: archivo, firmas, orden y sellos coinciden");
  await fila.getByRole("button", { name: "Firmantes" }).click();
  await admin.getByTestId("tabla-firmantes").waitFor();
  await foto(admin, "10_firmantes_en_orden");
  await admin.getByRole("button", { name: "Cerrar", exact: true }).click();

  // =========================================================================================
  // 6. Luis rechaza su contrato
  // =========================================================================================
  const ctxLuis = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const luis = await ctxLuis.newPage();
  paginaActual = luis;
  await entrar(luis, "luis@piloto.test");
  await luis.waitForURL("**/app");
  await luis.getByRole("link", { name: "Documentos" }).click();
  await luis.getByTestId("lista-por-firmar").getByRole("button", { name: "Abrir" }).click();
  await luis.getByRole("button", { name: /Hay un error/ }).click();
  await luis.getByLabel("¿Qué no es correcto?").fill("El salario no es el que acordamos");
  await luis.getByRole("button", { name: "Rechazar el documento" }).click();
  await luis.getByText("Documento rechazado. Tu empresa verá tu motivo.").waitFor();
  ok(sql("select d.estado from nomina.documento d join core.trabajador t on t.worker_ref = d.worker_ref where d.tipo = 'contrato' and t.id = md5('kanten-e2e:t-luis')::uuid") === "rechazado", "Rechazo: el contrato de Luis queda rechazado con su motivo");
  paginaActual = admin;
  await admin.reload();
  await admin.getByTestId("tabla-documentos").waitFor();
  ok((await admin.getByText("El salario no es el que acordamos").count()) >= 1, "Rechazo: la empresa ve el motivo");
  await foto(admin, "11_documentos_estados", true);

  // =========================================================================================
  // 7. Finiquito parcial
  // =========================================================================================
  await admin.goto(`${BASE}/consola/nomina/finiquitos`);
  await admin.getByText("Todavía no hay finiquitos.").waitFor();
  await admin.getByRole("button", { name: "Nuevo finiquito" }).click();
  await admin.getByTestId("dialogo-finiquito").waitFor();
  await admin.locator("#fn-p").selectOption({ label: "Ana Ruiz (ejemplo)" });
  await admin.locator("#fn-b").fill("2026-11-10");
  await admin.getByRole("button", { name: "Calcular", exact: true }).click();
  await admin.getByTestId("tabla-conceptos").waitFor();
  const conc = await admin.getByTestId("dialogo-finiquito").innerText();
  ok(/tramo 01\/11\/2026 a 10\/11\/2026/.test(conc), "Finiquito: el tramo va del 1 de noviembre a la baja");
  ok(/Horas extra del tramo/.test(conc), "Finiquito: las horas extra del tramo (el martes 3) son un concepto a favor");
  await admin.getByRole("button", { name: "Añadir un concepto" }).click();
  await admin.getByLabel("Descripción").fill("Liquidación pendiente");
  await admin.getByLabel("Código", { exact: true }).fill("liquidacion");
  await admin.getByLabel("Importe en euros").fill("350.25");
  await admin.locator("#fn-m").fill("Fin de contrato");
  await foto(admin, "12_finiquito_calculo");
  await admin.getByRole("button", { name: "Cerrar el finiquito" }).click();
  await admin.getByText(/Finiquito cerrado y sellado \(apunte n\.º \d+\)\. Neto con importe: 350,25/).waitFor();
  ok(sql("select count(*) from nomina.finiquito where total_a_favor_eur = 350.25") === "1", "Finiquito: queda cerrado con su importe");
  ok(sql("select (ledger.verificar_auditoria(md5('kanten-e2e:tenant-a')::uuid)->>'ok')") === "true", "Libro: la cadena de auditoría sigue íntegra");
  await admin.getByTestId("tabla-finiquitos").waitFor();
  await foto(admin, "13_finiquito_cerrado", true);
  const pdf = await descargaDe(admin, () => admin.getByRole("button", { name: "PDF" }).click());
  ok(pdf.bytes.subarray(0, 5).toString() === "%PDF-" && pdf.bytes.length > 4000, `Finiquito: ${pdf.nombre} (${pdf.bytes.length} bytes) es un PDF válido`);
  await admin.locator("#fq-p").selectOption({ label: "Genérico por empleado" });
  const xls = await descargaDe(admin, () => admin.getByRole("button", { name: "Excel" }).click());
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(xls.bytes);
  const hoja = libro.worksheets[0];
  const filas = hoja.getSheetValues().slice(1).map((r) => r.slice(1));
  ok(filas.length === 2 && filas[1].includes("E-001"), `Finiquito: el Excel del perfil genérico tiene su cabecera y una fila de Ana (${JSON.stringify(filas[1]?.slice(0, 3))})`);
  await admin.getByRole("button", { name: "Verificar", exact: true }).click();
  await admin.getByText(/Verificado: la huella del finiquito, su sello y la cadena de auditoría coinciden/).waitFor();
  ok(true, "Finiquito: verificación de huella, sello y cadena");

  // =========================================================================================
  // 8. Perfiles contrastados con el fabricante
  // =========================================================================================
  await admin.goto(`${BASE}/consola/nomina/perfiles`);
  await admin.getByTestId("tabla-perfiles").waitFor();
  ok((await admin.getByTestId("verificacion-fabricante").count()) === 4, "Perfiles: los cuatro de fabricante explican qué dice (o no dice) su documentación");
  await admin.getByTestId("verificacion-fabricante").first().locator("summary").click();
  await foto(admin, "14_perfiles_verificacion");
  ok(/no publica un diseño de columnas|no se pudo leer|Sin documentación|no está publicado/i.test(await admin.getByTestId("tabla-perfiles").innerText()), "Perfiles: se dice que ninguno está verificado y por qué");

  // =========================================================================================
  // 9. Otra empresa sin el módulo
  // =========================================================================================
  const ctxB = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const otra = await ctxB.newPage();
  paginaActual = otra;
  await entrar(otra, "supervisor@otra.test");
  await otra.waitForURL("**/consola/planificacion");
  ok((await otra.getByRole("link", { name: "Documentos", exact: true }).count()) === 0 && (await otra.getByRole("link", { name: "Finiquitos", exact: true }).count()) === 0, "Otra empresa: sin los módulos no hay Documentos ni Finiquitos en el menú");
  await otra.goto(`${BASE}/consola/documentos`);
  await otra.getByTestId("modulo-no-contratado").waitFor();
  ok(true, "Otra empresa: /consola/documentos dice que el módulo no está contratado");
  const tokB = await otra.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token"));
    return k ? JSON.parse(localStorage.getItem(k)).access_token : null;
  });
  const lectura = await fetch("http://127.0.0.1:54800/rest/v1/documentos?select=id", { headers: { authorization: `Bearer ${tokB}`, "accept-profile": "api" } });
  ok(lectura.status === 200 && (await lectura.json()).length === 0, "Otra empresa: no lee ningún documento de la primera");
  const pub = await fetch("http://127.0.0.1:54800/rest/v1/rpc/documento_obtener", { method: "POST", headers: { authorization: `Bearer ${tokB}`, "content-type": "application/json" }, body: JSON.stringify({ p_id: idAna }) });
  ok(pub.status >= 400, `Otra empresa: la API rechaza abrir un documento de la primera (HTTP ${pub.status})`);
} catch (e) {
  fallos++;
  console.log("FALLA excepción:", e.message);
  if (paginaActual) await foto(paginaActual, "zz_fallo").catch(() => {});
}
await navegador.close();
console.log(fallos === 0 ? "\nTodo el recorrido ha pasado." : `\n${fallos} comprobación(es) con fallo.`);
writeFileSync(join(SALIDA, "resultado.txt"), fallos === 0 ? "PASA" : `FALLA ${fallos}`);
process.exit(fallos === 0 ? 0 : 1);
