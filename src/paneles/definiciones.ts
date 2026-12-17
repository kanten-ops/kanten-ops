// Lista única de widgets del panel y plantillas por sector. Es el único sitio donde se declara qué widgets existen: cada uno dice
// su nombre, qué módulo lo habilita, qué roles lo ven y cuánto ocupa. La vista de cada widget está en componentes.tsx, que TypeScript
// obliga a completar (un widget sin vista no compila). Archivo puro, sin React, para probarlo con node:test.
import type { Rol } from "../lib/tipos.ts";

export type TamanoWidget = "s" | "m" | "l" | "xl";
export type GrupoWidget = "indicadores" | "graficos" | "listas" | "mapa";

export const IDS_WIDGET = [
  "presentes", "fichajes_hoy", "ausencias_hoy", "incidencias_abiertas", "alertas", "terminales",
  "horas", "pausas_cumplimiento", "rondas_curso", "mapa_sedes",
  "mi_jornada", "mis_turnos",
] as const;
export type IdWidget = (typeof IDS_WIDGET)[number];

export interface DefWidget {
  id: IdWidget;
  nombre: string;
  /** Una frase: qué muestra. */
  descripcion: string;
  /** Módulo contratado que lo habilita. Sin módulo, está en todos los planes. */
  modulo: string | null;
  roles: readonly Rol[];
  tamano: TamanoWidget;
  grupo: GrupoWidget;
  /** Funciones y vistas de api que lee. Sirve de documentación en la galería y en docs/estado/UI.md. */
  usa: readonly string[];
}

const GESTION: readonly Rol[] = ["admin_tenant", "supervisor", "dispatcher"];
const SUPERVISION: readonly Rol[] = ["admin_tenant", "supervisor"];
const TODOS: readonly Rol[] = ["admin_tenant", "supervisor", "dispatcher", "operario"];

export const WIDGETS: readonly DefWidget[] = [
  { id: "presentes", nombre: "Presentes ahora", descripcion: "Personas con la jornada abierta en este momento.", modulo: null, roles: GESTION, tamano: "s", grupo: "indicadores", usa: ["api.panel_resumen"] },
  { id: "fichajes_hoy", nombre: "Fichajes de hoy", descripcion: "Entradas y salidas registradas hoy.", modulo: null, roles: GESTION, tamano: "s", grupo: "indicadores", usa: ["api.panel_resumen"] },
  { id: "ausencias_hoy", nombre: "Ausencias de hoy", descripcion: "Personas con una ausencia aprobada que cubre hoy.", modulo: "ausencias", roles: GESTION, tamano: "s", grupo: "indicadores", usa: ["api.ausencias"] },
  { id: "incidencias_abiertas", nombre: "Incidencias abiertas", descripcion: "Incidencias de fichaje y pausas sin resolver, por tipo.", modulo: "pausas", roles: GESTION, tamano: "s", grupo: "indicadores", usa: ["api.pausas_incidencias"] },
  { id: "alertas", nombre: "Alertas de rondas", descripcion: "Alertas abiertas de vigilancia, por gravedad.", modulo: "rondas", roles: GESTION, tamano: "s", grupo: "indicadores", usa: ["api.ron_alertas"] },
  { id: "terminales", nombre: "Estado de terminales", descripcion: "Dispositivos activos, revocados y solicitudes pendientes.", modulo: null, roles: SUPERVISION, tamano: "s", grupo: "indicadores", usa: ["api.dispositivos_empresa"] },
  { id: "horas", nombre: "Horas planificadas y trabajadas", descripcion: "Comparación por día de lo planificado y lo trabajado, en 7 y 30 días.", modulo: null, roles: TODOS, tamano: "l", grupo: "graficos", usa: ["api.panel_resumen"] },
  { id: "pausas_cumplimiento", nombre: "Cumplimiento de pausas", descripcion: "Personas sin incidencias de pausa frente a las que tienen alguna abierta.", modulo: "pausas", roles: GESTION, tamano: "m", grupo: "graficos", usa: ["api.pausas_informe"] },
  { id: "rondas_curso", nombre: "Rondas en curso", descripcion: "Rondas de vigilancia de hoy y su situación.", modulo: "rondas", roles: GESTION, tamano: "m", grupo: "listas", usa: ["api.ron_seguimiento"] },
  { id: "mapa_sedes", nombre: "Mapa de sedes", descripcion: "Sedes con su posición y las personas presentes en cada una.", modulo: null, roles: GESTION, tamano: "l", grupo: "mapa", usa: ["api.sedes (perfil)", "api.panel_resumen"] },
  { id: "mi_jornada", nombre: "Mi jornada", descripcion: "Si tienes la jornada abierta y tus fichajes de hoy.", modulo: null, roles: ["operario"], tamano: "s", grupo: "indicadores", usa: ["api.panel_resumen"] },
  { id: "mis_turnos", nombre: "Mis próximos turnos", descripcion: "Los siguientes turnos que tienes asignados.", modulo: "cuadrantes", roles: ["operario"], tamano: "m", grupo: "listas", usa: ["api.mis_turnos"] },
];

