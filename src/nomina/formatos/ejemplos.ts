// Archivos de ejemplo de cada formato, generados con el mismo código que usa la aplicación y con el informe ficticio de
// `ejemplo-informe.ts`. Se guardan en docs/integraciones/ejemplos y una prueba comprueba que siguen siendo idénticos a lo que genera hoy
// el código: si cambia el formato, el cambio es visible y deliberado. Ningún ejemplo de programa concreto está verificado (véase catalogo.ts).
import { generarArchivo } from "../exportar.ts";
import type { PerfilExport } from "../tipos.ts";
import { destinoPorId } from "./catalogo.ts";
import { INFORME_EJEMPLO } from "./ejemplo-informe.ts";
import { cuerpoHolded } from "./holded.ts";

function conCodigos(p: Omit<PerfilExport, "id">, desde = 100): PerfilExport {
  return { id: "ejemplo", ...p, conceptos: p.conceptos.map((c, i) => ({ ...c, codigo: String(desde + i) })) };
}

export async function generarEjemplos(): Promise<Record<string, Uint8Array>> {
  const out: Record<string, Uint8Array> = {};
  const csv = async (nombre: string, p: PerfilExport) => { out[nombre] = (await generarArchivo(p, INFORME_EJEMPLO, "csv")).bytes; };
  await csv("generico_por_empleado.csv", { id: "e", ...destinoPorId("generico_empleado")!.perfil!, fila_totales: true });
  await csv("generico_por_concepto.csv", conCodigos(destinoPorId("generico_concepto")!.perfil!));
  await csv("plantilla_columnas_latin1.csv", {
    id: "e", ...destinoPorId("plantilla_columnas")!.perfil!, codificacion: "latin1", fecha_formato: "dd/mm/yyyy", decimales: 2, comillas: "siempre",
    columnas: [
      { tipo: "const", valor: "0042", titulo: "Empresa" }, { tipo: "fija", campo: "codigo_empleado", titulo: "Código" }, { tipo: "fija", campo: "nombre", titulo: "Apellidos y nombre" },
      { tipo: "fija", campo: "periodo_desde", titulo: "Desde" }, { tipo: "fija", campo: "periodo_hasta", titulo: "Hasta" },
      { tipo: "concepto", campo: "trabajadas", titulo: "Horas", formato: "horas_decimal" }, { tipo: "concepto", campo: "extra", titulo: "Horas extra", formato: "horas_hhmm" },
      { tipo: "concepto", campo: "ausencia:vacaciones", titulo: "Vacaciones", formato: "numero" },
    ],
  });
  await csv("a3nom_tres_campos_sin_verificar.txt", conCodigos(destinoPorId("a3nom")!.perfil!, 1));
  out["holded_fichaje.json"] = new TextEncoder().encode(JSON.stringify({
    ruta: "POST /api/v2/employees/{employeeId}/times",
    cuerpo: cuerpoHolded({ inicio: "2026-11-02T07:00:00Z", fin: "2026-11-02T15:30:00Z", pausas: [{ inicio: "2026-11-02T11:00:00Z", fin: "2026-11-02T11:30:00Z" }] }),
  }, null, 2) + "\n");
  return out;
}
