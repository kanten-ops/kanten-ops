// Navegación de la consola y de la app del trabajador: qué entradas existen para cada rol y cada conjunto de módulos
// contratados, cómo se agrupan, cuál está activa, cómo se buscan y qué atajos tienen. Puro y sin DOM, para probarlo con
// node:test. El diseño se estudió en el componente Sidebar de shadcn/ui (MIT: menú que se vuelve hoja en pantallas
// estrechas, grupos, atajo de teclado y estado activo por entrada) y en NavLink y AppShell de Mantine (MIT: grupos
// plegables con aria-expanded y aria-controls y barra lateral que se pliega). No se copió código.
import type { Rol } from "./tipos.ts";

export type IconoId =
  | "calendario" | "solicitud" | "reloj" | "nota" | "personas" | "candado" | "libro" | "chat" | "correo" | "puesto" | "nomina" | "firma"
  | "sede" | "equipo" | "mas" | "tarjeta" | "inicio" | "usuario";

export interface EntradaMenu {
  href: string;
  texto: string;
  icono: IconoId;
  grupo: string;
  /** Sinónimos para el buscador. */
  palabras?: string;
  /** Tecla que, tras «g», lleva a la entrada. */
  atajo?: string;
  /** Solo con este módulo contratado. */
  modulo?: string;
  /** Solo para estos roles; sin esto, para todos los que ven la consola. */
  roles?: readonly Rol[];
}

export const GRUPOS_CONSOLA = ["Panel", "Planificación", "Personas", "Operaciones", "Equipo y comunicación", "Documentos y nómina", "Conocimiento y asistente", "Ajustes"] as const;

const GESTORES: readonly Rol[] = ["admin_tenant", "supervisor"];
const ASIGNADORES: readonly Rol[] = ["admin_tenant", "supervisor", "dispatcher"];

const DISPATCHER: readonly Rol[] = ["dispatcher"];

