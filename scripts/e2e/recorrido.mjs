#!/usr/bin/env node
// Recorrido de extremo a extremo en un navegador real (Chromium con Playwright) contra la app de
// Next, el servidor simulado y la base local app_ops (scripts/e2e/preparar.sh y
// scripts/e2e/servidor-simulado.mjs deben estar en marcha). Hace lo que hará una empresa:
//   1. la administradora entra con segundo factor, crea puestos y un equipo, planifica la semana de
//      una sede con una rejilla (crear, mover arrastrando, borrar, filtrar), ve el aviso de descanso
//      y la publica;
//   2. otra empresa no ve nada de la primera;
//   3. la trabajadora ve su turno en el móvil (390 px), ficha la entrada SIN RED, recupera la red y el
//      evento llega al libro ligado al turno; ficha la salida y pide vacaciones;
//   4. el supervisor aprueba la solicitud;
//   5. (integración) la base de conocimiento, el chat del asistente (con el DOBLE del modelo), la pantalla de
//      facturación dentro de la consola con Stripe SIMULADO, el cierre de sesión que borra el contenido propio
//      del dispositivo, las cuatro empresas de demostración y la comprobación de que una empresa sin el
//      módulo contratado no ve esa función en el menú, no la abre y no puede usarla por la API.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación y capturas en el directorio de salida.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";
import { cuentaMas, cuentaMenu, irMas, irMenu } from "./menu.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/integracion";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c", c], { encoding: "utf8" }).trim();
const resultados = [];
function ok(cond, texto) {
  resultados.push({ cond: Boolean(cond), texto });
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });

const PILOTO = "(select id from core.tenant where nombre = 'Empresa Piloto Simulada')";
const hoyMadrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
const sumar = (f, n) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ref = (id) => sql(`select worker_ref from core.trabajador where id = md5('ops-e2e:${id}')::uuid`);

