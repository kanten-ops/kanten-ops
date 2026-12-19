#!/usr/bin/env node
// Recorrido en navegador real del panel en vivo y de la galería (bloque ui). Entorno: scripts/e2e-ui/entorno.sh. Datos sintéticos.
// Una línea PASA o FALLA por comprobación; capturas a deviceScaleFactor 2 en E2E_CAPTURAS (por defecto docs/estado/capturas-ui).
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:57213";
const SALIDA = process.env.E2E_CAPTURAS ?? "docs/estado/capturas-ui";
const CLAVE = "Prueba-2026!";
mkdirSync(SALIDA, { recursive: true });
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
const foto = (p, n, completa = true) => p.screenshot({ path: join(SALIDA, `${n}.png`), fullPage: completa, animations: "disabled" });
const POS = { latitude: 40.416775, longitude: -3.70379, accuracy: 8 };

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
  await page.waitForURL(/\/(consola|app)/, { timeout: 60000 });
}
const ctx = (nav, vista, extra = {}) => nav.newContext({ viewport: vista, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce", ...extra });
const tema = async (p, t) => { await p.evaluate((x) => { document.documentElement.classList.toggle("dark", x === "oscuro"); }, t); await p.waitForTimeout(300); };

const nav = await chromium.launch();
try {
  // 1. Ana ficha la entrada: habrá una persona presente.
  const cm = await ctx(nav, { width: 390, height: 844 }, { isMobile: true, hasTouch: true, geolocation: POS, permissions: ["geolocation"] });
  const m = await cm.newPage();
  m.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(m, "ana@piloto.test");
  await m.goto(`${BASE}/app/fichaje`);
  await m.getByTestId("estado-ubicacion").getByText("Estás en la zona de la sede.").waitFor();
  await m.getByTestId("boton-fichar").click();
  await m.getByTestId("recibo-ultimo").waitFor();
  await m.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30000 });
  ok(true, "Ana ficha su entrada (hay una persona presente)");

  // 2. Operario: Mi panel en el móvil.
  await m.goto(`${BASE}/app/panel`);
  await m.getByTestId("panel").waitFor();
  await m.getByTestId("widget-mi_jornada").getByText("Jornada abierta").waitFor({ timeout: 30000 });
  ok(true, "Operario: «Mi jornada» dice que la jornada está abierta");
  ok((await m.getByTestId("widget-presentes").count()) === 0 && (await m.getByTestId("widget-mapa_sedes").count()) === 0, "Operario: no ve los widgets de gestión");
  ok((await m.getByTestId("widget-horas").count()) === 1, "Operario: ve sus horas");
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Operario 390 px: sin desbordamiento horizontal");
  await foto(m, "panel_operario_movil_claro");
  await tema(m, "oscuro");
  await foto(m, "panel_operario_movil_oscuro");
  await cm.close();

  // 3. Administración, escritorio.
  const ca = await ctx(nav, { width: 1360, height: 900 });
  const a = await ca.newPage();
  a.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(a, "admin@piloto.test", true);
  await a.goto(`${BASE}/consola/panel`);
  await a.getByTestId("panel").waitFor();
  await a.getByTestId("widget-presentes").getByTestId("cifra").waitFor({ timeout: 30000 });
  ok((await a.getByTestId("widget-presentes").getByTestId("cifra").innerText()) === "1", "Admin: presentes ahora = 1");
  ok((await a.getByTestId("widget-fichajes_hoy").getByTestId("cifra").innerText()) === "1", "Admin: fichajes de hoy = 1");
  ok((await a.getByTestId("widget-horas").getAttribute("data-estado")) === "activo", "Admin: el widget de horas está activo");
  await a.getByTestId("grafico-horas").waitFor();
  ok((await a.locator('[data-testid="grafico-horas"] .recharts-bar-rectangle').count()) > 0 || (await a.locator('[data-testid="grafico-horas"] svg').count()) > 0, "Admin: el gráfico de horas se dibuja");
  ok((await a.getByTestId("widget-pausas_cumplimiento").getAttribute("data-estado")) === "activo", "Admin: pausas contratado, widget activo");
  ok((await a.getByTestId("widget-rondas_curso").getAttribute("data-estado")) === "sin_modulo", "Admin: rondas no contratado, widget en vista previa");
  ok((await a.getByTestId("widget-rondas_curso").getByText("Ejemplo").count()) >= 1, "La vista previa lleva la marca «Ejemplo»");
  ok((await a.getByTestId("widget-rondas_curso-vista-previa").getAttribute("inert")) !== null, "La vista previa es inerte (no se pulsa ni se lee como dato)");
  ok((await a.getByTestId("activar-rondas_curso").getAttribute("href")) === "/facturacion", "Activar lleva a Facturación (patrón de ModuloNoContratado)");
  ok((await a.getByTestId("widget-mapa_sedes").getAttribute("data-estado")) === "activo", "Admin: mapa de sedes activo");
  await a.getByTestId("mapa-sedes").waitFor();
  ok((await a.getByTestId("lista-sedes").innerText()).includes("Sede Centro: 1 presentes"), "Mapa: la lista de sedes cuenta la presencia por sede");
  ok(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Admin 1360 px: sin desbordamiento horizontal");
  await a.waitForTimeout(800);
  await foto(a, "panel_admin_escritorio_claro");

  // Filtro por sede: Sede Norte no tiene presentes.
  await a.getByTestId("filtro-sede").click();
  await a.getByRole("option", { name: "Sede Norte" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-presentes"] [data-testid="cifra"]')?.textContent === "0", null, { timeout: 30000 });
  ok(true, "Filtro por sede: Sede Norte no tiene presentes");
  await a.getByTestId("filtro-sede").click();
  await a.getByRole("option", { name: "Todas las sedes" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-presentes"] [data-testid="cifra"]')?.textContent === "1", null, { timeout: 30000 });
  // Periodo: 30 días cambia el texto de la ventana de pausas sin romper nada.
  await a.getByTestId("filtro-periodo").getByRole("radio", { name: "30 días" }).click();
  await a.waitForTimeout(1500);
  ok((await a.getByTestId("widget-pausas_cumplimiento").getAttribute("data-estado")) === "activo", "Filtro de periodo a 30 días: el panel sigue entero");
  // Pestañas 7/30 de horas.
  await a.getByTestId("widget-horas").getByRole("tab", { name: "30 días" }).click();
  ok((await a.getByTestId("widget-horas").getByTestId("horas-totales").innerText()).includes("planificadas"), "Horas: pestaña de 30 días");

  // Plantilla: Vigilancia pone rondas primero y oculta lo que no trae; la elección se guarda en la empresa.
  await a.getByTestId("selector-plantilla").click();
  await a.getByRole("option", { name: "Plantilla: Servicios profesionales" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-mapa_sedes"]')?.getAttribute("data-estado") === "oculto", null, { timeout: 15000 });
  ok(true, "Plantilla de servicios profesionales: el mapa pasa a vista previa desactivada");
  await a.reload();
  await a.getByTestId("panel").waitFor();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-mapa_sedes"]')?.getAttribute("data-estado") === "oculto", null, { timeout: 30000 });
  ok(true, "La plantilla elegida se conserva al recargar (guardada en la empresa)");
  await foto(a, "panel_admin_plantilla_servicios_claro");
  await a.getByTestId("activar-mapa_sedes").click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-mapa_sedes"]')?.getAttribute("data-estado") === "activo", null, { timeout: 15000 });
  ok(true, "Activar un widget oculto lo vuelve a poner en marcha");
  await a.getByTestId("selector-plantilla").click();
  await a.getByRole("option", { name: "Plantilla: Vigilancia" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-rondas_curso"]')?.getAttribute("data-estado") === "sin_modulo", null, { timeout: 15000 });
  await a.getByTestId("selector-plantilla").click();
  await a.getByRole("option", { name: "Plantilla: General" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="widget-mapa_sedes"]')?.getAttribute("data-estado") === "activo", null, { timeout: 15000 });

  // Tema oscuro con el botón del panel.
  await a.getByTestId("alternar-tema").click();
  await a.waitForTimeout(500);
  ok(await a.evaluate(() => document.documentElement.classList.contains("dark")), "El botón del panel activa el tema oscuro");
  await foto(a, "panel_admin_escritorio_oscuro");
  await a.reload();
  await a.getByTestId("panel").waitFor();
  ok(await a.evaluate(() => document.documentElement.classList.contains("dark")), "El tema oscuro se recuerda al recargar");
  await a.getByTestId("alternar-tema").click();

  // 4. Móvil de administración.
  const cmo = await ctx(nav, { width: 390, height: 844 }, { isMobile: true, hasTouch: true });
  const am = await cmo.newPage();
  await entrar(am, "admin@piloto.test", true);
  await am.goto(`${BASE}/consola/panel`);
  await am.getByTestId("widget-presentes").getByTestId("cifra").waitFor({ timeout: 30000 });
  ok(await am.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Admin 390 px: sin desbordamiento horizontal");
  await am.waitForTimeout(800);
  await foto(am, "panel_admin_movil_claro");
  await tema(am, "oscuro");
  await foto(am, "panel_admin_movil_oscuro");
  await cmo.close();

  // 5. Supervisor de la sede Centro: sin «Estado de terminales» fuera de su rol? (el supervisor sí lo ve) y sin elegir plantilla.
  const cs = await ctx(nav, { width: 1360, height: 900 });
  const s = await cs.newPage();
  await entrar(s, "supervisor@piloto.test");
  await s.goto(`${BASE}/consola/panel`);
  await s.getByTestId("widget-presentes").getByTestId("cifra").waitFor({ timeout: 30000 });
  ok((await s.getByTestId("selector-plantilla").count()) === 0, "Supervisor: no elige plantilla");
  ok((await s.getByTestId("activar-mapa_sedes").count()) === 0, "Supervisor: no puede activar widgets");
  ok((await s.getByTestId("widget-mi_jornada").count()) === 0, "Supervisor: no ve widgets del operario");
  await foto(s, "panel_supervisor_escritorio_claro");
  await cs.close();

  // 6. Otra empresa: ni la plantilla ni los datos de A.
  const cb = await ctx(nav, { width: 1360, height: 900 });
  const b = await cb.newPage();
  await b.goto(`${BASE}/acceso`);
  await b.getByLabel("Correo electrónico").fill("supervisor@otra.test");
  await b.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await b.getByRole("button", { name: "Entrar", exact: true }).click();
  await b.waitForURL(/\/consola/, { timeout: 60000 });
  await b.goto(`${BASE}/consola/panel`);
  await b.getByTestId("widget-presentes").getByTestId("cifra").waitFor({ timeout: 30000 });
  ok((await b.getByTestId("widget-presentes").getByTestId("cifra").innerText()) === "0", "Aislamiento: la otra empresa no ve a la persona presente de A");
  ok((await b.getByTestId("plantilla-actual").innerText()) === "General", "Aislamiento: la otra empresa no hereda la plantilla de A");
  await cb.close();
  await ca.close();
} finally {
  await nav.close();
}
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : "\nTodo en verde");
process.exit(fallos ? 1 : 0);
