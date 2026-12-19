#!/usr/bin/env node
// Recorrido de navegador de la importación de la PLATAFORMA: la persona que administra OpskrOn (con segundo
// factor) sube el archivo de 28 columnas y reparte las filas entre varias empresas y sedes, por grupos
// según una columna. Comprueba contra la base que cada empresa recibe solo lo suyo, que la importación de
// cada empresa queda en su propia auditoría con origen «plataforma», que lo repetido no se duplica y que un
// administrador de empresa no entra en esta zona. Todo sintético. Se ejecuta tras reiniciar.sh.
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { BASE, chromium, contextoEscritorio, entrar, foto, id, ok, sql, terminar } from "./comun.mjs";

const CSV = new URL("../../../src/altas/ejemplos/contactos-ficticios.csv", import.meta.url).pathname;
const A = id("tenant-a"), B = id("tenant-b");
const SEDE = { centro: id("sede-centro"), norte: id("sede-norte"), b: id("sede-b"), b2: id("sede-b2") };
const T = { registro: "Formulario de registro;Curso de ejemplo;contacts.csv", curso: "Curso de ejemplo;contacts.csv", donacion: "Formulario de donación;contacts.csv", miembros: "Miembros de ejemplo;contacts.csv" };
// Reparto elegido: registro → A/Centro, curso → B/«Sede de la otra empresa», donación → B/«Sede B Sur», miembros → no se importa.
const DESTINO = { [T.registro]: { e: A, s: SEDE.centro }, [T.curso]: { e: B, s: SEDE.b }, [T.donacion]: { e: B, s: SEDE.b2 } };

