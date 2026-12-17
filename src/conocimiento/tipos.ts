// Tipos de la base de conocimiento en el cliente. Reflejan las vistas api.kb_* de la migración 20261218.

export const SECTORES = ["limpieza", "mantenimiento", "seguridad", "piscinas", "fincas", "oficinas"] as const;
export type Sector = (typeof SECTORES)[number];

export const NOMBRE_SECTOR: Record<Sector, string> = {
  limpieza: "Limpieza",
  mantenimiento: "Mantenimiento",
  seguridad: "Seguridad",
  piscinas: "Piscinas",
  fincas: "Fincas y jardines",
  oficinas: "Oficinas",
};

export type NivelAviso = "critico" | "atencion" | "info";

export interface Aviso {
  nivel: NivelAviso;
  texto: string;
}

export interface Medio {
  id?: string;
  tipo: "imagen" | "video";
  url: string;
  titulo: string;
  autor: string | null;
  licencia: string | null;
  licencia_url: string | null;
  pagina_fuente: string | null;
  generada: boolean;
  herramienta: string | null;
  creditos_generacion: number | null;
  orden: number;
}

export interface Procedimiento {
  id?: string;
  tenant_id?: string | null;
  slug: string;
  titulo: string;
  resumen: string;
  sectores: string[];
  oficios: string[];
  tareas: string[];
  idioma: string;
  version: number;
  estado?: "borrador" | "publicado" | "archivado";
  pasos: string[];
  avisos: Aviso[];
  materiales: string[];
  origen: "plataforma" | "propio" | "adaptado";
  fuente_url: string | null;
  organismo: string | null;
  licencia: string | null;
  licencia_url: string | null;
  atribucion: string | null;
  nota_licencia: string | null;
  fecha_consulta: string | null;
  resumen_propio: boolean;
  medios: Medio[];
}

/** Lo que se muestra en una lista de resultados. */
export interface Resultado {
  slug: string;
  titulo: string;
  resumen: string;
  sectores: string[];
  origen: Procedimiento["origen"];
  organismo: string | null;
  version: number;
  obligatorio?: boolean;
}

export interface Biblioteca {
  fecha_consulta: string;
  procedimientos: Procedimiento[];
}

export const aResultado = (p: Procedimiento): Resultado => ({
  slug: p.slug, titulo: p.titulo, resumen: p.resumen, sectores: p.sectores, origen: p.origen,
  organismo: p.organismo, version: p.version,
});
