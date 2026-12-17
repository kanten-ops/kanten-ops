import { test } from "node:test";
import assert from "node:assert/strict";
import { extraerMenciones, faltaParaCompletar, insigniaEquipo, mensajesConPendientes, ordenarTareas, sugerirMenciones, superponerOperaciones, textoVencimiento } from "./logica.ts";
import { columnasDe, mensajesAXlsx, nombreArchivoExport, respuestasAXlsx } from "./exportar.ts";
import { leerXlsx } from "../lib/xlsx.ts";
import type { MiTarea, PersonaChat, RespuestasFormulario } from "./tipos.ts";
import type { OpEquipo } from "./api.ts";

const gente: PersonaChat[] = [
  { user_id: "u1", nombre: "Mario M.", rol: "operario" }, { user_id: "u2", nombre: "Lucía E.", rol: "operario" },
  { user_id: "u3", nombre: "Carla D.", rol: "supervisor" }, { user_id: "u4", nombre: "Carla F.", rol: "operario" },
];

test("menciones: por nombre de pila único, por nombre completo y @todos", () => {
  assert.deepEqual(extraerMenciones("Hola @Mario y @lucía", gente).ids.sort(), ["u1", "u2"]);
  assert.deepEqual(extraerMenciones("Ojo @Carla", gente).ids, []);
  assert.deepEqual(extraerMenciones("Ojo @Carla D.", gente).ids, ["u3"]);
  assert.equal(extraerMenciones("@todos reunión", gente).todos, true);
  assert.equal(extraerMenciones("correo mario@x.es", gente).ids.length, 0);
  assert.deepEqual(sugerirMenciones("hola @lu", gente).map((p) => p.user_id), ["u2"]);
  assert.deepEqual(sugerirMenciones("hola", gente), []);
});

const t0: MiTarea = {
  id: "t", titulo: "x", descripcion: null, tipo: "lista", prioridad: "normal", sede_id: null, comienza_en: null, vence_en: null, foto_obligatoria: true, nota_obligatoria: true,
  firma: "obligatoria", modo: "cada_uno", estado: "pendiente", mi_estado: "pendiente", mi_nota: null, rechazo_motivo: null, terminada_en: null, verificada: false, mision_id: null,
  mision: null, turno_ref: null, visita_id: null, vencida: false, n_fotos: 0, firmada: false, comentarios: [],
  items: [{ id: "i1", texto: "a", obligatorio: true, foto_obligatoria: false, nota_obligatoria: false, hecho: false, nota: null, n_fotos: 0 },
          { id: "i2", texto: "b", obligatorio: false, foto_obligatoria: false, nota_obligatoria: false, hecho: false, nota: null, n_fotos: 0 }],
};

test("lo que falta para completar refleja las exigencias del servidor", () => {
  const f = faltaParaCompletar(t0, { nota: "", fotos: 0, firma: false });
  assert.equal(f.ok, false);
  assert.deepEqual(f.faltan, ["1 punto obligatorio", "una nota", "al menos una foto", "tu firma"]);
  const g = faltaParaCompletar({ ...t0, items: t0.items.map((i) => ({ ...i, hecho: true })) }, { nota: "ok", fotos: 1, firma: true });
  assert.equal(g.ok, true);
  assert.equal(faltaParaCompletar({ ...t0, n_fotos: 1, mi_nota: "n", firmada: true, items: [] }, { nota: "", fotos: 0, firma: false }).ok, true);
});

test("lo hecho sin red se superpone a la lista sin tocar el original", () => {
  const ops: OpEquipo[] = [
    { fn: "equipo_tarea_item", args: { p_evento: "e1", p_tarea: "t", p_item: "i1", p_hecho: true, p_nota: null, p_fotos: [], p_hora_cliente: "2027-01-01T10:00:00Z" } },
    { fn: "equipo_tarea_completar", args: { p_evento: "e2", p_tarea: "t", p_nota: "n", p_fotos: [], p_firma: null, p_hora_cliente: "2027-01-01T10:01:00Z" } },
  ];
  const r = superponerOperaciones([t0], ops);
  assert.equal(r[0]!.items[0]!.hecho, true);
  assert.equal(r[0]!.mi_estado, "hecha");
  assert.equal(t0.items[0]!.hecho, false);
  assert.equal(t0.mi_estado, "pendiente");
});

