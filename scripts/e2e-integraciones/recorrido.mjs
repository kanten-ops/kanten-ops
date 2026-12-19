#!/usr/bin/env node
// Recorrido de punta a punta de las integraciones contra PostgreSQL real (lo prepara recorrido.sh). Arranca:
//   - la API de lectura con la MISMA lógica compartida que la función de borde «api-publica» (supabase/functions/_shared/api_publica.ts), conectada a la base
//     con el rol ops_integracion;
//   - dos receptores de webhooks (uno por empresa) que verifican la firma con el secreto de su empresa;
//   - el envío de webhooks con la lógica compartida de «webhooks-entrega» (el DNS y la red se sustituyen por dobles locales: no hay TLS ni DNS real);
//   - el conector de ejemplo, ejecutado como proceso aparte contra la API.
// Todo con una empresa ficticia. Lo que NO comprueba: la ejecución bajo Deno, Supabase alojado, TLS real ni DNS real.
// Roles (revisión de seguridad 19-12-2026, M-3): la API de lectura entra como ops_integracion y la entrega de webhooks como ops_entrega, que no se solapan.
// La clave de envoltura de los secretos de webhook (OPS_WEBHOOK_KEK en las funciones de borde) es aquí una clave de prueba.
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { leerOpenApi, validadorDe } from "../../src/integraciones/openapi.ts";
import { leerCsv } from "../../src/nomina/formatos/csv-lector.ts";
import { destinoPorId } from "../../src/nomina/formatos/catalogo.ts";
import { LLAMADAS, manejar } from "../../supabase/functions/_shared/api_publica.ts";
import { procesarTanda, verificarFirma } from "../../supabase/functions/_shared/webhooks_salida.ts";

const run = promisify(execFile);
const { E2E_INT_SOCKET: SOCKET, E2E_INT_PORT: PORT, E2E_INT_DB: DB, E2E_INT_PSQL: PSQL, E2E_INT_REPO: REPO } = process.env;
const KEK = "ab".repeat(32);
let n = 0;
let fallos = 0;
function ok(cond, msg) {
  n++;
  if (!cond) { fallos++; console.log(`  FALLA ${n}: ${msg}`); } else console.log(`  ok ${n}: ${msg}`);
}
function igual(a, b, msg) {
  const A = JSON.stringify(a);
  const B = JSON.stringify(b);
  ok(A === B, A === B ? msg : `${msg} (obtenido ${A}, esperado ${B})`);
}

