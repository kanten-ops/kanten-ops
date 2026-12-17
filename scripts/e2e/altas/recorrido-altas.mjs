#!/usr/bin/env node
// Recorrido de navegador (Chromium) de la PARTE A del bloque ALTAS contra la app de Next (puerto 3300),
// el servidor simulado (54510, con la función de borde alta-invitacion con la misma lógica que se
// despliega) y la base alta_e2e. Hace lo que hará una empresa:
//   1. la administradora importa un CSV de contactos FICTICIO de 28 columnas: ve la propuesta de
//      columnas, la vista previa con duplicados y rechazos, descarga el informe de rechazadas e importa;
//   2. repite con el Excel equivalente y todo sale duplicado (nada se crea dos veces);
//   3. genera invitaciones en lote, ve la hoja con QR y códigos, y una persona crea su cuenta con su
//      código desde un móvil; el código no se puede reutilizar y el origen que falla se bloquea;
//   4. genera un código de recuperación y la persona cambia su contraseña y entra con la nueva;
//   5. una cuenta con dos roles cambia de rol desde su cuenta.
// Todo sintético. Capturas a deviceScaleFactor 2 en SALIDA.
import { readFileSync } from "node:fs";
import { BASE, API, CLAVE, chromium, contextoEscritorio, contextoMovil, entrar, foto, id, ok, sql, terminar } from "./comun.mjs";
import Papa from "papaparse";

const CSV = new URL("../../../src/altas/ejemplos/contactos-ficticios.csv", import.meta.url).pathname;
const XLSX = CSV.replace(/\.csv$/, ".xlsx");
const A = id("tenant-a");
const nTrab = () => Number(sql(`select count(*) from core.trabajador where tenant_id = '${A}'`));