export const ENTRADAS_CONSOLA: readonly EntradaMenu[] = [
  { href: "/consola/coordinacion", texto: "Coordinación", icono: "inicio", grupo: "Panel", roles: DISPATCHER, palabras: "inicio dispatcher urgente ahora presentes alertas resumen del día" },
  { href: "/consola/coordinacion/turnos", texto: "Turnos de hoy", icono: "calendario", grupo: "Panel", roles: DISPATCHER, palabras: "quién trabaja cobertura sin cubrir turnos abiertos hoy sedes" },
  { href: "/consola/coordinacion/incidencias", texto: "Incidencias abiertas", icono: "nota", grupo: "Panel", roles: DISPATCHER, palabras: "alertas rondas partes reconocer cerrar fichaje urgencias avisos" },
  { href: "/consola/coordinacion/rondas", texto: "Rondas y partes", icono: "candado", grupo: "Panel", roles: DISPATCHER, palabras: "rondas en curso visitas partes asignar retrasadas vigilancia" },
  { href: "/consola/coordinacion/mensajes", texto: "Mensajes", icono: "chat", grupo: "Panel", roles: DISPATCHER, modulo: "equipo", palabras: "chat canales directos hablar equipo" },
  { href: "/consola/panel", texto: "Panel en vivo", icono: "inicio", grupo: "Panel", atajo: "x", palabras: "inicio resumen indicadores presentes gráficos widgets mapa sedes plantilla" },
  { href: "/consola/planificacion", texto: "Planificación", icono: "calendario", grupo: "Planificación", atajo: "p", palabras: "cuadrante turnos rejilla horario semana" },
  { href: "/consola/plantillas", texto: "Plantillas y rotaciones", icono: "nota", grupo: "Planificación", atajo: "l", palabras: "rotación proyectos turnos tipo" },
  { href: "/consola/contadores", texto: "Contadores de horas", icono: "reloj", grupo: "Planificación", atajo: "c", roles: GESTORES, palabras: "bolsa anualización contrato horas" },
  { href: "/consola/ausencias", texto: "Ausencias y saldos", icono: "personas", grupo: "Planificación", atajo: "a", roles: GESTORES, palabras: "vacaciones permisos festivos saldo" },
  { href: "/consola/solicitudes", texto: "Solicitudes", icono: "solicitud", grupo: "Planificación", atajo: "s", roles: GESTORES, palabras: "intercambios pendientes aprobar" },
  { href: "/consola/informes", texto: "Informe y cierre", icono: "candado", grupo: "Planificación", atajo: "i", palabras: "periodo cierre horas excel csv" },
  { href: "/consola/personas", texto: "Personas", icono: "personas", grupo: "Personas", atajo: "e", palabras: "trabajadores empleados fichas" },
  { href: "/consola/equipos", texto: "Equipos", icono: "equipo", grupo: "Personas", palabras: "cuadrillas grupos" },
  { href: "/consola/puestos", texto: "Puestos", icono: "puesto", grupo: "Personas", palabras: "categorías funciones" },
  { href: "/consola/altas", texto: "Altas", icono: "mas", grupo: "Personas", palabras: "invitaciones incorporar nuevo" },
  { href: "/consola/fichaje", texto: "Métodos de fichaje", icono: "reloj", grupo: "Operaciones", atajo: "f", palabras: "qr nfc passkey presencia terminales" },
  { href: "/consola/incidencias", texto: "Incidencias del día", icono: "nota", grupo: "Operaciones", atajo: "j", modulo: "pausas", roles: ASIGNADORES, palabras: "pausas fichaje olvido salida entrada retraso descanso duplicado fuera de zona justificar resolver avisos" },
  { href: "/consola/pausas", texto: "Horas netas y pausas", icono: "reloj", grupo: "Operaciones", atajo: "q", modulo: "pausas", roles: ASIGNADORES, palabras: "informe balance horas netas descanso comida excel exportar" },
  { href: "/consola/pausas/ajustes", texto: "Ajustes de pausas", icono: "reloj", grupo: "Operaciones", atajo: "v", modulo: "pausas", roles: GESTORES, palabras: "configuración motivos máximo pagada descanso mínimo convenio escalado tolerancia" },
  { href: "/consola/visitas", texto: "Visitas", icono: "calendario", grupo: "Operaciones", modulo: "visitas", palabras: "visitantes accesos partes" },
  { href: "/consola/clientes", texto: "Clientes e inmuebles", icono: "personas", grupo: "Operaciones", modulo: "visitas", palabras: "inmuebles comunidades" },
  { href: "/consola/rentabilidad", texto: "Rentabilidad por cliente", icono: "nomina", grupo: "Operaciones", atajo: "w", modulo: "rentabilidad", roles: ASIGNADORES, palabras: "horas cliente servicio margen coste ingreso contratadas desviación excel pdf ventas facturado" },
  { href: "/consola/rentabilidad/servicios", texto: "Clientes y servicios (horas)", icono: "personas", grupo: "Operaciones", modulo: "rentabilidad", roles: GESTORES, palabras: "contrato tarifa precio hora fijo mensual facturado horas contratadas proyecto" },
  { href: "/consola/rentabilidad/imputacion", texto: "Imputación de horas", icono: "reloj", grupo: "Operaciones", modulo: "rentabilidad", roles: ASIGNADORES, palabras: "parte de horas corregir reasignar sin imputar turnos servicio" },
  { href: "/consola/rentabilidad/ajustes", texto: "Costes y ajustes de horas", icono: "candado", grupo: "Operaciones", modulo: "rentabilidad", roles: GESTORES, palabras: "coste por hora umbral desviación quién ve márgenes moneda" },
  { href: "/consola/rondas", texto: "Rondas: seguimiento", icono: "candado", grupo: "Operaciones", atajo: "r", modulo: "rondas", palabras: "vigilancia vigilante ronda puntos de control alertas retrasadas guard tour en vivo" },
  { href: "/consola/rondas/puntos", texto: "Rondas: puntos y etiquetas", icono: "puesto", grupo: "Operaciones", modulo: "rondas", palabras: "puntos de control placas nfc qr etiquetas imprimir geocerca checkpoint" },
  { href: "/consola/rondas/rutas", texto: "Rondas: rutas", icono: "sede", grupo: "Operaciones", modulo: "rondas", palabras: "recorrido secuencia orden tiempos vigilancia" },
  { href: "/consola/rondas/calendario", texto: "Rondas: calendario", icono: "calendario", grupo: "Operaciones", modulo: "rondas", palabras: "programación frecuencia horas turnos generar" },
  { href: "/consola/rondas/incidencias", texto: "Rondas: incidencias", icono: "nota", grupo: "Operaciones", modulo: "rondas", palabras: "avisos urgencia foto anomalía intruso" },
  { href: "/consola/rondas/informes", texto: "Rondas: informes", icono: "libro", grupo: "Operaciones", modulo: "rondas", palabras: "informe pdf excel cumplimiento enlace cliente huella" },
  { href: "/consola/activos", texto: "Activos y almacén", icono: "puesto", grupo: "Operaciones", modulo: "activos", palabras: "inventario herramientas material stock" },
  { href: "/consola/equipo/tareas", texto: "Tareas", icono: "nota", grupo: "Equipo y comunicación", atajo: "t", modulo: "equipo", roles: ASIGNADORES, palabras: "asignar listas comprobación pendientes checklist fotos" },
  { href: "/consola/equipo/misiones", texto: "Misiones", icono: "puesto", grupo: "Equipo y comunicación", atajo: "m", modulo: "equipo", roles: ASIGNADORES, palabras: "proyectos avance seguimiento cliente tareas" },
  { href: "/consola/equipo/plantillas", texto: "Plantillas de tareas", icono: "nota", grupo: "Equipo y comunicación", modulo: "equipo", roles: ASIGNADORES, palabras: "listas sector repetición series limpieza piscinas jardinería" },
  { href: "/consola/equipo/tablon", texto: "Tablón de avisos", icono: "correo", grupo: "Equipo y comunicación", atajo: "b", modulo: "equipo", roles: GESTORES, palabras: "comunicados avisos acuse lectura anuncios" },
  { href: "/consola/equipo/canales", texto: "Canales y moderación", icono: "chat", grupo: "Equipo y comunicación", atajo: "o", modulo: "equipo", roles: GESTORES, palabras: "chat mensajes moderar retención exportar directos" },
  { href: "/consola/equipo/formularios", texto: "Formularios", icono: "libro", grupo: "Equipo y comunicación", atajo: "u", modulo: "equipo", roles: ASIGNADORES, palabras: "inspección incidencia checklist respuestas exportar" },
  { href: "/consola/nomina", texto: "Nómina", icono: "nomina", grupo: "Documentos y nómina", atajo: "n", modulo: "cierre_nomina", roles: GESTORES, palabras: "variables cierre mensual gestoría" },
  { href: "/consola/nomina/finiquitos", texto: "Finiquitos", icono: "nomina", grupo: "Documentos y nómina", modulo: "cierre_nomina", roles: GESTORES, palabras: "liquidación baja" },
  { href: "/consola/hojas", texto: "Hojas de horas", icono: "firma", grupo: "Documentos y nómina", atajo: "h", modulo: "firma_hojas", roles: GESTORES, palabras: "firma firmar pdf" },
  { href: "/consola/documentos", texto: "Documentos", icono: "libro", grupo: "Documentos y nómina", atajo: "d", modulo: "documentos_empleado", roles: GESTORES, palabras: "contratos expediente" },
  { href: "/consola/conocimiento", texto: "Conocimiento", icono: "libro", grupo: "Conocimiento y asistente", atajo: "k", palabras: "manuales base guías" },
  { href: "/consola/asistente", texto: "Asistente", icono: "chat", grupo: "Conocimiento y asistente", modulo: "asistente_ia", palabras: "ia preguntas chat" },
  { href: "/consola/asistente/correo", texto: "Correo de avisos", icono: "correo", grupo: "Conocimiento y asistente", modulo: "asistente_ia", roles: ["admin_tenant"], palabras: "email notificaciones" },
  { href: "/consola/asistente/externo", texto: "Asistente externo", icono: "chat", grupo: "Conocimiento y asistente", modulo: "asistente_ia", roles: ["admin_tenant"], palabras: "ia busqueda fuera internet proveedor clave limites advertencia riesgo" },
  { href: "/consola/sedes", texto: "Sedes y zonas", icono: "sede", grupo: "Ajustes", palabras: "centros ubicaciones geocerca" },
  { href: "/consola/acceso", texto: "Acceso y dispositivos", icono: "candado", grupo: "Ajustes", roles: GESTORES, palabras: "seguridad segundo factor totp llave dispositivos móvil aprobar niveles reautenticación" },
  { href: "/consola/gracia", texto: "Periodo de gracia", icono: "reloj", grupo: "Ajustes", roles: ["admin_tenant"], palabras: "instalación arranque acta aceptación cuenta atrás vencimiento prórroga gracia avisos" },
  { href: "/consola/grupo", texto: "Grupo de empresas", icono: "equipo", grupo: "Ajustes", atajo: "z", roles: ["admin_tenant"], palabras: "organización invitación invitar aceptar rechazar salir varias empresas consolidada agregada vista de grupo" },
  { href: "/consola/privacidad", texto: "Privacidad y derechos", icono: "candado", grupo: "Ajustes", palabras: "rgpd datos personales protección de datos derechos acceso rectificación supresión solicitudes información lectura encargado responsable" },
  { href: "/consola/integraciones", texto: "Integraciones: API y webhooks", icono: "candado", grupo: "Ajustes", modulo: "api_webhooks", roles: ["admin_tenant"], palabras: "api clave claves webhook webhooks erp suite recursos humanos gestoría integración firma hmac conector fichajes ausencias horas" },
  { href: "/consola/soporte", texto: "Soporte de OpskrOn", icono: "candado", grupo: "Ajustes", roles: ["admin_tenant"], palabras: "ayuda sesión de soporte abrir cerrar agente plataforma ticket consentimiento acceso" },
  { href: "/consola/galeria", texto: "Galería de componentes", icono: "libro", grupo: "Ajustes", atajo: "y", roles: ["admin_tenant"], palabras: "diseño componentes piezas widgets gráficos tablas ejemplos shadcn" },
  { href: "/facturacion", texto: "Facturación", icono: "tarjeta", grupo: "Ajustes", roles: ["admin_tenant"], palabras: "plan suscripción pagos módulos trabajadores precio instalación complementos gratis" },
];