// ---------------------------------------------------------------------------------------------
// Base de datos
// ---------------------------------------------------------------------------------------------
function psql(usuario, sql) {
  const out = execFileSync(PSQL, ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", SOCKET, "-p", PORT, "-U", usuario, "-d", DB, "-c", sql], { encoding: "utf8" });
  const lineas = out.split("\n").filter((l) => l.trim() !== "");
  return lineas[lineas.length - 1] ?? "";
}
const q = (sql) => psql("postgres", sql);
const lit = (v, tipo) => (v === null ? `null::${tipo}` : typeof v === "number" || typeof v === "boolean" ? `${v}::${tipo}` : `'${String(v).replace(/'/g, "''")}'::${tipo}`);
const admin = (t, cuerpo, aal = "aal2") => q(`begin; select tests.actuar('admin_tenant', '${t}', '${aal}'); ${cuerpo}; commit;`);
const adminJson = (t, expr) => JSON.parse(admin(t, `select (${expr})::text`));

// ---------------------------------------------------------------------------------------------
// Semilla: dos empresas ficticias con fichajes, ausencias y un periodo cerrado cada una
// ---------------------------------------------------------------------------------------------
console.log("Preparando datos ficticios...");
execFileSync(PSQL, ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", SOCKET, "-p", PORT, "-U", "postgres", "-d", DB, "-f", join(REPO, "scripts/e2e-integraciones/semilla.sql")], { encoding: "utf8" });
const base = q("select v from tests.k where n = 'base'");
const dia = (k) => q(`select ((select v from tests.k where n='base')::date + ${k})::text`);
const hasta = dia(6);

const modulos = (t) => q(`insert into core.modulo_tenant (tenant_id, modulo, activo) select tests.id('tenant-${t}'), m, true from unnest(array['api_webhooks','cierre_nomina']) m returning 1`);
modulos("a"); modulos("b");

admin("a", `select api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', null); select api.nomina_guardar_ficha(tests.wr('tr-a2'), 'E-002', 'CC-10', 'horas', null)`);
admin("b", `select api.nomina_guardar_ficha(tests.wr('tr-b1'), 'B-001', 'CC-20', 'horas', null)`);

// Webhooks y claves antes de cerrar y aprobar, para que los eventos se encolen.
const whA = adminJson("a", `api.integ_webhook_guardar('{"nombre": "Suite RRHH", "url": "https://hooks-a.ejemplo.test/entrada", "eventos": ["periodo.cerrado", "periodo.reabierto", "ausencia.aprobada", "ausencia.cancelada", "fichaje.corregido"]}', '${KEK}')`);
const whB = adminJson("b", `api.integ_webhook_guardar('{"nombre": "ERP de B", "url": "https://hooks-b.ejemplo.test/entrada", "eventos": ["periodo.cerrado", "periodo.reabierto", "ausencia.aprobada"]}', '${KEK}')`);
const tokA = adminJson("a", `api.integ_clave_crear('Suite de RR. HH.', array['fichajes','ausencias','horas'], 90, 100)`).clave;
const tokAbajo = adminJson("a", `api.integ_clave_crear('Ritmo bajo', array['fichajes','ausencias','horas'], 30, 3)`);
const tokB = adminJson("b", `api.integ_clave_crear('ERP de B', array['fichajes','ausencias','horas'], 90, 100)`).clave;

const fichar = (t, tr, tipo, d, hora, clave) => q(`select tests.fichar('${t}', '${tr}', '${tipo}', tests.h('${dia(d)} ${hora}'), '${clave}')`);
fichar("a", "tr-a1", "entrada", 0, "08:00", "e1"); fichar("a", "tr-a1", "salida", 0, "16:00", "s1");
fichar("a", "tr-a1", "entrada", 1, "08:00", "e2"); fichar("a", "tr-a1", "salida", 1, "17:00", "s2");
fichar("a", "tr-a1", "entrada", 2, "22:00", "e3"); fichar("a", "tr-a1", "salida", 3, "06:00", "s3");
fichar("a", "tr-a2", "entrada", 2, "10:00", "e4"); fichar("a", "tr-a2", "salida", 2, "14:30", "s4");
fichar("b", "tr-b1", "entrada", 0, "09:00", "e5"); fichar("b", "tr-b1", "salida", 0, "13:00", "s5");

admin("a", `select api.solicitar_ausencia(tests.wr('tr-a1'), 'registrada', 'baja', '${dia(3)}', '${dia(3)}'); select l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 22);
            select api.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones', '${dia(4)}', '${dia(5)}', 2)`);
const vac = q(`select id from l4.ausencia where categoria = 'vacaciones' and tenant_id = tests.id('tenant-a')`);
q(`begin; select tests.actuar('supervisor', 'a'); select api.decidir_ausencia('${vac}', 'aprobada'); commit`);
admin("b", `select api.solicitar_ausencia(tests.wr('tr-b1'), 'registrada', 'baja', '${dia(1)}', '${dia(1)}')`);

const perA = admin("a", `select api.nomina_crear_periodo('${dia(0)}', '${hasta}', 'Semana de ejemplo A')`);
const perB = admin("b", `select api.nomina_crear_periodo('${dia(0)}', '${hasta}', 'Semana de ejemplo B')`);
const cierreA = adminJson("a", `api.nomina_cerrar('${perA}', true, 'Cierre del recorrido de integraciones')`);
const cierreB = adminJson("b", `api.nomina_cerrar('${perB}', true, 'Cierre del recorrido de integraciones')`);

// Lo que dice la base, calculado aparte (sin pasar por la API ni el exportador).
const minDb = (t) => Number(q(`select coalesce(sum((variables -> 'minutos' ->> 'trabajados')::int), 0) from nomina.cierre_linea where tenant_id = tests.id('tenant-${t}')`));
const minLibroA = Number(q(`select (sum(t.duracion_s) / 60)::int from core.trabajador w, lateral l1.tramos(w.tenant_id, w.worker_ref, '${dia(0)}'::timestamp at time zone 'Europe/Madrid', ('${hasta}'::date + 1)::timestamp at time zone 'Europe/Madrid') t where w.tenant_id = tests.id('tenant-a') and t.estado = 'valida' and t.computa`));
const nTramosA = Number(q(`select count(*) from core.trabajador w, lateral l1.tramos(w.tenant_id, w.worker_ref, '${dia(0)}'::timestamp at time zone 'Europe/Madrid', ('${hasta}'::date + 1)::timestamp at time zone 'Europe/Madrid') t where w.tenant_id = tests.id('tenant-a') and t.estado = 'valida' and t.computa`));

// ---------------------------------------------------------------------------------------------
// API de lectura: servidor HTTP con la lógica compartida y la base real
// ---------------------------------------------------------------------------------------------
const depApi = {
  llamar: async (funcion, args) => {
    const l = Object.values(LLAMADAS).find((x) => x.funcion === funcion);
    return JSON.parse(psql("ops_integracion", `select integ.${funcion}(${args.map((a, i) => lit(a, l.tipos[i])).join(", ")})::text`));
  },
};
const api = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const r = await manejar(depApi, { metodo: req.method, ruta: u.pathname, consulta: u.searchParams, autorizacion: req.headers.authorization ?? null });
  res.writeHead(r.status, r.cabeceras);
  res.end(JSON.stringify(r.cuerpo));
});
await new Promise((r) => api.listen(0, "127.0.0.1", r));
const URL_API = `http://127.0.0.1:${api.address().port}`;
const get = async (ruta, tok, params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null)).toString();
  const r = await fetch(`${URL_API}${ruta}${qs ? "?" + qs : ""}`, { headers: tok ? { authorization: `Bearer ${tok}` } : {} });
  return { status: r.status, cab: r.headers, cuerpo: await r.json() };
};
const doc = leerOpenApi();
const valida = (esquema, valores, msg) => {
  const v = validadorDe(doc, esquema);
  const errores = valores.map(v).filter(Boolean);
  ok(valores.length > 0 && errores.length === 0, `${msg} (${valores.length} elementos cumplen el esquema ${esquema}${errores[0] ? ": " + errores[0] : ""})`);
};