// Oráculo independiente del importador: las mismas reglas escritas aparte, sobre el mismo archivo.
const filas = Papa.parse(readFileSync(CSV, "utf8").replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true }).data;
const vistos = new Set();
let esperadas = 0, duplicadasEsp = 0, rechazadasEsp = 0;
for (const f of filas) {
  const correo = f["Email 1"].trim().toLowerCase();
  const tieneNombre = (f.Nombre + f.Apellido).trim() !== "";
  if (!tieneNombre || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { rechazadasEsp++; continue; }
  if (vistos.has(correo)) { duplicadasEsp++; continue; }
  vistos.add(correo);
  esperadas++;
}

const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  // ==== 1. Importación del CSV =========================================================================
  const ctx = await contextoEscritorio(nav);
  const page = await ctx.newPage();
  await entrar(page, "admin@piloto.test", { mfa: true });
  await page.waitForURL("**/consola/**");
  await page.goto(`${BASE}/consola/altas`);
  await page.getByTestId("ir-importar").waitFor();
  await foto(page, "A01_altas_resumen");
  const antes = nTrab();
  await page.goto(`${BASE}/consola/altas/importar`);
  await page.getByTestId("archivo-altas").setInputFiles(CSV);
  await page.getByTestId("tabla-mapeo").waitFor();
  const mapeoPropuesto = await page.locator("[data-testid=tabla-mapeo] select").evaluateAll((ss) => ss.map((s) => s.value));
  ok(mapeoPropuesto.slice(0, 7).join(",") === "nombre,apellido,correo,correo2,telefono,telefono,telefono", "propone nombre, apellido, correos y los tres teléfonos del exportador de contactos");
  ok(mapeoPropuesto[20] === "puesto" && mapeoPropuesto.filter(Boolean).length === 8, "propone el puesto y deja sin asignar el resto de las 28 columnas");
  await page.getByLabel("Sede por defecto").selectOption({ label: "Sede Centro" });
  await foto(page, "A02_importar_columnas", true);
  await page.getByTestId("a-revision").click();
  await page.getByTestId("tabla-previa").waitFor();
  ok((await page.getByTestId("n-validas").innerText()) === String(esperadas), `la revisión cuenta ${esperadas} filas válidas (oráculo independiente)`);
  ok((await page.getByTestId("n-duplicadas").innerText()) === String(duplicadasEsp), `y ${duplicadasEsp} duplicadas dentro del archivo`);
  ok((await page.getByTestId("n-rechazadas").innerText()) === String(rechazadasEsp), `y ${rechazadasEsp} rechazadas (sin nombre o correo mal formado)`);
  await foto(page, "A03_importar_revision", true);
  const [descarga] = await Promise.all([page.waitForEvent("download"), page.getByTestId("descargar-csv").click()]);
  const informe = readFileSync(await descarga.path(), "utf8");
  const pi = Papa.parse(informe.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true });
  ok(pi.meta.fields.slice(0, 3).join(",") === "Fila,Estado,Motivo" && pi.meta.fields.length === 31, "el informe descargable trae Fila, Estado, Motivo y las 28 columnas originales");
  ok(pi.data.length === rechazadasEsp + duplicadasEsp, "el informe lleva exactamente las filas rechazadas y duplicadas");
  ok(pi.data.every((r) => r.Motivo.length > 5), "cada fila del informe explica su motivo");
  await page.getByTestId("confirmar-importacion").click();
  await page.getByTestId("r-creadas").waitFor();
  ok((await page.getByTestId("r-creadas").innerText()) === String(esperadas), "la importación crea las filas válidas");
  ok(nTrab() === antes + esperadas, "y la base tiene exactamente esas fichas nuevas");
  await foto(page, "A04_importar_resultado", true);
  const ejemplo = sql(`select count(*) from core.trabajador_pii p where p.tenant_id = '${A}' and position('prueba.invalid'::bytea in coalesce(p.contacto_cifrado, ''::bytea)) > 0`);
  ok(ejemplo === "0", "los correos no están en claro en trabajador_pii");
  ok(Number(sql(`select count(*) from altas.huella where tenant_id = '${A}' and tipo = 'correo'`)) >= esperadas, "hay huellas ciegas para detectar duplicados");
  ok(Number(sql(`select count(*) from ledger.auditoria_admin where tenant_id = '${A}' and accion = 'altas.importar'`)) === 1, "la importación deja una anotación en la auditoría");
  await page.goto(`${BASE}/consola/altas`);
  await page.getByTestId("tabla-importaciones").waitFor();
  await foto(page, "A05_altas_historial");
  await page.goto(`${BASE}/consola/personas`);
  await page.getByTestId("tabla-personas").waitFor();
  await foto(page, "A06_personas_importadas");

  // ==== 2. El mismo contenido en Excel: todo duplicado ====================================================
  await page.goto(`${BASE}/consola/altas/importar`);
  await page.getByTestId("archivo-altas").setInputFiles(XLSX);
  await page.getByTestId("tabla-mapeo").waitFor();
  await page.getByLabel("Sede por defecto").selectOption({ label: "Sede Centro" });
  await page.getByTestId("a-revision").click();
  await page.getByTestId("tabla-previa").waitFor();
  ok((await page.getByTestId("n-validas").innerText()) === "0", "el Excel con los mismos contactos no trae filas nuevas: todas las válidas ya existen");
  ok(Number(await page.getByTestId("n-duplicadas").innerText()) === esperadas + duplicadasEsp, "las detecta como duplicadas contra lo que la empresa ya tiene");
  await foto(page, "A07_excel_duplicados", true);
  ok(await page.getByTestId("confirmar-importacion").isDisabled(), "no deja importar cuando no hay nada nuevo");

  // ==== 3. Invitaciones en lote y alta por código ====================================================
  await page.goto(`${BASE}/consola/altas/invitaciones`);
  await page.getByTestId("tabla-altas-personas").waitFor();
  await foto(page, "A08_invitaciones_lista");
  const casillas = page.locator("[data-testid=tabla-altas-personas] tbody input[type=checkbox]");
  await casillas.nth(0).check();
  await casillas.nth(1).check();
  await page.getByTestId("generar-invitaciones").click();
  await page.getByTestId("hoja-invitaciones").waitFor();
  const codigos = await page.getByTestId("codigo-generado").allInnerTexts();
  ok(codigos.length === 2 && codigos.every((c) => /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)), "se generan dos códigos con formato XXXX-XXXX-XXXX");
  await foto(page, "A09_hoja_invitaciones");
  ok(Number(sql(`select count(*) from altas.invitacion where tenant_id = '${A}' and usada_en is null and revocada_en is null`)) === 2, "la base guarda dos invitaciones pendientes");
  ok(sql(`select count(*) from altas.invitacion where codigo_hash::text like '%${codigos[0].replaceAll("-", "").toLowerCase()}%'`) === "0", "y ninguna con el código en claro");
  await page.keyboard.press("Escape");

  // La persona abre el enlace en su móvil y crea su cuenta.
  const movil = await contextoMovil(nav);
  const pm = await movil.newPage();
  await pm.goto(`${BASE}/acceso/invitacion?c=${codigos[0]}`);
  await pm.getByRole("button", { name: "Continuar" }).click();
  await pm.getByTestId("invitacion-empresa").waitFor();
  ok((await pm.getByTestId("invitacion-empresa").innerText()).includes("Empresa Piloto Simulada"), "el enlace muestra a qué empresa se une, sin datos personales");
  await foto(pm, "A10_movil_invitacion_cuenta");
  const correoNuevo = "nueva.persona@prueba.invalid";
  await pm.getByLabel("Correo electrónico").fill(correoNuevo);
  await pm.getByLabel("Contraseña", { exact: true }).fill("corta");
  await pm.getByLabel("Repite la contraseña").fill("corta");
  await pm.getByRole("button", { name: "Crear mi cuenta" }).click().catch(() => {});
  await pm.getByLabel("Contraseña", { exact: true }).fill("Mi-clave-segura-2026");
  await pm.getByLabel("Repite la contraseña").fill("Mi-clave-segura-2026");
  await pm.getByRole("button", { name: "Crear mi cuenta" }).click();
  await pm.waitForURL("**/app", { timeout: 20000 });
  await pm.getByTestId("saludo").waitFor();
  await foto(pm, "A11_movil_cuenta_creada_inicio");
  ok(sql(`select count(*) from auth.users where email = '${correoNuevo}'`) === "1", "la cuenta existe");
  ok(sql(`select rol::text from core.rol_usuario r join auth.users u on u.id = r.user_id where u.email = '${correoNuevo}'`) === "operario", "con rol de operario en su empresa");
  ok(sql(`select count(*) from core.trabajador t join auth.users u on u.id = t.user_id where u.email = '${correoNuevo}' and t.tenant_id = '${A}'`) === "1", "y ligada a su ficha de esa empresa");
  // Reutilizar el código
  const m2 = await contextoMovil(nav);
  const p2 = await m2.newPage();
  await p2.goto(`${BASE}/acceso/invitacion?c=${codigos[0]}`);
  await p2.getByRole("button", { name: "Continuar" }).click();
  await p2.getByText("ya se usó").waitFor();
  await foto(p2, "A12_movil_codigo_usado");
  ok(true, "un código ya usado no se acepta y se explica");
  await m2.close();
  // Una persona de otra empresa no puede canjear con el código equivocado
  const mal = await fetch(`${API}/functions/v1/alta-invitacion`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ accion: "consultar_invitacion", codigo: "ABCD-EFGH-JKMN" }) });
  ok(mal.status === 404, "un código inventado no existe (404)");
  let ultimo = 0;
  for (let i = 0; i < 11; i++) {
    const r = await fetch(`${API}/functions/v1/alta-invitacion`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ accion: "consultar_invitacion", codigo: `ABCD-EFGH-JK${["M", "N", "P", "Q", "R", "S", "T", "V", "W", "X", "Y"][i]}N` }) });
    ultimo = r.status;
  }
  ok(ultimo === 429, "tras diez intentos fallidos el origen recibe 429");
  const valido = await fetch(`${API}/functions/v1/alta-invitacion`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ accion: "consultar_invitacion", codigo: codigos[1] }) });
  ok(valido.status === 429, "y mientras dura el bloqueo ni siquiera un código válido pasa desde ese origen");
  const otro = await fetch(`${API}/functions/v1/alta-invitacion`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "8.8.4.4" }, body: JSON.stringify({ accion: "consultar_invitacion", codigo: codigos[1] }) });
  ok(otro.status === 200, "otro origen no se ve afectado");
  const cuerpoPublico = await otro.json();
  ok(JSON.stringify(Object.keys(cuerpoPublico).sort()) === JSON.stringify(["caduca_en", "empresa", "nombre_pila", "ok", "sede"]), "la respuesta pública solo trae empresa, sede y nombre de pila");

  // ==== 4. Recuperación de acceso ====================================================================
  await page.goto(`${BASE}/consola/altas/invitaciones`);
  await page.getByRole("tab", { name: /Con cuenta/ }).click();
  const fila = page.locator("[data-testid=tabla-altas-personas] tbody tr", { hasText: "Ana Ruiz" });
  await fila.getByRole("button", { name: "Código de recuperación" }).click();
  await page.getByTestId("hoja-invitaciones").waitFor();
  const codRec = (await page.getByTestId("codigo-generado").innerText()).trim();
  await foto(page, "A13_recuperacion_codigo");
  await page.keyboard.press("Escape");
  const m3 = await contextoMovil(nav);
  const p3 = await m3.newPage();
  await p3.goto(`${BASE}/acceso/invitacion/recuperar`);
  await p3.getByLabel("Código de recuperación").fill(codRec);
  await p3.getByLabel("Contraseña nueva").fill("Nueva-clave-de-Ana-2026");
  await p3.getByLabel("Repite la contraseña").fill("Nueva-clave-de-Ana-2026");
  await foto(p3, "A14_movil_recuperar");
  await p3.getByRole("button", { name: "Cambiar contraseña" }).click();
  await p3.getByTestId("clave-cambiada").waitFor();
  ok(true, "la persona cambia su contraseña con el código de recuperación");
  await entrar(p3, "ana@piloto.test", { clave: "Nueva-clave-de-Ana-2026" });
  await p3.waitForURL("**/app", { timeout: 20000 });
  ok(true, "entra con la contraseña nueva");
  const m3b = await contextoMovil(nav);
  const vieja = await m3b.newPage();
  await entrar(vieja, "ana@piloto.test", { clave: CLAVE });
  await vieja.getByText("Correo o contraseña incorrectos").waitFor();
  ok(true, "y la contraseña vieja ya no vale");
  await p3.goto(`${BASE}/acceso/invitacion/recuperar`);
  await p3.getByLabel("Código de recuperación").fill(codRec);
  await p3.getByLabel("Contraseña nueva").fill("Otra-clave-de-Ana-2026");
  await p3.getByLabel("Repite la contraseña").fill("Otra-clave-de-Ana-2026");
  await p3.getByRole("button", { name: "Cambiar contraseña" }).click();
  await p3.getByText("ya se usó").waitFor();
  ok(true, "el código de recuperación solo sirve una vez");
  await m3.close();
  await m3b.close();

  // ==== 5. Varios roles por cuenta =====================================================================
  sql(`insert into altas.rol_posible (user_id, tenant_id, rol, sedes) select user_id, tenant_id, 'supervisor', sedes from core.rol_usuario where user_id = '${id("u-luis")}'`);
  const m4 = await contextoMovil(nav);
  const p4 = await m4.newPage();
  await entrar(p4, "luis@piloto.test");
  await p4.waitForURL("**/app");
  await p4.goto(`${BASE}/app/cuenta`);
  await p4.getByTestId("cambiar-rol-app").waitFor();
  await foto(p4, "A15_movil_cuenta_dos_roles");
  await p4.getByTestId("cambiar-rol-app").selectOption("supervisor");
  await p4.waitForURL("**/consola/**", { timeout: 20000 });
  ok((await p4.getByTestId("rol-actual").innerText()) === "Supervisor", "una cuenta con dos roles cambia al otro y la consola lo refleja");
  ok(sql(`select rol::text from core.rol_usuario where user_id = '${id("u-luis")}'`) === "supervisor", "el rol activo queda en la base");
  await foto(p4, "A16_consola_cambio_de_rol");
  await m4.close();
  await movil.close();
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  console.error(e);
} finally {
  await nav.close();
}
terminar();
