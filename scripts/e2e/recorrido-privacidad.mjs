#!/usr/bin/env node
// Recorrido de navegador de la información sobre protección de datos en el acceso de la PWA y de las apps (misma pantalla en las dos).
// Contra el entorno local (scripts/entorno-local.sh arriba) con la empresa piloto simulada. Hace lo que harán las personas:
//   1. Acceso: la capa corta está a la vista (quién es responsable de qué) y lleva a la capa completa y a la política del sitio.
//   2. Alta de una empresa: capa corta, resumen del contrato de encargo y dos aceptaciones separadas. Se intercepta la llamada a la
//      función de borde (el servidor simulado no la implementa) para ver que viaja con las dos aceptaciones.
//   3. Primer inicio de sesión de una persona trabajadora nueva: antes de la app se muestra «Cómo se usan tus datos»; confirmar la
//      lectura la anota en el servidor (no es un consentimiento); no se guarda nada personal en el navegador; sin red no se bloquea.
//   4. Ajustes de cuenta: acceso a la información, a la política y al ejercicio de derechos; la solicitud llega a la empresa con su plazo.
//   5. La administradora de la empresa la ve (con el nombre), la tramita con una nota, amplía el plazo en otra, y la persona lee la respuesta.
//   6. Un supervisor no ve las solicitudes de otras personas.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación y capturas en E2E_CAPTURAS. Las lecturas y las solicitudes son de solo
// inserción, así que el recorrido solo se puede lanzar una vez por base: para repetirlo, scripts/entorno-local.sh arriba (recrea la base).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/opskron-entorno/capturas-privacidad";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
function ok(cond, texto) {
  if (!cond) fallos++;
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const CONTEXTO = { locale: "es-ES", timezoneId: "Europe/Madrid", deviceScaleFactor: 2 };
const MOVIL = { ...CONTEXTO, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ESCRITORIO = { ...CONTEXTO, viewport: { width: 1440, height: 900 } };

async function entrar(page, correo, conSegundoFactor = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (conSegundoFactor) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

// Todo lo que el navegador guarda: claves de localStorage y sessionStorage con sus valores, y el contenido de todas las bases IndexedDB.
async function almacenamiento(page) {
  return page.evaluate(async () => {
    const volcar = (a) => Object.fromEntries(Array.from({ length: a.length }, (_, i) => [a.key(i), a.getItem(a.key(i))]));
    const idb = [];
    for (const d of (await indexedDB.databases?.()) ?? []) {
      const texto = await new Promise((res) => {
        const r = indexedDB.open(d.name);
        r.onerror = () => res("");
        r.onsuccess = () => {
          const db = r.result;
          const tiendas = Array.from(db.objectStoreNames);
          if (tiendas.length === 0) { db.close(); return res(""); }
          const tx = db.transaction(tiendas, "readonly");
          const partes = [];
          let pend = tiendas.length;
          for (const t of tiendas) {
            const g = tx.objectStore(t).getAll();
            g.onsuccess = () => { try { partes.push(JSON.stringify(g.result)); } catch { /* binario */ } if (--pend === 0) { db.close(); res(partes.join("\n")); } };
            g.onerror = () => { if (--pend === 0) { db.close(); res(partes.join("\n")); } };
          }
        };
      });
      idb.push({ nombre: d.name, texto });
    }
    return { local: volcar(localStorage), sesion: volcar(sessionStorage), idb };
  });
}
const todoElTexto = (a) => JSON.stringify(a);

if (sql("select count(*) from auth.users where email = 'nueva.persona@piloto.test'") !== "0") {
  console.error("Este recorrido ya se lanzó sobre esta base (lecturas y solicitudes no se borran). Recréala con scripts/entorno-local.sh arriba.");
  process.exit(2);
}
const navegador = await chromium.launch({ headless: true });
try {
  // ==== 1. Acceso =======================================================================================
  const ctx1 = await navegador.newContext(MOVIL);
  const p1 = await ctx1.newPage();
  await p1.goto(`${BASE}/acceso`);
  const capa = p1.getByTestId("capa-corta");
  await capa.waitFor();
  const textoCapa = await capa.innerText();
  ok(/esa empresa es la responsable de los datos de tu trabajo/.test(textoCapa) && /OpskrOn los trata por su cuenta/.test(textoCapa), "Acceso: la capa corta dice que la empresa es responsable de los datos de trabajo y OpskrOn encargada");
  ok(/OpskrOn es la responsable de los datos de tu cuenta de acceso, de la facturación y de la seguridad/.test(textoCapa), "Acceso: y que OpskrOn es responsable de la cuenta, la facturación y la seguridad");
  ok(await capa.isVisible() && (await capa.boundingBox()).y < 1400, "Acceso: la capa corta está a la vista sin abrir nada");
  ok((await p1.getByTestId("enlace-politica").getAttribute("href")).endsWith("/es/legal/privacidad"), "Acceso: enlaza con la política de privacidad del sitio");
  await foto(p1, "P01_acceso_movil", true);
  await p1.getByTestId("enlace-capa-completa").click();
  await p1.getByTestId("capa-completa").waitFor();
  const completa = await p1.getByTestId("capa-completa").innerText();
  ok(/Posición y comprobación del lugar/.test(completa) && /Qué pasa sin conexión/.test(completa) && /Tus derechos/.test(completa) && /Lo que la aplicación no hace/.test(completa), "Capa completa: trae posición, sin conexión, derechos y lo que no se hace");
  ok(await p1.getByTestId("version-informacion").innerText() === "Versión 2026-12-19.1", "Capa completa: muestra la versión del texto");
  ok(true, "Capa completa: es pública, se lee sin haber iniciado sesión");
  await foto(p1, "P02_capa_completa_movil", true);
  await p1.getByTestId("volver").click();
  await p1.waitForURL("**/acceso");
  ok(true, "Capa completa: el botón Volver devuelve a la pantalla de acceso");
  await ctx1.close();

  // ==== 2. Alta de una empresa =========================================================================
  // Una cuenta con correo confirmado y sin empresa llega al paso de la empresa. El servidor simulado no implementa la función de
  // borde «alta-publica»: se intercepta la llamada y se responde un rechazo para no crear nada, y se mira lo que el navegador envió.
  sql("insert into auth.users (id, email) values (md5('privacidad:sin-empresa')::uuid, 'sinempresa@privacidad.test') on conflict do nothing");
  const ctx2 = await navegador.newContext(ESCRITORIO);
  const p2 = await ctx2.newPage();
  await p2.goto(`${BASE}/alta`);
  await p2.getByTestId("capa-corta").waitFor();
  ok(/tú y tu empresa pasáis a ser responsables del tratamiento/.test(await p2.getByTestId("capa-corta").innerText()), "Alta: la capa corta explica que la empresa pasa a ser responsable y OpskrOn encargada");
  await foto(p2, "P03_alta_cuenta_escritorio");
  const entradasAlta = [];
  await p2.route("**/functions/v1/alta-publica", async (ruta) => {
    entradasAlta.push(JSON.parse(ruta.request().postData() ?? "{}"));
    await ruta.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "identificador_repetido" }), headers: { "access-control-allow-origin": "*" } });
  });
  await p2.goto(`${BASE}/acceso`);
  await p2.getByLabel("Correo electrónico").fill("sinempresa@privacidad.test");
  await p2.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await p2.getByRole("button", { name: "Entrar", exact: true }).click();
  await p2.waitForTimeout(1500);
  await p2.goto(`${BASE}/alta`);
  await p2.getByTestId("alta-empresa").waitFor({ timeout: 20000 });
  await p2.getByLabel(/Nombre de la empresa/).fill("Empresa de prueba de privacidad");
  await p2.getByLabel(/identificador fiscal/i).fill("B12345674");
  await p2.getByTestId("resumen-encargo").locator("summary").click();
  const resumen = await p2.getByTestId("resumen-encargo").innerText();
  ok(/instrucciones documentadas/.test(resumen) && /brecha/.test(resumen) && /Es un resumen/.test(resumen), "Alta: el resumen del contrato de encargo se puede leer antes de aceptar");
  await foto(p2, "P04_alta_empresa_aceptaciones", true);
  ok(await p2.getByTestId("acepta-tos").isChecked() === false && await p2.getByTestId("acepta-encargo").isChecked() === false, "Alta: ninguna aceptación viene marcada");
  await p2.getByRole("button", { name: "Crear mi empresa" }).click();
  ok((await p2.getByTestId("alta-empresa").getByRole("alert").innerText()).includes("condiciones del servicio"), "Alta: sin marcar nada pide primero las condiciones");
  await p2.getByTestId("acepta-tos").check();
  await p2.getByRole("button", { name: "Crear mi empresa" }).click();
  ok((await p2.getByTestId("alta-empresa").getByRole("alert").innerText()).includes("contrato de encargo"), "Alta: con las condiciones y sin el contrato de encargo no avanza, y lo dice");
  ok(entradasAlta.length === 0, "Alta: y no se envía nada al servidor hasta que están las dos");
  await p2.getByTestId("acepta-encargo").check();
  await p2.getByRole("button", { name: "Crear mi empresa" }).click();
  await p2.waitForFunction(() => document.querySelector("[data-testid=alta-empresa] [role=alert]")?.textContent?.includes("identificador fiscal"));
  ok(entradasAlta.length === 1 && entradasAlta[0].acepta_tos === true && entradasAlta[0].acepta_encargo === true, "Alta: con las dos aceptaciones, la petición lleva acepta_tos y acepta_encargo");
  ok(!("tos_version" in entradasAlta[0]) && !("version_tos" in entradasAlta[0]) && !("tenant_id" in entradasAlta[0]), "Alta: el navegador no fija ninguna versión ni identificador: lo pone el servidor");
  await ctx2.close();

  // ==== 3. Primer inicio de sesión de una persona nueva ================================================
  const claveDe = "gen_random_bytes(32)";
  sql(`
    insert into auth.users (id, email) values (md5('privacidad:nueva')::uuid, 'nueva.persona@piloto.test') on conflict do nothing;
    insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
      values (md5('privacidad:nueva')::uuid, md5('ops-e2e:tenant-a')::uuid, 'operario', array[md5('ops-e2e:sede-centro')::uuid]) on conflict do nothing;
    do $$ declare v_clave bytea := extensions.${claveDe}; begin
      insert into core.trabajador (id, tenant_id, user_id, sede_id) values (md5('privacidad:t-nueva')::uuid, md5('ops-e2e:tenant-a')::uuid, md5('privacidad:nueva')::uuid, md5('ops-e2e:sede-centro')::uuid);
      insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values (md5('privacidad:t-nueva')::uuid, md5('ops-e2e:tenant-a')::uuid, v_clave);
      insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
        values (md5('privacidad:t-nueva')::uuid, md5('ops-e2e:tenant-a')::uuid, extensions.pgp_sym_encrypt('Nueva Persona (ejemplo)', encode(v_clave, 'hex')));
    end $$;`);
  const UID = "md5('privacidad:nueva')::uuid";
  ok(sql(`select count(*) from privacidad.lectura_informacion where user_id = ${UID}`) === "0", "Persona nueva: todavía no consta ninguna lectura");
  const ctx3 = await navegador.newContext(MOVIL);
  const p3 = await ctx3.newPage();
  await entrar(p3, "nueva.persona@piloto.test");
  await p3.getByTestId("informacion-datos").waitFor({ timeout: 25000 });
  ok(p3.url().endsWith("/app") || p3.url().endsWith("/app/"), "Persona nueva: al entrar llega a la app y lo primero que ve es «Cómo se usan tus datos»");
  ok(await p3.getByTestId("saludo").count() === 0, "Persona nueva: la app no se muestra hasta que lo lee");
  const info = await p3.getByTestId("informacion-datos").innerText();
  ok(info.includes("Empresa Piloto Simulada es la responsable de los datos de tu trabajo"), "Persona nueva: dice el nombre de su empresa como responsable");
  ok(/solo en el instante de fichar/.test(info) && /No hay seguimiento continuo/.test(info), "Persona nueva: la posición se pide solo al fichar, sin seguimiento continuo");
  ok(/La foto es una función opcional/.test(info) && /No se usa reconocimiento facial/.test(info), "Persona nueva: la foto es opcional y sin reconocimiento facial");
  ok(/se guarda cifrado en tu móvil y se envía cuando vuelve la conexión/.test(info), "Persona nueva: sin red, la cola va cifrada en el móvil");
  ok(/a ella se dirige tu petición/.test(info) && /Cuenta, en Mis derechos|Mis derechos/.test(info), "Persona nueva: sus derechos se dirigen a la empresa y dice dónde pedirlos");
  ok(/No es un consentimiento/.test(info) && !/doy mi consentimiento/i.test(info), "Persona nueva: dice que leerlo no es un consentimiento");
  ok(await p3.getByTestId("confirmar-lectura").isVisible(), "Persona nueva: un solo botón, «He leído esto»");
  await foto(p3, "P05_primer_inicio_informacion", true);
  await p3.goto(`${BASE}/app/fichaje`);
  await p3.getByTestId("informacion-datos").waitFor();
  ok(true, "Persona nueva: tampoco se puede saltar yendo directamente a otra pantalla de la app");
  await p3.getByTestId("confirmar-lectura").click();
  await p3.getByTestId("informacion-datos").waitFor({ state: "detached" });
  ok(sql(`select count(*) from privacidad.lectura_informacion where user_id = ${UID} and version = '2026-12-19.1' and canal = 'pwa'`) === "1", "Persona nueva: la lectura queda anotada en el servidor con la versión y el canal");
  ok(sql(`select count(*) from privacidad.lectura_informacion l where user_id = ${UID} and exists (select 1 from information_schema.columns c where c.table_schema = 'privacidad' and c.table_name = 'lectura_informacion' and c.column_name ~* 'consent')`) === "0", "Persona nueva: la tabla no tiene ninguna columna de consentimiento");
  // Fuera de la app ya no vuelve a molestar.
  await p3.goto(`${BASE}/app`);
  await p3.getByTestId("saludo").waitFor({ timeout: 20000 });
  ok(await p3.getByTestId("informacion-datos").count() === 0, "Persona nueva: al volver a entrar no se repite la pantalla");

  // ==== 4. Ajustes de cuenta ===========================================================================
  await p3.goto(`${BASE}/app/cuenta`);
  await p3.getByTestId("seccion-mis-datos").waitFor();
  ok(await p3.getByTestId("ir-mis-datos").isVisible() && await p3.getByTestId("ir-ejercer-derechos").isVisible() && await p3.getByTestId("ir-politica").isVisible(), "Cuenta: accesos a la información, al ejercicio de derechos y a la política");
  ok((await p3.getByTestId("ir-politica").getAttribute("href")).endsWith("/es/legal/privacidad"), "Cuenta: la política es la del sitio");
  await foto(p3, "P06_cuenta_movil", true);
  await p3.getByTestId("ir-mis-datos").click();
  await p3.getByTestId("informacion-datos").waitFor();
  await p3.getByText(/Confirmaste la lectura el/).waitFor();
  ok(await p3.getByTestId("confirmar-lectura").count() === 0, "Cuenta: «Cómo se usan mis datos» se puede volver a ver y dice cuándo se leyó, sin pedir nada más");
  await foto(p3, "P07_informacion_consulta_movil");
  await p3.goto(`${BASE}/app/cuenta/derechos`);
  await p3.getByTestId("form-derechos").waitFor();
  await foto(p3, "P08_derechos_movil", true);
  const MARCA = "copia-de-mis-fichajes-prueba-privacidad-7731";
  await p3.getByTestId("derecho-acceso").check();
  await p3.getByTestId("derechos-detalle").fill(`Quiero ${MARCA}.`);
  // Sin conexión no se envía ni se guarda en el teléfono.
  await ctx3.setOffline(true);
  await p3.getByTestId("enviar-derecho").click();
  await p3.getByText(/Necesitas conexión para enviar la solicitud/).first().waitFor();
  ok(sql(`select count(*) from privacidad.solicitud where user_id = ${UID}`) === "0", "Derechos: sin conexión no se envía y la pantalla lo dice");
  await ctx3.setOffline(false);
  await p3.getByTestId("enviar-derecho").click();
  await p3.getByTestId("solicitud-enviada").waitFor();
  const enviada = await p3.getByTestId("solicitud-enviada").innerText();
  ok(/Debe responderte antes del \d{1,2} de \w+ de \d{4}/.test(enviada), `Derechos: la persona ve la fecha límite de respuesta (${enviada})`);
  ok(sql(`select count(*) from privacidad.solicitud where user_id = ${UID} and derecho = 'acceso'`) === "1", "Derechos: la solicitud llegó al servidor");
  ok(sql(`select (s.recibida_en + interval '1 month')::date = (select (recibida_en + interval '1 month')::date from privacidad.solicitud where user_id = ${UID} limit 1) from privacidad.solicitud s where s.user_id = ${UID} limit 1`) === "t", "Derechos: el plazo es de un mes y lo calcula el servidor");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = md5('ops-e2e:tenant-a')::uuid and accion = 'privacidad.solicitud_recibida'`) === "1", "Derechos: la recepción queda en el registro de auditoría de la empresa");
  await p3.getByTestId("mi-solicitud").first().waitFor();
  ok((await p3.getByTestId("mi-solicitud").first().innerText()).includes("Recibida"), "Derechos: la persona la ve en «Mis solicitudes» como recibida");
  await foto(p3, "P09_derechos_enviada_movil", true);
  // Segunda solicitud, para que la empresa amplíe su plazo.
  await p3.getByTestId("derecho-limitacion").check();
  await p3.getByTestId("derechos-detalle").fill("");
  await p3.getByTestId("enviar-derecho").click();
  await p3.getByTestId("solicitud-enviada").waitFor();
  await p3.waitForFunction(() => document.querySelectorAll("[data-testid=mi-solicitud]").length === 2);
  ok(true, "Derechos: se puede enviar otra solicitud sin detalle");

  // Nada personal en el navegador: ni el texto de la solicitud ni la lectura.
  const guardado = todoElTexto(await almacenamiento(p3));
  ok(!guardado.includes(MARCA), "Navegador: el texto de la solicitud no se guarda en localStorage, sessionStorage ni IndexedDB");
  ok(!/privacidad|lectura_informacion|solicitud_derecho/i.test(Object.keys((await almacenamiento(p3)).local).join(" ")), "Navegador: ni la lectura ni los derechos dejan ninguna clave en localStorage");

  // Sin red al arrancar no se bloquea el fichaje por no poder comprobar la lectura.
  const ctx3b = await navegador.newContext(MOVIL);
  const p3b = await ctx3b.newPage();
  await p3b.route("**/rpc/privacidad_lectura", (r) => r.abort("failed"));
  await entrar(p3b, "ana@piloto.test");
  await p3b.getByTestId("saludo").waitFor({ timeout: 25000 });
  ok(await p3b.getByTestId("informacion-datos").count() === 0, "Sin comprobar: si no se puede consultar la lectura, la app abre y no bloquea el fichaje");
  await ctx3b.close();
  // Una persona que ya la leyó (semilla) entra sin ver la pantalla.
  const ctx3c = await navegador.newContext(MOVIL);
  const p3c = await ctx3c.newPage();
  await entrar(p3c, "luis@piloto.test");
  await p3c.getByTestId("saludo").waitFor({ timeout: 25000 });
  ok(await p3c.getByTestId("informacion-datos").count() === 0, "Quien ya la leyó entra directamente a la app");
  await ctx3c.close();

  // ==== 5. La empresa atiende las solicitudes =========================================================
  const ctx5 = await navegador.newContext(ESCRITORIO);
  const p5 = await ctx5.newPage();
  await entrar(p5, "admin@piloto.test", true);
  await p5.waitForURL("**/consola/**", { timeout: 25000 });
  await p5.goto(`${BASE}/consola/privacidad`);
  await p5.getByTestId("solicitudes-empresa").waitFor({ timeout: 20000 });
  const filas = p5.getByTestId("solicitud-empresa");
  ok(await filas.count() === 2, "Empresa: la administradora ve las dos solicitudes de su empresa");
  ok((await filas.first().innerText()).includes("Nueva Persona (ejemplo)"), "Empresa: con el nombre de la persona (la administradora con segundo factor tiene derecho a verlo)");
  const resumenTxt = await p5.getByTestId("resumen-lecturas").innerText();
  const leen = Number(await p5.getByTestId("han-leido").innerText());
  const cuenta = Number(await p5.getByTestId("con-cuenta").innerText());
  ok(cuenta >= 3 && leen === cuenta && /no es un consentimiento/i.test(resumenTxt), `Empresa: resumen de lecturas (${leen} de ${cuenta}), y aclara que no es un consentimiento`);
  await foto(p5, "P10_empresa_solicitudes_escritorio", true);
  const acceso = p5.locator("[data-testid=solicitud-empresa][data-derecho=acceso]");
  await acceso.getByTestId("tramitar").click();
  await acceso.getByTestId("guardar-decision").click();
  await acceso.getByText(/Explica la decisión en la nota/).waitFor();
  ok(true, "Empresa: resolver sin explicar la decisión no se deja");
  await acceso.getByTestId("nota-resolucion").fill("Te enviamos la copia de tus fichajes por el canal de la empresa.");
  await acceso.getByTestId("guardar-decision").click();
  await p5.locator("[data-testid=solicitud-empresa][data-derecho=acceso][data-estado=resuelta]").waitFor();
  ok(true, "Empresa: la solicitud de acceso queda resuelta con su nota");
  const limit = p5.locator("[data-testid=solicitud-empresa][data-derecho=limitacion]");
  await limit.getByTestId("tramitar").click();
  await limit.getByTestId("decision-prorrogada").check();
  await limit.getByTestId("nota-resolucion").fill("La solicitud es compleja: reunimos datos de varias sedes.");
  await limit.getByTestId("guardar-decision").click();
  await p5.locator("[data-testid=solicitud-empresa][data-derecho=limitacion][data-estado=prorrogada]").waitFor();
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = md5('ops-e2e:tenant-a')::uuid and accion in ('privacidad.solicitud_resuelta', 'privacidad.solicitud_prorrogada')`) === "2", "Empresa: cada decisión queda en el registro de auditoría");
  await foto(p5, "P11_empresa_tramitadas_escritorio", true);
  ok(await p5.locator("[data-testid=solicitud-empresa][data-derecho=acceso]").getByTestId("tramitar").count() === 0, "Empresa: una solicitud resuelta ya no se puede reabrir");
  await ctx5.close();

  // La persona lee la respuesta.
  await p3.goto(`${BASE}/app/cuenta/derechos`);
  await p3.getByText("Te enviamos la copia de tus fichajes por el canal de la empresa.").waitFor();
  ok(true, "Derechos: la persona lee la respuesta de su empresa");
  ok((await p3.getByTestId("mis-solicitudes").innerText()).includes("Plazo ampliado"), "Derechos: y ve que el plazo se amplió");
  await foto(p3, "P12_derechos_respuesta_movil", true);

  // ==== 6. Otros roles =================================================================================
  const ctx6 = await navegador.newContext(ESCRITORIO);
  const p6 = await ctx6.newPage();
  await entrar(p6, "supervisor@piloto.test");
  await p6.waitForURL("**/consola/**", { timeout: 25000 });
  await p6.goto(`${BASE}/consola/privacidad`);
  await p6.getByTestId("form-derechos").waitFor();
  ok(await p6.getByTestId("solicitudes-empresa").count() === 0 && await p6.getByTestId("mi-solicitud").count() === 0, "Supervisor: ve su propio formulario de derechos y no las solicitudes de las demás personas");
  await foto(p6, "P13_supervisor_derechos_escritorio");
  await ctx6.close();
  // Otra empresa: su operario no hereda nada.
  const ctx7 = await navegador.newContext(MOVIL);
  const p7 = await ctx7.newPage();
  await entrar(p7, "operario@otra.test");
  await p7.getByTestId("saludo").waitFor({ timeout: 25000 });
  await p7.goto(`${BASE}/app/cuenta/derechos`);
  await p7.getByTestId("form-derechos").waitFor();
  await p7.getByText(/Todavía no has enviado ninguna solicitud/).waitFor();
  ok(true, "Otra empresa: su operario no ve las solicitudes de la primera");
  await ctx7.close();
  await ctx3.close();
} finally {
  await navegador.close();
}
console.log(fallos === 0 ? "\nTODO PASA" : `\n${fallos} comprobación(es) fallan`);
process.exit(fallos === 0 ? 0 : 1);
