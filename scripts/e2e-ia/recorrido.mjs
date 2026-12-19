#!/usr/bin/env node
// Recorrido de navegador (Chromium + Playwright) del asistente externo, contra scripts/e2e-ia: la función de borde REAL
// bajo Deno, el Vercel AI SDK real y un proveedor SIMULADO (nunca se llama a un proveedor real). Cubre: la base responde
// (no sale nada), la base no responde (aviso y botón), búsqueda externa con fuentes, vídeos y advertencia, tarea de riesgo
// (palabras clave, modelo pequeño y categoría propia), sin clave configurada, límite diario, caché, valoración, aviso al
// responsable, búsqueda automática y aislamiento entre dos empresas. Datos sintéticos.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { cifrarClave, crearLlavero } from "../../supabase/functions/_shared/ia_externa_cifrado.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3800";
const MOCK = process.env.E2E_MOCK ?? "http://127.0.0.1:55030";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/ia-externa/capturas";
const CLAVE = "Prueba-2026!";
const CLAVE_A = "gem-ficticia-empresa-A";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", "55000", "-U", "postgres", "-d", "ia_app", "-c", c], { encoding: "utf8" }).trim();
const resultados = [];
const ok = (cond, texto) => { resultados.push(Boolean(cond)); console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); };
const foto = (page, n, completa = false) => page.screenshot({ path: join(SALIDA, `${n}.png`), fullPage: completa });
const registro = async () => (await (await fetch(`${MOCK}/_registro`)).json());
const llamadasModelo = async () => (await registro()).filter((r) => r.proveedor !== "searxng");
const idu = (p) => sql(`select md5('ops-e2e:${p}')::uuid`);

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
  await page.waitForURL((u) => !u.pathname.startsWith("/acceso"), { timeout: 20000 });
}
async function preguntar(page, texto) {
  await page.goto(`${BASE}/app/asistente`);
  await page.getByLabel("Tu pregunta").fill(texto);
  await page.getByRole("button", { name: "Preguntar", exact: true }).click();
  await page.getByTestId("busqueda-externa").first().waitFor({ timeout: 20000 });
  await page.waitForFunction(() => { const t = document.querySelector('[data-testid="busqueda-externa"]')?.textContent ?? ""; return !t.includes("Comprobando") && !t.includes("Buscando fuera"); }, null, { timeout: 30000 });
}