// Oráculo independiente: las mismas reglas escritas aparte, sobre el mismo archivo.
const filas = Papa.parse(readFileSync(CSV, "utf8").replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true }).data;
const vistos = { [A]: new Set(), [B]: new Set() };
const esp = { [A]: { creadas: 0, duplicadas: 0, rechazadas: 0 }, [B]: { creadas: 0, duplicadas: 0, rechazadas: 0 } };
const porSede = { [SEDE.centro]: 0, [SEDE.b]: 0, [SEDE.b2]: 0 };
let omitidas = 0;
for (const f of filas) {
  const d = DESTINO[f["Etiquetas"]];
  if (!d) { omitidas++; continue; }
  const correo = f["Email 1"].trim().toLowerCase();
  if ((f.Nombre + f.Apellido).trim() === "" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { esp[d.e].rechazadas++; continue; }
  if (vistos[d.e].has(correo)) { esp[d.e].duplicadas++; continue; }
  vistos[d.e].add(correo);
  esp[d.e].creadas++;
  porSede[d.s]++;
}

const nSede = (sede) => Number(sql(`select count(*) from core.trabajador where sede_id = '${sede}'`));
const antes = Object.fromEntries(Object.values(SEDE).map((x) => [x, nSede(x)]));

const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  // ==== El administrador de una empresa no entra en la zona de plataforma ================================
  const ctxA = await contextoEscritorio(nav);
  const pa = await ctxA.newPage();
  await entrar(pa, "admin@piloto.test", { mfa: true });
  await pa.waitForURL("**/consola/**");
  await pa.goto(`${BASE}/plataforma/importar`);
  await pa.waitForURL("**/consola/**", { timeout: 15000 });
  ok(true, "un administrador de empresa que abre /plataforma vuelve a su consola");
  await ctxA.close();

  // ==== La plataforma entra con segundo factor y llega a su zona ====================================
  const ctx = await contextoEscritorio(nav);
  const page = await ctx.newPage();
  await entrar(page, "plataforma@piloto.test", { mfa: true });
  await page.waitForURL("**/plataforma/empresas", { timeout: 20000 });
  ok(true, "la superadministradora entra con su segundo factor y llega a la lista de empresas de la plataforma");
  await page.goto(`${BASE}/consola/personas`);
  await page.waitForURL("**/plataforma/empresas", { timeout: 15000 });
  ok(true, "y no puede abrir la consola de ninguna empresa: vuelve a su zona");
  await page.goto(`${BASE}/plataforma/importar`);
  await page.getByTestId("archivo-altas").setInputFiles(CSV);
  await page.getByTestId("tabla-mapeo").waitFor();
  ok((await page.getByLabel("Sede por defecto").count()) === 0, "en la plataforma no hay «sede por defecto»: el destino lo decide el reparto");
  await foto(page, "P01_plataforma_columnas", true);
  await page.getByTestId("a-reparto").click();
  await page.getByTestId("paso-reparto").waitFor();

  // Primero se prueban otras maneras de repartir (solo mirando el recuento), luego se hace la elegida.
  await page.getByTestId("modo-equitativo").check();
  await page.getByLabel("Destino 1", { exact: true }).selectOption({ label: "Sede Centro" });
  await page.getByRole("button", { name: "Añadir destino" }).click();
  await page.getByLabel("Destino 2", { exact: true }).selectOption({ label: "Sede B Sur" });
  ok((await page.locator('[data-destino$="' + SEDE.centro + '"]').innerText()) === "80" && (await page.locator('[data-destino$="' + SEDE.b2 + '"]').innerText()) === "80", "a partes iguales, 160 filas se reparten 80 y 80 entre dos destinos");
  await page.getByTestId("modo-rangos").check();
  await page.getByLabel("Tramo 1: desde").fill("2");
  await page.getByLabel("Tramo 1: hasta").fill("11");
  await page.getByLabel("Destino del tramo 1").selectOption({ label: "Sede Norte" });
  ok((await page.getByTestId("n-sin-destino").innerText()) === "150", "por tramos, las filas 2 a 11 (10 filas) van a su destino y las otras 150 quedan sin destino");
  await page.getByLabel("Tramo 1: hasta").fill("999");
  ok((await page.getByText("pasa de la última fila").count()) === 1 && await page.getByTestId("a-revision-reparto").isDisabled(), "un tramo que pasa de la última fila se avisa y no deja seguir");

  await page.getByTestId("modo-columna").check();
  await page.locator("#col-reparto").selectOption({ label: "Etiquetas" });
  await page.getByTestId("tabla-valores").waitFor();
  const celdas = await page.locator("[data-testid=tabla-valores] tbody tr").evaluateAll((trs) => trs.map((t) => [t.cells[0].innerText, t.cells[1].innerText]));
  ok(celdas.length === 4 && celdas.every(([v, n]) => Number(n) === filas.filter((f) => f["Etiquetas"] === v).length), "la columna Etiquetas ofrece sus 4 valores con el número de filas de cada uno");
  const elegir = (tag, etiqueta) => page.locator(`select[aria-label="Destino de «${tag}»"]`).selectOption({ label: etiqueta });
  await elegir(T.registro, "Sede Centro");
  await elegir(T.curso, "Sede de la otra empresa");
  await elegir(T.donacion, "Sede B Sur");
  ok((await page.getByTestId("n-sin-destino").innerText()) === String(omitidas), `las ${omitidas} filas del cuarto grupo quedan sin destino: no se importan`);
  await foto(page, "P02_plataforma_reparto_por_columna", true);
  await page.getByTestId("a-revision-reparto").click();
  await page.getByTestId("tabla-previa").waitFor();
  const validasEsp = esp[A].creadas + esp[B].creadas;
  ok((await page.getByTestId("n-validas").innerText()) === String(validasEsp), `la revisión cuenta ${validasEsp} válidas entre las dos empresas (oráculo independiente)`);
  ok((await page.getByTestId("n-duplicadas").innerText()) === String(esp[A].duplicadas + esp[B].duplicadas), "y sus duplicadas dentro de cada empresa");
  ok((await page.getByTestId("n-omitidas").innerText()) === String(omitidas), "y las que no tienen destino");
  await foto(page, "P03_plataforma_revision", true);
  await page.getByTestId("confirmar-importacion").click();
  await page.getByTestId("tabla-por-empresa").waitFor();
  await foto(page, "P04_plataforma_resultado", true);
  ok((await page.getByTestId("r-creadas").innerText()) === String(validasEsp), "se crean las fichas de las dos empresas");

  // ==== Contra la base ======================================================================================
  const nuevas = (sede) => nSede(sede) - antes[sede];
  ok(nuevas(SEDE.centro) === porSede[SEDE.centro], `la empresa A recibe ${porSede[SEDE.centro]} personas nuevas en Sede Centro`);
  ok(nuevas(SEDE.b) === porSede[SEDE.b] && nuevas(SEDE.b2) === porSede[SEDE.b2], `la empresa B recibe ${porSede[SEDE.b]} y ${porSede[SEDE.b2]} en cada una de sus dos sedes`);
  ok(nuevas(SEDE.norte) === 0, "y Sede Norte de A no recibe nada: nadie se repartió ahí");
  const huellasCruzadas = sql(`select count(*) from altas.huella h where h.tenant_id = '${A}' and h.trabajador_id in (select id from core.trabajador where tenant_id = '${B}')`);
  ok(huellasCruzadas === "0", "ninguna huella de A apunta a una persona de B");
  const origen = (t) => sql(`select despues::jsonb ->> 'origen' from ledger.auditoria_admin where tenant_id = '${t}' and accion = 'altas.importar'`);
  ok(origen(A) === "plataforma" && origen(B) === "plataforma", "cada empresa tiene su anotación de auditoría con origen «plataforma»");
  ok(Number(sql(`select count(*) from altas.importacion where tenant_id = '${A}'`)) === 1 && Number(sql(`select count(*) from altas.importacion where tenant_id = '${B}'`)) === 1, "y su propio registro de importación");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = '${A}' and accion = 'altas.importar' and actor = '${id("u-plataforma")}'`) === "0", "la auditoría de la empresa guarda un seudónimo de quien importó, no su cuenta");

  // ==== Repetir lo mismo no duplica nada =========================================================================
  await page.goto(`${BASE}/plataforma/importar`);
  await page.getByTestId("archivo-altas").setInputFiles(CSV);
  await page.getByTestId("tabla-mapeo").waitFor();
  await page.getByTestId("a-reparto").click();
  await page.getByTestId("modo-columna").check();
  await page.locator("#col-reparto").selectOption({ label: "Etiquetas" });
  await elegir(T.registro, "Sede Centro");
  await elegir(T.curso, "Sede de la otra empresa");
  await elegir(T.donacion, "Sede B Sur");
  await page.getByTestId("a-revision-reparto").click();
  await page.getByTestId("tabla-previa").waitFor();
  ok((await page.getByTestId("n-validas").innerText()) === "0", "al repetir el mismo archivo con el mismo reparto, todo lo válido ya existe y no queda nada que importar");
  await foto(page, "P05_plataforma_repetir", true);
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  console.error(e);
} finally {
  await nav.close();
}
terminar();
