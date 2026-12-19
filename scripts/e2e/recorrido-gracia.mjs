#!/usr/bin/env node
// Recorrido de navegador del periodo de gracia de arranque (migración 20270126000100), contra el entorno local
// (scripts/entorno-local.sh arriba) y la empresa piloto simulada. Hace lo que hará una empresa:
//   1. La administradora ve la gracia sin iniciar, marca la instalación (modalidad guiada) y aparece la cuenta atrás con la hora de cada sede;
//      la cuenta atrás avanza sola, la banda sale en el resto de la consola y no se guarda nada en el navegador.
//   2. A menos de una hora, el servidor avisa dentro de la aplicación (y deja el correo en cola) y la banda sube de tramo; se marca como leído.
//   3. La gracia vence sola con la pantalla abierta: la cuenta atrás llega a cero y la pantalla pasa a «vencida» sin recargar.
//   4. Con la gracia vencida no se crea una sede (mensaje claro), pero una trabajadora ficha desde el móvil y el evento llega al libro.
//   5. La administradora lee el acta, la confirma y todo vuelve a abrirse; su aceptación queda registrada con quién, cuándo y la versión.
//   6. Un supervisor no entra en la pantalla de la gracia.
//   7. La plataforma marca otra empresa, la prorroga con motivo, la deja vencer y la reabre con motivo; sin motivo suficiente no envía nada.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación y capturas en E2E_CAPTURAS. La gracia y el acta son de solo inserción
// en parte, así que el recorrido solo se puede lanzar una vez por base: para repetirlo, scripts/entorno-local.sh arriba (recrea la base).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/opskron-entorno/capturas-gracia";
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
const ESCRITORIO = { ...CONTEXTO, viewport: { width: 1440, height: 900 } };
const MOVIL = { ...CONTEXTO, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, geolocation: { latitude: 40.416775, longitude: -3.70379, accuracy: 15 }, permissions: ["geolocation"] };
const PILOTO = "(select id from core.tenant where nombre = 'Empresa Piloto Simulada')";
const OTRA = "(select id from core.tenant where nombre = 'Otra Empresa Simulada')";
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function entrar(page, correo, totpSecreto = null) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (totpSecreto) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(totpSecreto));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

// Todo lo que el navegador guarda, para comprobar que la gracia no deja nada personal.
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
    return JSON.stringify({ local: volcar(localStorage), sesion: volcar(sessionStorage), idb });
  });
}

