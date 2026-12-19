#!/usr/bin/env node
// Conector de ejemplo: lee la API de lectura de OpskrOn y entrega un archivo CSV (o JSON para Holded) que una gestoría puede abrir o probar.
// No escribe nada en OpskrOn. Node 22 o posterior, sin dependencias que instalar.
//
// Variables de entorno (la clave no se pasa por la línea de órdenes para que no quede en el historial ni en la lista de procesos):
//   OPSKRON_API_URL   dirección de la función «api-publica» de la empresa (https://<proyecto>.supabase.co/functions/v1/api-publica)
//   OPSKRON_API_KEY   clave de API (opk_...) creada en la consola, o OPSKRON_API_KEY_ARCHIVO con la ruta de un archivo que la contiene
//
// Uso:
//   node scripts/conector-gestoria/opskron-a-csv.mjs estado
//   node scripts/conector-gestoria/opskron-a-csv.mjs periodos
//   node scripts/conector-gestoria/opskron-a-csv.mjs horas    --periodo <uuid> [--perfil generico_empleado|generico_concepto|<archivo.json>] [--salida horas.csv]
//   node scripts/conector-gestoria/opskron-a-csv.mjs fichajes --desde 2026-11-01 --hasta 2026-11-30 [--todos] [--destino csv|holded] [--salida fichajes.csv]
//   node scripts/conector-gestoria/opskron-a-csv.mjs ausencias --desde 2026-11-01 --hasta 2026-11-30 [--todas] [--salida ausencias.csv]
// Opciones de formato del CSV (por defecto, el del perfil, o ; coma decimal y UTF-8 con marca): --sep ; --decimal , --codificacion utf-8|utf-8-bom|latin1
//
// El perfil es el mismo que usa la consola (src/nomina/formatos/catalogo.ts): un archivo JSON con los campos de PerfilExport. Las líneas de /v1/horas
// no traen nombres ni centro de coste (la API no los da), así que esas columnas salen vacías.
import { readFileSync, writeFileSync } from "node:fs";
import { aCsv, construirTabla, problemasDelPerfil } from "../../src/nomina/exportar.ts";
import { codificarTexto } from "../../src/nomina/formatos/codificacion.ts";
import { destinoPorId } from "../../src/nomina/formatos/catalogo.ts";
import { cuerpoHolded, horaLocalSinDesfase } from "../../src/nomina/formatos/holded.ts";
import { ClienteApi, ErrorApi } from "../../src/integraciones/cliente-api.ts";
import { informeDesdeApi } from "../../src/integraciones/conversion.ts";

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { o._.push(a); continue; }
    const k = a.slice(2);
    const sig = argv[i + 1];
    if (sig === undefined || sig.startsWith("--")) o[k] = true; else { o[k] = sig; i++; }
  }
  return o;
}

function fallo(msg) { console.error(`Error: ${msg}`); process.exit(1); }

function cliente() {
  const url = process.env.OPSKRON_API_URL;
  let clave = process.env.OPSKRON_API_KEY;
  if (!clave && process.env.OPSKRON_API_KEY_ARCHIVO) clave = readFileSync(process.env.OPSKRON_API_KEY_ARCHIVO, "utf8").trim();
  if (!url || !clave) fallo("faltan OPSKRON_API_URL y OPSKRON_API_KEY (o OPSKRON_API_KEY_ARCHIVO).");
  return new ClienteApi({ url, clave });
}

function cargarPerfil(arg) {
  const id = typeof arg === "string" ? arg : "generico_empleado";
  const d = destinoPorId(id);
  const base = d?.perfil ?? (() => { try { return JSON.parse(readFileSync(id, "utf8")); } catch { return null; } })();
  if (!base) fallo(`el perfil «${id}» no es un destino conocido ni un archivo JSON legible.`);
  return { id: "conector", ...base };
}

function salida(texto, bytes, destino) {
  if (destino && destino !== true) { writeFileSync(destino, bytes ?? texto); console.error(`Escrito ${destino}`); }
  else process.stdout.write(bytes ? Buffer.from(bytes) : texto);
}

function aplicarFormato(p, o) {
  const r = { ...p };
  if (typeof o.sep === "string") r.separador = o.sep === "tab" ? "\t" : o.sep;
  if (typeof o.decimal === "string") r.decimal_sep = o.decimal;
  if (typeof o.codificacion === "string") r.codificacion = o.codificacion;
  return r;
}

function bytesCsv(texto, perfil) {
  return perfil.codificacion === "latin1" ? codificarTexto(texto, "latin1").bytes : new TextEncoder().encode(texto);
}