export interface ContextoMenu { rol: Rol; modulos: readonly string[] }

/** Entradas que ve esta persona: por rol y por módulo contratado. Nunca esconde una entrada por otra razón. */
export function entradasConsola(c: ContextoMenu): EntradaMenu[] {
  return ENTRADAS_CONSOLA.filter((e) => (!e.modulo || c.modulos.includes(e.modulo)) && (!e.roles || e.roles.includes(c.rol)));
}

/** Con pocas entradas el menú se enseña entero; con muchas, solo la sección activa. La persona puede plegar y desplegar el resto. */
export const MAX_ENTRADAS_ABIERTO = 21;
export const abiertoPorDefecto = (entradas: readonly EntradaMenu[]): boolean => entradas.length <= MAX_ENTRADAS_ABIERTO;

export interface GrupoMenu { grupo: string; entradas: EntradaMenu[] }

export function agrupar(entradas: readonly EntradaMenu[], orden: readonly string[] = GRUPOS_CONSOLA): GrupoMenu[] {
  return orden.map((g) => ({ grupo: g, entradas: entradas.filter((e) => e.grupo === g) })).filter((g) => g.entradas.length > 0);
}

/** Minúsculas y sin tildes, para buscar «nomina» y encontrar «Nómina». */
export const normalizar = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Todas las palabras de la búsqueda deben aparecer en el texto, el grupo o los sinónimos. Los que empiezan por ellas van antes. */
export function buscar(entradas: readonly EntradaMenu[], texto: string): EntradaMenu[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [...entradas];
  const puntuar = (e: EntradaMenu): number | null => {
    const t = normalizar(e.texto);
    const resto = normalizar(`${e.grupo} ${e.palabras ?? ""}`);
    let p = 0;
    for (const w of palabras) {
      if (t.startsWith(w) || t.split(" ").some((x) => x.startsWith(w))) p += 0;
      else if (t.includes(w)) p += 1;
      else if (resto.includes(w)) p += 2;
      else return null;
    }
    return p;
  };
  return entradas.map((e) => ({ e, p: puntuar(e) })).filter((x): x is { e: EntradaMenu; p: number } => x.p !== null).sort((a, b) => a.p - b.p).map((x) => x.e);
}