export const IDS_PLANTILLA = ["general", "limpieza", "mantenimiento", "vigilancia", "servicios_profesionales"] as const;
export type IdPlantilla = (typeof IDS_PLANTILLA)[number];

export interface PlantillaPanel { id: IdPlantilla; nombre: string; descripcion: string; widgets: readonly IdWidget[] }

/** Cada plantilla es una lista ordenada. Lo que no figura en ella queda oculto, con vista previa y botón Activar. */
export const PLANTILLAS: readonly PlantillaPanel[] = [
  { id: "general", nombre: "General", descripcion: "Todo el panel, en el orden por defecto.",
    widgets: ["presentes", "fichajes_hoy", "ausencias_hoy", "incidencias_abiertas", "alertas", "terminales", "horas", "pausas_cumplimiento", "rondas_curso", "mapa_sedes", "mi_jornada", "mis_turnos"] },
  { id: "limpieza", nombre: "Limpieza", descripcion: "Presencia por centro, ausencias, horas y pausas, que es donde se desvía un servicio de limpieza.",
    widgets: ["presentes", "fichajes_hoy", "ausencias_hoy", "incidencias_abiertas", "horas", "pausas_cumplimiento", "mapa_sedes", "mi_jornada", "mis_turnos"] },
  { id: "mantenimiento", nombre: "Mantenimiento", descripcion: "Incidencias, alertas y horas por encima de la presencia.",
    widgets: ["incidencias_abiertas", "presentes", "alertas", "horas", "fichajes_hoy", "ausencias_hoy", "terminales", "mi_jornada", "mis_turnos"] },
  { id: "vigilancia", nombre: "Vigilancia", descripcion: "Rondas, alertas y terminales primero, con el mapa de puestos.",
    widgets: ["rondas_curso", "alertas", "presentes", "mapa_sedes", "terminales", "incidencias_abiertas", "fichajes_hoy", "pausas_cumplimiento", "mi_jornada", "mis_turnos"] },
  { id: "servicios_profesionales", nombre: "Servicios profesionales", descripcion: "Horas trabajadas y planificadas, ausencias y pausas; sin rondas ni mapa.",
    widgets: ["horas", "presentes", "fichajes_hoy", "ausencias_hoy", "pausas_cumplimiento", "mi_jornada", "mis_turnos"] },
];

export const plantillaPorId = (id: string): PlantillaPanel => PLANTILLAS.find((p) => p.id === id) ?? PLANTILLAS[0]!;
export const definicion = (id: IdWidget): DefWidget => WIDGETS.find((w) => w.id === id)!;

/** Widgets que la plantilla no incluye: es lo que se guarda como «ocultos» al elegirla. */
export const ocultosDePlantilla = (id: string): IdWidget[] => {
  const p = plantillaPorId(id);
  return IDS_WIDGET.filter((w) => !p.widgets.includes(w));
};

export type EstadoWidget =
  | { tipo: "activo" }
  /** El módulo no está contratado: vista previa atenuada y Activar (lleva a Facturación o pide al administrador). */
  | { tipo: "sin_modulo"; modulo: string }
  /** El administrador lo ha ocultado (elegir una plantilla oculta lo que ella no trae): vista previa atenuada y Activar (solo el administrador). */
  | { tipo: "oculto" };

export interface ContextoPanel { rol: Rol; modulos: readonly string[]; ocultos: readonly string[]; plantilla: string }

/** Widgets que ve esta persona, en el orden de la plantilla (los que ella no trae van detrás), cada uno con su estado. Los de otro rol no salen. */
export function widgetsVisibles(c: ContextoPanel): { def: DefWidget; estado: EstadoWidget }[] {
  const orden = plantillaPorId(c.plantilla).widgets;
  const lista = [...orden, ...IDS_WIDGET.filter((w) => !orden.includes(w))];
  return lista
    .map((id) => definicion(id))
    .filter((d) => d.roles.includes(c.rol))
    .map((def): { def: DefWidget; estado: EstadoWidget } => {
      if (def.modulo && !c.modulos.includes(def.modulo)) return { def, estado: { tipo: "sin_modulo", modulo: def.modulo } };
      if (c.ocultos.includes(def.id)) return { def, estado: { tipo: "oculto" } };
      return { def, estado: { tipo: "activo" } };
    })
    // Primero los activos, en el orden de la plantilla; después las vistas previas.
    .sort((a, b) => Number(a.estado.tipo !== "activo") - Number(b.estado.tipo !== "activo"));
}

/** Clase de columnas de cada tamaño en la rejilla del panel (1 columna en móvil, 2 en tableta, 4 en escritorio). */
export const COLUMNAS: Record<TamanoWidget, string> = {
  s: "",
  m: "sm:col-span-2",
  l: "sm:col-span-2 xl:col-span-3",
  xl: "sm:col-span-2 xl:col-span-4",
};
