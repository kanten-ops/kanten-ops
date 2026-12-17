#!/usr/bin/env node
// Recorrido 3 (móvil de 390 px, trabajadora y trabajador; escritorio para la administradora): turno completo con tareas,
// comentarios y archivo adjunto, turnos abiertos que se piden, contadores y saldos, ausencias del catálogo (horas y
// repetición) e intercambios con aprobación. Necesita haber pasado los recorridos 1 y 2.
import { writeFileSync } from "node:fs";
import { BASE, SALIDA, chromium, contexto, entrar, esperarSql, foto, hoyMadrid, lunesDe, ok, resultados, sql, sumar } from "./comun.mjs";

const nav = await chromium.launch({ args: ["--no-sandbox"] });
const l1 = sumar(lunesDe(hoyMadrid()), 7);
const T = "md5('kanten-e2e:tenant-a')::uuid";
let fallo = null;
let pg = null;
try {
  // ---- La administradora deja un turno abierto en la semana publicada y la vuelve a publicar ----
  const ctxA = await contexto(nav);
  const adm = await ctxA.newPage();
  adm.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  await entrar(adm, "admin@piloto.test", true);
  await adm.waitForURL("**/consola/planificacion");
  await adm.getByRole("button", { name: "Semana siguiente" }).click();
  await adm.locator("[data-testid=turno]").first().waitFor();
  await adm.locator(`[data-testid=celda][data-clave="sin-asignar"][data-fecha="${sumar(l1, 5)}"]`).getByRole("button", { name: /Añadir turno/ }).click();
  await adm.getByLabel("Puesto", { exact: true }).last().selectOption({ label: "Riego" });
  await adm.getByLabel("Empieza").fill("08:00");
  await adm.getByLabel("Termina").fill("12:00");
  await adm.getByRole("button", { name: "Crear turno" }).click();
  await adm.getByRole("dialog").waitFor({ state: "detached" });
  await adm.getByRole("button", { name: "Publicar semana" }).click();
  await adm.getByRole("dialog").getByRole("button", { name: /^Publicar/ }).last().click();
  await adm.getByRole("dialog").waitFor({ state: "detached" });
  ok(sql(`select count(*) from l4.turno_asignado where tenant_id = ${T} and worker_ref is null`) === "1", "Turno abierto: la administradora publica un turno sin persona para el sábado");

  // ---- Ana, en su móvil ----
  const ctxN = await contexto(nav, true);
  pg = await ctxN.newPage();
  pg.on("pageerror", (e) => console.log("  [error de página Ana]", e.message));
  pg.setDefaultTimeout(60000);
  await entrar(pg, "ana@piloto.test");
  await pg.waitForURL("**/app");
  await pg.goto(`${BASE}/app/planificacion`);
  await pg.getByRole("button", { name: "Semana siguiente" }).click();
  await pg.getByTestId("tarjeta-turno").first().waitFor();
  await foto(pg, "60_app_planificacion");
  const ver = pg.getByTestId("ver-detalle-turno").first();
  ok(/Urbanización Las Dunas/.test(await ver.innerText()) && /tareas 0\/4/.test(await ver.innerText()), "App: la tarjeta del turno muestra el proyecto y las tareas hechas 0/4");
  await ver.click();
  await pg.getByTestId("lista-tareas").waitFor();
  ok((await pg.getByTestId("proyecto-turno").innerText()).includes("Urbanización Las Dunas"), "Turno: se ve el proyecto o cliente con su lugar");
  await foto(pg, "61_turno_detalle");
  const casillas = pg.getByTestId("lista-tareas").getByRole("checkbox");
  await casillas.nth(0).check();
  await casillas.nth(1).check();
  await pg.getByText("(2 de 4)").waitFor();
  ok(await esperarSql(`select count(*) from horario.turno_tarea_estado where tenant_id = ${T} and hecha`, "2") === "2", "Turno: la trabajadora marca dos tareas y quedan registradas");
  await pg.getByLabel("Escribir un comentario").fill("Seto de la entrada podado; falta la leña (ejemplo).");
  await pg.getByRole("button", { name: "Enviar comentario" }).click();
  await pg.getByTestId("lista-comentarios").waitFor();
  await esperarSql(`select count(*) from horario.turno_comentario where tenant_id = ${T}`, "1");
  writeFileSync(`${SALIDA}/parte_de_trabajo.txt`, "Parte de ejemplo del turno\n");
  await pg.locator("#adj").setInputFiles(`${SALIDA}/parte_de_trabajo.txt`);
  await pg.getByTestId("lista-adjuntos").waitFor({ timeout: 20000 });
  await esperarSql(`select count(*) from horario.turno_adjunto where tenant_id = ${T}`, "1");
  ok(sql(`select count(*) from horario.turno_adjunto where tenant_id = ${T}`) === "1" && sql(`select count(*) from horario.turno_comentario where tenant_id = ${T}`) === "1", "Turno: comentario y archivo adjunto guardados");
  await foto(pg, "62_turno_tareas_comentario_adjunto", true);

  // ---- Sin cobertura: las acciones quedan en la cola cifrada del teléfono y se envían solas al volver la red ----
  await ctxN.setOffline(true);
  await casillas.nth(2).check();
  await pg.getByTestId("tarea-pendiente").first().waitFor();
  await pg.getByLabel("Escribir un comentario").fill("Comentario escrito sin cobertura (ejemplo).");
  await pg.getByRole("button", { name: "Enviar comentario" }).click();
  await pg.getByTestId("comentario-pendiente").waitFor();
  writeFileSync(`${SALIDA}/foto_sin_red.txt`, "Archivo hecho sin cobertura\n");
  await pg.locator("#adj").setInputFiles(`${SALIDA}/foto_sin_red.txt`);
  await pg.getByTestId("adjunto-pendiente").waitFor();
  await pg.waitForTimeout(1500);
  const estadoEnvio = await pg.getByTestId("estado-envio").innerText();
  ok(/Sin conexión/.test(estadoEnvio) && /3 cambios pendientes/.test(estadoEnvio), `Sin red: la pantalla avisa de 3 cambios pendientes (${estadoEnvio.trim()})`);
  ok(sql(`select count(*) from horario.turno_tarea_estado where tenant_id = ${T} and hecha`) === "2" && sql(`select count(*) from horario.turno_comentario where tenant_id = ${T}`) === "1" && sql(`select count(*) from horario.turno_adjunto where tenant_id = ${T}`) === "1",
    "Sin red: el servidor no ha recibido nada todavía");
  await foto(pg, "62b_turno_sin_red", true);
  await ctxN.setOffline(false);
  ok(await esperarSql(`select count(*) from horario.turno_tarea_estado where tenant_id = ${T} and hecha`, "3") === "3"
    && await esperarSql(`select count(*) from horario.turno_comentario where tenant_id = ${T}`, "2") === "2"
    && await esperarSql(`select count(*) from horario.turno_adjunto where tenant_id = ${T}`, "2") === "2", "Con red de nuevo: la marca, el comentario y el archivo llegan solos y sin duplicarse");
  await pg.getByTestId("estado-envio").waitFor({ state: "detached", timeout: 30000 });
  ok((await pg.getByTestId("lista-comentarios").innerText()).includes("sin cobertura") && (await pg.getByTestId("lista-adjuntos").innerText()).includes("foto_sin_red"), "Con red de nuevo: lo pendiente pasa a verse como enviado");
  await foto(pg, "62c_turno_tras_reconectar", true);

  // ---- Turnos abiertos ----
  await pg.goto(`${BASE}/app/turno/abiertos`);
  await pg.getByTestId("turno-abierto").first().waitFor();
  await foto(pg, "63_turnos_abiertos");
  await pg.getByRole("button", { name: "Pedir este turno" }).click();
  await pg.getByText(/Turno pedido/).waitFor();
  await foto(pg, "64_turno_pedido");
  ok(sql(`select count(*) from horario.reclamo where tenant_id = ${T}`) === "1", "Turnos abiertos: Ana pide el turno del sábado");

  // ---- Mis horas y saldos ----
  await pg.goto(`${BASE}/app/turno/contadores`);
  await pg.getByTestId("lista-saldos").waitFor();
  await foto(pg, "65_mis_horas_y_saldos", true);
  ok(/Vacaciones/.test(await pg.getByTestId("lista-saldos").innerText()), "Contadores del trabajador: semana, año, bolsa y saldos de vacaciones");

  // ---- Ausencias: por horas con repetición ----
  await pg.goto(`${BASE}/app/turno/ausencias`);
  await pg.getByLabel("Tipo").selectOption({ label: "Cita médica (ejemplo)" });
  await pg.getByLabel("Cuánto").selectOption("horas");
  await pg.getByLabel("Día", { exact: true }).fill(sumar(l1, 15));
  await pg.getByLabel("De", { exact: true }).fill("09:00");
  await pg.getByLabel("A", { exact: true }).fill("10:30");
  await pg.getByLabel("Se repite").check();
  await pg.getByLabel("Número de veces").fill("3");
  await foto(pg, "66_ausencia_formulario", true);
  await pg.getByRole("button", { name: "Enviar", exact: true }).click();
  await pg.getByText(/3 fechas/).waitFor();
  ok(sql(`select count(*) from horario.ausencia_extra where tenant_id = ${T} and franja = 'horas'`) === "3", "Ausencias: una cita médica de 1,5 h repetida 3 semanas crea tres ausencias por horas");
  await foto(pg, "67_ausencia_enviada");
  await pg.goto(`${BASE}/app/turno/ausencias`);
  await pg.getByLabel("Tipo").selectOption({ label: "Vacaciones" });
  await pg.getByLabel("Cuánto").selectOption("manana");
  await pg.getByLabel("Día", { exact: true }).fill(sumar(l1, 23));
  await pg.getByRole("button", { name: "Enviar", exact: true }).click();
  await pg.getByText(/Solicitud enviada/).waitFor();
  ok(sql(`select count(*) from horario.ausencia_extra where tenant_id = ${T} and franja = 'manana'`) === "1", "Ausencias: medio día de vacaciones (mañana) pedido");

  // ---- Intercambios: Ana propone cambiar su turno del martes por el de Luis y Luis lo acepta ----
  await pg.goto(`${BASE}/app/planificacion`);
  await pg.getByRole("button", { name: "Semana siguiente" }).click().catch(() => {});
  await pg.goto(`${BASE}/app/intercambios`);
  await pg.getByRole("button", { name: "Ofrecer un turno mío" }).click();
  await pg.getByLabel("Mi turno").selectOption({ index: 1 });
  await pg.getByLabel("Qué quiero").selectOption("intercambio");
  const otro = await pg.locator("#of-c option", { hasText: /mar \d+ dic/ }).first().getAttribute("value");
  await pg.getByLabel("Cambiar por").selectOption(otro);
  await foto(pg, "68_ofrecer_turno");
  await pg.getByRole("button", { name: "Enviar oferta" }).click();
  await pg.getByTestId("intercambios-mios").waitFor();
  const ctxL = await contexto(nav, true);
  const luis = await ctxL.newPage();
  luis.on("pageerror", (e) => console.log("  [error de página Luis]", e.message));
  await entrar(luis, "luis@piloto.test");
  await luis.waitForURL("**/app");
  await luis.goto(`${BASE}/app/intercambios`);
  await luis.getByTestId("intercambios-para-mi").waitFor();
  await foto(luis, "69_intercambio_para_luis");
  await luis.getByRole("button", { name: "Aceptar", exact: true }).click();
  await luis.getByText(/Falta la aprobación/).waitFor();
  ok(sql(`select count(*) from l4.oferta_estado where tenant_id = ${T} and estado = 'aceptada'`) === "1", "Intercambios: Luis acepta el cambio y queda a la espera del responsable");

  // ---- La administradora decide ----
  await adm.goto(`${BASE}/consola/planificacion`);
  await adm.getByRole("button", { name: "Semana siguiente" }).click();
  await adm.getByTestId("panel-pendientes").waitFor();
  await foto(adm, "70_pendientes_de_decision", true);
  await adm.getByTestId("panel-pendientes").getByRole("button", { name: "Asignar" }).click();
  await adm.getByTestId("panel-pendientes").getByRole("button", { name: "Aprobar" }).click();
  await adm.waitForTimeout(1500);
  ok(sql(`select count(*) from l4.turnos_vigentes(${T}) where worker_ref is null`) === "0", "Turnos abiertos: la administradora asigna el turno a quien lo pidió");
  ok(sql(`select count(*) from l4.oferta_estado where tenant_id = ${T} and estado = 'aprobada'`) === "1", "Intercambios: la administradora aprueba el cambio");
  await foto(adm, "71_tras_decidir");
} catch (e) {
  fallo = e;
  console.log("FALLA recorrido 3:", e.message.split("\n").slice(0, 4).join(" | "));
  if (pg) await foto(pg, "99_fallo_3");
}
await nav.close();
console.log(`${resultados.filter((r) => r.cond).length}/${resultados.length} comprobaciones`);
process.exit(fallo || resultados.some((r) => !r.cond) ? 1 : 0);
