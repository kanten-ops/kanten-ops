#!/usr/bin/env node
// Recorrido 4 (escritorio, administradora): alertas de Estatuto y de convenio al poner un turno, huecos por cubrir con candidatos,
// línea de tiempo con arrastre, previsión de actividad, aviso a la cola al publicar, contadores con la anualización repartida y
// cierre de nómina que bloquea los turnos. Necesita haber pasado los recorridos 1 a 3 (usa la semana que queda libre tras ellos).
import { BASE, chromium, contexto, entrar, esperarSql, foto, hoyMadrid, lunesDe, ok, ref, resultados, sql, sumar } from "./comun.mjs";

const nav = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await contexto(nav);
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("  [error de página]", e.message));
p.setDefaultTimeout(30000);
const T = "md5('kanten-e2e:tenant-a')::uuid";
const w0 = lunesDe(hoyMadrid());
const w5 = sumar(w0, 35); // cinco semanas después de la actual: queda libre tras los recorridos anteriores
const anaRef = ref("t-ana");
let fallo = null;
const crearTurno = async (clave, fecha, inicio, fin, puesto = "Jardinería") => {
  await p.locator(`[data-testid=celda][data-clave="${clave}"][data-fecha="${fecha}"]`).getByRole("button", { name: /Añadir turno/ }).click({ force: true });
  await p.getByLabel("Puesto", { exact: true }).last().selectOption({ label: puesto });
  await p.getByLabel("Empieza").fill(inicio);
  await p.getByLabel("Termina").fill(fin);
};
try {
  await entrar(p, "admin@piloto.test", true);
  await p.waitForURL("**/consola/planificacion");
  await p.getByTestId("rango-semana").waitFor();
  for (let i = 0; i < 5; i++) await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.waitForTimeout(600);

  // ---- Reglas de descanso y de jornada (valores del Estatuto) ----
  await p.getByRole("button", { name: "Reglas de descanso" }).click();
  await p.getByLabel("Descanso mínimo entre jornadas (horas)").waitFor();
  await p.waitForFunction(() => document.querySelector("#r-descanso")?.value !== "");
  const vals = await p.evaluate(() => ["#r-descanso", "#r-jornada", "#r-semana", "#r-semanal"].map((s) => document.querySelector(s).value));
  ok(vals.join("|") === "12|9|40|36", `Reglas: parten de los valores del Estatuto (${vals.join(", ")})`);
  await foto(p, "70_reglas_laborales");
  await p.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();

  // ---- Alertas al poner el turno ----
  const lunes = w5, martes = sumar(w5, 1);
  await crearTurno(anaRef, lunes, "14:00", "23:00");
  await p.getByRole("button", { name: "Crear turno" }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await crearTurno(anaRef, martes, "06:00", "14:00");
  await p.getByTestId("alertas-turno").waitFor();
  const aviso = await p.getByTestId("alertas-turno").innerText();
  ok(/Descansa 7 h/.test(aviso) && /mínimo es 12 h/.test(aviso), `Alertas: al poner el turno avisa del descanso insuficiente (${aviso.split("\n")[1]})`);
  await foto(p, "71_alerta_al_poner_turno");
  await p.getByRole("button", { name: "Crear turno" }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(sql(`select count(*) from l4.celda_borrador where tenant_id = ${T} and worker_ref = '${anaRef}' and inicio >= '${w5}'`) === "2", "Alertas: son orientativas, el turno se guarda igualmente");
  await p.getByTestId("panel-alertas").waitFor();
  ok(/descanso entre jornadas/i.test(await p.getByTestId("panel-alertas").innerText()), "Alertas: la rejilla las lista y marca el turno afectado");
  ok((await p.getByTestId("alerta-turno").count()) >= 1, "Alertas: el turno afectado lleva su marca en la rejilla");
  await foto(p, "72_rejilla_con_alertas");

  // ---- Huecos por cubrir y candidatos ----
  await crearTurno("sin-asignar", lunes, "14:00", "22:00");
  await p.getByRole("button", { name: "Crear turno" }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.getByTestId("abrir-huecos").click();
  await p.getByTestId("lista-huecos").waitFor();
  await p.getByRole("button", { name: "Ver candidatos" }).first().click();
  await p.getByTestId("candidatos").waitFor();
  const aptos = await p.locator("[data-testid=candidato][data-apto=si]").count();
  const noAptos = await p.locator("[data-testid=candidato][data-apto=no]").count();
  const txtAna = await p.locator("[data-testid=candidato]", { hasText: "Ana Ruiz" }).innerText();
  ok(aptos >= 1 && noAptos >= 1 && /No puede/.test(txtAna), `Huecos: hay candidatos aptos (${aptos}) y Ana figura como no apta porque ya trabaja a esa hora`);
  await foto(p, "73_huecos_candidatos");
  await p.locator("[data-testid=candidato][data-apto=si]").first().getByRole("button", { name: "Asignar" }).click();
  await p.getByText(/Turno asignado a/).waitFor();
  ok(sql(`select count(*) from l4.celda_borrador where tenant_id = ${T} and worker_ref is null and inicio >= '${w5}'`) === "0", "Huecos: asignar escribe en el borrador y deja la semana sin turnos vacíos");
  ok(sql(`select count(*) from l4.cuadrante_version where tenant_id = ${T} and cuadrante_id in (select id from l4.cuadrante where desde = '${w5}')`) === "0", "Huecos: nada se publica solo");
  await p.keyboard.press("Escape").catch(() => {});
  await p.getByRole("dialog").waitFor({ state: "detached" }).catch(() => {});

  // ---- Línea de tiempo ----
  await p.getByTestId("vista-linea").click();
  await p.getByTestId("linea-tiempo").waitFor();
  await p.locator("[data-testid=barra-turno]").first().waitFor();
  const nBarras = await p.getByTestId("barra-turno").count();
  ok(nBarras >= 3, `Línea de tiempo: la semana se ve como barras sobre un eje horario (${nBarras} turnos)`);
  await foto(p, "74_linea_tiempo_semana");
  await p.getByRole("button", { name: "Día", exact: true }).click();
  await p.getByRole("button", { name: `${martes.slice(8)}/${martes.slice(5, 7)}` }).click();
  const fila = p.locator(`[data-testid=fila-linea][data-clave="${anaRef}"]`);
  const barra = fila.getByTestId("barra-turno").first();
  await barra.waitFor();
  const id = await barra.getAttribute("data-celda");
  const horaDe = () => sql(`select to_char(inicio at time zone 'Europe/Madrid', 'HH24:MI') from l4.celda_borrador where id = '${id}'`);
  const antes = horaDe();
  await foto(p, "75_linea_tiempo_dia");
  const caja = await barra.boundingBox();
  await p.mouse.move(caja.x + 30, caja.y + caja.height / 2);
  await p.mouse.down();
  await p.mouse.move(caja.x + 30 + 30, caja.y + caja.height / 2, { steps: 4 });
  await p.mouse.move(caja.x + 30 + 56, caja.y + caja.height / 2, { steps: 4 });
  await p.mouse.up();
  const despues = await esperarSql(`select to_char(inicio at time zone 'Europe/Madrid', 'HH24:MI') from l4.celda_borrador where id = '${id}'`, "07:00");
  ok(antes === "06:00" && despues === "07:00", `Línea de tiempo: arrastrar el turno una hora lo mueve en el borrador (${antes} a ${despues}) con ajuste a 15 minutos`);
  await foto(p, "76_linea_tiempo_tras_arrastrar");
  await p.getByRole("button", { name: /^Rejilla$/ }).click();

  // ---- Previsión de actividad (sin fichajes aún: parte de los turnos publicados de las semanas anteriores) ----
  await p.getByRole("button", { name: "Previsión", exact: true }).click();
  await p.getByTestId("prevision").waitFor();
  const conf = await p.getByTestId("confianza-prevision").innerText();
  const metodo = await p.getByTestId("metodo-prevision").innerText();
  ok(/baja/i.test(conf) && /turnos publicados/.test(metodo), `Previsión: explica el método y reconoce que con pocas semanas la confianza es baja (${conf})`);
  await foto(p, "77_prevision");
  await p.getByRole("button", { name: /Aplicar a las necesidades/ }).click();
  await p.getByText(/Previsión aplicada/).waitFor();
  ok(Number(sql(`select count(*) from horario.necesidad where tenant_id = ${T} and origen = 'prevision'`)) >= 1, "Previsión: aplicarla crea las necesidades de la semana, marcadas como de previsión");

  // ---- Publicar y avisar a la cola ----
  const antesCola = Number(sql("select count(*) from avisos.cola where plantilla = 'cuadrante_publicado'"));
  await p.getByRole("button", { name: "Publicar semana" }).click();
  await p.getByRole("dialog").getByRole("button", { name: /^Publicar/ }).last().click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.getByText(/en la cola/).waitFor();
  const msg = await p.getByRole("status").filter({ hasText: /Semana publicada/ }).innerText();
  ok(Number(sql("select count(*) from avisos.cola where plantilla = 'cuadrante_publicado'")) > antesCola, `Avisos: publicar deja avisos en la cola, sin enviar correo (${msg.trim()})`);
  ok(sql("select count(*) from avisos.cola where plantilla = 'cuadrante_publicado' and estado <> 'en_cola'") === "0", "Avisos: todos quedan «en cola»; este bloque no envía nada");
  await foto(p, "78_publicada_con_avisos");

  // ---- Contadores con la anualización repartida ----
  await p.goto(`${BASE}/consola/contadores`);
  await p.getByTestId("tabla-contadores").waitFor();
  const celdas = await p.getByTestId("celda-anual").allInnerTexts();
  ok(celdas.length >= 3 && celdas.every((c) => /Hasta hoy/.test(c) || c.trim() === "—"), "Contadores: la columna del año separa lo que toca hasta hoy del total anual");
  const luis = await p.locator("tr", { hasText: "Luis Prado" }).getByTestId("celda-anual").innerText();
  const horasLuis = Number((luis.match(/Hasta hoy\s*[−+]?\s*(\d[\d.]*) h/) ?? [])[1]?.replace(".", ""));
  ok(horasLuis > 0 && horasLuis <= 1000, `Contadores: el desfase de una jornada anualizada de 1.000 h no pasa de lo que toca hasta hoy (${horasLuis} h)`);
  await foto(p, "79_contadores_anualizados", true);
  await p.locator("tr", { hasText: "Luis Prado" }).getByRole("button", { name: "Reparto anual" }).click();
  await p.getByTestId("tabla-reparto").waitFor();
  const semanas = await p.locator("[data-testid=tabla-reparto] tbody tr").count();
  ok(semanas >= 52, `Contadores: el reparto anual enseña las ${semanas} semanas del año`);
  await foto(p, "80_reparto_anual");
  await p.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();

  // ---- Cierre de nómina: bloquea los turnos y lo dice el informe ----
  const ini = sumar(w0, -28), fin = sumar(w0, -1);
  sql(`insert into nomina.periodo (tenant_id, desde, hasta, etiqueta, estado, creado_por) values (${T}, '${ini}', '${fin}', 'Nómina de ejemplo', 'cerrado', md5('kanten-e2e:u-admin-a')::uuid)`);
  await p.goto(`${BASE}/consola/informes`);
  await p.getByRole("heading", { name: "Informe de horas y cierre de la sede" }).waitFor();
  await p.getByRole("button", { name: "Generar informe" }).click();
  await p.getByTestId("aviso-nomina-cerrada").waitFor();
  ok(/Nómina de ejemplo/.test(await p.getByTestId("aviso-nomina-cerrada").innerText()), "Cierre: el informe avisa de que la nómina de esas fechas está cerrada y prevalece");
  await foto(p, "81_informe_nomina_cerrada");
  fallo = null;
} catch (e) {
  fallo = e;
  console.log("FALLA recorrido 4:", e.message.split("\n").slice(0, 4).join(" | "));
  await foto(p, "99_fallo_4");
}
await nav.close();
console.log(`${resultados.filter((r) => r.cond).length}/${resultados.length} comprobaciones`);
process.exit(fallo || resultados.some((r) => !r.cond) ? 1 : 0);