const BASE_SENCILLA = { separador: ";", decimal_sep: ",", codificacion: "utf-8-bom", con_cabecera: true };

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const orden = o._[0];
  if (!orden) fallo("indica la orden: estado, periodos, horas, fichajes o ausencias.");
  const api = cliente();

  if (orden === "estado") {
    const { cuerpo, ritmo } = await api.get("/v1/estado");
    console.log(JSON.stringify({ ...cuerpo.clave, ritmo }, null, 2));
    return;
  }

  if (orden === "periodos") {
    const datos = await api.todas("/v1/periodos");
    const tabla = {
      cabecera: ["periodo_id", "etiqueta", "desde", "hasta", "version", "cerrado_en", "huella", "lineas"],
      filas: datos.map((p) => [p.periodo_id, p.etiqueta, p.desde, p.hasta, p.version, p.cerrado_en, p.huella, p.lineas]),
      formatos: ["texto", "texto", "texto", "texto", "minutos", "texto", "texto", "minutos"],
    };
    const perfil = aplicarFormato(BASE_SENCILLA, o);
    const texto = aCsv(tabla, perfil);
    salida(texto, bytesCsv(texto, perfil), o.salida);
    return;
  }

  if (orden === "horas") {
    if (typeof o.periodo !== "string") fallo("indica --periodo <uuid> (se listan con la orden «periodos»).");
    const periodos = await api.todas("/v1/periodos");
    const p = periodos.find((x) => x.periodo_id === o.periodo.toLowerCase());
    if (!p) fallo("el periodo no está entre los cerrados de la empresa.");
    const lineas = await api.todas("/v1/horas", { periodo: p.periodo_id });
    if (lineas.length !== p.lineas) fallo(`la API devolvió ${lineas.length} líneas y el cierre declara ${p.lineas}: se corta para no entregar un archivo incompleto.`);
    const perfil = aplicarFormato(cargarPerfil(o.perfil), o);
    const prob = problemasDelPerfil(perfil);
    if (prob.length) fallo(`el perfil no está listo: ${prob.join(" ")}`);
    const inf = informeDesdeApi(p, lineas);
    const texto = aCsv(construirTabla(perfil, inf), perfil);
    salida(texto, bytesCsv(texto, perfil), o.salida);
    console.error(`${lineas.length} líneas del periodo «${p.etiqueta}», versión ${p.version}, huella del cierre ${p.huella}.`);
    return;
  }

  if (orden === "fichajes") {
    if (typeof o.desde !== "string" || typeof o.hasta !== "string") fallo("indica --desde y --hasta (AAAA-MM-DD, máximo 62 días).");
    const datos = await api.todas("/v1/fichajes", { desde: o.desde, hasta: o.hasta, todos: o.todos === true ? "true" : undefined });
    if (o.destino === "holded") {
      const cuerpos = datos.filter((j) => j.inicio && j.fin && j.computa).map((j) => ({
        codigo_empleado: j.codigo_empleado, ruta: "POST /api/v2/employees/{employeeId}/times", cuerpo: cuerpoHolded({ inicio: j.inicio, fin: j.fin }, j.zona_horaria),
      }));
      salida(JSON.stringify(cuerpos, null, 2) + "\n", null, o.salida);
      console.error(`${cuerpos.length} fichajes. Sustituye {employeeId} por el identificador de Holded de cada código de empleado.`);
      return;
    }
    const tabla = {
      cabecera: ["codigo_empleado", "worker_ref", "inicio_local", "fin_local", "horas", "estado", "computa"],
      filas: datos.map((j) => [j.codigo_empleado ?? "", j.worker_ref, j.inicio ? horaLocalSinDesfase(j.inicio, j.zona_horaria) : "", j.fin ? horaLocalSinDesfase(j.fin, j.zona_horaria) : "",
        j.duracion_s === null ? null : Math.round((j.duracion_s / 3600) * 100) / 100, j.estado, j.computa ? "si" : "no"]),
      formatos: ["texto", "texto", "texto", "texto", "numero", "texto", "texto"],
    };
    const perfil = aplicarFormato(BASE_SENCILLA, o);
    const texto = aCsv(tabla, perfil);
    salida(texto, bytesCsv(texto, perfil), o.salida);
    console.error(`${datos.length} jornadas.`);
    return;
  }

  if (orden === "ausencias") {
    if (typeof o.desde !== "string" || typeof o.hasta !== "string") fallo("indica --desde y --hasta (AAAA-MM-DD, máximo 366 días).");
    const datos = await api.todas("/v1/ausencias", { desde: o.desde, hasta: o.hasta, todas: o.todas === true ? "true" : undefined });
    const tabla = {
      cabecera: ["codigo_empleado", "worker_ref", "categoria", "desde", "hasta", "dias", "estado"],
      filas: datos.map((a) => [a.codigo_empleado ?? "", a.worker_ref, a.categoria, a.desde, a.hasta, a.dias, a.estado]),
      formatos: ["texto", "texto", "texto", "texto", "texto", "numero", "texto"],
    };
    const perfil = aplicarFormato(BASE_SENCILLA, o);
    const texto = aCsv(tabla, perfil);
    salida(texto, bytesCsv(texto, perfil), o.salida);
    console.error(`${datos.length} ausencias.`);
    return;
  }

  fallo(`orden desconocida: ${orden}`);
}

main().catch((e) => {
  if (e instanceof ErrorApi) fallo(e.message);
  fallo(e?.message ?? String(e));
});