console.log("\nAPI de lectura");
const est = await get("/v1/estado", tokA);
ok(est.status === 200 && est.cuerpo.clave.nombre === "Suite de RR. HH.", "estado de la clave de A");
valida("Clave", [est.cuerpo.clave], "el estado");
ok(est.cab.get("x-ratelimit-limit") === "100" && Number(est.cab.get("x-ratelimit-remaining")) <= 99, "cabeceras de ritmo");
ok((await get("/v1/estado")).status === 401 && (await get("/v1/estado", "opk_00000000_" + "0".repeat(64))).status === 401, "sin clave o con una inventada: 401");

const fA = await get("/v1/fichajes", tokA, { desde: dia(0), hasta });
if (fA.status !== 200) console.log("  respuesta de fichajes:", JSON.stringify(fA.cuerpo));
ok(fA.status === 200 && fA.cuerpo.datos.length === nTramosA, `A lee ${nTramosA} jornadas válidas, las que deduce el libro`);
valida("Jornada", fA.cuerpo.datos, "las jornadas");
igual(fA.cuerpo.datos.reduce((s, j) => s + j.duracion_s, 0) / 60, minLibroA, "la suma de duraciones de la API es la del libro (minutos)");
ok(fA.cuerpo.datos.every((j) => ["E-001", "E-002"].includes(j.codigo_empleado)), "con el código de empleado de la ficha");
ok(!JSON.stringify(fA.cuerpo).match(/nombre|dni|correo/i), "sin nombres de personas");
const fB = await get("/v1/fichajes", tokB, { desde: dia(0), hasta });
igual(fB.cuerpo.datos.map((j) => j.codigo_empleado), ["B-001"], "B solo ve su jornada");
const refB = fB.cuerpo.datos[0].worker_ref;
const cruzado = await get("/v1/fichajes", tokA, { desde: dia(0), hasta, worker_ref: refB });
ok(cruzado.status === 200 && cruzado.cuerpo.datos.length === 0, "con la clave de A, la persona de B no devuelve nada");
const paginas = [];
let cur = null;
do { const p = await get("/v1/fichajes", tokA, { desde: dia(0), hasta, limite: 1, cursor: cur }); paginas.push(...p.cuerpo.datos); cur = p.cuerpo.siguiente; } while (cur);
igual(paginas.length, nTramosA, "paginando de a una persona se recuperan las mismas jornadas");