test("un mensaje en la cola aparece como pendiente una sola vez y desaparece al llegar al servidor", () => {
  const op: OpEquipo = { fn: "equipo_enviar_mensaje", args: { p_id: "m9", p_canal: "c", p_texto: "hola", p_adjuntos: [], p_menciones: [], p_todos: false, p_respuesta_a: null, p_hora_cliente: "2027-01-01T10:00:00Z" } };
  const base = { id: "m1", n: 1, autor: "yo", autor_nombre: "Yo", mio: true, estado: "visible" as const, fijado: false, texto: "x", respuesta_a: null, respuesta_extracto: null, respuesta_autor: null, menciones: [], mencion_todos: false, me_mencionan: false, creado_en: "t", editado_en: null, adjuntos: [] };
  const a = mensajesConPendientes([base], [op, op], "c", "yo", "Yo");
  assert.equal(a.length, 2);
  assert.equal(a.filter((m) => m.pendiente).length, 1);
  const b = mensajesConPendientes([base, { ...base, id: "m9", n: 2 }], [op], "c", "yo", "Yo");
  assert.equal(b.filter((m) => m.pendiente).length, 0);
  assert.equal(mensajesConPendientes([base], [op], "otro", "yo", "Yo").length, 1);
});

test("insignias y orden de tareas", () => {
  assert.equal(insigniaEquipo({ tareas: 2, tareas_vencidas: 1, avisos_sin_leer: 3, avisos_sin_acuse: 1, chat: 4, menciones: 1 }), 2 + 1 + 2 + 4);
  const l = ordenarTareas([
    { estado: "hecha", mi_estado: "hecha", prioridad: "urgente", vence_en: null }, { estado: "pendiente", mi_estado: "pendiente", prioridad: "baja", vence_en: "2027-01-02" },
    { estado: "pendiente", mi_estado: "pendiente", prioridad: "alta", vence_en: "2027-01-03" }, { estado: "pendiente", mi_estado: "pendiente", prioridad: "baja", vence_en: "2027-01-01", vencida: true },
  ]);
  assert.deepEqual(l.map((x) => x.vence_en), ["2027-01-01", "2027-01-03", "2027-01-02", null]);
  const ahora = Date.parse("2027-01-10T10:00:00Z");
  assert.deepEqual(textoVencimiento("2027-01-10T15:30:00Z", ahora, "UTC"), { texto: "Hasta hoy a las 15:30", vencida: false });
  assert.equal(textoVencimiento("2027-01-09T08:00:00Z", ahora, "UTC").vencida, true);
  assert.equal(textoVencimiento(null, ahora).texto, "Sin hora límite");
});

const r: RespuestasFormulario = {
  formulario: { id: "f", nombre: "Inspección: portal/1", tipo: "inspeccion", version: 2 },
  versiones: { "1": [{ id: "estado", tipo: "aprobado", etiqueta: "Estado" }], "2": [{ id: "estado", tipo: "aprobado", etiqueta: "Estado general" }, { id: "temp", tipo: "numero", etiqueta: "Temperatura" }, { id: "foto", tipo: "foto", etiqueta: "Foto" }] },
  filas: [
    { id: "a", version: 2, sede_id: "s1", autor: "Lucía Ejemplo", mia: false, creada_en: "2027-01-05T08:30:00Z", valores: { estado: "ok", temp: 21.5 }, estado: "enviada", archivos: [{ id: "x", campo: "foto" }] },
    { id: "b", version: 1, sede_id: null, autor: "Mario", mia: false, creada_en: "2027-01-04T08:30:00Z", valores: { estado: "fallo" }, estado: "revisada", archivos: [] },
  ],
};
test("las respuestas se exportan a Excel con las preguntas de la versión más reciente", async () => {
  assert.deepEqual(columnasDe(r).map((c) => c.etiqueta), ["Estado general", "Temperatura", "Foto"]);
  const hojas = await leerXlsx(respuestasAXlsx(r, (id) => (id === "s1" ? "Sede 1" : "")));
  assert.equal(hojas[0]!.nombre, "Inspección  portal 1");
  assert.deepEqual(hojas[0]!.filas[0], ["Fecha", "Persona", "Sede", "Versión", "Estado", "Estado general", "Temperatura", "Foto", "Archivos"]);
  assert.deepEqual(hojas[0]!.filas[1], ["2027-01-05 08:30", "Lucía Ejemplo", "Sede 1", 2, "Enviada", "Correcto", 21.5, 1, 1]);
  assert.equal(hojas[0]!.filas[2]![5], "Fallo");
  assert.equal(nombreArchivoExport("Inspección de portal", new Date("2027-02-03T00:00:00Z")), "inspeccion-de-portal-2027-02-03.xlsx");
  const m = await leerXlsx(mensajesAXlsx(JSON.stringify([{ n: 1, fecha: "2027-01-01T10:00:00+00:00", autor: "Lucía E.", estado: "visible", texto: "hola", adjuntos: 0 }])));
  assert.equal(m[0]!.filas[1]![4], "hola");
});