if (sql("select count(*) from gracia.periodo") !== "0") {
  console.error("Este recorrido ya se lanzó sobre esta base. Recréala con scripts/entorno-local.sh arriba.");
  process.exit(2);
}
const NOTA = "Instalación hecha por el recorrido de prueba";
const navegador = await chromium.launch({ headless: true });
try {
  // ==== 1. Sin iniciar y marcar la instalación =========================================================
  const ctx = await navegador.newContext(ESCRITORIO);
  const admin = await ctx.newPage();
  admin.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(admin, "admin@piloto.test", TOTP_ADMIN_A);
  await admin.waitForURL(/\/consola/, { timeout: 60000 });
  await admin.goto(`${BASE}/consola/gracia`);
  await admin.getByTestId("estado-gracia").waitFor();
  ok((await admin.getByTestId("estado-gracia").innerText()) === "Sin iniciar", "Sin iniciar: la pantalla dice que la gracia no ha empezado");
  ok((await admin.getByTestId("banda-gracia").count()) === 0, "Sin iniciar: no hay banda de cuenta atrás");
  ok((await admin.getByTestId("gracia-modalidad-sel").locator("option").count()) === 4, "Sin iniciar: se ofrecen las cuatro modalidades de instalación");
  ok(/72 horas \(3 días\)/.test(await admin.getByTestId("gracia-horas-modalidad").innerText()), "Sin iniciar: la duración por defecto es de 72 horas (3 días)");
  await foto(admin, "01_sin_iniciar");
  await admin.getByTestId("gracia-modalidad-sel").selectOption("guiada");
  await admin.getByTestId("gracia-nota").fill(NOTA);
  await admin.getByTestId("marcar-instalada").click();
  await admin.getByTestId("cuenta-atras").waitFor();
  ok((await admin.getByTestId("estado-gracia").innerText()) === "En gracia", "Marcar: la gracia está en curso");
  const valor0 = await admin.getByTestId("cuenta-atras-valor").innerText();
  ok(/^2 d 23 h/.test(valor0), `Marcar: la cuenta atrás parte de 72 horas (${valor0})`);
  await pausa(2300);
  const valor1 = await admin.getByTestId("cuenta-atras-valor").innerText();
  ok(valor1 !== valor0, `Cuenta atrás: avanza sola (${valor0} y ${valor1})`);
  const sedes = await admin.getByTestId("vence-por-sede").innerText();
  ok(/Sede Centro: \d\d-\d\d-\d{4} \d\d:\d\d \(Europe\/Madrid\)/.test(sedes) && /Sede Norte/.test(sedes), "Cuenta atrás: el vencimiento sale en la hora de cada sede con su zona");
  const hecho = sql(`select count(*) from gracia.periodo where tenant_id = ${PILOTO} and modalidad = 'guiada' and horas = 72 and estado = 'en_gracia'`);
  ok(hecho === "1", "Marcar: el servidor guarda la modalidad y las 72 horas");
  ok(sql(`select count(*) from gracia.evento where tenant_id = ${PILOTO} and tipo = 'instalada' and motivo = '${NOTA}'`) === "1", "Marcar: el histórico guarda quién la marcó y la nota");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = ${PILOTO} and accion = 'gracia.instalada'`) === "1", "Marcar: queda en la cadena de auditoría de la empresa");
  await admin.getByTestId("marcar-instalacion").waitFor({ state: "detached" });
  ok(true, "Marcar: el formulario desaparece: no se puede marcar dos veces");
  await foto(admin, "02_en_gracia");
  const almacen = await almacenamiento(admin);
  ok(!almacen.includes(NOTA) && !/gracia/i.test(Object.keys(JSON.parse(almacen).local).join(" ")), "Navegador: la gracia no guarda la nota ni claves propias en el almacenamiento");

  // La banda sale en el resto de la consola.
  await admin.goto(`${BASE}/consola/sedes`);
  await admin.getByTestId("banda-gracia").waitFor();
  ok((await admin.getByTestId("banda-gracia").getAttribute("data-estado")) === "en_gracia", "Banda: sale en el resto de la consola con la gracia en curso");
  ok(/^\d d \d\d h/.test(await admin.getByTestId("cuenta-atras-banda").innerText()), "Banda: lleva la cuenta atrás");
  ok((await admin.getByTestId("enlace-gracia").getAttribute("href")) === "/consola/gracia", "Banda: enlaza con la pantalla de la gracia");
  await foto(admin, "03_banda_consola");

  // ==== 2. Avisos ===================================================================================
  sql(`update gracia.periodo set vence_en = clock_timestamp() + interval '50 minutes', inicio_ciclo = least(inicio_ciclo, clock_timestamp()) where tenant_id = ${PILOTO}`);
  const mant = sql("select gracia.mantenimiento()");
  ok(/"avisos": 1/.test(mant), `Avisos: la tarea programada lanza un aviso (${mant})`);
  await admin.goto(`${BASE}/consola/gracia`);
  await admin.getByTestId("avisos-gracia").waitFor();
  ok((await admin.getByTestId("cuenta-atras").getAttribute("data-tramo")) === "1h", "Avisos: con menos de 1 hora la cuenta atrás sube al tramo de 1 hora");
  ok((await admin.getByTestId("aviso-1h").getAttribute("data-leido")) === "0", "Avisos: el aviso de 1 hora está sin leer");
  ok(sql(`select count(*) from avisos.cola where tenant_id = ${PILOTO} and plantilla = 'gracia_aviso_1h' and destinatario = 'admin@piloto.test' and estado = 'en_cola'`) === "1", "Avisos: el correo queda en cola para la administradora");
  await foto(admin, "04_aviso_1h");
  await admin.goto(`${BASE}/consola/sedes`);
  await admin.getByTestId("banda-gracia").waitFor();
  ok((await admin.getByTestId("banda-gracia").getAttribute("data-tramo")) === "1h" && /1 aviso sin leer/.test(await admin.getByTestId("avisos-sin-leer").innerText()), "Avisos: la banda sube de tramo y cuenta el aviso sin leer");
  await admin.goto(`${BASE}/consola/gracia`);
  await admin.getByTestId("aviso-1h").getByRole("button", { name: "Marcar como leído" }).click();
  await admin.locator('[data-testid="aviso-1h"][data-leido="1"]').waitFor();
  ok(true, "Avisos: marcado como leído");

  // ==== 3. Vence sola con la pantalla abierta =========================================================
  sql(`update gracia.periodo set vence_en = clock_timestamp() + interval '9 seconds', inicio_ciclo = least(inicio_ciclo, clock_timestamp()) where tenant_id = ${PILOTO}`);
  await admin.reload();
  await admin.getByTestId("cuenta-atras").waitFor();
  ok((await admin.getByTestId("cuenta-atras").getAttribute("data-estado")) === "en_gracia", "Vencimiento: con 9 segundos por delante sigue en gracia");
  await admin.locator('[data-testid="cuenta-atras"][data-estado="vencida"]').waitFor({ timeout: 40000 });
  ok(true, "Vencimiento: la pantalla pasa sola a «vencida» al llegar a cero, sin recargar");
  ok((await admin.getByTestId("estado-gracia").innerText()) === "Gracia vencida", "Vencimiento: la insignia dice «Gracia vencida»");
  const cierres = await admin.getByTestId("cierres-gracia").innerText();
  ok(/altas nuevas de personas/i.test(cierres) && /Ningún dato se borra/.test(cierres) && /fichaje y la evidencia/.test(cierres), "Vencimiento: la pantalla explica qué se cierra y qué sigue funcionando");
  sql("select gracia.mantenimiento()");
  ok(sql(`select estado from gracia.periodo where tenant_id = ${PILOTO}`) === "vencida", "Vencimiento: la tarea programada materializa el paso a vencida");
  ok(sql(`select count(*) from gracia.aviso where tenant_id = ${PILOTO} and umbral = 'vencida'`) === "1", "Vencimiento: queda el aviso de vencida en la aplicación");
  await foto(admin, "05_vencida");
  await admin.goto(`${BASE}/consola/sedes`);
  await admin.getByTestId("banda-gracia").waitFor();
  ok((await admin.getByTestId("banda-gracia").getAttribute("data-estado")) === "vencida", "Vencimiento: la banda de la consola pasa a «vencida»");

  // ==== 4. La puerta cierra las altas, no el fichaje ==================================================
  const sedesAntes = sql(`select count(*) from core.sede where tenant_id = ${PILOTO}`);
  await admin.getByRole("button", { name: "Nueva sede" }).click();
  await admin.getByLabel("Nombre", { exact: true }).fill("Sede tras vencer");
  await admin.getByRole("button", { name: "Guardar", exact: true }).click();
  await admin.getByText(/El periodo de gracia ha vencido/).first().waitFor({ timeout: 15000 });
  ok(true, "Puerta: crear una sede con la gracia vencida se rechaza con un mensaje claro");
  ok(sql(`select count(*) from core.sede where tenant_id = ${PILOTO}`) === sedesAntes, "Puerta: no se creó la sede");
  await foto(admin, "06_puerta_sede");

  const eventosAntes = Number(sql(`select count(*) from ledger.evento where tenant_id = ${PILOTO}`));
  const ctxMovil = await navegador.newContext(MOVIL);
  const movil = await ctxMovil.newPage();
  await entrar(movil, "ana@piloto.test");
  await movil.waitForURL(/\/app/, { timeout: 60000 });
  await movil.getByRole("link", { name: "Fichaje" }).click();
  await movil.getByTestId("boton-fichar").waitFor();
  await movil.getByTestId("boton-fichar").click();
  await movil.getByTestId("recibo-ultimo").waitFor();
  let llegados = 0;
  for (let i = 0; i < 20 && llegados === 0; i++) { llegados = Number(sql(`select count(*) from ledger.evento where tenant_id = ${PILOTO}`)) - eventosAntes; if (llegados === 0) await pausa(500); }
  ok(llegados === 1, "Fichaje: con la gracia vencida, la trabajadora ficha desde el móvil y el evento llega al libro");
  ok(!/pendiente de envío/.test(await movil.getByTestId("recibo-texto").innerText()), "Fichaje: el recibo no queda pendiente: se envió");
  await foto(movil, "07_fichaje_vencida", true);

  // ==== 5. El acta ===================================================================================
  await admin.goto(`${BASE}/consola/gracia`);
  await admin.getByTestId("acta-gracia").waitFor();
  ok(/borrador/.test(await admin.getByTestId("acta-texto").innerText()), "Acta: se lee el texto vigente y dice que es un borrador");
  ok(await admin.getByTestId("confirmar-acta").isDisabled(), "Acta: el botón está desactivado hasta marcar que se ha leído");
  await admin.getByTestId("acta-leida").click();
  ok(await admin.getByTestId("confirmar-acta").isEnabled(), "Acta: tras marcar que la ha leído se activa");
  await foto(admin, "08_acta");
  await admin.getByTestId("confirmar-acta").click();
  await admin.getByTestId("acta-aceptada").waitFor();
  ok((await admin.getByTestId("estado-gracia").innerText()) === "Acta aceptada", "Acta: la insignia dice «Acta aceptada»");
  ok(/acta-instalacion-borrador-1/.test(await admin.getByTestId("acta-aceptada").innerText()), "Acta: la pantalla dice sobre qué versión se aceptó");
  ok(sql(`select count(*) from gracia.acta_aceptacion where tenant_id = ${PILOTO} and version = 'acta-instalacion-borrador-1' and estado_previo = 'vencida'`) === "1", "Acta: el servidor guarda la versión y que se aceptó con la gracia vencida");
  ok(sql(`select count(*) from gracia.acta_aceptacion a join auth.users u on u.id = a.aceptada_por where a.tenant_id = ${PILOTO} and u.email = 'admin@piloto.test'`) === "1", "Acta: guarda quién la aceptó");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = ${PILOTO} and accion = 'gracia.acta_confirmada'`) === "1", "Acta: queda en la cadena de auditoría");
  ok(/sedes/.test(await admin.getByTestId("acta-resumen").innerText()), "Acta: el resumen de lo que había queda a la vista");
  await foto(admin, "09_aceptada");
  await admin.goto(`${BASE}/consola/sedes`);
  await admin.getByRole("button", { name: "Nueva sede" }).waitFor();
  ok((await admin.getByTestId("banda-gracia").count()) === 0, "Acta: la banda desaparece");
  await admin.getByRole("button", { name: "Nueva sede" }).click();
  await admin.getByLabel("Nombre", { exact: true }).fill("Sede tras aceptar el acta");
  await admin.getByRole("button", { name: "Guardar", exact: true }).click();
  await admin.getByRole("button", { name: "Guardar", exact: true }).waitFor({ state: "detached", timeout: 15000 });
  ok(sql(`select count(*) from core.sede where tenant_id = ${PILOTO} and nombre = 'Sede tras aceptar el acta'`) === "1", "Acta: con el acta aceptada, se vuelve a poder crear sedes");

  // ==== 6. Un supervisor no entra ======================================================================
  const ctxSup = await navegador.newContext(ESCRITORIO);
  const sup = await ctxSup.newPage();
  await entrar(sup, "supervisor@piloto.test");
  await sup.waitForURL(/\/consola/, { timeout: 60000 });
  await sup.goto(`${BASE}/consola/gracia`);
  await sup.waitForURL((u) => !u.pathname.startsWith("/consola/gracia"), { timeout: 15000 });
  ok(true, "Roles: el supervisor no se queda en la pantalla de la gracia");
  ok((await sup.getByTestId("banda-gracia").count()) === 0, "Roles: ni ve la banda");

  // ==== 7. La plataforma =================================================================================
  const ctxPl = await navegador.newContext(ESCRITORIO);
  const pl = await ctxPl.newPage();
  pl.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(pl, "plataforma@ops-demo.test", TOTP_ADMIN_A);
  await pl.waitForURL("**/plataforma/empresas", { timeout: 60000 });
  await pl.getByRole("navigation", { name: "Plataforma" }).getByRole("link", { name: "Periodo de gracia" }).click();
  await pl.getByTestId("tabla-gracia").waitFor({ timeout: 30000 });
  ok((await pl.getByTestId("tabla-gracia").innerText()).includes("Empresa Piloto Simulada"), "Plataforma: la lista de gracia trae todas las empresas");
  ok(/Acta aceptada/.test(await pl.getByTestId("tabla-gracia").innerText()), "Plataforma: la empresa piloto consta con el acta aceptada");
  await pl.getByTestId("gestionar-Otra Empresa Simulada").click();
  await pl.getByTestId("form-marcar-empresa").waitFor();
  await pl.getByTestId("form-marcar-empresa").getByLabel("Modalidad", { exact: true }).selectOption("completa");
  await pl.getByLabel(/Horas \(opcional/).fill("23");
  ok(await pl.getByTestId("marcar-empresa").isDisabled(), "Plataforma: 23 horas no se admiten y el botón queda desactivado");
  await pl.getByLabel(/Horas \(opcional/).fill("24");
  await pl.getByTestId("marcar-empresa").click();
  await pl.getByTestId("form-prorrogar").waitFor();
  ok(sql(`select horas from gracia.periodo where tenant_id = ${OTRA}`) === "24", "Plataforma: marca la instalación de otra empresa con 24 horas");
  ok(sql(`select origen from gracia.periodo where tenant_id = ${OTRA}`) === "plataforma", "Plataforma: queda como marcada por la plataforma");
  await pl.getByLabel(/Horas que se añaden/).fill("48");
  await pl.getByLabel(/Motivo \(obligatorio, queda en el registro\)/).fill("corto");
  ok(await pl.getByTestId("prorrogar-enviar").isDisabled(), "Plataforma: un motivo corto no deja prorrogar");
  await pl.getByLabel(/Motivo \(obligatorio, queda en el registro\)/).fill("Obra retrasada por el cliente");
  await pl.getByTestId("prorrogar-enviar").click();
  await pl.getByTestId("gracia-aviso").getByText("Gracia prorrogada con su motivo.").waitFor();
  ok(sql(`select count(*) from gracia.evento where tenant_id = ${OTRA} and tipo = 'prorrogada' and motivo = 'Obra retrasada por el cliente'`) === "1", "Plataforma: la prórroga queda con su motivo");
  ok(sql(`select (vence_en - instalado_en = interval '72 hours') from gracia.periodo where tenant_id = ${OTRA}`) === "t", "Plataforma: la prórroga suma 48 horas a las 24");
  sql(`update gracia.periodo set vence_en = clock_timestamp() - interval '1 second', inicio_ciclo = least(inicio_ciclo, clock_timestamp() - interval '2 seconds') where tenant_id = ${OTRA}`);
  await pl.getByTestId("gestionar-Otra Empresa Simulada").click();
  await pl.getByTestId("form-reabrir").waitFor();
  ok(/Gracia vencida/.test(await pl.getByTestId("detalle-estado").innerText()), "Plataforma: una gracia vencida ofrece reabrir, no prorrogar");
  await pl.getByLabel(/Motivo \(obligatorio, queda en el registro\)/).fill("El cliente confirmó el nuevo plazo");
  await pl.getByTestId("reabrir-enviar").click();
  await pl.getByTestId("gracia-aviso").getByText("Gracia reabierta con su motivo.").waitFor();
  ok(sql(`select estado || ':' || ciclo || ':' || horas from gracia.periodo where tenant_id = ${OTRA}`) === "en_gracia:3:72", "Plataforma: la reapertura abre un ciclo nuevo con 72 horas");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = ${OTRA} and accion in ('gracia.prorrogada', 'gracia.reabierta')`) === "2", "Plataforma: ambas decisiones constan en la auditoría de esa empresa");
  await foto(pl, "10_plataforma", true);
  ok(sql(`select count(*) from gracia.periodo where tenant_id <> ${OTRA} and tenant_id <> ${PILOTO}`) === "0", "Aislamiento: ninguna otra empresa cambió de estado");
} finally {
  await navegador.close();
}
console.log(fallos === 0 ? "\nRecorrido de la gracia completo: todo PASA." : `\n${fallos} comprobaciones FALLAN.`);
process.exit(fallos === 0 ? 0 : 1);
