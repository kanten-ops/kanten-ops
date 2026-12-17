// Copia local de la base de conocimiento para usarla sin red. Dos partes con vidas distintas:
//   - la biblioteca de plataforma (común a todas las empresas, sin datos de ninguna): se descarga
//     una vez del paquete de la app (/conocimiento/biblioteca.json) y se conserva;
//   - el contenido propio de la empresa, que se guarda al leerlo con red y se borra al cerrar la
//     sesión para que un teléfono compartido no mezcle empresas.
// El almacén es la interfaz ProveedorAlmacen de la plataforma (IndexedDB en la web, SQLite en el
// contenedor nativo, memoria en las pruebas).
import type { ProveedorAlmacen, OperacionAlmacen } from "../plataforma/tipos.ts";
import { buscarLocal } from "./busqueda-local.ts";
import type { Biblioteca, Procedimiento, Resultado } from "./tipos.ts";

const COL_PLATAFORMA = "kb-plataforma";
const COL_PROPIOS = "kb-propios";
const COL_META = "kb-meta";
const CLAVE_VERSION = "plataforma";

export interface EstadoLocal {
  plataforma: number;
  propios: number;
  fecha_consulta: string | null;
}

export class BibliotecaLocal {
  private readonly almacen: ProveedorAlmacen;
  private readonly descargar: () => Promise<Biblioteca>;

  constructor(almacen: ProveedorAlmacen, descargar: () => Promise<Biblioteca>) {
    this.almacen = almacen;
    this.descargar = descargar;
  }

  /** Descarga la biblioteca si todavía no está en el dispositivo o si el paquete trae otra fecha. */
  async asegurarPlataforma(forzar = false): Promise<EstadoLocal> {
    const meta = await this.almacen.obtener<{ fecha_consulta: string }>(COL_META, CLAVE_VERSION);
    const tiene = (await this.almacen.contar(COL_PLATAFORMA)) > 0;
    if (forzar || !meta || !tiene) {
      const bib = await this.descargar();
      const ops: OperacionAlmacen[] = [];
      for (const viejo of await this.almacen.listar<Procedimiento>(COL_PLATAFORMA)) ops.push({ tipo: "borrar", coleccion: COL_PLATAFORMA, id: viejo.slug });
      for (const p of bib.procedimientos) ops.push({ tipo: "poner", coleccion: COL_PLATAFORMA, id: p.slug, valor: p });
      ops.push({ tipo: "poner", coleccion: COL_META, id: CLAVE_VERSION, valor: { fecha_consulta: bib.fecha_consulta } });
      await this.almacen.aplicar(ops);
    }
    return this.estado();
  }

  async estado(): Promise<EstadoLocal> {
    const meta = await this.almacen.obtener<{ fecha_consulta: string }>(COL_META, CLAVE_VERSION);
    return {
      plataforma: await this.almacen.contar(COL_PLATAFORMA),
      propios: await this.almacen.contar(COL_PROPIOS),
      fecha_consulta: meta?.fecha_consulta ?? null,
    };
  }

  async guardarPropio(tenantId: string, p: Procedimiento): Promise<void> {
    if (p.origen === "plataforma") return;
    await this.almacen.poner(COL_PROPIOS, `${tenantId}:${p.slug}`, { ...p, tenant_id: tenantId }, tenantId);
  }

  async todos(tenantId: string | null): Promise<Procedimiento[]> {
    const plataforma = await this.almacen.listar<Procedimiento>(COL_PLATAFORMA);
    const propios = tenantId ? await this.almacen.listar<Procedimiento>(COL_PROPIOS, { indice: tenantId }) : [];
    return [...propios, ...plataforma];
  }

  async leer(slug: string, tenantId: string | null): Promise<Procedimiento | null> {
    if (tenantId) {
      const propio = await this.almacen.obtener<Procedimiento>(COL_PROPIOS, `${tenantId}:${slug}`);
      if (propio) return propio;
    }
    return (await this.almacen.obtener<Procedimiento>(COL_PLATAFORMA, slug)) ?? null;
  }

  async buscar(consulta: string, sector: string | null, tenantId: string | null, limite = 30): Promise<Resultado[]> {
    return buscarLocal(await this.todos(tenantId), consulta, { sector, limite });
  }

  /** Al cerrar la sesión: se borra lo propio de la empresa. La biblioteca de plataforma se conserva. */
  async olvidarPropios(): Promise<void> {
    const ops: OperacionAlmacen[] = (await this.almacen.listar<Procedimiento & { tenant_id: string }>(COL_PROPIOS))
      .map((p) => ({ tipo: "borrar" as const, coleccion: COL_PROPIOS, id: `${p.tenant_id}:${p.slug}` }));
    if (ops.length) await this.almacen.aplicar(ops);
  }
}

/** Descarga el paquete incluido en la app. En una app nativa está en el propio contenedor. */
export async function descargarBibliotecaIncluida(buscar: typeof fetch = fetch): Promise<Biblioteca> {
  const r = await buscar("/conocimiento/biblioteca.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("No se pudo cargar la biblioteca incluida");
  const j = (await r.json()) as { fecha_consulta: string; procedimientos: Procedimiento[] };
  return { fecha_consulta: j.fecha_consulta, procedimientos: j.procedimientos };
}
