// Servicio de lectura de la base de conocimiento: con red pregunta al servidor (que aplica la RLS y
// entrega también el contenido propio de la empresa); sin red, o si el servidor falla, responde con
// lo ya descargado en el dispositivo. Siempre dice de dónde vino la respuesta.
import { BibliotecaLocal } from "./almacen-local.ts";
import type { Procedimiento, Resultado } from "./tipos.ts";

export interface ApiConocimiento {
  buscar(consulta: string, sector: string | null): Promise<Resultado[]>;
  leer(slug: string): Promise<Procedimiento | null>;
  asignados(puesto: string | null, tarea: string | null): Promise<Resultado[]>;
}

export type Origen = "servidor" | "local";

export interface RespuestaLista { resultados: Resultado[]; origen: Origen }
export interface RespuestaLectura { procedimiento: Procedimiento | null; origen: Origen }

export class ServicioConocimiento {
  private readonly local: BibliotecaLocal;
  private readonly api: ApiConocimiento | null;
  private readonly tenantId: string | null;

  constructor(local: BibliotecaLocal, api: ApiConocimiento | null, tenantId: string | null) {
    this.local = local;
    this.api = api;
    this.tenantId = tenantId;
  }

  async buscar(consulta: string, sector: string | null, conRed: boolean): Promise<RespuestaLista> {
    if (this.api && conRed) {
      try {
        return { resultados: await this.api.buscar(consulta, sector), origen: "servidor" };
      } catch {
        // Cae a lo descargado: un fallo de red a mitad de consulta no debe dejar al trabajador sin nada.
      }
    }
    return { resultados: await this.local.buscar(consulta, sector, this.tenantId), origen: "local" };
  }

  async leer(slug: string, conRed: boolean): Promise<RespuestaLectura> {
    if (this.api && conRed) {
      try {
        const p = await this.api.leer(slug);
        if (p) {
          if (this.tenantId) await this.local.guardarPropio(this.tenantId, p);
          return { procedimiento: p, origen: "servidor" };
        }
      } catch {
        // idem
      }
    }
    // Un enlace abierto antes de que se haya descargado la biblioteca (primer uso, otra pestaña) la prepara aquí.
    await this.local.asegurarPlataforma().catch(() => undefined);
    return { procedimiento: await this.local.leer(slug, this.tenantId), origen: "local" };
  }

  /** Lo asignado a la persona. Sin red no se sabe qué le asignaron: se devuelve vacío y la pantalla lo explica. */
  async asignados(puesto: string | null, tarea: string | null, conRed: boolean): Promise<{ resultados: Resultado[]; disponible: boolean }> {
    if (!this.api || !conRed) return { resultados: [], disponible: false };
    try {
      return { resultados: await this.api.asignados(puesto, tarea), disponible: true };
    } catch {
      return { resultados: [], disponible: false };
    }
  }
}
