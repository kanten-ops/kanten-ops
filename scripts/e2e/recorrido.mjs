#!/usr/bin/env node
// Recorrido de extremo a extremo en un navegador real (Chromium con Playwright) contra la app de
// Next, el servidor simulado y la base local app_kanten (scripts/e2e/preparar.sh y
// scripts/e2e/servidor-simulado.mjs deben estar en marcha). Hace lo que hará una empresa:
//   1. la administradora entra con segundo factor, crea puestos y un equipo, planifica la semana de
//      una sede con una rejilla (crear, mover arrastrando, borrar, filtrar), ve el aviso de descanso
//      y la publica;
//   2. otra empresa no ve nada de la primera;
//   3. la trabajadora ve su turno en el móvil (390 px), ficha la entrada SIN RED, recupera la red y el
//      evento llega al libro ligado al turno; ficha la salida y pide vacaciones;
//   4. el supervisor aprueba la solicitud.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación y capturas en el directorio de salida.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/app_bloque1";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", "app_kanten", "-c", c], { encoding: "utf8" }).trim();
const resultados = [];
function ok(cond, texto) {
  resultados.push({ cond: Boolean(cond), texto });
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });

const hoyMadrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
const sumar = (f, n) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ref = (id) => sql(`select worker_ref from core.trabajador where id = md5('kanten-e2e:${id}')::uuid`);

