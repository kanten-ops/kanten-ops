// Búsqueda del planificador: construcción voraz por los turnos con menos candidatos y mejora por búsqueda local con
// aceptación retrasada (late acceptance hill climbing), que es una de las metaheurísticas del propio Timefold. Es
// determinista: la misma semilla y los mismos datos dan la misma propuesta.
import { diaSemana, fechaLocal, instanteDe, sumarDias } from "../../lib/tiempo.ts";
import { calcularCobertura, huecosDeCobertura, diasSiguientes } from "../cobertura.ts";
import {
  desequilibrio, evaluarPersona, PESO_SIN_CUBRIR, turnoCalc, ventanasDeAusencia,
  type ParamsPersona, type ResultadoPersona, type TurnoCalc,
} from "./restricciones.ts";
import type { DatosSolver, Hallazgo, OpcionesSolver, Propuesta, ResumenRestriccion, SinCubrir, TurnoNuevo } from "./modelo.ts";

interface Variable {
  clave: string;
  celdaId: string | null;
  inicio: string;
  fin: string;
  puestoId: string | null;
  descansoMin: number;
  turno: TurnoCalc;
  candidatos: number[];
}

/** Generador pseudoaleatorio mulberry32: pequeño, rápido y reproducible. */
export function aleatorio(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const porInicio = (a: TurnoCalc, b: TurnoCalc) => a.inicio - b.inicio || a.fin - b.fin || (a.clave < b.clave ? -1 : 1);

export function resolver(datos: DatosSolver, op: OpcionesSolver): Propuesta {
  const tz = datos.cuadrante.zona_horaria;
  const { desde, hasta } = datos.cuadrante;
  const dias = diasSiguientes(desde, Math.max(1, Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000) + 1));
  const factorSemana = dias.length / 7;
  const W = datos.trabajadores;
  const idx = new Map(W.map((w, i) => [w.worker_ref, i] as const));

  const params: ParamsPersona[] = W.map((w) => ({
    workerRef: w.worker_ref,
    descansoMin: datos.politica.descanso_min_entre_jornadas_h * 60,
    pausaMin: datos.politica.pausa_min_misma_jornada_min,
    jornadaMaxMin: datos.politica.jornada_max_h * 60,
    objetivoSemanaMin: w.contrato && !w.contrato.anualizado ? Math.round(w.contrato.horas_semana * 60 * factorSemana) : null,
    competencias: w.competencias.length > 0 ? new Set(w.competencias) : null,
    evitar: new Set(w.preferencias.filter((p) => p.tipo === "evitar").map((p) => p.dia_semana)),
    preferir: new Set(w.preferencias.filter((p) => p.tipo === "preferir").map((p) => p.dia_semana)),
    ausencias: datos.ausencias.filter((a) => a.worker_ref === w.worker_ref).flatMap((a) => ventanasDeAusencia(a, tz)),
    tz, desde, hasta,
  }));

  // Turnos fijos (ya con persona) y de contexto por persona.
  const base: TurnoCalc[][] = W.map(() => []);
  for (const c of datos.celdas) {
    if (c.worker_ref === null) continue;
    const i = idx.get(c.worker_ref);
    if (i !== undefined) base[i]!.push(turnoCalc(c.id, c.inicio, c.fin, c.puesto_id, c.descanso_min, tz, true));
  }
  for (const c of datos.contexto) {
    const i = idx.get(c.worker_ref);
    if (i !== undefined) base[i]!.push(turnoCalc(`ctx:${c.inicio}`, c.inicio, c.fin, null, c.descanso_min, tz, false));
  }

  // Turnos variables: los abiertos del borrador y, en modo necesidades, los que faltan para cubrirlas.
  const vars: Variable[] = [];
  const puestoDesc = new Map(datos.puestos.map((p) => [p.id, p.descanso_min] as const));
  const anadir = (clave: string, celdaId: string | null, inicio: string, fin: string, puestoId: string | null, descansoMin: number) => {
    const turno = turnoCalc(clave, inicio, fin, puestoId, descansoMin, tz, true);
    const candidatos: number[] = [];
    W.forEach((w, i) => {
      const p = params[i]!;
      if (p.competencias && puestoId && !p.competencias.has(puestoId)) return;
      if (p.ausencias.some((v) => Math.min(turno.fin, v.hasta) - Math.max(turno.inicio, v.desde) > 0)) return;
      candidatos.push(i);
    });
    vars.push({ clave, celdaId, inicio, fin, puestoId, descansoMin, turno, candidatos });
  };
  for (const c of datos.celdas) if (c.worker_ref === null) anadir(c.id, c.id, c.inicio, c.fin, c.puesto_id, c.descanso_min);
  let nNuevos = 0;
  if (op.modo === "necesidades") {
    const huecos = huecosDeCobertura({ necesidades: datos.necesidades, celdas: datos.celdas, dias, tz });
    huecos.forEach((h, k) => {
      const dur = (Date.parse(h.fin) - Date.parse(h.inicio)) / 60_000;
      const desc = Math.min(puestoDesc.get(h.puestoId ?? "") ?? 0, Math.max(0, dur - 15));
      anadir(`nuevo:${k}`, null, h.inicio, h.fin, h.puestoId, desc);
      nNuevos++;
    });
  }

  const V = vars.length;
  const asign = new Int32Array(V).fill(-1);
  const lista: TurnoCalc[][] = base.map((b) => [...b].sort(porInicio));
  const res: ResultadoPersona[] = lista.map((l, i) => evaluarPersona(l, params[i]!, false));
  let sinCubrir = V;
  const costo = (r: ResultadoPersona[], sin: number) => {
    let duras = sin * PESO_SIN_CUBRIR;
    let blandas = 0;
    const mins: number[] = [];
    for (const x of r) { duras += x.duras; blandas += x.blandas; mins.push(x.minutos); }
    blandas += desequilibrio(mins);
    return duras * 1e6 + blandas;
  };
  let actual = costo(res, sinCubrir);

  /** Prueba un conjunto de cambios [variable, persona] y devuelve el coste y lo necesario para confirmarlos. */
  const probar = (cambios: [number, number][]) => {
    const afectados = new Map<number, TurnoCalc[]>();
    const toca = (w: number) => {
      if (!afectados.has(w)) afectados.set(w, lista[w]!.slice());
      return afectados.get(w)!;
    };
    let sin = sinCubrir;
    for (const [v, w] of cambios) {
      const antes = asign[v]!;
      if (antes === w) continue;
      const clave = vars[v]!.clave;
      if (antes >= 0) {
        const l = toca(antes);
        const k = l.findIndex((t) => t.clave === clave);
        if (k >= 0) l.splice(k, 1);
      } else sin--;
      if (w >= 0) toca(w).push(vars[v]!.turno);
      else sin++;
    }
    const nuevo = res.slice();
    for (const [w, l] of afectados) {
      l.sort(porInicio);
      nuevo[w] = evaluarPersona(l, params[w]!, false);
    }
    return { coste: costo(nuevo, sin), afectados, nuevo, sin };
  };
  const confirmar = (cambios: [number, number][], p: ReturnType<typeof probar>) => {
    for (const [v, w] of cambios) asign[v] = w;
    for (const [w, l] of p.afectados) { lista[w] = l; res[w] = p.nuevo[w]!; }
    sinCubrir = p.sin;
    actual = p.coste;
  };

  // 1. Construcción: primero los turnos con menos candidatos.
  const orden = vars.map((_, i) => i).sort((a, b) => vars[a]!.candidatos.length - vars[b]!.candidatos.length || vars[a]!.turno.inicio - vars[b]!.turno.inicio);
  for (const v of orden) {
    let mejor: { c: [number, number][]; p: ReturnType<typeof probar> } | null = null;
    for (const w of vars[v]!.candidatos) {
      const c: [number, number][] = [[v, w]];
      const p = probar(c);
      if (!mejor || p.coste < mejor.p.coste) mejor = { c, p };
    }
    if (mejor && mejor.p.coste < actual) confirmar(mejor.c, mejor.p);
  }

  // 2. Mejora por búsqueda local con aceptación retrasada.
  const rnd = aleatorio(op.semilla);
  const largo = Math.max(20, Math.min(200, V * 2));
  const historia = new Float64Array(largo).fill(actual);
  let mejorCoste = actual;
  let mejorAsign = Int32Array.from(asign);
  const inicio = Date.now();
  let hechas = 0;
  if (V > 0) {
    for (let it = 0; it < op.iteraciones; it++) {
      hechas = it + 1;
      if (op.tiempoMaxMs !== undefined && (it & 255) === 0 && Date.now() - inicio > op.tiempoMaxMs) break;
      let cambios: [number, number][];
      const r = rnd();
      if (r < 0.7 || V < 2) {
        const v = Math.floor(rnd() * V);
        const cand = vars[v]!.candidatos;
        if (cand.length === 0) continue;
        const nuevo = rnd() < 0.05 ? -1 : cand[Math.floor(rnd() * cand.length)]!;
        if (nuevo === asign[v]) continue;
        cambios = [[v, nuevo]];
      } else {
        const a = Math.floor(rnd() * V);
        const b = Math.floor(rnd() * V);
        if (a === b || asign[a] === asign[b]) continue;
        const wa = asign[a]!;
        const wb = asign[b]!;
        if ((wb >= 0 && !vars[a]!.candidatos.includes(wb)) || (wa >= 0 && !vars[b]!.candidatos.includes(wa))) continue;
        cambios = [[a, wb], [b, wa]];
      }
      const p = probar(cambios);
      const h = historia[it % largo]!;
      if (p.coste <= actual || p.coste <= h) {
        confirmar(cambios, p);
        if (actual < mejorCoste) { mejorCoste = actual; mejorAsign = Int32Array.from(asign); }
      }
      historia[it % largo] = actual;
    }
  }

  // 3. Se vuelve al mejor estado y se construye la explicación.
  asign.set(mejorAsign);
  for (let w = 0; w < W.length; w++) lista[w] = [...base[w]!];
  for (let v = 0; v < V; v++) if (asign[v]! >= 0) lista[asign[v]!]!.push(vars[v]!.turno);
  for (const l of lista) l.sort(porInicio);
  const finales = lista.map((l, i) => evaluarPersona(l, params[i]!, true));
  sinCubrir = asign.reduce((n, x) => n + (x < 0 ? 1 : 0), 0);

  const hallazgos: Hallazgo[] = [];
  finales.forEach((r, i) => {
    for (const h of r.hallazgos) hallazgos.push({ ...h, worker_ref: W[i]!.worker_ref });
  });
  const desig = desequilibrio(finales.map((r) => r.minutos));
  if (desig > 0) hallazgos.push({ restriccion: "equilibrio_de_carga", tipo: "blanda", puntos: Math.round(desig), detalle: "Desigualdad en el reparto de horas entre las personas.", worker_ref: null, claves: [] });
  const sinLista: SinCubrir[] = [];
  vars.forEach((x, v) => {
    if (asign[v]! >= 0) return;
    const motivos = W.map((w, i) => {
      const p = params[i]!;
      const restricciones = new Set<string>();
      if (p.competencias && x.puestoId && !p.competencias.has(x.puestoId)) restricciones.add("competencia_puesto");
      if (p.ausencias.some((a) => Math.min(x.turno.fin, a.hasta) - Math.max(x.turno.inicio, a.desde) > 0)) restricciones.add("no_disponible");
      if (restricciones.size === 0) {
        const antes = new Map<string, number>();
        for (const h of finales[i]!.hallazgos) if (h.tipo === "dura") antes.set(h.restriccion, (antes.get(h.restriccion) ?? 0) + 1);
        const con = evaluarPersona([...lista[i]!, x.turno].sort(porInicio), p, true);
        const despues = new Map<string, number>();
        for (const h of con.hallazgos) if (h.tipo === "dura") despues.set(h.restriccion, (despues.get(h.restriccion) ?? 0) + 1);
        for (const [k, n] of despues) if (n > (antes.get(k) ?? 0)) restricciones.add(k);
      }
      return { worker_ref: w.worker_ref, nombre: w.nombre, restricciones: [...restricciones] };
    }).filter((m) => m.restricciones.length > 0).sort((a, b) => a.restricciones.length - b.restricciones.length).slice(0, 6);
    sinLista.push({ clave: x.clave, celda_id: x.celdaId, inicio: x.inicio, fin: x.fin, puesto_id: x.puestoId, motivos });
  });
  if (sinCubrir > 0) {
    hallazgos.push({ restriccion: "turno_sin_cubrir", tipo: "dura", puntos: sinCubrir * PESO_SIN_CUBRIR, detalle: `${sinCubrir} turno(s) quedan sin persona.`, worker_ref: null, claves: sinLista.map((s) => s.clave) });
  }

  const agrupado = new Map<string, ResumenRestriccion>();
  for (const h of hallazgos) {
    const g = agrupado.get(h.restriccion) ?? { restriccion: h.restriccion, tipo: h.tipo, puntos: 0, n: 0 };
    g.puntos += h.puntos;
    g.n += 1;
    agrupado.set(h.restriccion, g);
  }
  const duras = Math.round(hallazgos.filter((h) => h.tipo === "dura").reduce((a, h) => a + h.puntos, 0));
  const blandas = Math.round(hallazgos.filter((h) => h.tipo === "blanda").reduce((a, h) => a + h.puntos, 0));
  const nuevas: TurnoNuevo[] = [];
  const asignaciones: Propuesta["asignaciones"] = [];
  vars.forEach((x, v) => {
    const w = asign[v]! >= 0 ? W[asign[v]!]!.worker_ref : null;
    if (x.celdaId) asignaciones.push({ celda_id: x.celdaId, worker_ref: w });
    else nuevas.push({ clave: x.clave, worker_ref: w, inicio: x.inicio, fin: x.fin, puesto_id: x.puestoId, descanso_min: x.descansoMin });
  });
  return {
    asignaciones, nuevas,
    puntuacion: { duras, blandas, factible: duras === 0 },
    resumen: {
      turnos_variables: V, asignados: V - sinCubrir, sin_cubrir: sinCubrir, turnos_nuevos: nNuevos,
      minutos_por_persona: W.map((w, i) => ({ worker_ref: w.worker_ref, nombre: w.nombre, minutos: Math.round(finales[i]!.minutos) })),
      restricciones: [...agrupado.values()].map((g) => ({ ...g, puntos: Math.round(g.puntos) })).sort((a, b) => b.puntos - a.puntos),
      iteraciones: hechas, semilla: op.semilla,
    },
    hallazgos: hallazgos.slice(0, 300),
    sin_cubrir: sinLista,
  };
}

// Reexportaciones útiles para pruebas y pantallas.
export { calcularCobertura, diaSemana, fechaLocal, instanteDe, sumarDias };