const aA = await get("/v1/ausencias", tokA, { desde: dia(0), hasta });
igual(aA.cuerpo.datos.map((a) => a.categoria).sort(), ["baja", "vacaciones"], "ausencias vigentes de A");
valida("Ausencia", aA.cuerpo.datos, "las ausencias");
const aB = await get("/v1/ausencias", tokB, { desde: dia(0), hasta });
igual(aB.cuerpo.datos.map((a) => a.codigo_empleado), ["B-001"], "ausencias de B, solo las suyas");

const pA = await get("/v1/periodos", tokA);
igual(pA.cuerpo.datos.map((p) => p.huella), [cierreA.hash], "periodos de A con la huella del cierre");
valida("Periodo", pA.cuerpo.datos, "los periodos");
igual((await get("/v1/periodos", tokB)).cuerpo.datos.map((p) => p.huella), [cierreB.hash], "y los de B con la suya");
const hA = await get("/v1/horas", tokA, { periodo: perA });
valida("LineaHoras", hA.cuerpo.datos, "las líneas de horas");
igual(hA.cuerpo.datos.reduce((s, l) => s + l.minutos.trabajados, 0), minDb("a"), "la suma de minutos de la API es la de las líneas congeladas en la base");
igual(minDb("a"), minLibroA, "y coincide con las jornadas del libro");
ok(hA.cuerpo.datos.every((l) => l.huella_cierre === cierreA.hash), "cada línea lleva la huella del cierre");
igual((await get("/v1/horas", tokB, { periodo: perA })).cuerpo.datos, [], "la clave de B no lee el periodo de A");
igual((await get("/v1/horas", tokA, { periodo: perB })).cuerpo.datos, [], "ni la de A el de B");
ok((await get("/v1/fichajes", tokA, { desde: "ayer" })).status === 400, "parámetros mal formados: 400");
ok((await get("/v1/horas", tokA)).status === 400, "horas sin periodo ni fechas: 400");

// Registro de accesos: tres llamadas más, tres anotaciones más.
const antes = Number(q(`select count(*) from integ.acceso where resultado = 'ok' and tenant_id = tests.id('tenant-a')`));
await get("/v1/estado", tokA); await get("/v1/periodos", tokA); await get("/v1/ausencias", tokA, { desde: dia(0), hasta });
igual(Number(q(`select count(*) from integ.acceso where resultado = 'ok' and tenant_id = tests.id('tenant-a')`)) - antes, 3, "cada llamada servida queda anotada");

// Ritmo y revocación (se espera a que no haya cambio de minuto de por medio).
if (new Date().getSeconds() > 54) await new Promise((r) => setTimeout(r, 7000));
const bajo = tokAbajo.clave;
const rs = [];
for (let i = 0; i < 4; i++) rs.push(await get("/v1/estado", bajo));
igual(rs.map((r) => r.status), [200, 200, 200, 429], "con límite 3, la cuarta llamada del minuto da 429");
ok(Number(rs[3].cab.get("retry-after")) >= 1 && rs[3].cuerpo.error.codigo === "ritmo_excedido", "con Retry-After y su código");
ok((await get("/v1/estado", tokA)).status === 200, "el exceso de una clave no afecta a otra");
admin("a", `select api.integ_clave_revocar('${tokAbajo.id}', 'Fin del recorrido de integraciones')`);
const rv = await get("/v1/estado", bajo);
ok(rv.status === 401 && rv.cuerpo.error.codigo === "clave_revocada", "la clave revocada deja de valer al instante");

