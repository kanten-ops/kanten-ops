#!/usr/bin/env node
// Recorrido 2 (escritorio, administradora): contadores de horas y bolsa, ausencias (tipos, devengo, saldos, festivos),
// informe del periodo con exportación a CSV y Excel, cierre y bloqueo. Necesita haber pasado el recorrido 1.
import { readFileSync } from "node:fs";
import { BASE, SALIDA, chromium, contexto, entrar, foto, hoyMadrid, lunesDe, ok, ref, resultados, sql, sumar } from "./comun.mjs";

const nav = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await contexto(nav);
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("  [error de página]", e.message));
const l1 = sumar(lunesDe(hoyMadrid()), 7);
let fallo = null;
try {
  await entrar(p, "admin@piloto.test", true);
  await p.waitForURL("**/consola/planificacion");

  // ---- Contadores ----
  await p.goto(`${BASE}/consola/contadores`);
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.getByTestId("tabla-contadores").waitFor();
  const filaAna = p.locator("[data-testid=tabla-contadores] tbody tr", { hasText: "Ana Ruiz" });
  await filaAna.waitFor();
  await filaAna.getByText("32 h 30 min").waitFor();
  const t = await filaAna.innerText();
  ok(/40 h\/sem/.test(t) && /32 h 30 min/.test(t), "Contadores: Ana, contrato de 40 h, tiene 32 h 30 min planificadas (5 jornadas de 7 h con 30 min de descanso)");
  await foto(p, "30_contadores");
  await filaAna.getByRole("button", { name: "Contrato" }).click();
  await p.getByLabel("Horas a la semana").fill("35");
  await p.getByLabel("Motivo").fill("Reducción de jornada (ejemplo)");
  await foto(p, "31_contrato_dialogo");
  await p.getByRole("button", { name: "Guardar contrato" }).click();
  await p.getByText(/Contrato de Ana Ruiz.*guardado/).waitFor();
  ok(sql("select count(*) from horario.contrato_horas where worker_ref = (select worker_ref from core.trabajador where id = md5('ops-e2e:t-ana')::uuid)") === "2", "Contrato: el cambio añade una versión con fecha de efecto (queda el historial)");
  await p.getByRole("button", { name: "Cerrar semana" }).click();
  await p.getByText(/cerrada/).waitFor();
  await foto(p, "32_contadores_semana_cerrada");
  await p.locator("[data-testid=tabla-contadores] tbody tr", { hasText: "Luis Prado" }).getByRole("button", { name: "Bolsa" }).click();
  await p.getByLabel("Movimiento").selectOption("ajuste");
  await p.getByLabel(/^Minutos/).fill("90");
  await p.getByLabel(/^Motivo/).fill("Horas de formación (ejemplo)");
  await p.getByRole("button", { name: "Registrar movimiento" }).click();
  await p.getByText(/Bolsa de Luis Prado.*actualizada/).waitFor();
  ok(sql("select coalesce(sum(minutos),0) from horario.bolsa_apunte where tipo = 'ajuste'") === "90", "Bolsa de horas: el ajuste manual con motivo queda en el libro de la bolsa");
  await p.locator("[data-testid=tabla-contadores] tbody tr", { hasText: "Luis Prado" }).getByRole("button", { name: "Bolsa" }).click();
  await p.getByTestId("tabla-bolsa").waitFor();
  await foto(p, "33_bolsa_dialogo");
  await p.getByRole("dialog").getByRole("button", { name: "Cerrar", exact: true }).click();

  // ---- Ausencias: tipos, devengo, saldos, festivos ----
  await p.goto(`${BASE}/consola/ausencias`);
  await p.getByRole("tab", { name: "Tipos de permiso" }).click();
  await p.getByRole("button", { name: "Crear los tipos básicos" }).click();
  await p.getByTestId("tabla-tipos").waitFor();
  await foto(p, "40_tipos_ausencia");
  await p.getByRole("button", { name: "Nuevo tipo" }).click();
  await p.getByLabel("Nombre").fill("Cita médica (ejemplo)");
  await p.getByLabel("Código", { exact: true }).fill("cita_medica");
  await p.getByLabel("Admite horas").check();
  await p.getByLabel("Retribuido").check();
  await foto(p, "41_tipo_formulario");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(sql("select count(*) from horario.tipo_ausencia where codigo = 'cita_medica' and permite_horas") === "1", "Tipos de permiso: la empresa crea un tipo propio que admite horas");

  await p.getByRole("tab", { name: "Devengo" }).click();
  await p.getByRole("button", { name: "Nuevo plan" }).click();
  await p.getByLabel("Nombre").fill("Vacaciones 22 días (ejemplo)");
  await p.getByLabel("Días al año").fill("22");
  await p.getByLabel("Arrastre máximo al año siguiente").fill("5");
  await p.getByRole("button", { name: "Añadir tramo" }).click();
  await foto(p, "42_plan_devengo");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.getByRole("button", { name: "Devengar hoy" }).click();
  await p.getByText(/Devengo de hoy aplicado/).waitFor();
  await foto(p, "43_devengo");
  await p.getByRole("tab", { name: "Saldos" }).click();
  await p.getByTestId("tabla-saldos").waitFor();
  await foto(p, "44_saldos");
  const saldoAna = await p.locator("[data-testid=tabla-saldos] tbody tr", { hasText: "Ana Ruiz" }).innerText();
  ok(/\d/.test(saldoAna), "Saldos: se ve el saldo de vacaciones de cada persona");
  await p.getByRole("tab", { name: "Festivos" }).click();
  await p.getByRole("button", { name: /Cargar festivos/ }).click();
  await p.getByText(/Festivos nacionales/).waitFor();
  await p.getByTestId("tabla-festivos").waitFor();
  await foto(p, "45_festivos");

  // ---- Informe del periodo ----
  await p.goto(`${BASE}/consola/informes`);
  await p.getByLabel("Desde").fill(l1);
  await p.getByLabel("Hasta").fill(sumar(l1, 6));
  await p.getByRole("button", { name: "Generar informe" }).click();
  await p.getByTestId("tabla-informe").waitFor();
  const inf = await p.getByTestId("tabla-informe").innerText();
  ok(/Ana Ruiz/.test(inf) && /32 h 30 min/.test(inf), "Informe: horas planificadas de Ana (32 h 30 min) frente a fichadas");
  await foto(p, "50_informe");
  const [dCsv] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Exportar CSV" }).click()]);
  await dCsv.saveAs(`${SALIDA}/informe_resumen.csv`);
  const csv = readFileSync(`${SALIDA}/informe_resumen.csv`, "utf8");
  ok(csv.startsWith("\uFEFFPersona;") && /Ana Ruiz/.test(csv), "Exportación CSV: separador punto y coma, BOM y la fila de Ana");
  const [dXls] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), p.getByRole("button", { name: "Exportar Excel" }).click()]);
  await dXls.saveAs(`${SALIDA}/informe.xlsx`);
  ok(readFileSync(`${SALIDA}/informe.xlsx`).subarray(0, 2).toString() === "PK", "Exportación Excel: libro .xlsx válido");
  await p.getByRole("button", { name: "Cerrar periodo" }).click();
  await p.getByText(/Periodo cerrado y bloqueado/).waitFor();
  await foto(p, "51_periodo_cerrado");
  ok(sql("select count(*) from api.periodos where estado = 'cerrado'") === "1", "Cierre: el periodo queda cerrado con su huella");
  // Bloqueo: crear un turno en una fecha cerrada es rechazado
  await p.goto(`${BASE}/consola/planificacion`);
  await p.getByRole("button", { name: "Semana siguiente" }).click();
  await p.locator("[data-testid=turno]").first().waitFor();
  await p.locator(`[data-testid=celda][data-clave="${ref("t-marta")}"][data-fecha="${sumar(l1, 4)}"]`).getByRole("button", { name: /Añadir turno/ }).click();
  await p.getByLabel("Empieza").fill("08:00");
  await p.getByLabel("Termina").fill("12:00");
  await p.getByRole("button", { name: "Crear turno" }).click();
  await p.getByText(/cerrado/i).first().waitFor();
  ok(true, "Bloqueo: añadir un turno en un periodo cerrado es rechazado con un mensaje claro");
  await foto(p, "52_bloqueo_periodo");
  await p.keyboard.press("Escape");
  await p.goto(`${BASE}/consola/informes`);
  await p.getByLabel("Desde").fill(l1);
  await p.getByLabel("Hasta").fill(sumar(l1, 6));
  await p.getByRole("button", { name: "Generar informe" }).click();
  await p.getByRole("button", { name: "Reabrir" }).click();
  await p.getByLabel("Motivo").fill("Corregir un turno (ejemplo)");
  await p.getByRole("dialog").getByRole("button", { name: "Reabrir" }).click();
  await p.getByText(/Periodo reabierto\. Queda/).waitFor();
  ok(sql("select estado from api.periodos limit 1") === "reabierto", "Reabrir: el administrador reabre con motivo y queda anotado");
} catch (e) {
  fallo = e;
  console.log("FALLA recorrido 2:", e.message.split("\n").slice(0, 4).join(" | "));
  await foto(p, "99_fallo_2");
}
await nav.close();
console.log(`${resultados.filter((r) => r.cond).length}/${resultados.length} comprobaciones`);
process.exit(fallo || resultados.some((r) => !r.cond) ? 1 : 0);
