"use client";

import { useCallback, useState } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaLargo, diaMes } from "@/lib/tiempo";
import type { PrevisionActividad } from "@/planificacion/tipos";
import css from "./planificacion.module.css";

const CONFIANZA: Record<string, { texto: string; clase: string }> = {
  alta: { texto: "Confianza alta", clase: "insignia" },
  media: { texto: "Confianza media", clase: "insignia info" },
  baja: { texto: "Confianza baja", clase: "insignia aviso" },
  ninguna: { texto: "Sin datos", clase: "insignia neutra" },
};

/**
 * Previsión de actividad: cuántas personas suele haber trabajando en cada franja, según el histórico del libro de fichajes
 * (o, si no hay, de los turnos publicados). Es una media ponderada y explicable, sin aprendizaje automático. Se puede aplicar
 * a las necesidades de la semana y luego editar.
 */
export default function DialogoPrevision({ sedeId, lunes, editable, onHecho, onCerrar }: {
  sedeId: string; lunes: string; editable: boolean; onHecho: (texto: string) => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const [semanas, setSemanas] = useState("8");
  const [paso, setPaso] = useState("60");
  const [minimo, setMinimo] = useState("0.5");
  const [prev, setPrev] = useState<PrevisionActividad | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [version, setVersion] = useState(0);

  const calcular = useCallback(async () => {
    setOcupado(true); setError("");
    try {
      setPrev(await llamar<PrevisionActividad>(cliente, "prevision_actividad", { p_sede: sedeId, p_lunes: lunes, p_semanas: Number(semanas), p_paso_min: Number(paso) }));
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
    // version fuerza un nuevo cálculo al pulsar «Calcular»; el resto de campos se leen al pulsarlo, no al teclear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente, sedeId, lunes, version]);
  useCargaDiferida(calcular);

  async function aplicar() {
    setOcupado(true); setError("");
    try {
      const r = await llamar<{ creadas: number; borradas: number; motivo?: string }>(cliente, "aplicar_prevision", { p_sede: sedeId, p_lunes: lunes, p_semanas: Number(semanas), p_paso_min: Number(paso), p_minimo: Number(minimo) });
      if (r.motivo === "sin_base") setError("No hay histórico suficiente para proponer necesidades.");
      else await onHecho(`Previsión aplicada: ${r.creadas} necesidad${r.creadas === 1 ? "" : "es"} nueva${r.creadas === 1 ? "" : "s"} para la semana${r.borradas ? ` (sustituye a ${r.borradas} de una previsión anterior)` : ""}.`);
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }

  const maximo = prev ? Math.max(1, ...prev.dias.flatMap((d) => d.franjas.map((f) => f.personas))) : 1;
  const c = prev ? CONFIANZA[prev.confianza] ?? CONFIANZA.ninguna! : null;

  return (
    <Dialogo titulo="Previsión de actividad" onCerrar={onCerrar} ancho>
      <div className="cuadricula-2">
        <div className="campo">
          <label htmlFor="p-semanas">Semanas de histórico</label>
          <select id="p-semanas" value={semanas} onChange={(e) => { setSemanas(e.target.value); setVersion((v) => v + 1); }}>{[4, 6, 8, 12, 26].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </div>
        <div className="campo">
          <label htmlFor="p-paso">Tamaño de la franja</label>
          <select id="p-paso" value={paso} onChange={(e) => { setPaso(e.target.value); setVersion((v) => v + 1); }}><option value="15">15 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option></select>
        </div>
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {prev && c ? (
        <div className="pila" data-testid="prevision">
          <div className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className={c.clase} data-testid="confianza-prevision">{c.texto}</span>
            <span className="insignia neutra">Fuente: {prev.fuente === "fichajes" ? "fichajes" : prev.fuente === "planificado" ? "turnos publicados" : "ninguna"}</span>
            <span className="insignia neutra">{prev.semanas_usadas} semanas con datos</span>
          </div>
          {prev.metodo ? <p className="suave" data-testid="metodo-prevision">{prev.metodo}</p> : null}
          {prev.fuente === "ninguna" ? <div className="vacio">Todavía no hay fichajes ni turnos publicados en las últimas semanas, así que no hay nada que prever.</div> : (
            <div className={css.previsionDias}>
              {prev.dias.map((d) => (
                <div key={d.fecha} className="tarjeta" data-testid="dia-prevision">
                  <strong>{diaLargo(d.fecha)} {diaMes(d.fecha)}</strong>
                  {d.festivo ? <p className="suave">Festivo: no se prevé actividad.</p> : d.franjas.length === 0 ? <p className="suave">Sin actividad habitual.</p> : (
                    <>
                      <div className={css.curva} role="img" aria-label={`Personas previstas por franja el ${diaLargo(d.fecha)}`}>
                        {d.franjas.map((f) => <span key={f.inicio} className={css.curvaBarra} style={{ height: `${Math.max(4, (f.personas / maximo) * 100)}%` }} title={`${f.inicio}–${f.fin}: ${f.personas} personas (entre ${f.minimo} y ${f.maximo})`} />)}
                      </div>
                      <p className="pequeno suave">{d.franjas[0]!.inicio}–{d.franjas[d.franjas.length - 1]!.fin}, hasta {Math.max(...d.franjas.map((f) => f.personas))} personas a la vez</p>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          {editable && prev.fuente !== "ninguna" ? (
            <div className="campo" style={{ maxWidth: 320 }}>
              <label htmlFor="p-minimo">Ignorar franjas con menos de (personas)</label>
              <input id="p-minimo" inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
              <span className="ayuda">Al aplicar se redondean las franjas al entero más cercano y se crean como necesidades de la semana.</span>
            </div>
          ) : null}
        </div>
      ) : !error ? <p role="status" className="suave">Calculando…</p> : null}
      <div className="modal-pie">
        <div className="espacio" />
        <button type="button" className="btn" onClick={onCerrar}>Cerrar</button>
        {editable && prev && prev.fuente !== "ninguna" ? <button type="button" className="btn btn-primario" disabled={ocupado} onClick={() => void aplicar()}>Aplicar a las necesidades de la semana</button> : null}
      </div>
    </Dialogo>
  );
}