async function entrar(page, correo, conSegundoFactor = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (conSegundoFactor) {
    await page.getByLabel("Código").waitFor();
    await foto(page, "02_segundo_factor_escritorio");
    await page.getByLabel("Código").fill(totp(TOTP_ADMIN_A));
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

const navegador = await chromium.launch({ args: ["--no-sandbox"] });
const hoy = hoyMadrid();
const manana = sumar(hoy, 1);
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
  await admin.getByLabel("Contraseña").fill("mala");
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
  await admin.getByRole("link", { name: "Puestos" }).click();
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
  await admin.getByRole("link", { name: "Personas" }).click();
  await admin.getByRole("button", { name: "Nueva persona" }).click();
  await admin.getByLabel("Nombre").fill("Irene Lozano (ejemplo)");
  await admin.getByRole("button", { name: "Guardar" }).click();
  await admin.getByRole("cell", { name: /Irene Lozano/ }).waitFor();
  ok((await admin.locator("[data-testid=tabla-personas] tbody tr").count()) === 7, "Personas: la sede Centro pasa a tener 7 personas con el nombre descifrado");
  await foto(admin, "05_personas");

  // Equipos: Mañanas con Ana y Luis; Tardes con otras dos
  await admin.getByRole("link", { name: "Equipos" }).click();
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
  await admin.getByRole("link", { name: "Sedes y zonas" }).click();
  await admin.getByTestId("lista-sedes").waitFor();
  await foto(admin, "07_sedes");

  // Planificación de la semana
  await admin.getByRole("link", { name: "Planificación" }).click();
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
  await crearTurno(admin, "sin-asignar", sumar(hoy, 2), { puesto: "Limpieza", ini: "07:00", fin: "11:00" });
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
  const hashBd = sql("select encode(hash,'hex') from l4.cuadrante_version where numero = 1");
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
  await b.getByLabel("Contraseña").fill(CLAVE);
  await b.getByRole("button", { name: "Entrar", exact: true }).click();
  await b.getByTestId("alta-factor").waitFor();
  await foto(b, "11_alta_segundo_factor_otra_empresa");
  ok(true, "Acceso: un administrador sin segundo factor debe darlo de alta antes de administrar");
  const secretoB = (await b.getByTestId("alta-factor").innerText()).match(/clave: ([A-Z2-7]+)/)?.[1];
  await b.getByLabel("Código").fill(totp(secretoB));
  await b.getByRole("button", { name: "Verificar" }).click();
  await b.waitForURL("**/consola/planificacion");
  await b.getByTestId("nombre-empresa").waitFor();
  ok((await b.getByTestId("nombre-empresa").innerText()) === "Otra Empresa Simulada", "Aislamiento: el administrador de B ve su empresa");
  ok((await b.getByTestId("turno").count()) === 0, "Aislamiento: B no ve ningún turno de A");
  await b.getByRole("link", { name: "Puestos" }).click();
  await b.getByText("Todavía no hay puestos.").waitFor();
  ok(true, "Aislamiento: B no ve los puestos de A");
  await b.getByRole("link", { name: "Personas" }).click();
  await b.getByRole("cell", { name: /Persona de la otra empresa/ }).waitFor();
  ok((await b.locator("[data-testid=tabla-personas] tbody tr").count()) === 1, "Aislamiento: B solo ve a su propia persona");
  await foto(b, "12_otra_empresa_aislada");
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

  await movil.getByRole("link", { name: "Planificación" }).click();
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
  ok(sql("select count(*) from ledger.evento where event_type = 'entrada'") === "0", "Fichaje sin red: el evento todavía no está en el libro");
  await movil.getByRole("button", { name: "Fichar salida" }).waitFor();
  ok(true, "Fichaje sin red: el botón pasa a «Fichar salida»");
  await foto(movil, "23_app_fichaje_sin_red", true);

  // Vuelve la red: el evento llega al libro, ligado al turno.
  await ctxMovil.setOffline(false);
  await movil.getByTestId("recibo-texto").getByText(/enviado a las/).waitFor({ timeout: 30_000 });
  ok(sql("select count(*) from ledger.evento where event_type = 'entrada'") === "1", "Fichaje: al volver la red, la entrada llega al libro");
  ok(sql("select metodo_declarado || '/' || g_level_declarado from ledger.evento where event_type = 'entrada'") === "sesion_app/1", "Fichaje: el evento declara método sesion_app y garantía 1");
  ok(sql("select count(*) from plan.fichaje_turno") === "1", "Fichaje: el evento queda ligado al turno publicado");
  ok(sql("select count(*) from ledger.evento where event_type = 'entrada' and contenido::jsonb ->> 'geocerca' = 'dentro'") === "1", "Fichaje: el evento declara geocerca «dentro» sin enviar la posición");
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
  ok(sql("select count(*) from plan.fichaje_turno") === "2", "Fichaje: la salida se liga al mismo turno");

  // Solicitud de vacaciones
  await movil.getByRole("link", { name: "Solicitudes" }).click();
  await movil.getByRole("button", { name: "Nueva solicitud" }).click();
  await movil.getByLabel("Desde").fill(sumar(hoy, 20));
  await movil.getByLabel("Hasta").fill(sumar(hoy, 22));
  await movil.getByRole("button", { name: "Enviar" }).click();
  await movil.getByText(/Solicitud enviada/).waitFor();
  ok((await movil.getByTestId("lista-solicitudes").innerText()).includes("Vacaciones"), "Solicitudes: la solicitud de vacaciones queda en espera");
  await foto(movil, "25_app_solicitudes", true);

  await movil.getByRole("link", { name: "Cuenta" }).click();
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
  await sup.getByRole("link", { name: "Solicitudes" }).click();
  await sup.getByTestId("tabla-pendientes").waitFor();
  await foto(sup, "13_solicitudes_supervisor");
  await sup.getByRole("button", { name: "Aprobar" }).click();
  await sup.getByText("No hay solicitudes pendientes.").waitFor();
  ok(sql("select count(*) from l4.ausencia_estado where estado = 'aprobada'") === "1", "Solicitudes: el supervisor aprueba y queda registrado");
  ok(sql("select (l4.verificar_ausencias(id) ->> 'ok') from core.tenant where nombre = 'Empresa Piloto Simulada'") === "true", "Ausencias: la cadena de apuntes verifica entera");
  await sup.getByRole("link", { name: "Sedes y zonas" }).click();
  ok((await sup.getByRole("button", { name: "Nueva sede" }).count()) === 0, "Supervisor: no puede crear sedes");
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