// ---------------------------------------------------------------------------------------------
// Exportaciones: el conector de ejemplo como proceso aparte, y su CSV contra la base
// ---------------------------------------------------------------------------------------------
console.log("\nConector de ejemplo y exportaciones");
const dirTmp = mkdtempSync(join(tmpdir(), "conector-"));
const conector = async (args, extraEnv = {}) => {
  const r = await run(process.execPath, ["--no-warnings", join(REPO, "scripts/conector-gestoria/opskron-a-csv.mjs"), ...args],
    { env: { ...process.env, OPSKRON_API_URL: URL_API, OPSKRON_API_KEY: tokA, ...extraEnv }, encoding: "buffer" });
  return { out: r.stdout, err: r.stderr.toString("utf8") };
};
const minPorCodigo = Object.fromEntries(q(`select string_agg(l.variables -> 'ficha' ->> 'codigo_empleado' || '=' || (l.variables -> 'minutos' ->> 'trabajados'), ',') from nomina.cierre_linea l where l.tenant_id = tests.id('tenant-a')`).split(",").map((x) => x.split("=")));
const redondo = (min) => Math.round((min / 60) * 100) / 100;

const est2 = await conector(["estado"]);
ok(JSON.parse(est2.out.toString()).nombre === "Suite de RR. HH.", "el conector lee el estado de la clave");
const per = await conector(["periodos"]);
const filasPer = leerCsv(per.out.toString("utf8"), ";");
igual(filasPer[1][6], cierreA.hash, "periodos: la huella del CSV es la del cierre de la base");

const h1 = await conector(["horas", "--periodo", perA]);
ok(h1.out[0] === 0xef && h1.out[1] === 0xbb && h1.out[2] === 0xbf, "horas: CSV con marca UTF-8");
const f1 = leerCsv(h1.out.toString("utf8"), ";");
const iH = f1[0].indexOf("Horas trabajadas");
for (const [cod, min] of Object.entries(minPorCodigo)) {
  const fila = f1.find((f) => f[0] === cod);
  igual(fila[iH], String(redondo(Number(min))).replace(".", ","), `horas de ${cod} en el CSV = minutos de la base / 60, con coma decimal`);
}
ok(h1.err.includes(cierreA.hash), "el conector imprime la huella del cierre al que corresponden las horas");

const perfilTotales = join(dirTmp, "perfil-totales.json");
writeFileSync(perfilTotales, JSON.stringify({ ...destinoPorId("generico_empleado").perfil, fila_totales: true, separador: ",", decimal_sep: ".", codificacion: "utf-8", fecha_formato: "dd/mm/yyyy",
  columnas: [{ tipo: "const", valor: "0042", titulo: "Empresa" }, { tipo: "fija", campo: "codigo_empleado", titulo: "Cod" }, { tipo: "fija", campo: "periodo_desde", titulo: "Desde" },
    { tipo: "concepto", campo: "trabajadas", titulo: "Horas", formato: "horas_decimal" }, { tipo: "concepto", campo: "ausencia:vacaciones", titulo: "Vacaciones", formato: "numero" }] }));
const h2 = await conector(["horas", "--periodo", perA, "--perfil", perfilTotales]);
const f2 = leerCsv(h2.out.toString("utf8"), ",");
igual(f2[0], ["Empresa", "Cod", "Desde", "Horas", "Vacaciones"], "plantilla de columnas: cabecera y orden del perfil");
igual(f2.at(-1)[3], String(redondo(minDb("a"))), "fila de totales: horas = suma de minutos de la base / 60");
igual(f2[1][2], base.split("-").reverse().join("/"), "fechas en dd/mm/aaaa");
igual(f2.at(-1)[4], "2", "y las vacaciones suman 2 días");

