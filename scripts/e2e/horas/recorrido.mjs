// Recorrido en navegador de horas por cliente: administrador (todo), supervisor sin permiso (solo horas), supervisor con permiso de margen,
// operario (nada) y móvil. Exporta Excel y PDF y comprueba su contenido. Capturas a deviceScaleFactor 2.
import { readFileSync } from "node:fs";
import { chromium, BASE, SALIDA, contexto, entrar, foto, ok, resultados, sql } from "./comun.mjs";

const T = 60000;
const periodo = async (p) => {
  await p.locator("#f-desde").fill("2026-11-01"); await p.locator("#f-hasta").fill("2026-11-30");
  await p.getByRole("button", { name: "Calcular" }).click();
  await p.getByTestId("resumen-horas").waitFor();
};
const br = await chromium.launch();
try {
  // ---------------- Administrador
  const ctx = await contexto(br);
  const a = await ctx.newPage(); a.setDefaultTimeout(T);
  a.on("pageerror", (e) => console.log("ERROR DE PÁGINA", e.message));
  await entrar(a, "admin@piloto.test", true);
  await a.waitForURL(/consola/);
  await a.goto(`${BASE}/consola/rentabilidad`);
  await a.getByTestId("pagina-rentabilidad").waitFor();
  await periodo(a);
  await foto(a, "a01_informe_por_cliente", true);
  ok((await a.getByTestId("fila-informe").count()) === 4, "por cliente: tres clientes y la fila de lo sin imputar (Marta y Pablo)");
  const texto = await a.getByTestId("tabla-informe").innerText();
  ok(/Comunidad Los Pinos/.test(texto) && /Oficinas Delta/.test(texto) && /Clínica Norte/.test(texto), "aparecen los tres clientes de ejemplo");
  ok(await a.getByRole("columnheader", { name: "Margen" }).isVisible(), "el administrador ve la columna de margen");
  await a.getByRole("tab", { name: "Por servicio" }).click();
  await foto(a, "a02_informe_por_servicio", true);
  await a.getByRole("tab", { name: "Por sede" }).click();
  await foto(a, "a03_informe_por_sede");
  await a.getByRole("tab", { name: "Por mes" }).click();
  await foto(a, "a04_informe_por_mes");
  await a.getByRole("tab", { name: "Coste y ventas" }).click();
  await a.getByTestId("tabla-ventas").waitFor();
  await foto(a, "a05_coste_frente_a_ventas");
  const ventas = await a.getByTestId("tabla-ventas").innerText();
  ok(/Noviembre|noviembre/.test(ventas) && /%/.test(ventas), "coste de personal frente a ventas calcula el porcentaje del mes");
  // detalle por persona
  await a.getByLabel("Detalle por persona").check();
  await a.getByRole("button", { name: "Calcular" }).click();
  await a.getByRole("tab", { name: "Por persona" }).click();
  await a.getByTestId("tabla-personas").waitFor();
  await foto(a, "a06_detalle_por_persona");
  ok((await a.getByTestId("tabla-personas").innerText()).includes("Ana Ruiz"), "el detalle por persona trae los nombres");
  // filtros: servicio y sede
  await a.getByRole("tab", { name: "Por servicio" }).click();
  await a.locator("#f-cliente").selectOption({ label: "Oficinas Delta (ejemplo)" });
  await a.getByRole("button", { name: "Calcular" }).click();
  await a.waitForTimeout(800);
  ok((await a.getByTestId("fila-informe").count()) === 2, "filtrar por cliente deja sus dos servicios");
  await foto(a, "a07_filtro_cliente");
  await a.locator("#f-cliente").selectOption({ label: "Todos" });
  await a.getByRole("button", { name: "Calcular" }).click();
  // exportaciones
  const [dx] = await Promise.all([a.waitForEvent("download"), a.getByTestId("exportar-excel").click()]);
  const rx = SALIDA + "/rentabilidad.xlsx"; await dx.saveAs(rx);
  const bx = readFileSync(rx);
  ok(bx.subarray(0, 2).toString() === "PK" && bx.length > 3000, `Excel descargado (${bx.length} bytes)`);
  const [dp] = await Promise.all([a.waitForEvent("download"), a.getByTestId("exportar-pdf").click()]);
  const rp = SALIDA + "/rentabilidad.pdf"; await dp.saveAs(rp);
  const bp = readFileSync(rp);
  ok(bp.subarray(0, 5).toString() === "%PDF-" && bp.length > 3000, `PDF descargado (${bp.length} bytes)`);

  // servicios
  await a.goto(`${BASE}/consola/rentabilidad/servicios`);
  await a.getByTestId("pagina-servicios").waitFor();
  await a.getByTestId("tarjeta-cliente").first().waitFor();
  await foto(a, "b01_clientes_y_servicios", true);
  await a.getByTestId("poner-tarifa").first().click();
  await foto(a, "b02_tarifa");
  await a.getByRole("button", { name: "Cancelar" }).click();
  await a.getByTestId("nuevo-servicio").first().click();
  await foto(a, "b03_nuevo_servicio");
  await a.getByRole("button", { name: "Cancelar" }).click();

  // imputación
  await a.goto(`${BASE}/consola/rentabilidad/imputacion`);
  await a.getByTestId("pagina-imputacion").waitFor();
  await a.locator("#i-desde").fill("2026-11-01"); await a.locator("#i-hasta").fill("2026-11-30");
  await a.getByRole("button", { name: "Ver", exact: true }).click();
  await a.getByTestId("tabla-imputaciones").waitFor();
  await foto(a, "c01_imputacion", true);
  const sin = a.getByTestId("fila-imputacion").filter({ hasText: "Sin imputar" });
  ok((await sin.count()) > 0, "hay horas sin imputar (Marta y Pablo no tenían turno)");
  await sin.filter({ hasText: "Marta" }).first().getByRole("button", { name: "Corregir" }).click();
  await a.locator("#co-destino").selectOption({ label: "Mantenimiento con cuota fija" });
  await a.locator("#co-min").fill("120");
  await a.locator("#co-motivo").fill("Trabajo en la clínica registrado por el supervisor");
  await foto(a, "c02_corregir");
  await a.getByRole("button", { name: "Registrar corrección" }).click();
  await a.getByTestId("tabla-correcciones").waitFor();
  ok(Number(sql("select count(*) from horas.correccion where motivo like 'Trabajo en la clínica%'")) === 2, "la corrección guardó dos filas (resta y suma) y no tocó el libro");
  ok(Number(sql("select count(*) from ledger.evento where tenant_id = md5('kanten-e2e:tenant-a')::uuid and event_type like 'correccion.%'")) === 0, "el libro inalterable no recibió ninguna corrección");
  await foto(a, "c03_correccion_registrada", true);
  await a.getByRole("button", { name: "Deshacer" }).first().click();
  await a.locator("#rv-motivo").fill("Era del otro cliente, lo deshago");
  await a.getByRole("button", { name: "Deshacer", exact: true }).last().click();
  await a.waitForTimeout(1000);
  ok(Number(sql("select count(*) from horas.correccion where tipo = 'reversion'")) >= 1, "deshacer añadió una reversión sin borrar nada");
  await foto(a, "c04_correccion_deshecha", true);

  // ajustes
  await a.goto(`${BASE}/consola/rentabilidad/ajustes`);
  await a.getByTestId("pagina-ajustes").waitFor();
  await a.getByTestId("costes-persona").waitFor();
  await foto(a, "d01_ajustes_y_costes", true);
  await ctx.close();

  // ---------------- Supervisor sin permiso de importes
  const cs = await contexto(br);
  const s = await cs.newPage(); s.setDefaultTimeout(T);
  await entrar(s, "supervisor@piloto.test");
  await s.waitForURL(/consola/);
  await s.goto(`${BASE}/consola/rentabilidad`);
  await s.getByTestId("pagina-rentabilidad").waitFor();
  await periodo(s);
  await foto(s, "e01_supervisor_sin_permiso", true);
  const ts = await s.getByTestId("tabla-informe").innerText();
  ok(!/€|Margen|Ingreso|Coste/.test(ts + await s.getByTestId("resumen-horas").innerText()), "el supervisor sin permiso no ve ningún importe en el informe");
  ok((await s.getByLabel("Detalle por persona").count()) === 0, "ni la opción de detalle por persona");
  ok((await s.getByTestId("exportar-excel").count()) === 1, "puede exportar horas");
  await s.goto(`${BASE}/consola/rentabilidad/ajustes`);
  await s.getByTestId("pagina-ajustes").waitFor();
  ok((await s.getByTestId("costes-persona").count()) === 0, "el supervisor sin permiso no ve los costes por hora");
  await foto(s, "e02_supervisor_ajustes");
  await s.goto(`${BASE}/consola/rentabilidad/servicios`);
  await s.getByTestId("pagina-servicios").waitFor();
  ok((await s.getByTestId("poner-tarifa").count()) === 0, "ni los botones de tarifa");
  await foto(s, "e03_supervisor_servicios");
  await cs.close();

  // ---------------- El administrador concede el margen al supervisor (no el coste por persona)
  sql(`update horas.ajuste set roles_ver_margen = '{admin_tenant,supervisor}' where tenant_id = md5('kanten-e2e:tenant-a')::uuid`);
  const c2 = await contexto(br);
  const s2 = await c2.newPage(); s2.setDefaultTimeout(T);
  await entrar(s2, "supervisor@piloto.test");
  await s2.waitForURL(/consola/);
  await s2.goto(`${BASE}/consola/rentabilidad`);
  await s2.getByTestId("pagina-rentabilidad").waitFor();
  await periodo(s2);
  await foto(s2, "f01_supervisor_con_margen", true);
  ok(/Margen/.test(await s2.getByTestId("resumen-horas").innerText()), "con permiso, el supervisor ve el margen");
  ok((await s2.getByLabel("Detalle por persona").count()) === 0, "pero no el detalle por persona");
  await c2.close();

  // ---------------- Operario
  const co = await contexto(br);
  const o = await co.newPage(); o.setDefaultTimeout(T);
  await entrar(o, "ana@piloto.test");
  await o.waitForTimeout(1500);
  await o.goto(`${BASE}/consola/rentabilidad`);
  await o.waitForTimeout(2500);
  await foto(o, "g01_operario");
  ok(!/Margen|Ingreso|Coste de personal/.test(await o.locator("body").innerText()), "el operario no ve importes aunque abra la dirección");
  await co.close();

  // ---------------- Móvil (390 px) del administrador
  const cm = await contexto(br, true);
  const m = await cm.newPage(); m.setDefaultTimeout(T);
  await entrar(m, "admin@piloto.test", true);
  await m.waitForURL(/consola/);
  await m.goto(`${BASE}/consola/rentabilidad`);
  await m.getByTestId("pagina-rentabilidad").waitFor();
  await periodo(m);
  await foto(m, "h01_movil_informe", true);
  const ancho = await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok(ancho, "en 390 px el informe no desborda la página (la tabla se desplaza dentro de su caja)");
  await m.goto(`${BASE}/consola/rentabilidad/imputacion`);
  await m.getByTestId("pagina-imputacion").waitFor();
  await foto(m, "h02_movil_imputacion", true);
  await cm.close();
} catch (e) {
  console.log("FALLO DEL RECORRIDO", e);
  ok(false, "el recorrido terminó sin excepciones");
} finally { await br.close(); }
const mal = resultados.filter((r) => !r.cond);
console.log(`\n${resultados.length - mal.length}/${resultados.length} comprobaciones pasan`);
process.exit(mal.length ? 1 : 0);
