// Exportación de las respuestas de un formulario con el motor de Excel común (src/lib/xlsx.ts). Una hoja con una fila por respuesta y una
// columna por pregunta de la versión más reciente; las respuestas hechas con una versión anterior rellenan lo que coincide por identificador.
import { escribirXlsx, type Celda } from "../lib/xlsx.ts";
import type { Campo, RespuestasFormulario } from "./tipos.ts";

const cel = (v: unknown, c: Campo): Celda => {
  if (v === undefined || v === null) return null;
  if (c.tipo === "si_no") return v ? "Sí" : "No";
  if (c.tipo === "aprobado") return v === "ok" ? "Correcto" : v === "fallo" ? "Fallo" : "No aplica";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  return JSON.stringify(v);
};

export function columnasDe(r: RespuestasFormulario): Campo[] {
  const versiones = Object.keys(r.versiones).map(Number).sort((a, b) => b - a);
  const visto = new Map<string, Campo>();
  for (const v of versiones) for (const c of r.versiones[String(v)] ?? []) if (!visto.has(c.id)) visto.set(c.id, c);
  return [...visto.values()];
}

export function respuestasAXlsx(r: RespuestasFormulario, nombreSede: (id: string | null) => string): Uint8Array {
  const campos = columnasDe(r);
  const cab: Celda[] = ["Fecha", "Persona", "Sede", "Versión", "Estado", ...campos.map((c) => c.etiqueta), "Archivos"];
  const filas: Celda[][] = [cab];
  for (const f of r.filas) {
    filas.push([f.creada_en.slice(0, 16).replace("T", " "), f.autor, nombreSede(f.sede_id), f.version, f.estado === "revisada" ? "Revisada" : "Enviada",
      ...campos.map((c) => (c.tipo === "foto" || c.tipo === "firma" ? (f.archivos.filter((a) => a.campo === c.id).length || null) : cel(f.valores[c.id], c))), f.archivos.length]);
  }
  return escribirXlsx([{ nombre: r.formulario.nombre.slice(0, 31).replace(/[\\/?*[\]:]/g, " "), filas }]);
}

export const nombreArchivoExport = (nombre: string, ahora = new Date()): string =>
  `${nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}-${ahora.toISOString().slice(0, 10)}.xlsx`;

/** Texto plano de un canal exportado, para quien prefiere leerlo sin hoja de cálculo. */
export function mensajesAXlsx(contenido: string): Uint8Array {
  const filas = JSON.parse(contenido) as { n: number; fecha: string; autor: string; estado: string; texto: string | null; adjuntos: number }[];
  return escribirXlsx([{ nombre: "Mensajes", filas: [["N.º", "Fecha", "Autor", "Estado", "Texto", "Archivos"], ...filas.map((m) => [m.n, m.fecha.slice(0, 19).replace("T", " "), m.autor, m.estado, m.texto, m.adjuntos] as Celda[])] }]);
}