const perfilA3 = join(dirTmp, "a3.json");
const a3 = destinoPorId("a3nom").perfil;
writeFileSync(perfilA3, JSON.stringify({ ...a3, conceptos: a3.conceptos.map((c, i) => ({ ...c, codigo: String(i + 1).padStart(3, "0") })) }));
const h3 = await conector(["horas", "--periodo", perA, "--perfil", perfilA3]);
ok([...h3.out].every((b) => b < 0x80), "A3Nom de partida: archivo ASCII");
const f3 = leerCsv(h3.out.toString("ascii"), ";");
ok(f3.every((f) => f.length === 3), "tres campos por línea");
igual(f3.filter((f) => f[1] === "001").map((f) => f[0] + "=" + f[2]).sort(), Object.entries(minPorCodigo).map(([c, m]) => `${c}=${redondo(Number(m)).toFixed(2).replace(".", ",")}`).sort(), "código 001 (horas trabajadas) por persona = base");

const lat = await conector(["horas", "--periodo", perA, "--codificacion", "latin1", "--sep", "|"]);
ok(!lat.out.includes(0xef) && lat.out.toString("latin1").includes("Código empleado"), "Latin-1 y barra vertical: «ó» como un solo byte");

const fi = await conector(["fichajes", "--desde", dia(0), "--hasta", hasta]);
const filasF = leerCsv(fi.out.toString("utf8"), ";");
igual(filasF.length - 1, nTramosA, "fichajes: una fila por jornada válida");
igual(Math.round(filasF.slice(1).reduce((s, f) => s + Number(f[4].replace(",", ".")), 0) * 60), minLibroA, "y sus horas suman los minutos del libro");
ok(filasF.slice(1).every((f) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(f[2]) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(f[3])), "con horas locales de la sede sin desfase");
const ho = JSON.parse((await conector(["fichajes", "--desde", dia(0), "--hasta", hasta, "--destino", "holded"])).out.toString());
ok(ho.length === nTramosA && ho.every((x) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(x.cuerpo.start_at) && x.ruta === "POST /api/v2/employees/{employeeId}/times"), "destino Holded: un cuerpo por jornada con el formato de su API");
const au = leerCsv((await conector(["ausencias", "--desde", dia(0), "--hasta", hasta])).out.toString("utf8"), ";");
igual(au.length - 1, 2, "ausencias: dos filas");
const malo = await run(process.execPath, ["--no-warnings", join(REPO, "scripts/conector-gestoria/opskron-a-csv.mjs"), "horas", "--periodo", perB], { env: { ...process.env, OPSKRON_API_URL: URL_API, OPSKRON_API_KEY: tokA } }).then(() => null, (e) => e);
ok(malo && String(malo.stderr).includes("no está entre los cerrados"), "el conector de A no entrega el periodo de B");

