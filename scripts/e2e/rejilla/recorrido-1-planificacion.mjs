#!/usr/bin/env node
// Recorrido 1 (escritorio, administradora): plantillas de semana, rotación y su generación, rejilla con
// necesidades, copiar semana, propuesta automática y publicación parcial por días.
import { BASE, chromium, contexto, entrar, foto, hoyMadrid, lunesDe, ok, resultados, sql, sumar } from "./comun.mjs";

const nav = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await contexto(nav);
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("  [error de página]", e.message));
const proximoLunes = sumar(lunesDe(hoyMadrid()), 7);
let fallo = null;
try {
  await entrar(p, "admin@piloto.test", true);
  await p.waitForURL("**/consola/planificacion");
  await p.goto(`${BASE}/consola/plantillas`);
  await p.getByRole("tab", { name: "Proyectos" }).click();
  await p.getByTestId("tabla-proyectos").waitFor();
  ok((await p.locator("[data-testid=tabla-proyectos] tbody tr").count()) === 2, "Proyectos: se ven los dos proyectos de ejemplo");
  await foto(p, "10_proyectos");

  // ---- Plantilla de semana: jardín (jornada 07:00-14:00 de lunes a viernes con tareas) ----
  async function nuevaSemana(nombre, puesto, proyecto, tareas) {
    await p.getByRole("tab", { name: "Plantillas de semana" }).click();
    await p.getByRole("button", { name: /Nueva plantilla de semana/ }).click();
    await p.getByLabel("Nombre").fill(nombre);
    await p.getByRole("button", { name: "Añadir turno" }).click();
    await p.getByLabel("Inicio del turno 1").fill("07:00");
    await p.getByLabel("Fin del turno 1").fill("14:00");
    await p.getByLabel("Descanso del turno 1").fill("30");
    await p.getByLabel("Puesto del turno 1").selectOption({ label: puesto });
    if (proyecto) await p.getByLabel("Proyecto del turno 1").selectOption({ label: proyecto });
    await p.getByLabel("Tareas del turno 1").fill(tareas);
    for (let i = 2; i <= 5; i++) {
      await p.getByRole("button", { name: "Añadir turno" }).click();
      if (tareas) await p.getByLabel(`Tareas del turno ${i}`).fill(tareas);
    }
    return;
  }
  await nuevaSemana("Jardín tipo (ejemplo)", "Jardinería", "Urbanización Las Dunas", "Recorrer la urbanización y recoger hojas\nPodar setos de la entrada\nRegar los parterres\nRevisar el riego por goteo");
  await foto(p, "11_plantilla_semana_formulario");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await nuevaSemana("Riego tipo (ejemplo)", "Riego", null, "Revisar programadores\nComprobar aspersores");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.locator("[data-testid=tabla-semanas] tbody tr").nth(1).waitFor();
  ok((await p.locator("[data-testid=tabla-semanas] tbody tr").count()) === 2, "Plantillas de semana: dos plantillas con cinco turnos cada una");
  await foto(p, "12_plantillas_semana");
  ok(sql("select count(*) from horario.plantilla_semana_turno where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "10", "Plantillas de semana: los 10 turnos quedan guardados");

  // ---- Rotación ----
  await p.getByRole("tab", { name: "Rotaciones" }).click();
  await p.getByRole("button", { name: /Nueva rotación/ }).click();
  await p.getByLabel("Nombre").fill("Rotación de zonas (ejemplo)");
  await p.getByLabel("Semana de partida (lunes)").fill(proximoLunes);
  await p.getByRole("button", { name: "Añadir paso" }).click();
  await p.getByRole("button", { name: "Añadir paso" }).click();
  await p.getByLabel("Plantilla del paso 2").selectOption({ label: "Riego tipo (ejemplo)" });
  await p.getByLabel("Ana Ruiz (ejemplo)").check();
  await p.getByLabel("Luis Prado (ejemplo)").check();
  await foto(p, "13_rotacion_formulario");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.getByTestId("tabla-rotaciones").waitFor();
  await foto(p, "14_rotaciones");
  await p.getByRole("button", { name: "Generar", exact: true }).click();
  await p.getByLabel("Semanas").fill("2");
  await p.getByRole("button", { name: "Ver vista previa" }).click();
  await p.getByTestId("vista-previa-rotacion").waitFor();
  const txt = await p.getByTestId("vista-previa-rotacion").innerText();
  ok(/Jardín tipo/.test(txt) && /Riego tipo/.test(txt), "Rotación: la vista previa alterna jardín y riego entre Ana y Luis");
  await foto(p, "15_rotacion_vista_previa");
  await p.getByRole("button", { name: "Generar turnos" }).click();
  await p.getByText(/Rotación generada: 20 turnos/).waitFor();
  ok(sql("select count(*) from l4.celda_borrador where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "20", "Rotación: genera 20 turnos en el borrador (2 personas x 5 días x 2 semanas)");
  ok(sql("select count(*) from l4.cuadrante_version where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "0", "Rotación: no publica nada por sí sola");

  // ---- Rejilla de la semana generada, con necesidades ----
  await p.goto(`${BASE}/consola/planificacion`);
  await p.getByTestId("rango-semana").waitFor();
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.locator("[data-testid=turno]").first().waitFor();
  ok((await p.getByTestId("turno").count()) === 10, "Rejilla: la semana siguiente muestra los 10 turnos generados");
  await p.getByRole("button", { name: "Necesidades" }).click();
  await p.getByLabel("Se repite").selectOption({ index: 0 });
  await p.getByLabel("Desde", { exact: true }).fill("07:00");
  await p.getByLabel("Hasta", { exact: true }).fill("14:00");
  await p.locator("#nc-puesto").selectOption({ label: "Jardinería" });
  await p.getByLabel("Personas necesarias").fill("2");
  await foto(p, "16_necesidades_dialogo");
  await p.getByRole("button", { name: /Añadir|Guardar/ }).last().click();
  await p.waitForTimeout(800);
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "detached" }).catch(() => {});
  ok(Number(sql("select count(*) from horario.necesidad")) >= 1, "Necesidades: se guarda la necesidad de personal por franja");
  await foto(p, "17_rejilla_con_necesidades");

  // ---- Copiar semana: de la semana generada a la siguiente ----
  const borr = () => Number(sql("select count(*) from l4.celda_borrador where tenant_id = md5('kanten-e2e:tenant-a')::uuid"));
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.getByRole("button", { name: "Copiar semana" }).click();
  await p.getByLabel("Semana de origen (lunes)").fill(proximoLunes);
  await foto(p, "18_copiar_semana_dialogo");
  await p.getByRole("dialog").getByRole("button", { name: "Copiar semana" }).click();
  await p.locator("[data-testid=turno]").first().waitFor();
  ok(borr() === 30, "Copiar semana: duplica los 10 turnos de la primera semana en una semana vacía");
  await foto(p, "19_copiar_semana_resultado");
  await p.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
  await p.getByRole("button", { name: "Copiar semana" }).click();
  await p.getByLabel("Semana de origen (lunes)").fill(proximoLunes);
  await p.getByRole("dialog").getByRole("button", { name: "Copiar semana" }).click();
  await p.getByRole("dialog").getByText(/turnos creados/).waitFor();
  await p.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
  ok(borr() === 30, "Copiar semana: repetir la copia no duplica los turnos (modo añadir sin repetir)");

  // ---- Propuesta automática en la cuarta semana, vacía ----
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.getByRole("button", { name: "Proponer cuadrante" }).click();
  await p.locator("#pr-modo").selectOption("necesidades");
  await p.getByRole("button", { name: "Calcular propuesta" }).click();
  await p.getByTestId("resultado-propuesta").waitFor({ timeout: 30000 });
  await foto(p, "20_propuesta");
  const antes = borr();
  await p.getByRole("button", { name: /Aceptar/ }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(borr() > antes, "Propuesta: aceptarla escribe los turnos en el borrador");
  ok(sql("select count(*) from l4.cuadrante_version where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "0", "Propuesta: nunca se publica sola");
  await foto(p, "21_propuesta_aceptada");

  // ---- Publicación completa de la primera semana (la verá el trabajador) ----
  const pub = () => p.getByRole("dialog").getByRole("button", { name: /^Publicar/ }).last();
  for (let i = 0; i < 3; i++) await p.getByRole("button", { name: "Semana anterior" }).click();
  await p.getByRole("button", { name: "Publicar semana" }).click();
  await pub().click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(sql("select count(*) from l4.turno_asignado where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "10", "Publicación: la primera semana publica sus 10 turnos");
  await foto(p, "22_semana_publicada");

  // ---- Publicación parcial por días en la segunda semana: solo lunes a miércoles ----
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.getByRole("button", { name: "Publicar semana" }).click();
  await foto(p, "23_publicar_dialogo_dias");
  await p.getByRole("dialog").locator("label", { hasText: /jue/i }).locator("input").uncheck();
  await p.getByRole("dialog").locator("label", { hasText: /vie/i }).locator("input").uncheck();
  await pub().click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(sql("select count(*) from l4.turno_asignado where tenant_id = md5('kanten-e2e:tenant-a')::uuid") === "16", "Publicación parcial: la segunda semana publica solo lunes a miércoles (6 turnos más)");
  await foto(p, "24_publicada_parcial");
  fallo = null;
} catch (e) {
  fallo = e;
  console.log("FALLA recorrido 1:", e.message.split("\n").slice(0,4).join(" | "));
  await foto(p, "99_fallo_1");
}
await nav.close();
console.log(`${resultados.filter((r) => r.cond).length}/${resultados.length} comprobaciones`);
process.exit(fallo || resultados.some((r) => !r.cond) ? 1 : 0);
