import { test } from "node:test";
import assert from "node:assert/strict";
import { contarPor, cumplimientoPausas, estadoTerminales, totalesHoras, ultimosDias, horasTexto, type DiaHoras } from "./datos.ts";
import type { InformePausas, InformePersona } from "../pausas/tipos.ts";
import type { PersonaDispositivos } from "../acceso/tipos.ts";

const dias: DiaHoras[] = Array.from({ length: 30 }, (_, i) => ({ fecha: `2027-01-${String(i + 1).padStart(2, "0")}`, planificadas_min: 480, trabajadas_min: i % 2 ? 450 : 500 }));

test("los últimos n días y los totales de horas", () => {
  assert.equal(ultimosDias(dias, 7).length, 7);
  assert.equal(ultimosDias(dias, 7)[6]!.fecha, "2027-01-30");
  assert.equal(ultimosDias(dias.slice(0, 3), 7).length, 3);
  const t = totalesHoras(ultimosDias(dias, 2));
  assert.deepEqual(t, { planificadas: 960, trabajadas: 950, diferencia: -10, porcentaje: 99 });
  assert.equal(totalesHoras([]).porcentaje, null);
  assert.equal(horasTexto(90), "1,5 h");
});

test("contar por clave ordena por cantidad y luego por nombre", () => {
  assert.deepEqual(contarPor(["b", "a", "b", "c"], (x) => x), [{ clave: "b", n: 2 }, { clave: "a", n: 1 }, { clave: "c", n: 1 }]);
});

test("cumplimiento de pausas: personas sin incidencias abiertas", () => {
  const p = (n: number, ab: number) => ({ incidencias_abiertas: ab, n_pausas: n }) as InformePersona;
  const inf = { personas: [p(2, 0), p(1, 1), p(3, 0), p(0, 0)] } as InformePausas;
  assert.deepEqual(cumplimientoPausas(inf), { total: 4, sinIncidencias: 3, conIncidencias: 1, porcentaje: 75, nPausas: 6 });
  assert.equal(cumplimientoPausas({ personas: [] } as unknown as InformePausas).porcentaje, null);
});

test("estado de terminales: activos, revocados, solicitudes y sin contacto en 24 horas", () => {
  const ahora = Date.parse("2027-01-12T12:00:00Z");
  const d = (estado: "activo" | "revocado", c: string | null) => ({ id: "x", nombre: null, plataforma: null, estado, alta_en: "", ultimo_contacto_en: c, revocado_en: null, motivo: null });
  const gente = [{ dispositivos: [d("activo", "2027-01-12T11:00:00Z"), d("activo", "2027-01-10T11:00:00Z"), d("revocado", null)], solicitudes: [{}] }, { dispositivos: [d("activo", null)], solicitudes: [] }] as unknown as PersonaDispositivos[];
  assert.deepEqual(estadoTerminales(gente, ahora), { activos: 3, revocados: 1, pendientes: 1, sinContacto: 2 });
});
