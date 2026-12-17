"use client";

import { useState } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { llamar } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal } from "@/lib/tiempo";
import type { Puesto } from "@/lib/tipos";
import { resolver, textoRestriccion, type DatosSolver, type Propuesta } from "@/planificacion/solver";
import css from "./planificacion.module.css";

type Fase = "config" | "calculando" | "resultado";

/**
 * Propuesta automática del cuadrante. El cálculo se hace aquí, en el navegador de quien planifica, con los datos que
 * entrega api.datos_solver. La propuesta se acepta, se ajusta o se descarta; aceptar solo escribe en el borrador y
 * nunca publica.
 */
export default function DialogoPropuesta({ cuadranteId, tz, puestos, onHecho, onCerrar }: {
  cuadranteId: string; tz: string; puestos: Puesto[]; onHecho: (texto: string) => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const [fase, setFase] = useState<Fase>("config");
  const [modo, setModo] = useState<"asignar" | "necesidades">("asignar");
  const [esfuerzo, setEsfuerzo] = useState("20000");
  const [semilla, setSemilla] = useState("1");
  const [error, setError] = useState("");
  const [datos, setDatos] = useState<DatosSolver | null>(null);
  const [prop, setProp] = useState<Propuesta | null>(null);
  const [elegidos, setElegidos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const nombre = (ref: string | null) => (ref === null ? "Sin asignar" : datos?.trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}`);
  const puesto = (id: string | null) => puestos.find((p) => p.id === id)?.nombre ?? "Sin puesto";

  async function calcular() {
    setError("");
    setFase("calculando");
    try {
      const d = await llamar<DatosSolver>(cliente, "datos_solver", { p_cuadrante: cuadranteId });
      setDatos(d);
      // Se cede el hilo para que se pinte «Calculando…» antes de la búsqueda.
      await new Promise((r) => setTimeout(r, 30));
      const p = resolver(d, { semilla: Number(semilla) || 1, iteraciones: Number(esfuerzo), modo, tiempoMaxMs: 15_000 });
      setProp(p);
      setElegidos(Object.fromEntries([...p.asignaciones.map((a) => [a.celda_id, a.worker_ref ?? ""]), ...p.nuevas.map((n) => [n.clave, n.worker_ref ?? ""])]));
      setFase("resultado");
    } catch (x) {
      setError((x as Error).message);
      setFase("config");
    }
  }

  async function decidir(aceptar: boolean) {
    if (!prop) return;
    setOcupado(true);
    setError("");
    try {
      const contenido = { asignaciones: prop.asignaciones, nuevas: prop.nuevas, resumen: { asignados: prop.resumen.asignados, sin_cubrir: prop.resumen.sin_cubrir, turnos_nuevos: prop.resumen.turnos_nuevos, semilla: prop.resumen.semilla } };
      const id = await llamar<string>(cliente, "guardar_propuesta", { p_cuadrante: cuadranteId, p_contenido: contenido, p_puntuacion: prop.puntuacion });
      if (!aceptar) {
        await llamar(cliente, "descartar_propuesta", { p_id: id });
        await onHecho("Propuesta descartada. El borrador no ha cambiado.");
        onCerrar();
        return;
      }
      const ajustada = {
        asignaciones: prop.asignaciones.map((a) => ({ celda_id: a.celda_id, worker_ref: elegidos[a.celda_id] || null })),
        nuevas: prop.nuevas.map((n) => ({ ...n, worker_ref: elegidos[n.clave] || null })),
      };
      const cambiada = JSON.stringify(ajustada.asignaciones) !== JSON.stringify(prop.asignaciones) || JSON.stringify(ajustada.nuevas) !== JSON.stringify(prop.nuevas);
      const r = await llamar<{ asignadas: number; nuevas: number; omitidas: unknown[] }>(cliente, "aceptar_propuesta", { p_id: id, p_ajustada: cambiada ? ajustada : null });
      await onHecho(`Propuesta ${cambiada ? "ajustada y " : ""}aplicada al borrador: ${r.asignadas} turnos asignados, ${r.nuevas} nuevos${r.omitidas.length ? `, ${r.omitidas.length} omitidos porque ya habían cambiado` : ""}. Revisa la rejilla y publica cuando quieras.`);
      onCerrar();
    } catch (x) {
      setError((x as Error).message);
      setOcupado(false);
    }
  }

  const celdaPor = (id: string) => datos?.celdas.find((c) => c.id === id);

  return (
    <Dialogo titulo="Proponer el cuadrante" onCerrar={onCerrar} ancho>
      {fase !== "resultado" ? (
        <div className="pila">
          <p>El planificador reparte las personas entre los turnos sin asignar respetando el descanso, la jornada máxima, las ausencias y las competencias, y acerca a cada persona a sus horas de contrato. <strong>No publica nada</strong>: tú revisas, ajustas y aceptas.</p>
          <div className="cuadricula-2">
            <div className="campo">
              <label htmlFor="pr-modo">Qué hacer</label>
              <select id="pr-modo" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)} disabled={fase === "calculando"}>
                <option value="asignar">Asignar personas a los turnos sin asignar</option>
                <option value="necesidades">Además, crear turnos para cubrir las necesidades</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="pr-esfuerzo">Esfuerzo de cálculo</label>
              <select id="pr-esfuerzo" value={esfuerzo} onChange={(e) => setEsfuerzo(e.target.value)} disabled={fase === "calculando"}>
                <option value="4000">Rápido</option>
                <option value="20000">Normal</option>
                <option value="80000">Profundo</option>
              </select>
            </div>
          </div>
          <div className="campo" style={{ maxWidth: 200 }}>
            <label htmlFor="pr-semilla">Semilla (otra semilla, otra propuesta)</label>
            <input id="pr-semilla" type="number" min={1} value={semilla} onChange={(e) => setSemilla(e.target.value)} disabled={fase === "calculando"} />
          </div>
          {fase === "calculando" ? <p role="status" className="suave">Calculando la propuesta…</p> : null}
          {error ? <Aviso tipo="error">{error}</Aviso> : null}
          <div className="modal-pie">
            <button className="btn" onClick={onCerrar}>Cancelar</button>
            <button className="btn btn-primario" onClick={() => void calcular()} disabled={fase === "calculando"}>Calcular propuesta</button>
          </div>
        </div>
      ) : prop && datos ? (
        <div className="pila" data-testid="resultado-propuesta">
          <div className="fila-envuelta">
            <span className={`insignia${prop.puntuacion.factible ? "" : " error"}`}>{prop.puntuacion.factible ? "Sin reglas duras rotas" : "Rompe reglas duras"}</span>
            <span className="insignia info">{prop.resumen.asignados} de {prop.resumen.turnos_variables} turnos cubiertos</span>
            {prop.resumen.turnos_nuevos > 0 ? <span className="insignia neutra">{prop.resumen.turnos_nuevos} turnos nuevos</span> : null}
            <span className="insignia neutra puntos">Penalización blanda {prop.puntuacion.blandas}</span>
          </div>
          {prop.resumen.turnos_variables === 0 ? <Aviso tipo="info">No hay turnos sin asignar que repartir{modo === "asignar" ? ". Prueba «crear turnos para cubrir las necesidades»." : "."}</Aviso> : (
            <table className={`tabla ${css.tablaPropuesta}`}>
              <thead><tr><th>Turno</th><th>Puesto</th><th>Persona propuesta</th></tr></thead>
              <tbody>
                {[...prop.asignaciones.map((a) => ({ k: a.celda_id, inicio: celdaPor(a.celda_id)?.inicio ?? "", fin: celdaPor(a.celda_id)?.fin ?? "", puesto: celdaPor(a.celda_id)?.puesto_id ?? null, nuevo: false })),
                  ...prop.nuevas.map((n) => ({ k: n.clave, inicio: n.inicio, fin: n.fin, puesto: n.puesto_id, nuevo: true }))].map((f) => (
                  <tr key={f.k}>
                    <td>{diaCorto(fechaLocal(f.inicio, tz))} {diaMes(fechaLocal(f.inicio, tz))} · {horaLocal(f.inicio, tz)}–{horaLocal(f.fin, tz)} {f.nuevo ? <span className="insignia">Nuevo</span> : null}</td>
                    <td>{puesto(f.puesto)}</td>
                    <td>
                      <select aria-label={`Persona para el turno ${horaLocal(f.inicio, tz)}`} value={elegidos[f.k] ?? ""} onChange={(e) => setElegidos({ ...elegidos, [f.k]: e.target.value })}>
                        <option value="">Sin asignar</option>
                        {datos.trabajadores.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{nombre(t.worker_ref)}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {prop.sin_cubrir.length > 0 ? (
            <div className="pila-s" data-testid="sin-cubrir">
              <h3>Turnos que nadie puede cubrir</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {prop.sin_cubrir.map((s) => (
                  <li key={s.clave}>{diaCorto(fechaLocal(s.inicio, tz))} {diaMes(fechaLocal(s.inicio, tz))} {horaLocal(s.inicio, tz)}–{horaLocal(s.fin, tz)}: {s.motivos.length === 0 ? "ninguna persona disponible." : s.motivos.slice(0, 3).map((m) => `${nombre(m.worker_ref)} (${m.restricciones.map(textoRestriccion).join(", ").toLowerCase()})`).join("; ")}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="pila-s">
            <h3>Por qué esta propuesta</h3>
            <ul style={{ margin: 0, paddingLeft: 18 }} data-testid="restricciones-propuesta">
              {prop.resumen.restricciones.length === 0 ? <li>Todas las reglas se cumplen y el reparto es parejo.</li> : prop.resumen.restricciones.map((r) => (
                <li key={r.restriccion}><strong>{textoRestriccion(r.restriccion)}</strong> ({r.tipo === "dura" ? "regla dura" : "preferencia"}): {r.n} {r.n === 1 ? "caso" : "casos"}, {r.puntos} puntos.</li>
              ))}
            </ul>
            <p className="ayuda">Horas por persona esta semana: {prop.resumen.minutos_por_persona.map((m) => `${nombre(m.worker_ref)} ${formatearDuracion(m.minutos)}`).join(" · ")}.</p>
          </div>
          {error ? <Aviso tipo="error">{error}</Aviso> : null}
          <div className="modal-pie">
            <button className="btn" onClick={() => setFase("config")} disabled={ocupado}>Otra propuesta</button>
            <button className="btn btn-peligro" onClick={() => void decidir(false)} disabled={ocupado}>Descartar</button>
            <button className="btn btn-primario" onClick={() => void decidir(true)} disabled={ocupado || prop.resumen.turnos_variables === 0}>{ocupado ? "Aplicando…" : "Aceptar en el borrador"}</button>
          </div>
        </div>
      ) : null}
    </Dialogo>
  );
}
