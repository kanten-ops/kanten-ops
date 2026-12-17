import assert from "node:assert/strict";
import { test } from "node:test";
import type { MiVisita } from "../activos/tipos.ts";
import { agregarFoto, agregarIncidencia, descartarFoto, desdeServidor, fueraDeRango, llegar, marcarTarea, ponerMedicion, requisitos } from "./local.ts";

const base: MiVisita = {
  id: "v1", fecha: "2026-12-17", hora: "09:00", estado: "programada", worker_ref: "w",
  inmueble: { id: "i", nombre: "Casa Ejemplo", direccion: null, latitud: 37.38, longitud: -5.96, radio_m: 150, notas: null }, cliente: "Cliente", servicio: "Piscina",
  tareas: [{ id: "t1", texto: "Limpiar", hecha: false }, { id: "t2", texto: "Aspirar", hecha: false }],
  mediciones_def: [{ clave: "ph", etiqueta: "pH", unidad: "", min: 7, max: 7.6, obligatoria: true }], mediciones: {}, fotos_antes_min: 1, fotos_despues_min: 1,
  firma_cliente_obligatoria: true, llegada: null, geocerca: null, cerrada_en: null, fotos: [], incidencias: [], token: null,
};

test("una visita sin llegada no se puede cerrar; la llegada la pone en curso una sola vez", () => {
  const v0 = desdeServidor(base);
  assert.equal(requisitos(v0, { exigirFotos: true, hayFirma: true }).puedeCerrar, false);
  const v1 = llegar(v0, "2026-12-17T09:00:00Z", "dentro");
  assert.equal(v1.estado, "en_curso");
  assert.equal(llegar(v1, "2026-12-17T10:00:00Z", "fuera").geocerca, "dentro");
});

test("los requisitos de cierre reflejan fotos, lecturas obligatorias y firma", () => {
  let v = llegar(desdeServidor(base), "2026-12-17T09:00:00Z", "dentro");
  let r = requisitos(v, { exigirFotos: true, hayFirma: false });
  assert.deepEqual([r.faltanFotos, r.faltanLecturas, r.faltaFirma, r.puedeCerrar], [true, ["pH"], true, false]);
  v = agregarFoto(v, { id: "f1", momento: "antes", hora: "x", b64: "AAAA", descartada: false });
  v = agregarFoto(v, { id: "f2", momento: "despues", hora: "x", b64: "AAAA", descartada: false });
  v = ponerMedicion(v, "ph", 7.2);
  r = requisitos(v, { exigirFotos: true, hayFirma: true });
  assert.equal(r.puedeCerrar, true);
  v = descartarFoto(v, "f2");
  assert.equal(requisitos(v, { exigirFotos: true, hayFirma: true }).puedeCerrar, false);
  assert.equal(requisitos(v, { exigirFotos: false, hayFirma: true }).puedeCerrar, true);
});

test("tareas, incidencias y lecturas se actualizan sin tocar la visita original", () => {
  const v = llegar(desdeServidor(base), "t", "dentro");
  const w = agregarIncidencia(marcarTarea(v, "t1", true, "ahora"), { id: "i1", descripcion: "Bomba con ruido", urgente: true });
  assert.equal(v.tareas[0]?.hecha, false);
  assert.equal(w.tareas[0]?.hecha, true);
  assert.equal(w.incidencias.length, 1);
  assert.equal(requisitos(w, { exigirFotos: false, hayFirma: true }).tareasHechas, 1);
  assert.deepEqual(ponerMedicion(ponerMedicion(w, "ph", 7), "ph", null).mediciones, {});
});

test("fuera de rango", () => {
  assert.equal(fueraDeRango(7.9, 7, 7.6), true);
  assert.equal(fueraDeRango(7.2, 7, 7.6), false);
  assert.equal(fueraDeRango(5, null, null), false);
});

test("al recargar del servidor se conservan las fotos y la nota locales", () => {
  const previa = { ...desdeServidor(base), fotosLocales: [{ id: "f", momento: "antes" as const, hora: "x", b64: "AA", descartada: false }], nota: "algo" };
  const n = desdeServidor(base, previa);
  assert.equal(n.fotosLocales.length, 1);
  assert.equal(n.nota, "algo");
});
