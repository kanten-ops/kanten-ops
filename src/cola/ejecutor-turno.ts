// Ejecutor real de la cola de operaciones del turno: habla con la API (esquema api) y con Storage.
// Cada llamada lleva el identificador de cliente de la operación, que la base usa para no duplicar.
import { aErrorApi, ErrorApi, llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type { EjecutorTurno } from "./cola-operaciones.ts";

/** Storage contesta «ya existe» si el archivo se subió en un intento anterior cuya respuesta se perdió: eso cuenta como subido. */
export const esYaSubido = (mensaje: string): boolean => /already exists|duplicate|resource already|409/i.test(mensaje);

export function crearEjecutorTurno(cliente: ClienteKanten): EjecutorTurno {
  return {
    async marcarTarea(id, tarea, hecha) {
      await llamar(cliente, "marcar_tarea", { p_tarea: tarea, p_hecha: hecha, p_id_cliente: id });
    },
    async comentar(id, turnoRef, texto) {
      await llamar(cliente, "comentar_turno", { p_turno_ref: turnoRef, p_texto: texto, p_id_cliente: id });
    },
    async subir(objeto, contenido, mime) {
      let r;
      try {
        r = await cliente.storage.from("adjuntos-turno").upload(objeto, new Blob([new Uint8Array(contenido)], { type: mime }), { contentType: mime, upsert: false });
      } catch (e) {
        throw aErrorApi(e);
      }
      if (r.error && !esYaSubido(r.error.message ?? "")) {
        const x = aErrorApi(new Error(r.error.message));
        // Un error de Storage sin código no se sabe si es de red o del servidor: se trata como pasajero.
        throw x.sinRed ? x : new ErrorApi(`No se pudo subir el archivo: ${r.error.message}`, null);
      }
    },
    async adjuntar(id, op) {
      await llamar(cliente, "adjuntar_a_turno", { p_turno_ref: op.turno_ref, p_nombre: op.nombre.slice(0, 120), p_mime: op.mime, p_bytes: op.bytes, p_huella: op.huella, p_objeto: op.objeto, p_id_cliente: id });
    },
  };
}