/** La entrada activa es la de la ruta más larga que coincide: /consola/nomina/finiquitos no activa también «Nómina». */
export function entradaActiva(ruta: string, entradas: readonly EntradaMenu[]): EntradaMenu | null {
  let mejor: EntradaMenu | null = null;
  for (const e of entradas) {
    if (ruta === e.href || ruta.startsWith(`${e.href}/`)) if (!mejor || e.href.length > mejor.href.length) mejor = e;
  }
  return mejor;
}

export const atajoDe = (entradas: readonly EntradaMenu[], tecla: string): EntradaMenu | null => entradas.find((e) => e.atajo === tecla.toLowerCase()) ?? null;

// ---------------------------------------------------------------------------------------------------------------------
// App del trabajador: cuatro destinos fijos y «Más»

export interface DestinoApp { href: string; texto: string; icono: IconoId; modulo?: string }
export const DESTINOS_FIJOS_APP: readonly DestinoApp[] = [
  { href: "/app", texto: "Inicio", icono: "inicio" },
  { href: "/app/planificacion", texto: "Turnos", icono: "calendario" },
  { href: "/app/fichaje", texto: "Fichaje", icono: "reloj" },
  { href: "/app/solicitudes", texto: "Solicitudes", icono: "solicitud" },
];
export const GRUPOS_MAS_APP: readonly { grupo: string; destinos: readonly DestinoApp[] }[] = [
  { grupo: "Equipo", destinos: [
    { href: "/app/tareas", texto: "Tareas", icono: "nota", modulo: "equipo" },
    { href: "/app/tablon", texto: "Tablón", icono: "correo", modulo: "equipo" },
    { href: "/app/chat", texto: "Chat", icono: "chat", modulo: "equipo" },
    { href: "/app/formularios", texto: "Formularios", icono: "libro", modulo: "equipo" },
  ] },
  { grupo: "Documentos", destinos: [
    { href: "/app/hojas", texto: "Hojas", icono: "firma", modulo: "firma_hojas" },
    { href: "/app/documentos", texto: "Documentos", icono: "libro", modulo: "documentos_empleado" },
  ] },
  { grupo: "Conocimiento", destinos: [
    { href: "/app/conocimiento", texto: "Manuales", icono: "libro" },
    { href: "/app/asistente", texto: "Asistente", icono: "chat", modulo: "asistente_ia" },
  ] },
  { grupo: "Operaciones", destinos: [
    { href: "/app/visitas", texto: "Visitas", icono: "sede", modulo: "visitas" },
    { href: "/app/activos", texto: "Almacén", icono: "puesto", modulo: "activos" },
    { href: "/app/rondas", texto: "Rondas", icono: "candado", modulo: "rondas" },
  ] },
  { grupo: "Mi resumen", destinos: [
    { href: "/app/panel", texto: "Mi panel", icono: "inicio" },
  ] },
  { grupo: "Mi cuenta", destinos: [
    { href: "/app/cuenta", texto: "Cuenta", icono: "usuario" },
    { href: "/app/cuenta/dispositivos", texto: "Mis dispositivos", icono: "candado" },
    { href: "/app/datos", texto: "Cómo se usan mis datos", icono: "libro" },
    { href: "/app/cuenta/derechos", texto: "Mis derechos", icono: "usuario" },
  ] },
];

