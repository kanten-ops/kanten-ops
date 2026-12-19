#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) de pausas e incidencias del día, contra la app de Next
// (3910), el servidor simulado (54910) y la base pau_ops del PostgreSQL propio (55220) que levanta scripts/e2e-pausas/entorno.sh.
// Datos sintéticos. Una línea PASA o FALLA por comprobación y capturas a deviceScaleFactor 2 en el directorio de salida.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3910";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/pausas";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", process.env.E2E_PG_PORT ?? "55220", "-U", "postgres", "-d", process.env.E2E_DB ?? "pau_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
const ok = (cond, texto) => { if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); };
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const POS = { latitude: 40.416775, longitude: -3.70379, accuracy: 8 };
const LEJOS = { latitude: 37.3839, longitude: -5.958, accuracy: 8 };

async function entrar(page, correo, mfa = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
  await page.waitForURL(/\/(consola|app)/, { timeout: 30000 });
}

const navegador = await chromium.launch();
try {
  // =========================== 1. Ana en el móvil (390 px) ===========================
  const ctxM = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: POS, permissions: ["geolocation"] });
  const m = await ctxM.newPage();
  m.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(m, "ana@piloto.test");
  await m.waitForURL("**/app");
  await m.getByTestId("saludo").waitFor();
  await m.getByRole("link", { name: "Fichaje" }).click();
  await m.getByTestId("estado-ubicacion").getByText("Estás en la zona de la sede.").waitFor();
  ok((await m.getByTestId("control-pausa").count()) === 1, "Fichaje: la tarjeta de pausa aparece con el módulo contratado");
  ok((await m.getByTestId("boton-pausar").count()) === 0, "Fichaje: fuera de la jornada no se ofrece Pausar");
  await foto(m, "01_movil_fuera_de_jornada", true);

  await m.getByTestId("boton-fichar").click();
  await m.getByTestId("recibo-ultimo").waitFor();
  await m.getByRole("button", { name: "Fichar salida" }).waitFor();
  await m.getByTestId("boton-pausar").waitFor();
  ok(true, "Fichaje: tras la entrada aparece Pausar junto a «Fichar salida»");
  await foto(m, "02_movil_dentro_con_boton_pausar", true);

  await m.getByTestId("boton-pausar").click();
  await m.getByTestId("elegir-motivo").waitFor();
  const motivos = await m.locator('[data-testid^="motivo-"]').count();
  ok(motivos === 3, `Pausa: ofrece los tres motivos permitidos de la plataforma, no «otro» (${motivos})`);
  await foto(m, "03_movil_elegir_motivo", true);
  await m.getByTestId("motivo-descanso").check();
  await m.getByTestId("confirmar-pausa").click();
  await m.getByTestId("estado-pausa").waitFor();
  ok((await m.getByTestId("estado-pausa").innerText()).includes("Descanso"), "Pausa: el estado dice «En pausa» con su motivo");
  ok((await m.getByTestId("boton-reanudar").count()) === 1 && (await m.getByTestId("boton-pausar").count()) === 0, "Pausa: en pausa solo queda Reanudar");
  await m.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30000 });
  ok(sql("select count(*) from ledger.evento where event_type = 'pausa_inicio'") === "1", "Pausa: el evento pausa_inicio llega al libro");
  ok(sql("select motivo from pausas.pausa") === "descanso", "Pausa: el motivo queda en pausas.pausa, fuera del libro");
  ok(sql("select count(*) from ledger.evento where contenido::text like '%descanso%'") === "0", "Pausa: el motivo no entra en el contenido firmado del libro");
  await foto(m, "04_movil_en_pausa", true);

  await m.getByRole("link", { name: "Inicio" }).click();
  await m.getByTestId("estado-en-pausa").waitFor();
  ok(true, "Inicio: muestra «Estás en pausa»");
  await foto(m, "05_movil_inicio_en_pausa", true);
  await m.getByRole("link", { name: "Fichaje" }).click();

  // Un descanso de más de un minuto: el ajuste de la empresa lo limita a 1 minuto en la parte 3, así que aquí se espera.
  await esperar(1000);
  // El máximo se cambia desde la consola; mientras tanto la pausa sigue abierta.
  // =========================== 2. Consola (escritorio) ===========================
  const ctxC = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true });
  const c = await ctxC.newPage();
  c.on("pageerror", (e) => console.log("  [error de página consola]", e.message));
  await entrar(c, "admin@piloto.test", true);
  await c.goto(`${BASE}/consola/pausas/ajustes`);
  await c.getByTestId("consola-ajustes-pausas").waitFor();
  await c.getByTestId("tabla-motivos").waitFor();
  ok((await c.getByTestId("avisos-convenio-ajustes").locator("li").count()) >= 1, "Ajustes: se leen los avisos de convenio orientativos");
  await foto(c, "10_consola_ajustes", true);
  await c.getByLabel("Descanso máximo").fill("1");
  await c.getByTestId("publicar-ajustes").click();
  await c.getByText(/Versión \d+ publicada/).waitFor({ timeout: 20000 });
  ok(sql("select count(*) from pausas.config_version where nivel = 'tenant'") === "1", "Ajustes: se crea una versión de empresa nueva (el estándar de la plataforma no se toca)");
  ok(sql("select count(*) from pausas.config_version where nivel = 'plataforma'") === "1", "Ajustes: el estándar de la plataforma sigue en su única versión");
  await c.getByTestId("versiones-ajustes").locator("li").first().waitFor();
  await foto(c, "11_consola_ajustes_publicado", true);

  // Reanuda con descanso (con el máximo anterior de la plataforma, 20 min, la pausa no estaba excedida): se hace otra pausa con el máximo de 1 min.
  await m.getByTestId("boton-reanudar").click();
  await m.getByTestId("boton-pausar").waitFor({ timeout: 30000 });
  ok(true, "Reanudar: un toque y vuelve «Pausar»");
  await m.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30000 });
  ok(sql("select count(*) from ledger.evento where event_type = 'pausa_fin'") === "1", "Reanudar: el evento pausa_fin llega al libro");
  await foto(m, "06_movil_reanudado", true);

  // Pausa sin red: queda guardada en el móvil y el estado sigue claro.
  await ctxM.setOffline(true);
  await m.getByTestId("aviso-sin-red").waitFor();
  await m.getByTestId("boton-pausar").click();
  await m.getByTestId("motivo-descanso").check();
  await m.getByTestId("confirmar-pausa").click();
  await m.getByTestId("estado-pausa").waitFor();
  ok(/pendiente de envío/.test(await m.getByTestId("recibo-texto").innerText()), "Sin red: la pausa queda «pendiente de envío» en la cola cifrada");
  ok(sql("select count(*) from ledger.evento where event_type = 'pausa_inicio'") === "1", "Sin red: el segundo pausa_inicio todavía no está en el libro");
  await foto(m, "07_movil_pausa_sin_red", true);
  await ctxM.setOffline(false);
  await m.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 40000 });
  ok(sql("select count(*) from ledger.evento where event_type = 'pausa_inicio'") === "2", "Sin red: al volver la red la pausa llega al libro");
  ok(sql("select count(*) from pausas.pausa where max_min = 1") === "1", "Sin red: la pausa se midió con el máximo vigente en su instante (1 min)");
  await esperar(135000); // el reloj de la app avanza cada 30 s y la alerta salta al pasar de 1 min completo
  await foto(m, "08_movil_pausa_excedida", true);
  ok((await m.getByTestId("progreso-pausa").innerText()).includes("pasado"), "Pausa: la app avisa de que se pasó del máximo");
  await m.getByTestId("boton-reanudar").click();
  await m.getByTestId("boton-pausar").waitFor({ timeout: 30000 });
  await m.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30000 });

  // Salida desde lejos: «fuera de zona».
  await ctxM.setGeolocation(LEJOS);
  await m.reload();
  await m.getByTestId("estado-ubicacion").waitFor();
  await m.getByRole("button", { name: "Fichar salida" }).click();
  await m.getByTestId("recibo-ultimo").getByText(/Salida registrada/).waitFor({ timeout: 30000 });
  ok(sql("select count(*) from ledger.evento where event_type = 'salida'") === "1", "Salida: llega al libro");
  await foto(m, "09_movil_salida", true);

  // =========================== 3. Panel de incidencias ===========================
  await c.goto(`${BASE}/consola/incidencias`);
  await c.getByTestId("consola-incidencias-dia").waitFor();
  await c.getByTestId("incidencia-dia").first().waitFor({ timeout: 30000 });
  const tipos = (await c.getByTestId("incidencia-dia").evaluateAll((l) => l.map((x) => x.getAttribute("data-tipo")))).sort();
  console.log("  tipos detectados:", tipos.join(", "));
  ok(tipos.includes("sin_entrada"), "Panel: «no fichó la entrada a tiempo» (Luis y Elena)");
  ok(tipos.includes("pausa_excedida"), "Panel: «pausa excedida» de Ana");
  ok(tipos.includes("fuera_de_zona"), "Panel: «fuera de zona» de la salida lejana");
  ok((await c.getByTestId("grupo-sede").count()) >= 2, "Panel: agrupa por sede (Centro y Norte)");
  await foto(c, "12_consola_incidencias", true);
  ok(Number(sql("select count(*) from pausas.aviso where nivel = 'trabajador'")) >= 1, "Avisos: se avisó primero a la persona");
  ok(sql("select count(*) from pausas.aviso where nivel = 'responsable'") === "0", "Avisos: al responsable todavía no (faltan los minutos configurados)");
  ok(Number(sql("select count(*) from avisos.cola")) >= 1, "Avisos: el correo solo se encola en avisos.cola");
  ok(sql("select count(*) from avisos.cola where estado <> 'en_cola'") === "0", "Avisos: nada se envió de verdad");

  const antes = sql("select count(*) from ledger.evento");
  await c.locator('[data-testid="incidencia-dia"][data-tipo="sin_entrada"]').first().getByTestId("abrir-incidencia").click();
  await c.getByTestId("comentario-gestion").fill("Avisó por teléfono: llegó con retraso por una avería del transporte.");
  await foto(c, "13_consola_justificar");
  await c.getByTestId("justificar").click();
  await c.locator('[data-testid="incidencia-dia"][data-estado="justificada"]').first().waitFor({ state: "attached", timeout: 20000 }).catch(() => null);
  ok(sql("select count(*) from pausas.incidencia_estado where estado = 'justificada'") === "1", "Justificar: se crea un movimiento aparte con el comentario");
  ok(sql("select count(*) from ledger.evento") === antes, "Justificar: el libro de fichajes no cambia");
  await c.getByLabel("Estado").selectOption("");
  await foto(c, "14_consola_incidencias_justificada", true);

  // Informe y Excel.
  await c.goto(`${BASE}/consola/pausas`);
  await c.getByTestId("tabla-pausas").waitFor({ timeout: 30000 });
  ok((await c.getByTestId("fila-persona").count()) >= 1, "Informe: aparece Ana con sus horas netas");
  await c.getByTestId("fila-persona").first().getByRole("button").click();
  await c.getByTestId("detalle-persona").waitFor();
  await foto(c, "15_consola_informe", true);
  const [descarga] = await Promise.all([c.waitForEvent("download"), c.getByTestId("descargar-xlsx").click()]);
  const ruta = join(SALIDA, "informe-pausas.xlsx");
  await descarga.saveAs(ruta);
  const cab = execFileSync("python3", ["-c", `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(' '.join(sorted(z.namelist())))`, ruta], { encoding: "utf8" });
  ok(/xl\/worksheets\/sheet4\.xml/.test(cab) && /sharedStrings|workbook/.test(cab), "Informe: la descarga es un libro de Excel con cuatro hojas");

  // Aislamiento: la otra empresa no ve nada.
  const ctxB = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await b.goto(`${BASE}/consola/incidencias`);
  await b.getByTestId("consola-incidencias-dia").waitFor();
  await esperar(2500);
  ok((await b.getByTestId("incidencia-dia").count()) === 0, "Aislamiento: la otra empresa no ve incidencias de la empresa A");
  await foto(b, "16_consola_otra_empresa", true);
  await ctxB.close();

  // Solo lectura para el dispatcher.
  const ctxD = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const d = await ctxD.newPage();
  await entrar(d, "dispatcher@piloto.test");
  await d.goto(`${BASE}/consola/incidencias`);
  await d.getByTestId("incidencia-dia").first().waitFor({ timeout: 30000 });
  ok((await d.getByTestId("resolver-lote").count()) === 0, "Dispatcher: ve las incidencias y no puede resolverlas en lote");
  await d.getByTestId("abrir-incidencia").first().click();
  ok((await d.getByTestId("justificar").count()) === 0, "Dispatcher: el diálogo no ofrece justificar ni resolver");
  await ctxD.close();
  await ctxC.close();
  await ctxM.close();
} catch (e) {
  fallos++;
  console.log("FALLA excepción:", e.message.split("\n")[0]);
} finally {
  await navegador.close();
}
console.log(fallos === 0 ? "\nTodo bien." : `\n${fallos} comprobaciones fallan.`);
process.exit(fallos === 0 ? 0 : 1);
