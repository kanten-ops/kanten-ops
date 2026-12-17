// Datos de EJEMPLO para las vistas previas de los widgets que todavía no están activos. Son inventados y siempre se enseñan con la
// marca «Ejemplo»: nunca se mezclan con datos reales ni se presentan como si lo fueran. Ninguna persona real figura aquí.
import type { DatosPanel, DiaHoras } from "./datos.ts";

const horas: DiaHoras[] = Array.from({ length: 30 }, (_, i) => {
  const dia = i + 1;
  const fin = dia % 7 === 6 || dia % 7 === 0;
  return { fecha: `2027-01-${String(dia).padStart(2, "0")}`, planificadas_min: fin ? 240 : 960, trabajadas_min: fin ? 255 : 930 + ((i * 37) % 60) };
});

export const DATOS_EJEMPLO: DatosPanel = {
  resumen: {
    desde: "2027-01-01", hasta: "2027-01-30", sede_id: null, rol: "admin_tenant", truncado: false, trabajadores: 24,
    presentes: 17, presentes_por_sede: [{ sede_id: "ejemplo-a", n: 9 }, { sede_id: "ejemplo-b", n: 8 }],
    fichajes_hoy: { entradas: 19, salidas: 6 },
    horas_diarias: horas,
  },
  ausencias: Array.from({ length: 3 }, (_, i) => ({ id: `e${i}`, worker_ref: `e${i}`, sede_id: null, clase: "solicitada" as const, categoria: i < 2 ? "vacaciones" : "baja", desde: "2027-01-10", hasta: "2027-01-14", dias: 5, creada_en: "2027-01-02", estado: "aprobada" as const })),
  incidencias: [
    ...Array.from({ length: 4 }, (_, i) => ({ id: `i${i}`, sede_id: null, worker_ref: `e${i}`, dia: "2027-01-12", tipo: "sin_salida" as const, ref: null, detalle: {}, detectada_en: "2027-01-12T09:00:00Z", estado: "abierta" as const, ultimo_origen: null, ultimo_comentario: null, ultimo_en: null, movimientos: 0, aviso_trabajador_en: null, aviso_responsable_en: null })),
    ...Array.from({ length: 2 }, (_, i) => ({ id: `j${i}`, sede_id: null, worker_ref: `e${i}`, dia: "2027-01-12", tipo: "pausa_excedida" as const, ref: null, detalle: {}, detectada_en: "2027-01-12T09:00:00Z", estado: "abierta" as const, ultimo_origen: null, ultimo_comentario: null, ultimo_en: null, movimientos: 0, aviso_trabajador_en: null, aviso_responsable_en: null })),
  ],
  alertas: [
    { id: 1, sede_id: null, ronda_id: null, punto_id: null, worker_ref: null, tipo: "punto_omitido", severidad: "alerta", detalle: {}, estado: "abierta", creada_en: "2027-01-12T01:00:00Z", reconocida_en: null, cerrada_en: null, comentario: null, avisos: 0 },
    { id: 2, sede_id: null, ronda_id: null, punto_id: null, worker_ref: null, tipo: "ronda_retrasada", severidad: "aviso", detalle: {}, estado: "abierta", creada_en: "2027-01-12T02:00:00Z", reconocida_en: null, cerrada_en: null, comentario: null, avisos: 0 },
    { id: 3, sede_id: null, ronda_id: null, punto_id: null, worker_ref: null, tipo: "ronda_retrasada", severidad: "aviso", detalle: {}, estado: "abierta", creada_en: "2027-01-12T03:00:00Z", reconocida_en: null, cerrada_en: null, comentario: null, avisos: 0 },
  ],
  terminales: [{ usuario_id: "x", rol: "operario", worker_ref: null, sede_id: null, nombre: "Ejemplo", limite: 2, llaves: 0,
    dispositivos: [
      { id: "1", nombre: "Móvil", plataforma: "android", estado: "activo", alta_en: "2027-01-01", ultimo_contacto_en: "2999-01-01T00:00:00Z", revocado_en: null, motivo: null },
      { id: "2", nombre: "Móvil", plataforma: "ios", estado: "activo", alta_en: "2027-01-01", ultimo_contacto_en: "2999-01-01T00:00:00Z", revocado_en: null, motivo: null },
      { id: "3", nombre: "Móvil", plataforma: "android", estado: "activo", alta_en: "2027-01-01", ultimo_contacto_en: null, revocado_en: null, motivo: null },
      { id: "4", nombre: "Móvil", plataforma: "android", estado: "revocado", alta_en: "2027-01-01", ultimo_contacto_en: null, revocado_en: "2027-01-05", motivo: null },
    ], solicitudes: [{ id: "s", nombre: "Móvil", plataforma: null, creada_en: "2027-01-11", caduca_en: "2027-01-13" }] }],
  pausas: { desde: "2027-01-06", hasta: "2027-01-12", sede_id: null, truncado: false, pausas: [], totales: { personas: 20, brutas_min: 0, pausa_pagada_min: 0, pausa_no_pagada_min: 0, netas_min: 0, planificadas_min: 0, balance_min: 0 },
    personas: Array.from({ length: 20 }, (_, i) => ({ worker_ref: `e${i}`, nombre: null, sede_id: null, brutas_min: 0, pausa_pagada_min: 0, pausa_no_pagada_min: 0, pausa_total_min: 0, netas_min: 0, planificadas_min: 0, balance_min: 0, n_pausas: 3, incidencias_abiertas: i < 3 ? 1 : 0, incidencias_total: i < 3 ? 1 : 0, por_motivo: {}, dias: [] })) },
  rondas: { evaluado_en: null, ahora: "2027-01-12T10:00:00Z", alertas_abiertas: 3, resumen: { en_curso: 2, retrasada: 1, programada: 4, completada: 5 },
    rondas: [
      { id: "r1", nombre: "Ronda perimetral", sede_id: "", ruta_id: "", inicio_previsto: "2027-01-12T09:00:00Z", fin_previsto: "2027-01-12T10:00:00Z", estado: "en_curso", situacion: "en_curso", worker_ref: null, trabajador: "Vigilante ejemplo", sin_asignar: false, iniciada_en: "2027-01-12T09:02:00Z", cerrada_en: null, marcas: [], prorroga_min: 0, puntos_total: 12, puntos_leidos: 7, obligatorios_pendientes: 3, siguiente: "Puerta norte", alertas_abiertas: 0 },
      { id: "r2", nombre: "Ronda de garajes", sede_id: "", ruta_id: "", inicio_previsto: "2027-01-12T08:00:00Z", fin_previsto: "2027-01-12T09:00:00Z", estado: "programada", situacion: "retrasada", worker_ref: null, trabajador: null, sin_asignar: true, iniciada_en: null, cerrada_en: null, marcas: [], prorroga_min: 0, puntos_total: 8, puntos_leidos: 0, obligatorios_pendientes: 8, siguiente: null, alertas_abiertas: 1 },
      { id: "r3", nombre: "Ronda de cierre", sede_id: "", ruta_id: "", inicio_previsto: "2027-01-12T20:00:00Z", fin_previsto: "2027-01-12T21:00:00Z", estado: "programada", situacion: "programada", worker_ref: null, trabajador: "Vigilante ejemplo", sin_asignar: false, iniciada_en: null, cerrada_en: null, marcas: [], prorroga_min: 0, puntos_total: 10, puntos_leidos: 0, obligatorios_pendientes: 10, siguiente: null, alertas_abiertas: 0 },
    ] },
  turnos: [],
};