/** Lo que cuelga de «Más» para estos módulos, sin grupos vacíos. */
export function masApp(modulos: readonly string[]): { grupo: string; destinos: DestinoApp[] }[] {
  return GRUPOS_MAS_APP.map((g) => ({ grupo: g.grupo, destinos: g.destinos.filter((d) => !d.modulo || modulos.includes(d.modulo)) })).filter((g) => g.destinos.length > 0);
}

const dentro = (ruta: string, href: string) => ruta === href || (href !== "/app" && ruta.startsWith(`${href}/`));
// Pantallas que cuelgan de un destino fijo sin estar en su ruta: el detalle de un turno y los intercambios son de Turnos,
// y las ausencias, de Solicitudes.
const COLGANTES: Record<string, readonly string[]> = { "/app/planificacion": ["/app/turno", "/app/intercambios"], "/app/solicitudes": ["/app/turno/ausencias"] };
export function destinoActivoApp(ruta: string): string | null {
  for (const [destino, rutas] of Object.entries(COLGANTES)) {
    // La ruta más específica gana: /app/turno/ausencias es de Solicitudes aunque /app/turno sea de Turnos.
    const largo = rutas.filter((r) => dentro(ruta, r)).sort((a, b) => b.length - a.length)[0];
    if (largo && !Object.entries(COLGANTES).some(([d2, r2]) => d2 !== destino && r2.some((x) => x.length > largo.length && dentro(ruta, x)))) return destino;
  }
  return DESTINOS_FIJOS_APP.find((d) => dentro(ruta, d.href))?.href ?? null;
}
export const enMasApp = (ruta: string, modulos: readonly string[]): boolean => masApp(modulos).some((g) => g.destinos.some((d) => dentro(ruta, d.href)));
export const estaActivoApp = dentro;