// ---------------------------------------------------------------------------------------------
// Webhooks: bandeja de salida, firma, aislamiento, reintentos y rotación del secreto
// ---------------------------------------------------------------------------------------------
console.log("\nWebhooks");
function receptor(secreto) {
  const r = { recibidos: [], modo: 200, secreto };
  r.servidor = http.createServer((req, res) => {
    const trozos = [];
    req.on("data", (c) => trozos.push(c));
    req.on("end", async () => {
      const cuerpo = Buffer.concat(trozos).toString("utf8");
      const firma = await verificarFirma(req.headers["x-opskron-firma"] ?? "", cuerpo, r.secreto, Math.floor(Date.now() / 1000));
      r.recibidos.push({ cab: req.headers, cuerpo: JSON.parse(cuerpo), firmaOk: firma.ok, brutoCuerpo: cuerpo });
      res.writeHead(r.modo); res.end();
    });
  });
  return new Promise((ok_) => r.servidor.listen(0, "127.0.0.1", () => { r.puerto = r.servidor.address().port; ok_(r); }));
}
const rA = await receptor(whA.secreto);
const rB = await receptor(whB.secreto);
const destino = { "hooks-a.ejemplo.test": rA.puerto, "hooks-b.ejemplo.test": rB.puerto };
const depEnvio = {
  tomar: async (max) => JSON.parse(psql("ops_entrega", `select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)::text from integ.tomar_entregas(${max}, '${KEK}') t`)),
  registrar: async (id, status, error) => psql("ops_entrega", `select integ.registrar_entrega(${lit(id, "uuid")}, ${status}, ${lit(error, "text")})`),
  resolver: async () => ["93.184.216.34"],
  post: async (url, cabeceras, cuerpo) => {
    const u = new URL(url);
    return (await fetch(`http://127.0.0.1:${destino[u.hostname]}${u.pathname}`, { method: "POST", headers: cabeceras, body: cuerpo, redirect: "manual" })).status;
  },
  ahoraS: () => Math.floor(Date.now() / 1000),
};
const t1 = await procesarTanda(depEnvio, 50);
igual(t1.fallidas, 0, `primera tanda: ${t1.entregadas} entregadas, ninguna fallida`);
igual(rA.recibidos.map((x) => x.cuerpo.evento).sort(), ["ausencia.aprobada", "periodo.cerrado"], "A recibe el cierre y la ausencia aprobada");
igual(rB.recibidos.map((x) => x.cuerpo.evento).sort(), ["periodo.cerrado"], "B recibe solo su cierre (no pidió nada más ni le llega lo de A)");
ok(rA.recibidos.every((x) => x.firmaOk) && rB.recibidos.every((x) => x.firmaOk), "todas las firmas verifican con el secreto de su empresa");
const bytesA = rA.recibidos[0];
ok(!(await verificarFirma(bytesA.cab["x-opskron-firma"], bytesA.brutoCuerpo, whB.secreto, Math.floor(Date.now() / 1000))).ok, "la firma de A no verifica con el secreto de B");
ok(!(await verificarFirma(bytesA.cab["x-opskron-firma"], bytesA.brutoCuerpo + " ", whA.secreto, Math.floor(Date.now() / 1000))).ok, "ni con un byte cambiado en el cuerpo");
const evCierre = rA.recibidos.find((x) => x.cuerpo.evento === "periodo.cerrado");
valida("EventoPeriodoCerrado", [evCierre.cuerpo], "el evento de cierre");
valida("EventoAusencia", [rA.recibidos.find((x) => x.cuerpo.evento === "ausencia.aprobada").cuerpo], "el evento de ausencia");
igual(evCierre.cuerpo.datos.huella, cierreA.hash, "el evento de cierre lleva la huella del cierre");
ok(JSON.stringify(rA.recibidos).indexOf(perB) < 0 && JSON.stringify(rB.recibidos).indexOf(perA) < 0, "ningún evento de una empresa menciona datos de la otra");
ok(evCierre.cab["x-opskron-evento"] === "periodo.cerrado" && evCierre.cab["x-opskron-entrega"] === evCierre.cuerpo.id, "cabeceras de evento e identificador de entrega");
igual((await procesarTanda(depEnvio, 50)).tomadas, 0, "una segunda tanda no repite nada");

// Fallo del receptor de B: reintento posterior con el mismo identificador.
rB.modo = 500;
admin("b", `select api.integ_webhook_probar('${whB.id}')`);
const t2 = await procesarTanda(depEnvio, 50);
igual([t2.tomadas, t2.fallidas], [1, 1], "con el receptor caído la entrega falla y queda para reintentar");
igual(q(`select estado || '/' || intentos || '/' || ultimo_status from integ.entrega where webhook_id = '${whB.id}' and evento = 'prueba'`), "pendiente/1/500", "pendiente, un intento, estado 500");
rB.modo = 200;
q(`update integ.entrega set proximo_intento = clock_timestamp() where webhook_id = '${whB.id}' and evento = 'prueba' returning 1`);
const t3 = await procesarTanda(depEnvio, 50);
igual([t3.tomadas, t3.entregadas], [1, 1], "al volver el receptor, se entrega");
const pruebas = rB.recibidos.filter((x) => x.cuerpo.evento === "prueba");
ok(pruebas.length === 2 && pruebas[0].cuerpo.id === pruebas[1].cuerpo.id, "el reintento lleva el mismo identificador (idempotencia)");