async function entrar(page, correo, conSegundoFactor = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (conSegundoFactor) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await foto(page, "02_segundo_factor_escritorio");
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

async function arrastrar(page, origen, destino) {
  const a = await origen.boundingBox();
  const b = await destino.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
  await page.mouse.up();
}

async function crearTurno(page, clave, fecha, { puesto, ini, fin, nota }) {
  await page.locator(`[data-testid=celda][data-clave="${clave}"][data-fecha="${fecha}"]`).getByRole("button", { name: /Añadir turno/ }).click();
  if (puesto) await page.getByLabel("Puesto").last().selectOption({ label: puesto });
  await page.getByLabel("Empieza").fill(ini);
  await page.getByLabel("Termina").fill(fin);
  if (nota) await page.getByLabel("Nota para quien lo hace").fill(nota);
  await page.getByRole("button", { name: "Crear turno" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
}


const SERVIDOR = process.env.E2E_SERVIDOR ?? "http://127.0.0.1:54321";
// El token de acceso que guarda la sesión de Supabase en el navegador.
const tokenDe = (page) => page.evaluate(() => {
  const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token"));
  return k ? JSON.parse(localStorage.getItem(k)).access_token : null;
});
// Filas de contenido propio de empresa guardadas en IndexedDB del dispositivo (-1 si la base no existe).
const propiosLocales = (page) => page.evaluate(() => new Promise((resolve) => {
  const abrir = indexedDB.open("ops-conocimiento");
  abrir.onerror = () => resolve(-1);
  abrir.onsuccess = () => {
    const db = abrir.result;
    if (!db.objectStoreNames.contains("documentos")) { db.close(); return resolve(-1); }
    const r = db.transaction("documentos").objectStore("documentos").getAll();
    r.onsuccess = () => { db.close(); resolve(r.result.filter((x) => x.coleccion === "kb-propios").length); };
    r.onerror = () => { db.close(); resolve(-1); };
  };
}));
const llamarApi = async (token, nombre, cuerpo) => {
  const r = await fetch(`${SERVIDOR}/rest/v1/rpc/${nombre}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
  return { estado: r.status, cuerpo: await r.json().catch(() => ({})) };
};

const navegador = await chromium.launch({ args: ["--no-sandbox"] });
const hoy = hoyMadrid();
// La rejilla muestra una semana de lunes a domingo: un día «cercano» que cayera en la semana siguiente (viernes, sábado o domingo) no está en pantalla.
// Se toma entonces el mismo desplazamiento hacia atrás, para que el recorrido se pueda ejecutar cualquier día de la semana.
const diaDeLaSemana = (f) => ((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const cercano = (f, n) => (diaDeLaSemana(f) + n <= 7 ? sumar(f, n) : sumar(f, -n));
const manana = cercano(hoy, 1);
let fallo = null;
let paginaActual = null;

try {
  // =========================================================================================
  // 1. Administradora del cliente A (escritorio)
  // =========================================================================================
  const ctxAdmin = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const admin = await ctxAdmin.newPage();
  paginaActual = admin;
  admin.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  await admin.goto(`${BASE}/acceso`);
  await admin.getByLabel("Correo electrónico").waitFor();
  await foto(admin, "01_acceso_escritorio");

  // Credenciales erróneas: mismo mensaje, sin revelar si la cuenta existe.
  await admin.getByLabel("Correo electrónico").fill("nadie@piloto.test");
  await admin.getByLabel("Contraseña", { exact: true }).fill("mala");
  await admin.getByRole("button", { name: "Entrar", exact: true }).click();
  await admin.getByText("Correo o contraseña incorrectos.").waitFor();
  ok(true, "Acceso: una cuenta que no existe recibe el mensaje genérico de credenciales");

  await entrar(admin, "admin@piloto.test", true);
  await admin.waitForURL("**/consola/planificacion");
  ok(true, "Acceso: la administradora entra con contraseña y segundo factor y va a la consola");
  await admin.getByTestId("rol-actual").waitFor();
  ok((await admin.getByTestId("rol-actual").innerText()) === "Administrador", "Enrutado: el rol sale del servidor (Administrador)");
  await admin.getByText("Libro íntegro").waitFor();
  ok(true, "Consola: el indicador de integridad del libro dice íntegro");

  // Sesión persistente: recargar no pide entrar otra vez.
  await admin.reload();
  await admin.getByTestId("nombre-empresa").waitFor();
  ok((await admin.getByTestId("nombre-empresa").innerText()) === "Empresa Piloto Simulada", "Sesión: tras recargar sigue dentro, en su empresa");
  await foto(admin, "03_consola_planificacion_vacia");

  // Puestos
  await irMenu(admin, "Puestos");
  await admin.getByRole("button", { name: "Nuevo puesto" }).click();
  await admin.getByLabel("Nombre").fill("Recepción");
  await admin.getByLabel("Color").fill("#2455b8");
  await admin.getByLabel("Descanso por defecto (min)").fill("30");
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: /Recepción/ }).waitFor();
  await admin.getByRole("button", { name: "Nuevo puesto" }).click();
  await admin.getByLabel("Nombre").fill("Limpieza");
  await admin.getByLabel("Color").fill("#0b7a6f");
  await admin.getByLabel("Descanso por defecto (min)").fill("20");
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: /Limpieza/ }).waitFor();
  ok((await admin.locator("[data-testid=tabla-puestos] tbody tr").count()) === 2, "Puestos: crea Recepción y Limpieza");
  await foto(admin, "04_puestos");

  // Personas: alta de una persona nueva
  await irMenu(admin, "Personas");
  await admin.getByRole("button", { name: "Nueva persona" }).click();
  await admin.getByLabel("Nombre").fill("Irene Lozano (ejemplo)");
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: /Irene Lozano/ }).waitFor();
  ok((await admin.locator("[data-testid=tabla-personas] tbody tr").count()) === 7, "Personas: la sede Centro pasa a tener 7 personas con el nombre descifrado");
  await foto(admin, "05_personas");

  // Equipos: Mañanas con Ana y Luis; Tardes con otras dos
  await irMenu(admin, "Equipos");
  await admin.getByRole("button", { name: "Nuevo equipo" }).click();
  await admin.getByLabel("Nombre").fill("Mañanas");
  await admin.getByLabel("Ana Ruiz (ejemplo)").check();
  await admin.getByLabel("Luis Prado (ejemplo)").check();
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: "Mañanas" }).waitFor();
  await admin.getByRole("button", { name: "Nuevo equipo" }).click();
  await admin.getByLabel("Nombre").fill("Tardes");
  await admin.getByLabel("Marta Vega (ejemplo)").check();
  await admin.getByLabel("Pablo Nieto (ejemplo)").check();
  await admin.getByLabel("Rotación (el equipo turna sus horarios)").check();
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: "Tardes" }).waitFor();
  ok((await admin.locator("[data-testid=tabla-equipos] tbody tr").count()) === 2, "Equipos: dos equipos con sus miembros");
  await foto(admin, "06_equipos");

  // Sedes y zonas
  await irMenu(admin, "Sedes y zonas");
  await admin.getByTestId("lista-sedes").waitFor();
  await foto(admin, "07_sedes");

  // Planificación de la semana
  await irMenu(admin, "Planificación");
  await admin.getByTestId("rango-semana").waitFor();
  const refAna = ref("t-ana"), refLuis = ref("t-luis"), refMarta = ref("t-marta");
  await crearTurno(admin, refAna, hoy, { puesto: "Recepción", ini: "08:00", fin: "16:00", nota: "Abrir la puerta principal" });
  await crearTurno(admin, refLuis, manana, { puesto: "Limpieza", ini: "14:00", fin: "22:00" });
  await crearTurno(admin, "sin-asignar", manana, { puesto: "Recepción", ini: "08:00", fin: "12:00" });
  // Un turno de Marta que se borra, y otro que se solapa (aviso de descanso).
  await crearTurno(admin, refMarta, hoy, { puesto: "Limpieza", ini: "09:00", fin: "13:00" });
  ok((await admin.getByTestId("turno").count()) === 4, "Rejilla: cuatro turnos creados, uno de ellos sin asignar");
  await admin.getByRole("button", { name: /Turno 09:00–13:00/ }).click();
  await admin.getByRole("button", { name: "Eliminar turno" }).click();
  await admin.getByRole("dialog").waitFor({ state: "detached" });
  ok((await admin.getByTestId("turno").count()) === 3, "Rejilla: eliminar un turno lo quita del borrador");

  // Mover arrastrando: el turno de Luis (mañana) pasa a hoy, a la misma fila.
  await arrastrar(admin, admin.getByRole("button", { name: /Turno 14:00–22:00/ }), admin.locator(`[data-testid=celda][data-clave="${refLuis}"][data-fecha="${hoy}"]`));
  await admin.locator(`[data-testid=celda][data-clave="${refLuis}"][data-fecha="${hoy}"] [data-testid=turno]`).waitFor();
  ok(true, "Rejilla: arrastrar mueve el turno de Luis de un día a otro");
  // Asignar el turno sin asignar arrastrándolo a Marta.
  await arrastrar(admin, admin.getByRole("button", { name: /Turno 08:00–12:00/ }), admin.locator(`[data-testid=celda][data-clave="${refMarta}"][data-fecha="${manana}"]`));
  await admin.locator(`[data-testid=celda][data-clave="${refMarta}"][data-fecha="${manana}"] [data-testid=turno]`).waitFor();
  ok((await admin.locator(`[data-testid=celda][data-clave="sin-asignar"] [data-testid=turno]`).count()) === 0, "Rejilla: arrastrar el turno sin asignar a una persona se lo asigna");
  // Dejar uno sin asignar para la publicación.
  await crearTurno(admin, "sin-asignar", cercano(hoy, 2), { puesto: "Limpieza", ini: "07:00", fin: "11:00" });
  // Un aviso de descanso: Luis ya trabaja hoy 14-22; otro turno suyo de 20 a 23 se solapa.
  await crearTurno(admin, refLuis, hoy, { puesto: "Limpieza", ini: "20:00", fin: "23:00" });
  await admin.getByText(/aviso\(s\) de descanso/).waitFor();
  ok(true, "Rejilla: un turno solapado deja un aviso de descanso en el borrador");
  await foto(admin, "08_rejilla_borrador");

  // Filtros
  await admin.getByLabel("Equipo").selectOption({ label: "Mañanas" });
  ok((await admin.getByTestId("fila-persona").count()) === 2, "Filtro: el equipo Mañanas deja a sus dos miembros");
  await admin.getByLabel("Equipo").selectOption({ label: "Todos" });
  await admin.getByLabel("Puesto", { exact: true }).selectOption({ label: "Recepción" });
  ok((await admin.getByTestId("turno").count()) === 2, "Filtro: el puesto Recepción deja sus dos turnos");
  await admin.getByLabel("Puesto", { exact: true }).selectOption({ label: "Todos" });

  // Publicar
  await admin.getByRole("button", { name: "Publicar semana" }).click();
  await admin.getByTestId("avisos-publicar").waitFor();
  await foto(admin, "09_publicar_dialogo");
  ok(await admin.getByTestId("avisos-publicar").getByText(/solapan/).count() > 0, "Publicar: el diálogo enseña el aviso de solapamiento antes de publicar");
  await admin.getByRole("dialog").getByRole("button", { name: "Publicar semana" }).click();
  await admin.getByText(/Semana publicada: versión 1/).waitFor();
  const hash1 = await admin.getByTestId("hash-version").getAttribute("title");
  ok(/^[0-9a-f]{64}$/.test(hash1 ?? ""), "Publicar: la versión 1 muestra su huella SHA-256");
  ok((await admin.getByTestId("estado-semana").innerText()).includes("Publicado · versión 1"), "Publicar: el estado de la semana dice Publicado · versión 1");
  const hashBd = sql(`select encode(hash,'hex') from l4.cuadrante_version where numero = 1 and tenant_id = ${PILOTO}`);
  ok(hash1 === hashBd, "Publicar: la huella de pantalla coincide con la guardada en la base");
  await admin.reload();
  await admin.getByTestId("hash-version").waitFor();
  ok((await admin.getByTestId("hash-version").getAttribute("title")) === hash1, "Publicar: tras recargar, la versión conserva su huella");
  await foto(admin, "10_rejilla_publicada");

  // =========================================================================================
  // 2. Otra empresa (B): no ve nada de A. Su administrador no tiene segundo factor: lo da de alta.
  // =========================================================================================
  const ctxB = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const b = await ctxB.newPage();
  await b.goto(`${BASE}/acceso`);
  await b.getByLabel("Correo electrónico").fill("admin@otra.test");
  await b.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await b.getByRole("button", { name: "Entrar", exact: true }).click();
  await b.getByTestId("alta-factor").waitFor();
  await foto(b, "11_alta_segundo_factor_otra_empresa");
  ok(true, "Acceso: un administrador sin segundo factor debe darlo de alta antes de administrar");
  const secretoB = (await b.getByTestId("alta-factor").innerText()).match(/clave: ([A-Z2-7]+)/)?.[1];
  await b.getByLabel("Código", { exact: true }).fill(totp(secretoB));
  await b.getByRole("button", { name: "Verificar" }).click();
  await b.waitForURL("**/consola/planificacion");
  await b.getByTestId("nombre-empresa").waitFor();
  ok((await b.getByTestId("nombre-empresa").innerText()) === "Otra Empresa Simulada", "Aislamiento: el administrador de B ve su empresa");
  ok((await b.getByTestId("turno").count()) === 0, "Aislamiento: B no ve ningún turno de A");
  await irMenu(b, "Puestos");
  await b.getByText("Todavía no hay puestos.").waitFor();
  ok(true, "Aislamiento: B no ve los puestos de A");
  await irMenu(b, "Personas");
  await b.getByRole("cell", { name: /Persona de la otra empresa/ }).waitFor();
  ok((await b.locator("[data-testid=tabla-personas] tbody tr").count()) === 1, "Aislamiento: B solo ve a su propia persona");
  await foto(b, "12_otra_empresa_aislada");

  // ---- Integración: B no tiene contratados la base de conocimiento propia ni el asistente ----
  await irMenu(b, "Planificación");
  ok((await cuentaMenu(b, "Asistente")) === 0, "Módulos: sin asistente_ia contratado, el menú de la consola no ofrece el asistente");
  ok((await cuentaMenu(b, "Correo de avisos")) === 0, "Módulos: ni el correo de avisos");
  ok((await cuentaMenu(b, "Conocimiento")) === 1 && (await cuentaMenu(b, "Facturación")) === 1, "Menú: Conocimiento (la biblioteca es de todos) y Facturación (administrador) están en el menú de B");
  await b.goto(`${BASE}/consola/asistente`);
  await b.getByTestId("modulo-no-contratado").waitFor();
  ok((await b.getByTestId("chat-asistente").count()) === 0, "Módulos: si B abre /consola/asistente por la dirección, ve «no está contratado» y no hay chat");
  await foto(b, "40_modulo_asistente_no_contratado");
  await b.goto(`${BASE}/consola/conocimiento`);
  await b.getByTestId("modulo-no-contratado").waitFor();
  ok((await b.getByRole("button", { name: /Nuevo/ }).count()) === 0, "Módulos: B no puede crear contenido propio de conocimiento en pantalla");
  await b.getByTestId("buscador-conocimiento").waitFor();
  ok(true, "Módulos: pero la biblioteca de plataforma se busca sin módulo");
  const tokenB = await tokenDe(b);
  let x = await llamarApi(tokenB, "kb_guardar", { p: { slug: "intento-b", titulo: "Intento de B", resumen: "x", sectores: ["limpieza"], pasos: ["x"] } });
  ok(x.estado === 403 && x.cuerpo.details === "modulo_no_contratado", "Módulos: la API rechaza que B cree contenido propio (modulo_no_contratado)", JSON.stringify(x));
  x = await llamarApi(tokenB, "guardar_correo", { p: { host: "x.invalid", puerto: 25, usuario: "u", remitente_email: "r@x.invalid", secreto_ref: "secreto_x" } });
  ok(x.estado === 403 && x.cuerpo.details === "modulo_no_contratado", "Módulos: la API rechaza que B configure el correo del asistente");
  const rf = await fetch(`${SERVIDOR}/functions/v1/asistente`, { method: "POST", headers: { authorization: `Bearer ${tokenB}`, "content-type": "application/json" }, body: JSON.stringify({ pregunta: "¿Cómo limpio un suelo mojado?" }) });
  const jf = await rf.json();
  ok(rf.status === 403 && jf.error === "modulo_no_contratado", "Módulos: la función del asistente contesta 403 modulo_no_contratado a B");
  ok(sql("select count(*) from asistente.registro r join core.tenant t on t.id = r.tenant_id where t.nombre = 'Otra Empresa Simulada'") === "0", "Módulos: y no registra nada de B");
  await b.goto(`${BASE}/facturacion`);
  await b.getByTestId("nombre-empresa").waitFor();
  await b.getByText("Centros", { exact: true }).first().waitFor();
  ok((await b.getByRole("navigation", { name: "Principal" }).count()) === 1, "Facturación: /facturacion usa el marco de la consola (menú lateral y cabecera de empresa)");
  await ctxB.close();

  // =========================================================================================
  // 3. Trabajadora (móvil de 390 px)
  // =========================================================================================
  const ctxMovil = await navegador.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid",
    geolocation: { latitude: 40.416775, longitude: -3.70379, accuracy: 15 }, permissions: ["geolocation"],
  });
  const movil = await ctxMovil.newPage();
  paginaActual = movil;
  movil.on("pageerror", (e) => console.log("  [error de página móvil]", e.message));
  await entrar(movil, "ana@piloto.test");
  await movil.waitForURL("**/app");
  ok(true, "Enrutado: la trabajadora va a la app móvil");
  await movil.getByTestId("saludo").waitFor();
  ok((await movil.getByTestId("saludo").innerText()) === "Hola, Ana", "Inicio: saluda por su nombre");
  await movil.getByTestId("tarjeta-turno").first().waitFor();
  ok((await movil.getByTestId("tarjeta-turno").first().innerText()).includes("08:00 – 16:00"), "Inicio: ve su turno publicado de hoy, 08:00 – 16:00");
  ok((await movil.getByTestId("tarjeta-turno").first().innerText()).includes("Recepción"), "Inicio: el turno trae su puesto");
  await movil.getByTestId("saldo-vacaciones").getByText("22 días").waitFor();
  ok(true, "Inicio: el saldo de vacaciones sale del libro de ausencias (22 días)");
  await foto(movil, "20_app_inicio", true);

  await movil.getByRole("link", { name: "Turnos" }).click();
  await movil.getByText("Abrir la puerta principal").waitFor();
  ok(true, "Planificación: su turno publicado lleva la nota del administrador");
  ok((await movil.locator("body").innerText()).includes("Irene") === false && (await movil.getByTestId("tarjeta-turno").count()) === 1, "Planificación: solo ve sus turnos, no los de otras personas");
  await foto(movil, "21_app_planificacion", true);

  await movil.getByRole("link", { name: "Fichaje" }).click();
  await movil.getByTestId("estado-ubicacion").getByText("Estás en la zona de la sede.").waitFor();
  ok(true, "Fichaje: la ubicación se compara en el teléfono con la sede (dentro)");
  await foto(movil, "22_app_fichaje", true);

  // Sin red: se guarda en el móvil.
  await ctxMovil.setOffline(true);
  await movil.getByTestId("aviso-sin-red").waitFor();
  await movil.getByTestId("boton-fichar").click();
  await movil.getByTestId("recibo-ultimo").waitFor();
  const reciboSinRed = await movil.getByTestId("recibo-texto").innerText();
  ok(/pendiente de envío/.test(reciboSinRed), "Fichaje sin red: el recibo dice «Guardado en tu móvil, pendiente de envío»");
  ok(sql(`select count(*) from ledger.evento where event_type = 'entrada' and tenant_id = ${PILOTO}`) === "0", "Fichaje sin red: el evento todavía no está en el libro");
  await movil.getByRole("button", { name: "Fichar salida" }).waitFor();
  ok(true, "Fichaje sin red: el botón pasa a «Fichar salida»");
  await foto(movil, "23_app_fichaje_sin_red", true);

  // Vuelve la red: el evento llega al libro, ligado al turno.
  await ctxMovil.setOffline(false);
  await movil.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30_000 });
  ok(sql(`select count(*) from ledger.evento where event_type = 'entrada' and tenant_id = ${PILOTO}`) === "1", "Fichaje: al volver la red, la entrada llega al libro");
  ok(sql(`select metodo_declarado || '/' || g_level_declarado from ledger.evento where event_type = 'entrada' and tenant_id = ${PILOTO}`) === "sesion_app/2", "Fichaje: el evento declara método sesion_app y garantía 2");
  ok(sql(`select count(*) from plan.fichaje_turno where tenant_id = ${PILOTO}`) === "1", "Fichaje: el evento queda ligado al turno publicado");
  // La posición no viaja: el evento lleva solo un compromiso (hash) de la posición y la precisión, nunca latitud ni longitud.
  ok(sql(`select count(*) from ledger.evento where event_type = 'entrada' and tenant_id = ${PILOTO} and contenido::jsonb ? 'pos_commit' and contenido::jsonb ? 'precision_m' and not (contenido::jsonb ? 'lat' or contenido::jsonb ? 'latitud' or contenido::jsonb ? 'lon' or contenido::jsonb ? 'longitud')`) === "1", "Fichaje: el evento lleva el compromiso de la posición y su precisión, sin coordenadas");
  await foto(movil, "24_app_fichaje_enviado", true);

  await movil.getByRole("link", { name: "Inicio" }).click();
  await movil.getByTestId("estado-dentro").waitFor();
  await movil.getByTestId("cruce-turno").getByText(/En curso|Fichado/).waitFor();
  ok(true, "Inicio: muestra «Estás dentro» y el cruce del turno con el fichaje");
  await movil.getByTestId("todo-enviado").waitFor();
  ok(true, "Inicio: «Todo enviado» cuando no queda nada pendiente");

  await movil.getByRole("link", { name: "Fichaje" }).click();
  await movil.getByTestId("boton-fichar").click();
  await movil.getByRole("button", { name: "Fichar entrada" }).waitFor();
  await movil.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30_000 });
  ok(sql(`select count(*) from plan.fichaje_turno where tenant_id = ${PILOTO}`) === "2", "Fichaje: la salida se liga al mismo turno");

  // Solicitud de vacaciones
  await movil.getByRole("link", { name: "Solicitudes" }).click();
  await movil.getByRole("button", { name: "Nueva solicitud" }).click();
  await movil.getByLabel("Desde").fill(sumar(hoy, 20));
  await movil.getByLabel("Hasta").fill(sumar(hoy, 22));
  await movil.getByRole("button", { name: "Enviar" }).click();
  await movil.getByText(/Solicitud enviada/).waitFor();
  ok((await movil.getByTestId("lista-solicitudes").innerText()).includes("Vacaciones"), "Solicitudes: la solicitud de vacaciones queda en espera");
  await foto(movil, "25_app_solicitudes", true);

  await irMas(movil, "Cuenta");
  await movil.getByTestId("cuenta-correo").getByText("ana@piloto.test").waitFor();
  await foto(movil, "26_app_cuenta", true);
  await movil.getByTestId("cerrar-sesion").click();
  await movil.waitForURL("**/acceso");
  ok(true, "Cuenta: cerrar sesión devuelve al acceso");
  await movil.goto(`${BASE}/app`);
  await movil.waitForURL("**/acceso");
  ok(true, "Acceso: sin sesión, la app no se abre");

  // El libro sigue íntegro con los eventos de la app.
  const veredicto = sql("select ledger.verificar_cadena(id) ->> 'ok' from core.tenant where nombre = 'Empresa Piloto Simulada'");
  ok(veredicto === "true", "Libro: la cadena SHA-256 verifica entera tras los fichajes de la app");

  // =========================================================================================
  // 4. Supervisor de la sede: aprueba la solicitud
  // =========================================================================================
  const ctxSup = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const sup = await ctxSup.newPage();
  paginaActual = sup;
  await entrar(sup, "supervisor@piloto.test");
  await sup.waitForURL("**/consola/planificacion");
  ok((await sup.getByTestId("rol-actual").innerText()) === "Supervisor", "Enrutado: el supervisor entra en la consola sin segundo factor");
  await sup.getByTestId("turno").first().waitFor();
  ok((await sup.getByRole("button", { name: "Publicar semana" }).count()) === 1, "Supervisor: puede planificar y publicar en su sede");
  await irMenu(sup, "Solicitudes");
  await sup.getByTestId("tabla-pendientes").waitFor();
  await foto(sup, "13_solicitudes_supervisor");
  await sup.getByRole("button", { name: "Aprobar" }).click();
  await sup.getByText("No hay solicitudes pendientes.").waitFor();
  ok(sql(`select count(*) from l4.ausencia_estado where estado = 'aprobada' and tenant_id = ${PILOTO}`) === "1", "Solicitudes: el supervisor aprueba y queda registrado");
  ok(sql("select (l4.verificar_ausencias(id) ->> 'ok') from core.tenant where nombre = 'Empresa Piloto Simulada'") === "true", "Ausencias: la cadena de apuntes verifica entera");
  await irMenu(sup, "Sedes y zonas");
  ok((await sup.getByRole("button", { name: "Nueva sede" }).count()) === 0, "Supervisor: no puede crear sedes");

  // =========================================================================================
  // 5. Integración: conocimiento, asistente, facturación, cierre de sesión y empresas de demostración
  // =========================================================================================
  // 5a. Empresa piloto (con base de conocimiento propia y asistente): administradora
  const ctxK = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const k = await ctxK.newPage();
  paginaActual = k;
  k.on("pageerror", (e) => console.log("  [error de página integración]", e.message));
  await entrar(k, "admin@piloto.test", true);
  await k.waitForURL("**/consola/planificacion");
  // «Asistente» a secas: con el módulo también existe «Asistente externo», que no es el mismo enlace.
  for (const [nombre, patron] of [["Conocimiento", "Conocimiento"], ["Asistente", /^Asistente$/], ["Correo de avisos", "Correo de avisos"], ["Facturación", "Facturación"]]) {
    ok((await cuentaMenu(k, patron)) === 1, `Menú de la consola (administradora con módulos): incluye «${nombre}»`);
  }
  await irMenu(k, "Conocimiento");
  await k.getByTestId("admin-conocimiento").waitFor();
  await k.getByRole("button", { name: /Nuevo/ }).waitFor();
  ok(true, "Conocimiento: con el módulo contratado, la administradora puede crear contenido propio");
  // El menú tiene su propio buscador: el de conocimiento se busca dentro de su pantalla.
  await k.getByTestId("buscador-conocimiento").getByLabel(/Buscar/).fill("escalera");
  await k.getByTestId("resultados-conocimiento").waitFor();
  ok((await k.getByTestId("resultados-conocimiento").locator("li").count()) > 0, "Conocimiento: la búsqueda «escalera» devuelve procedimientos de la biblioteca de plataforma");
  await foto(k, "30_consola_conocimiento");
  await k.getByTestId("resultados-conocimiento").locator("a").first().click();
  await k.getByRole("heading", { level: 1 }).first().waitFor();
  await k.waitForURL("**/consola/conocimiento/ver?p=*");
  ok(true, "Conocimiento: abre el procedimiento con sus pasos y su fuente");
  await foto(k, "31_consola_procedimiento");

  await irMenu(k, "Asistente", { exact: true });
  await k.getByTestId("chat-asistente").waitFor();
  await k.getByLabel(/Pregunta|pregunta/).first().fill("¿Cómo limpio un suelo mojado?");
  await k.getByRole("button", { name: "Preguntar" }).click();
  await k.getByText(/Respuesta del doble del modelo/).waitFor({ timeout: 30_000 });
  ok(true, "Asistente: la pregunta se responde con el doble del modelo (ninguna llamada a un modelo real)");
  ok((await k.getByTestId("mensajes-chat").locator("a, button").count()) > 0, "Asistente: la respuesta lleva una cita de procedimiento");
  ok(sql("select count(*) from asistente.registro r join core.tenant t on t.id = r.tenant_id where t.nombre = 'Empresa Piloto Simulada' and r.estado = 'respondida' and r.modelo like 'doble%'") === "1", "Asistente: la pregunta y la respuesta quedan en el registro de la empresa");
  await foto(k, "32_consola_asistente");
  await irMenu(k, "Correo de avisos");
  await k.getByRole("heading", { level: 1 }).first().waitFor();
  await foto(k, "33_consola_correo_avisos");

  // Facturación dentro del marco de la consola, con Stripe simulado.
  await irMenu(k, "Facturación");
  await k.waitForURL("**/facturacion");
  await k.getByTestId("nombre-empresa").waitFor();
  await k.getByTestId("resumen").waitFor();
  ok((await cuentaMenu(k, "Planificación")) === 1 && (await k.getByTestId("nombre-empresa").innerText()) === "Empresa Piloto Simulada", "Facturación: usa el marco de la consola (menú lateral y cabecera con la empresa)");
  ok((await k.getByRole("link", { name: "Facturación", exact: true }).getAttribute("aria-current")) === "page", "Facturación: el menú la marca como la página actual");
  // Plan Profesional con pago mensual y un complemento (la pantalla de compra elige plan, modalidad y complementos).
  await k.locator('input[name="plan"][value="profesional"]').check();
  await k.locator('input[name="modalidad"][value="mensual"]').check();
  const totalSolo = (await k.getByTestId("total").innerText()).replace(/\s/g, "");
  await k.getByLabel(/Conector y exportaciones a gestoría/).check();
  const totalConComplemento = (await k.getByTestId("total").innerText()).replace(/\s/g, "");
  ok(/€/.test(totalSolo) && totalConComplemento !== totalSolo, `Facturación: el total se recalcula al añadir el complemento (${totalSolo} → ${totalConComplemento})`);
  ok((await k.getByText("Importe provisional").count()) >= 1, "Facturación: los complementos llevan su importe marcado como provisional");
  await foto(k, "34_facturacion_configurador");
  await k.getByRole("button", { name: "Contratar" }).click();
  await k.waitForURL("**/stripe-simulado/pagar**");
  await k.locator("#pagar").waitFor();
  ok(true, "Facturación: «Contratar» abre la sesión de pago de Stripe SIMULADO");
  await foto(k, "35_pago_simulado");
  await k.locator("#pagar").click();
  await k.waitForURL("**/facturacion/resultado**");
  await k.getByText("Suscripción activada").waitFor({ timeout: 60_000 });
  ok(sql("select estado || '/' || plan || '/' || modalidad || '/' || array_to_string(complementos, ',') from cobro.suscripcion s join core.tenant t on t.id = s.tenant_id where t.nombre = 'Empresa Piloto Simulada'") === "active/profesional/mensual/conector_gestoria", "Facturación: el pago simulado deja la suscripción activa con el plan, la modalidad y el complemento elegidos");
  ok((await k.getByTestId("nombre-empresa").count()) === 1, "Facturación: la página de vuelta también va dentro del marco de la consola");
  await foto(k, "36_facturacion_activada");
  await k.goto(`${BASE}/facturacion`);
  await k.getByTestId("estado").waitFor();
  await k.getByRole("button", { name: /Facturas y método de pago/ }).click();
  await k.waitForURL(/desde_portal=1/);
  ok(true, "Facturación: el portal de cliente simulado abre y vuelve a la pantalla");
  const llamadas = (await (await fetch(`${SERVIDOR}/functions/v1/cobro/llamadas`)).json()).llamadas;
  ok(llamadas.includes("GET /v1/prices") && llamadas.includes("POST /v1/checkout/sessions") && llamadas.includes("POST /v1/billing_portal/sessions") && llamadas.every((l) => !l.includes("live")), "Facturación: las llamadas a Stripe fueron todas al doble en memoria (precios, checkout, portal)");
  await ctxK.close();

  // 5b. Trabajadora de la empresa piloto: pestañas nuevas del móvil y asistente
  const ctxM2 = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const m2 = await ctxM2.newPage();
  paginaActual = m2;
  await entrar(m2, "luis@piloto.test");
  await m2.waitForURL("**/app");
  await m2.getByTestId("saludo").waitFor();
  for (const nombre of ["Manuales", "Asistente"]) ok((await cuentaMas(m2, nombre)) === 1, `App del trabajador: «Más» ofrece «${nombre}»`);
  const desborda = await m2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1 || [...document.querySelectorAll(".pestana")].some((e) => e.scrollWidth > e.clientWidth + 1));
  ok(!desborda, "App del trabajador: con siete pestañas, ninguna se corta ni hay desbordamiento horizontal a 390 px");
  await foto(m2, "41_app_inicio_siete_pestanas");
  await irMas(m2, "Manuales");
  await m2.getByTestId("buscador-conocimiento").waitFor();
  await m2.getByTestId("buscador-conocimiento").getByLabel(/Buscar/).fill("escalera");
  await m2.getByTestId("resultados-conocimiento").waitFor();
  ok(true, "App del trabajador: busca en la base de conocimiento");
  await foto(m2, "42_app_conocimiento", true);
  await m2.getByTestId("resultados-conocimiento").locator("a").first().click();
  await m2.getByRole("heading", { level: 1 }).first().waitFor();
  await foto(m2, "43_app_procedimiento", true);
  await irMas(m2, "Asistente");
  await m2.getByTestId("chat-asistente").waitFor();
  await m2.getByRole("button", { name: "¿Cuántos días de vacaciones me quedan?" }).click();
  await m2.getByText(/saldo de vacaciones es 22 días/).waitFor({ timeout: 30_000 });
  ok(true, "App del trabajador: el asistente responde con su saldo real de vacaciones (22 días) leído con su sesión");
  await foto(m2, "44_app_asistente", true);
  await ctxM2.close();

  // 5c. Un trabajador de una empresa SIN el módulo: no tiene pestaña de asistente ni puede abrirlo
  const ctxM3 = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const m3 = await ctxM3.newPage();
  paginaActual = m3;
  await entrar(m3, "operario@otra.test");
  await m3.waitForURL("**/app");
  await m3.getByTestId("saludo").waitFor();
  ok((await cuentaMas(m3, "Asistente")) === 0 && (await cuentaMas(m3, "Manuales")) === 1, "Módulos: el trabajador de B no ve la pestaña del asistente, y sí la de conocimiento");
  await m3.goto(`${BASE}/app/asistente`);
  await m3.getByTestId("modulo-no-contratado").waitFor();
  ok((await m3.getByTestId("chat-asistente").count()) === 0, "Módulos: ni abriendo la dirección a mano hay chat");
  await foto(m3, "45_app_asistente_no_contratado", true);
  await ctxM3.close();

  // 5d. Cierre de sesión: el contenido propio de la empresa no queda en el dispositivo (Aurora tiene base de conocimiento propia)
  const ctxA = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const au = await ctxA.newPage();
  paginaActual = au;
  await entrar(au, "admin@aurora.test", true);
  await au.waitForURL("**/consola/planificacion");
  await irMenu(au, "Conocimiento");
  await au.getByTestId("buscador-conocimiento").getByLabel(/Buscar/).fill("quirófanos");
  await au.getByTestId("resultados-conocimiento").getByText(/Protocolo de limpieza de quirófanos de Aurora/).waitFor();
  ok(true, "Conocimiento: Aurora ve su procedimiento propio junto a la biblioteca");
  await foto(au, "37_aurora_conocimiento_propio");
  // Abrir un procedimiento propio lo guarda en el dispositivo para leerlo sin red.
  await au.getByTestId("resultados-conocimiento").getByText(/Protocolo de limpieza de quirófanos de Aurora/).click();
  await au.getByRole("heading", { level: 1 }).first().waitFor();
  await au.getByText(/Desinfecta superficies/).waitFor();
  await foto(au, "38_aurora_procedimiento_propio");
  await au.waitForTimeout(1500);
  const antes = await propiosLocales(au);
  ok(antes >= 1, `Cierre de sesión: antes de salir, el dispositivo guarda contenido propio de la empresa (${antes} fila/s)`);
  await au.getByRole("button", { name: /Salir/ }).click();
  await au.waitForURL("**/acceso");
  const despues = await propiosLocales(au);
  ok(despues === 0, `Cierre de sesión: al salir, el contenido propio se borra del dispositivo (${despues} fila/s)`);

  // 5e. Las cuatro empresas de demostración
  const DEMO = [
    { correo: "admin@aurora.test", nombre: "Aurora Limpiezas (ficticia)", personas: 25, sedes: 3 },
    { correo: "admin@talleres.test", nombre: "Talleres Norte Mantenimiento (ficticia)", personas: 12, sedes: 2 },
    { correo: "admin@faro.test", nombre: "Vigilancia Faro (ficticia)", personas: 40, sedes: 3 },
    { correo: "admin@brujula.test", nombre: "Despacho Brújula (ficticia)", personas: 5, sedes: 1 },
  ];
  let n = 50;
  for (const d of DEMO) {
    const n_pers = sql(`select count(*) from core.trabajador w join core.tenant t on t.id = w.tenant_id where t.nombre = '${d.nombre}'`);
    ok(n_pers === String(d.personas), `Demostración: ${d.nombre} tiene ${d.personas} personas (${n_pers})`);
    ok(sql(`select count(*) from core.sede s join core.tenant t on t.id = s.tenant_id where t.nombre = '${d.nombre}'`) === String(d.sedes), `Demostración: y ${d.sedes} sede/s`);
    ok(sql(`select count(*) from plataforma.alta a join core.tenant t on t.id = a.tenant_id where t.nombre = '${d.nombre}'`) === "1", "Demostración: dada de alta con plataforma.alta_cliente (queda su referencia de alta)");
    ok(sql(`select (ledger.verificar_cadena(id) ->> 'ok') from core.tenant where nombre = '${d.nombre}'`) === "true", "Demostración: la cadena del libro de esa empresa verifica");
    const ctxD = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
    const pd = await ctxD.newPage();
    paginaActual = pd;
    await entrar(pd, d.correo, true);
    await pd.waitForURL("**/consola/planificacion");
    await pd.getByTestId("nombre-empresa").waitFor();
    ok((await pd.getByTestId("nombre-empresa").innerText()) === d.nombre, `Demostración: ${d.correo} entra en su empresa`);
    await pd.getByTestId("turno").first().waitFor({ timeout: 30_000 });
    ok((await pd.getByTestId("turno").count()) > 0, "Demostración: la rejilla de la semana muestra turnos publicados");
    ok((await pd.getByTestId("estado-semana").innerText()).includes("Publicado"), "Demostración: la semana está publicada");
    await foto(pd, `${n++}_demo_${d.correo.split("@")[1].split(".")[0]}_planificacion`);
    await irMenu(pd, "Personas");
    await pd.getByTestId("tabla-personas").waitFor();
    await foto(pd, `${n++}_demo_${d.correo.split("@")[1].split(".")[0]}_personas`);
    await ctxD.close();
  }
  ok(sql("select count(*) from l4.ausencia_estado e join core.tenant t on t.id = e.tenant_id where t.nombre like '%(ficticia)' and e.estado = 'aprobada'") === "3", "Demostración: hay ausencias aprobadas y otras pendientes de decidir");
  ok(sql("select count(*) from l4.ausencia a join core.tenant t on t.id = a.tenant_id where t.nombre like '%(ficticia)'") === "12", "Demostración: 12 solicitudes de ausencia en total");
  ok(sql("select count(*) from core.modulo_tenant m join core.tenant t on t.id = m.tenant_id where t.nombre = 'Vigilancia Faro (ficticia)' and m.modulo = 'dispositivo_registrado_obligatorio' and m.activo") === "1", "Demostración: Vigilancia Faro tiene el módulo de dispositivo registrado, encendido por la plataforma");
} catch (e) {
  fallo = e;
  console.log("FALLA recorrido interrumpido:", e.message.split("\n")[0]);
  await paginaActual?.screenshot({ path: join(SALIDA, "ERROR_ultima_pantalla.png"), fullPage: true }).catch(() => {});
} finally {
  await navegador.close();
}
const malas = resultados.filter((r) => !r.cond).length;
console.log(`\n${resultados.length - malas} de ${resultados.length} comprobaciones pasan${fallo ? " (recorrido interrumpido)" : ""}`);
process.exit(malas || fallo ? 1 : 0);