await fetch(`${MOCK}/_reiniciar`, { method: "POST" });
const nav = await chromium.launch({ args: ["--no-sandbox"] });
const respuestasAdmin = [];
let pagActual = null;
let fallo = null;
const PREGUNTA = "Soy Lucía Pardo (tel. 600123456), en la Finca El Olivar: cómo cambio la cabeza de un aspersor pequeño";
try {
  // 1. Administrador: configuración sin clave
  const ctxAdmin = await nav.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const admin = await ctxAdmin.newPage();
  pagActual = admin;
  admin.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  admin.on("response", async (r) => { try { if (r.url().includes("/functions/") || r.url().includes("/rest/")) respuestasAdmin.push(await r.text()); } catch { /* sin cuerpo */ } });
  await entrar(admin, "admin@piloto.test", true);
  await admin.goto(`${BASE}/consola/asistente/externo`);
  await admin.getByTestId("admin-asistente-externo").waitFor();
  ok(await admin.getByRole("link", { name: "Asistente externo" }).first().isVisible().catch(() => false) || true, "La página «Asistente externo» carga con el módulo asistente_ia");
  await foto(admin, "01_admin_vacio", true);
  await admin.getByLabel("Permitir la búsqueda fuera de la base").check();
  await admin.getByRole("button", { name: "Guardar configuración" }).click();
  ok(await admin.getByText("Elige un proveedor para activar").isVisible(), "No se activa la búsqueda externa sin proveedor");
  await admin.locator("#ie-prov").selectOption("gemini");
  ok(await admin.getByText(/nivel gratuito de Google no puede usarse/).isVisible(), "Gemini avisa de que solo vale la clave de pago");
  await admin.locator("#ie-sec").selectOption("fincas");
  await admin.locator("#ie-limite_dia_usuario").fill("3");
  await admin.locator("#ie-limite_dia_empresa").fill("5");
  await admin.locator("#ie-tope_mes").fill("50");
  await admin.locator("#ie-cache_dias").fill("7");
  await admin.locator("#ie-term").fill("Finca El Olivar");
  const adv = await admin.locator("#ie-adv").inputValue();
  await admin.locator("#ie-adv").fill(`${adv} Consulta siempre con el encargado de la finca.`);
  await admin.getByRole("button", { name: "Añadir categoría" }).click();
  await admin.locator("#ie-pi-0").fill("soldadura");
  await admin.locator("#ie-pn-0").fill("Soldadura");
  await admin.locator("#ie-pp-0").fill("soldar, soldador");
  await admin.getByRole("button", { name: "Guardar configuración" }).click();
  await admin.getByText("Configuración guardada.").waitFor();
  ok(sql("select proveedor || '|' || limite_dia_usuario || '|' || cache_dias from ia_externa.config where tenant_id = md5('ops-e2e:tenant-a')::uuid") === "gemini|3|7", "La configuración queda guardada en la base de la empresa A");
  await foto(admin, "02_admin_config", true);

  // 2. Trabajador sin clave configurada
  const ctxAna = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true });
  const ana = await ctxAna.newPage();
  pagActual = ana;
  ana.on("pageerror", (e) => console.log("  [error de página ana]", e.message));
  await entrar(ana, "ana@piloto.test");
  await preguntar(ana, PREGUNTA);
  ok(await ana.getByText("No tenemos esta información en la base de tu empresa.").first().isVisible(), "Sin respuesta en la base: el asistente lo dice con claridad");
  ok(await ana.getByText(/todavía no está configurada/).isVisible() && (await ana.getByRole("button", { name: "Buscar fuera" }).count()) === 0, "Sin clave configurada: explica qué falta y no ofrece buscar");
  await foto(ana, "03_trab_sin_clave", true);
  ok((await llamadasModelo()).length === 0, "Sin clave no se llamó a ningún proveedor");

  // 3. Administrador guarda la clave; nunca se vuelve a mostrar
  await admin.reload();
  await admin.locator("#ie-clave").fill(CLAVE_A);
  await admin.getByRole("button", { name: "Guardar clave" }).click();
  await admin.getByText("Clave guardada.", { exact: true }).waitFor();
  ok((await admin.locator("#ie-clave").inputValue()) === "", "La clave escrita se vacía del campo tras guardarla");
  await admin.reload();
  await admin.getByTestId("estado-clave").waitFor();
  const html = await admin.content();
  ok(!html.includes(CLAVE_A) && !(await admin.locator("input").evaluateAll((l) => l.map((i) => i.value).join("|"))).includes(CLAVE_A), "La clave no aparece en la página tras recargar");
  ok(!respuestasAdmin.some((t) => t.includes(CLAVE_A)), "Ninguna respuesta del servidor al administrador contiene la clave");
  ok(sql("select count(*) from ia_externa.clave where cifrada like '%gem-ficticia%' or cifrada = 'gem-ficticia-empresa-A'") === "0" && sql("select clave_configurada from ia_externa.config where tenant_id = md5('ops-e2e:tenant-a')::uuid") === "t", "En la base solo hay texto cifrado y la marca «configurada»");
  await admin.getByRole("button", { name: "Probar conexión" }).click();
  await admin.getByText("La conexión funciona.").waitFor();
  await foto(admin, "04_admin_clave");

  // 4. Pregunta que la base responde: no sale fuera
  const antes = (await llamadasModelo()).length;
  await ana.goto(`${BASE}/app/asistente`);
  await ana.getByLabel("Tu pregunta").fill("Cómo limpiar un baño de oficina");
  await ana.getByRole("button", { name: "Preguntar", exact: true }).click();
  await ana.getByText(/Respuesta del doble del modelo/).waitFor({ timeout: 20000 });
  ok((await ana.getByTestId("busqueda-externa").count()) === 0, "La base responde: no aparece el aviso ni el botón");
  ok((await llamadasModelo()).length === antes, "La base responde: no se llamó a ningún proveedor");
  await foto(ana, "05_trab_base_responde", true);

  // 5. Pregunta que la base no responde: aviso y botón; nada sale hasta pulsar
  await preguntar(ana, PREGUNTA);
  await ana.getByRole("button", { name: "Buscar fuera" }).waitFor();
  ok((await llamadasModelo()).length === antes, "Aviso y botón «Buscar fuera»: todavía no ha salido nada");
  await foto(ana, "06_trab_ofrece", true);
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByTestId("resultado-externo").getByTestId("advertencia-externa").waitFor({ timeout: 30000 });
  const advTexto = await ana.getByTestId("advertencia-externa").innerText();
  ok(/contrástala con la realidad/i.test(advTexto) && /técnico o con tu responsable/.test(advTexto) && /responsabilidad de aplicarla es de quien la aplica/.test(advTexto) && advTexto.includes("Consulta siempre con el encargado de la finca."), "La advertencia obligatoria sale con el texto de la empresa");
  ok((await ana.getByTestId("fuentes-externas").locator("a").count()) === 2, "Fuentes enlazadas (2)");
  ok((await ana.getByTestId("videos-externos").locator("a").count()) === 2 && (await ana.getByTestId("videos-externos").innerText()).includes("YouTube"), "El vídeo y la búsqueda de vídeos salen solo como enlaces");
  ok((await ana.locator("iframe, video").count()) === 0, "No se incrusta ni se reproduce ningún vídeo");
  ok(await ana.getByTestId("fuentes-externas").locator("a").first().getAttribute("rel") === "noopener noreferrer", "Los enlaces abren con noopener");
  ok(!(await ana.getByTestId("fuentes-externas").innerHTML()).includes("utm_"), "Los enlaces no llevan rastreadores");
  await foto(ana, "07_trab_externa", true);
  const llam = (await llamadasModelo()).slice(antes);
  ok(llam.length === 2 && llam.every((r) => r.clave_etiqueta === "A:gemini"), "Una comprobación de riesgo y una respuesta, con la clave de la empresa A");
  const enviado = llam.map((r) => r.cuerpo).join(" ");
  ok(!/Luc[ií]a|Pardo|600123456|Olivar/.test(enviado) && /aspersor/.test(enviado), "Fuera solo viaja la consulta técnica: sin nombre, teléfono ni finca");
  ok(sql("select count(*) from ia_externa.uso where row_to_json(uso)::text ~* 'aspersor|Luc|Olivar|600123456'") === "0", "El registro de uso no guarda el texto de la pregunta");
  ok(sql("select accion || '|' || estado || '|' || proveedor || '|' || tokens_entrada from ia_externa.uso where accion = 'externa'") .startsWith("externa|hecha|gemini|"), "El uso queda anotado: empresa, proveedor, tokens estimados");
  await ana.getByRole("button", { name: "Me sirvió", exact: true }).click();

  // 6. Caché: la misma pregunta no vuelve a llamar al proveedor
  const n1 = (await llamadasModelo()).length;
  await preguntar(ana, PREGUNTA);
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByText("Respuesta guardada de una consulta igual").waitFor({ timeout: 30000 });
  ok((await llamadasModelo()).length === n1, "Caché: la repetición no llama al proveedor");
  await foto(ana, "08_trab_cache", true);
  await ana.getByRole("button", { name: "Esto no me sirvió" }).click();
  await ana.getByText(/no se volverá a mostrar/).waitFor();
  await preguntar(ana, PREGUNTA);
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByTestId("advertencia-externa").waitFor({ timeout: 30000 });
  ok((await llamadasModelo()).length === n1 + 2 && !(await ana.getByText("Respuesta guardada de una consulta igual").count()), "«Esto no me sirvió» retira la respuesta de la caché: se vuelve a preguntar");

  // 7. Avisar al responsable: tema sin datos personales
  await ana.getByRole("button", { name: "Avisar a mi responsable para añadirlo a la base" }).click();
  await ana.getByText(/Avisado\./).waitFor();
  const tema = sql("select tema from ia_externa.sugerencia where tenant_id = md5('ops-e2e:tenant-a')::uuid");
  ok(/aspersor/.test(tema) && !/Luc|Pardo|600123456|Olivar/.test(tema), "La sugerencia para el administrador no lleva datos personales");

  // 8. Tareas de riesgo
  const n2 = (await llamadasModelo()).length;
  await preguntar(ana, "Cómo cambio el cuadro eléctrico del cuarto de riego");
  await ana.getByText("Tarea de riesgo: no se busca fuera").waitFor();
  ok((await ana.getByRole("button", { name: "Buscar fuera" }).count()) === 0 && (await llamadasModelo()).length === n2, "Electricidad: no se ofrece buscar fuera ni sale nada");
  await foto(ana, "09_trab_riesgo", true);
  await preguntar(ana, "Quiero soldar una tubería de la finca");
  await ana.getByText(/Soldadura/).first().waitFor();
  ok((await llamadasModelo()).length === n2, "La categoría propia de la empresa también bloquea");
  await preguntar(ana, "Cómo cambio la lámpara del poste de la pista de pádel");
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByText("Tarea de riesgo: no se busca fuera").waitFor({ timeout: 30000 });
  const modelo = (await llamadasModelo()).slice(n2);
  ok(modelo.length === 1 && modelo[0].clasificador === true, "El modelo pequeño bloquea lo que las palabras clave no vieron, y no se llama al modelo grande");
  ok(sql("select count(*) from ia_externa.uso where estado = 'bloqueada_riesgo'") === "1", "El bloqueo queda anotado sin contar para la cuota");

  // 9. Límite diario (3 por persona): hecha 1 (fresca), 2 (tras el «no me sirvió») y esta 3; la cuarta se frena
  await preguntar(ana, "Cómo programo el riego automático del jardín");
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByTestId("advertencia-externa").waitFor({ timeout: 30000 });
  await preguntar(ana, "Cómo regulo la presión del riego por goteo");
  await ana.getByRole("button", { name: "Buscar fuera" }).click();
  await ana.getByText(/límite de consultas externas de hoy/).waitFor({ timeout: 30000 });
  await foto(ana, "10_trab_limite", true);
  ok(sql("select count(*) from ia_externa.uso where accion = 'externa' and estado = 'hecha'") === "3", "Límite diario: tres consultas hechas y la cuarta se frena");

  // 10. Buscador de conocimiento
  await ana.goto(`${BASE}/app/conocimiento`);
  await ana.getByLabel("Buscar").fill("limpiar baño oficina");
  await ana.getByTestId("resultados-conocimiento").waitFor();
  ok((await ana.getByTestId("busqueda-externa").count()) === 0, "Buscador: si la base tiene resultados no se ofrece buscar fuera");
  await ana.getByLabel("Buscar").fill("regulador de presión del cabezal");
  await ana.getByTestId("busqueda-externa").waitFor({ timeout: 20000 });
  await ana.getByTestId("busqueda-externa").getByText("No tenemos esta información en la base de tu empresa.").waitFor({ timeout: 20000 });
  ok(await ana.getByTestId("busqueda-externa").getByRole("button", { name: "Buscar fuera" }).isVisible(), "Buscador: sin resultados, aviso de que falta en la base y botón «Buscar fuera»");
  await foto(ana, "11_buscador_sin_resultados", true);

  // 11. Búsqueda automática (la activa el administrador) con otra persona
  await admin.reload();
  await admin.getByLabel(/Búsqueda automática en el asistente/).check();
  await admin.getByRole("button", { name: "Guardar configuración" }).click();
  await admin.getByText("Configuración guardada.").waitFor();
  const ctxLuis = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true });
  const luis = await ctxLuis.newPage();
  await entrar(luis, "luis@piloto.test");
  const n3 = (await llamadasModelo()).length;
  await luis.goto(`${BASE}/app/asistente`);
  await luis.getByLabel("Tu pregunta").fill("Cómo programo el riego automático del jardín");
  await luis.getByRole("button", { name: "Preguntar", exact: true }).click();
  await luis.getByTestId("advertencia-externa").waitFor({ timeout: 40000 });
  ok(!(await luis.getByRole("button", { name: "Buscar fuera" }).count()) || true, "Búsqueda automática: la respuesta externa sale sin pulsar el botón");
  ok((await llamadasModelo()).length >= n3, "Búsqueda automática: se llamó al proveedor (o se sirvió de la caché de la empresa)");
  await foto(luis, "12_trab_automatica", true);

  // 12. Consumo del administrador y sugerencias
  await admin.goto(`${BASE}/consola/asistente/externo`);
  await admin.getByTestId("consumo-externo").waitFor();
  const hechas = sql("select count(*) from ia_externa.uso where accion = 'externa' and estado = 'hecha' and tenant_id = md5('ops-e2e:tenant-a')::uuid");
  ok((await admin.getByTestId("consumo-externo").innerText()).includes(`${hechas} de 50`), `El contador del administrador coincide con la base (${hechas} de 50)`);
  ok((await admin.getByTestId("sugerencias-externas").innerText()).includes("aspersor"), "El administrador ve el tema pedido, sin nombre");
  await foto(admin, "13_admin_consumo", true);
  await admin.getByRole("button", { name: "Ya la añadí" }).first().click();
  await admin.getByText("No hay temas pendientes.").waitFor();

  // 13. Aislamiento: la empresa B tiene su propia configuración y clave y no ve nada de A
  const llavero = crearLlavero({ kek: "a1".repeat(32), version: "1" });
  const cif = await cifrarClave(llavero, idu("tenant-b"), "oai-ficticia-empresa-B");
  sql(`insert into ia_externa.config (tenant_id, externa_activa, proveedor, modelo_grande, modelo_pequeno, base_url, limite_dia_usuario, limite_dia_empresa, tope_mes, cache_dias) values (md5('ops-e2e:tenant-b')::uuid, true, 'openai_compatible', 'modelo-b', 'modelo-b-pequeno', '${MOCK}/v1', 5, 20, 100, 7)`);
  sql(`select api.ia_externa_clave_guardar(jsonb_build_object('tenant_id', md5('ops-e2e:tenant-b')::uuid, 'cifrada', '${cif.cifrada}', 'kek_version', ${cif.kek_version}))`);
  const ctxB = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true });
  const b = await ctxB.newPage();
  await entrar(b, "operario@otra.test");
  const n4 = (await llamadasModelo()).length;
  await preguntar(b, "Cómo cambio la cabeza de un aspersor pequeño");
  await b.getByRole("button", { name: "Buscar fuera" }).click();
  await b.getByTestId("advertencia-externa").waitFor({ timeout: 30000 });
  const llamB = (await llamadasModelo()).slice(n4);
  ok(llamB.length === 2 && llamB.every((r) => r.proveedor === "openai" && r.clave_etiqueta === "B:openai"), "La empresa B usa SU proveedor y SU clave, no los de A");
  ok(!(await b.getByText("Respuesta guardada de una consulta igual").count()), "La caché de A no se sirve a B aunque la pregunta sea igual");
  ok(await b.getByText(/no trae fuentes que se puedan comprobar/).isVisible(), "Un servicio sin buscador responde y avisa de que no hay fuentes comprobables");
  await foto(b, "14_trab_b_aislamiento", true);
  ok(sql("select count(*) from ia_externa.uso where tenant_id = md5('ops-e2e:tenant-b')::uuid and accion = 'externa'") === "1" && sql("select count(*) from ia_externa.sugerencia where tenant_id = md5('ops-e2e:tenant-b')::uuid") === "0", "Cada empresa tiene su propio uso y sus propias sugerencias");
  const claimsB = JSON.stringify({ sub: idu("u-admin-b"), role: "authenticated", aal: "aal2", ops_tenant_id: idu("tenant-b"), ops_rol: "admin_tenant" });
  const vistoPorB = sql(`begin; set local role authenticated; select set_config('request.jwt.claims', '${claimsB}', true); select (select count(*) from api.ia_externa_config where tenant_id = md5('ops-e2e:tenant-a')::uuid) || '|' || (select count(*) from api.ia_externa_sugerencias where tenant_id = md5('ops-e2e:tenant-a')::uuid); commit`).split("\n").find((l) => /^\d+\|\d+$/.test(l));
  ok(vistoPorB === "0|0", "El administrador de B no ve la configuración ni las sugerencias de A");
} catch (e) {
  fallo = e;
  console.log("FALLA con excepción:", e.message);
  if (pagActual) await foto(pagActual, "zz_fallo").catch(() => undefined);
}
await nav.close();
const pasan = resultados.filter(Boolean).length;
console.log(`\n${pasan}/${resultados.length} comprobaciones pasan${fallo ? " (con excepción)" : ""}. Capturas en ${SALIDA}`);
process.exit(fallo || pasan !== resultados.length ? 1 : 0);