// Rotación del secreto con solape: firma doble.
const rot = adminJson("a", `api.integ_webhook_rotar_secreto('${whA.id}', 24, '${KEK}')`);
admin("a", `select api.integ_webhook_probar('${whA.id}')`);
rA.secreto = rot.secreto;
await procesarTanda(depEnvio, 50);
const ultima = rA.recibidos.at(-1);
ok(ultima.cuerpo.evento === "prueba" && ultima.cab["x-opskron-firma"].split("v1=").length === 3, "tras rotar, la entrega lleva dos firmas durante el solape");
ok(ultima.firmaOk && (await verificarFirma(ultima.cab["x-opskron-firma"], ultima.brutoCuerpo, whA.secreto, Math.floor(Date.now() / 1000))).ok, "verifica con el secreto nuevo y con el anterior");

// Reapertura: se avisa y no deja nada pendiente cruzado.
admin("a", `select api.nomina_reabrir('${perA}', 'Reapertura del recorrido de integraciones')`);
await procesarTanda(depEnvio, 50);
ok(rA.recibidos.some((x) => x.cuerpo.evento === "periodo.reabierto"), "la reapertura del periodo de A se avisa a A");
ok(!rB.recibidos.some((x) => x.cuerpo.evento === "periodo.reabierto"), "y no a B");
igual((await get("/v1/periodos", tokA)).cuerpo.datos, [], "tras reabrir, el periodo deja de aparecer entre los cerrados");
igual((await get("/v1/horas", tokA, { periodo: perA })).cuerpo.datos, [], "y sus horas dejan de servirse");

const sinAbrir = Number(q("select count(*) from integ.entrega where estado = 'pendiente'"));
ok(sinAbrir === 0, "no queda ninguna entrega pendiente");
ok(Number(q("select count(*) from integ.acceso a join integ.clave_api c on c.id = a.clave_id where a.tenant_id <> c.tenant_id")) === 0, "ningún acceso registrado apunta a una clave de otra empresa");

// Roles separados y secretos cifrados.
console.log("\nRoles y secretos");
const denegado = (usuario, sql) => { try { psql(usuario, sql); return false; } catch (e) { return /permission denied/.test(String(e.stderr ?? e.message)); } };
ok(denegado("ops_integracion", `select * from integ.tomar_entregas(5, '${KEK}')`), "la función pública no puede tomar entregas (ni sus secretos ni direcciones)");
ok(denegado("ops_entrega", `select integ.api_estado('${tokA}')`), "la de entrega no puede leer la API");
ok(denegado("ops_entrega", `select * from integ.webhook_secreto`) && denegado("ops_integracion", `select * from integ.webhook_secreto`), "ningún rol de borde lee la tabla de secretos");
ok(Number(q("select count(*) from integ.webhook_secreto where secreto_cifrado::text like '%whsec%' or encode(secreto_cifrado, 'escape') like '%whsec%'")) === 0, "en la tabla no hay ningún secreto en claro");
ok(q(`select integ.descifrar_secreto(secreto_cifrado, '${KEK}') from integ.webhook_secreto where webhook_id = '${whB.id}'`) === whB.secreto, "con la clave de envoltura se recupera el secreto que se mostró una sola vez");
ok(q(`select coalesce(integ.descifrar_secreto(secreto_cifrado, '${"cd".repeat(32)}'), 'ilegible') from integ.webhook_secreto where webhook_id = '${whB.id}'`) === "ilegible", "y con otra clave no");

api.close(); rA.servidor.close(); rB.servidor.close();
console.log(`\nRECORRIDO: ${n} comprobaciones, ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
