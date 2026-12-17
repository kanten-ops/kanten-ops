"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import css from "@/componentes/planificacion/planificacion.module.css";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes, fechaLocal, formatearDuracion, lunesDe, rangoSemana, sumarDias } from "@/lib/tiempo";
import type { ApunteBolsa, ContadorSede, Contrato, RepartoAnual } from "@/planificacion/tipos";

const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const horas = (min: number | null | undefined) => (min === null || min === undefined ? "—" : formatearDuracion(Math.abs(min)));
const conSigno = (min: number | null | undefined) => (min === null || min === undefined ? "—" : `${min > 0 ? "+" : min < 0 ? "−" : ""}${formatearDuracion(Math.abs(min))}`);

export default function Contadores() {
  const { cliente, perfil } = useSesionLista();
  const { sedeId, sedes, puedeGestionar, trabajadores } = useDatosConsola();
  const [lunes, setLunes] = useState(() => lunesDe(fechaLocal(new Date().toISOString(), "Europe/Madrid")));
  const [filas, setFilas] = useState<ContadorSede[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [edit, setEdit] = useState<{ tipo: "contrato" | "bolsa" | "reparto"; ref: string } | null>(null);
  const moduloActivo = perfil.modulos.includes("cuadrantes");
  const puede = moduloActivo && puedeGestionar;

  const cargar = useCallback(async () => {
    if (!sedeId) return;
    try {
      setFilas(await llamar<ContadorSede[]>(cliente, "contadores_sede", { p_sede: sedeId, p_lunes: lunes }));
      setError("");
    } catch (e) { setError((e as Error).message); setFilas([]); }
  }, [cliente, sedeId, lunes]);
  useCargaDiferida(cargar);

  async function cerrarSemana() {
    if (!sedeId) return;
    try {
      const r = await llamar<{ apuntes?: number; personas?: number }>(cliente, "cerrar_semana_horas", { p_sede: sedeId, p_lunes: lunes });
      setAviso(`Semana ${rangoSemana(lunes)} cerrada: ${r.apuntes ?? 0} apuntes en la bolsa de horas.`);
      await cargar();
    } catch (e) { setError((e as Error).message); }
  }

  const sede = sedes.find((s) => s.id === sedeId);
  const editada = edit ? filas?.find((f) => f.worker_ref === edit.ref) : undefined;
  const nombre = (f: ContadorSede) => f.nombre ?? trabajadores.find((t) => t.worker_ref === f.worker_ref)?.nombre ?? f.worker_ref.slice(0, 6);
  const tono = (min: number | null) => (min === null ? "" : Math.abs(min) <= 30 ? "ok" : min > 0 ? "aviso" : "error");

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Contadores de horas</h1>
        <div className="espacio" />
        <div className="fila">
          <button className="btn btn-s" aria-label="Semana anterior" onClick={() => { setFilas(null); setLunes(sumarDias(lunes, -7)); }}>‹</button>
          <strong data-testid="semana-contadores">{rangoSemana(lunes)}</strong>
          <button className="btn btn-s" aria-label="Semana siguiente" onClick={() => { setFilas(null); setLunes(sumarDias(lunes, 7)); }}>›</button>
          {puede ? <button className="btn btn-primario" onClick={() => void cerrarSemana()}>Cerrar semana</button> : null}
        </div>
      </div>
      {!moduloActivo ? <Aviso tipo="info">El módulo de cuadrantes no está contratado.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <p className="suave">Sede {sede?.nombre ?? "—"}. Lo planificado sale del cuadrante publicado; lo fichado, de los fichajes cerrados. «Cerrar semana» pasa a la bolsa de horas el exceso o el defecto de las personas con bolsa.</p>
      {filas === null ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">No hay personas en esta sede.</div> : (
        <table className="tabla" data-testid="tabla-contadores">
          <thead>
            <tr><th>Persona</th><th>Contrato</th><th>Objetivo</th><th>Planificado</th><th>Fichado</th><th>Ausencia</th><th>Desfase</th><th>Año</th><th>Bolsa</th><th><span className="solo-lector">Acciones</span></th></tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const ref = f.semana.terminada ? f.semana.desfase_fichado_min : f.semana.desfase_plan_min;
              return (
                <tr key={f.worker_ref}>
                  <td><strong>{nombre(f)}</strong></td>
                  <td>{f.contrato ? <>{f.contrato.horas_semana} h/sem{f.contrato.anualizado ? <> <span className="insignia neutra">anualizado</span></> : null}</> : <span className="suave">Sin contrato</span>}</td>
                  <td>{horas(f.semana.objetivo_min)}</td>
                  <td className={css.puntos}>{horas(f.semana.planificado_min)}</td>
                  <td className={css.puntos}>{f.semana.terminada || f.semana.fichado_min > 0 ? horas(f.semana.fichado_min) : "—"}</td>
                  <td>{f.semana.ausencia_min ? horas(f.semana.ausencia_min) : "—"}</td>
                  <td>{f.semana.objetivo_min === null ? "—" : <span className={`insignia ${tono(ref) === "ok" ? "" : tono(ref)}`}>{conSigno(ref)}</span>}</td>
                  <td className="pequeno" data-testid="celda-anual">{f.anual.objetivo_min === null ? "—" : <>Hasta hoy <span className={`insignia ${tono(f.anual.desfase_min ?? null) === "ok" ? "" : tono(f.anual.desfase_min ?? null)}`}>{conSigno(f.anual.desfase_min)}</span><br />Año: {horas(f.anual.proyeccion_min)} de {horas(f.anual.objetivo_min)}{f.anual.por_planificar_min ? <><br /><span className="suave">Sin planificar: {horas(f.anual.por_planificar_min)}</span></> : null}</>}</td>
                  <td className={css.puntos} style={{ whiteSpace: "nowrap" }}><strong>{conSigno(f.bolsa_min)}</strong></td>
                  <td className="fila-envuelta">
                    {puede ? <><button className="btn btn-s" onClick={() => setEdit({ tipo: "contrato", ref: f.worker_ref })}>Contrato</button><button className="btn btn-s" onClick={() => setEdit({ tipo: "bolsa", ref: f.worker_ref })}>Bolsa</button><button className="btn btn-s" onClick={() => setEdit({ tipo: "reparto", ref: f.worker_ref })}>Reparto anual</button></> : <><button className="btn btn-s" onClick={() => setEdit({ tipo: "bolsa", ref: f.worker_ref })}>Bolsa</button><button className="btn btn-s" onClick={() => setEdit({ tipo: "reparto", ref: f.worker_ref })}>Reparto anual</button></>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {edit?.tipo === "contrato" && editada ? <FormContrato fila={editada} nombre={nombre(editada)} onCerrar={() => setEdit(null)} onHecho={async (t) => { setAviso(t); setEdit(null); await cargar(); }} /> : null}
      {edit?.tipo === "reparto" && editada ? <DialogoReparto fila={editada} nombre={nombre(editada)} onCerrar={() => setEdit(null)} /> : null}
      {edit?.tipo === "bolsa" && editada ? <DialogoBolsa fila={editada} nombre={nombre(editada)} puede={puede} onCerrar={() => setEdit(null)} onHecho={async (t) => { setAviso(t); setEdit(null); await cargar(); }} /> : null}
    </>
  );
}

function FormContrato({ fila, nombre, onCerrar, onHecho }: { fila: ContadorSede; nombre: string; onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const c = fila.contrato;
  const [semana, setSemana] = useState(String(c?.horas_semana ?? 40));
  const [anuales, setAnuales] = useState(c?.horas_anuales ? String(c.horas_anuales) : "");
  const [anualizado, setAnualizado] = useState(c?.anualizado ?? false);
  const [dias, setDias] = useState<number[]>(c?.dias_laborables ?? [0, 1, 2, 3, 4]);
  const [desde, setDesde] = useState(fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      await llamar<string>(cliente, "fijar_contrato", {
        p_worker_ref: fila.worker_ref, p_horas_semana: Number(semana), p_horas_anuales: anuales ? Number(anuales) : null, p_anualizado: anualizado,
        p_dias_laborables: dias, p_desde: desde, p_fecha_alta: null, p_motivo: motivo || null,
      });
      await onHecho(`Contrato de ${nombre} guardado desde el ${diaMes(desde)}.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Contrato de horas · ${nombre}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <p className="suave">Cada cambio queda con su fecha de efecto: las semanas anteriores no se recalculan.</p>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="co-s">Horas a la semana</label><input id="co-s" type="number" min={0} max={80} step="0.25" required value={semana} onChange={(e) => setSemana(e.target.value)} /></div>
          <div className="campo"><label htmlFor="co-a">Horas al año (opcional)</label><input id="co-a" type="number" min={0} max={4000} step="1" value={anuales} onChange={(e) => setAnuales(e.target.value)} /></div>
        </div>
        <label className="fila"><input type="checkbox" checked={anualizado} onChange={(e) => setAnualizado(e.target.checked)} /> Jornada anualizada (las horas se reparten por el año, la semana puede salirse del objetivo)</label>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Días laborables</legend>
          <div className="fila-envuelta">
            {DIAS.map((d, i) => <label key={d} className={`${css.dia} ${dias.includes(i) ? css.diaMarcado : ""}`}><input type="checkbox" checked={dias.includes(i)} onChange={(e) => setDias((x) => (e.target.checked ? [...x, i].sort() : x.filter((y) => y !== i)))} /> {d}</label>)}
          </div>
        </fieldset>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="co-d">Vigente desde</label><input id="co-d" type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="campo"><label htmlFor="co-m">Motivo</label><input id="co-m" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar contrato</button></div>
      </form>
    </Dialogo>
  );
}

const TIPO_APUNTE: Record<string, string> = { exceso: "Exceso de la semana", defecto: "Defecto de la semana", compensacion_tiempo: "Compensado con descanso", compensacion_nomina: "Pagado en nómina", ajuste: "Ajuste manual" };

function DialogoBolsa({ fila, nombre, puede, onCerrar, onHecho }: { fila: ContadorSede; nombre: string; puede: boolean; onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [apuntes, setApuntes] = useState<ApunteBolsa[] | null>(null);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [tipo, setTipo] = useState<"tiempo" | "nomina" | "ajuste">("tiempo");
  const [min, setMin] = useState("60");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([
        leer<ApunteBolsa>(cliente.from("bolsa_apuntes").select("*").eq("worker_ref", fila.worker_ref).order("seq", { ascending: false }).limit(30)),
        leer<Contrato>(cliente.from("contratos").select("*").eq("worker_ref", fila.worker_ref).order("vigente_desde", { ascending: false })),
      ]);
      setApuntes(a); setContratos(c);
    } catch (e) { setError((e as Error).message); setApuntes([]); }
  }, [cliente, fila.worker_ref]);
  useCargaDiferida(cargar);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      const m = Math.round(Number(min));
      if (tipo === "ajuste") await llamar(cliente, "ajustar_bolsa", { p_worker_ref: fila.worker_ref, p_minutos: m, p_motivo: motivo });
      else await llamar(cliente, "compensar_bolsa", { p_worker_ref: fila.worker_ref, p_tipo: tipo, p_minutos: m, p_motivo: motivo || null });
      await onHecho(`Bolsa de ${nombre} actualizada.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Bolsa de horas · ${nombre}`} onCerrar={onCerrar} ancho>
      <p>Saldo actual: <strong data-testid="saldo-bolsa">{conSigno(fila.bolsa_min)}</strong></p>
      {puede ? (
        <form className="pila" onSubmit={enviar}>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="bo-t">Movimiento</label>
              <select id="bo-t" value={tipo} onChange={(e) => { setTipo(e.target.value as typeof tipo); }}>
                <option value="tiempo">Compensar con descanso</option><option value="nomina">Pagar en nómina</option><option value="ajuste">Ajuste manual (con motivo)</option>
              </select></div>
            <div className="campo"><label htmlFor="bo-m">Minutos{tipo === "ajuste" ? " (negativo resta)" : ""}</label><input id="bo-m" type="number" step="1" required value={min} onChange={(e) => setMin(e.target.value)} /></div>
          </div>
          <div className="campo"><label htmlFor="bo-r">Motivo{tipo === "ajuste" ? "" : " (opcional)"}</label><input id="bo-r" required={tipo === "ajuste"} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
          {error ? <Aviso tipo="error">{error}</Aviso> : null}
          <div><button type="submit" className="btn btn-primario">Registrar movimiento</button></div>
        </form>
      ) : null}
      <h3>Movimientos</h3>
      {apuntes === null ? <p className="suave">Cargando…</p> : apuntes.length === 0 ? <div className="vacio">Sin movimientos.</div> : (
        <table className="tabla" data-testid="tabla-bolsa">
          <thead><tr><th>Fecha</th><th>Tipo</th><th>Minutos</th><th>Motivo</th></tr></thead>
          <tbody>{apuntes.map((a) => <tr key={a.seq}><td>{diaMes(a.registrado_en.slice(0, 10))}</td><td>{TIPO_APUNTE[a.tipo] ?? a.tipo}</td><td className={css.puntos}>{a.minutos > 0 ? "+" : ""}{a.minutos}</td><td className="pequeno">{a.motivo ?? a.referencia ?? ""}</td></tr>)}</tbody>
        </table>
      )}
      <h3>Historial del contrato</h3>
      {contratos.length === 0 ? <div className="vacio">Sin contrato registrado.</div> : (
        <ul className={css.lista}>{contratos.map((c) => <li key={c.id} className={css.item}><strong>{c.horas_semana} h/sem</strong><span className="suave">desde el {diaMes(c.vigente_desde)}{c.anualizado ? " · anualizado" : ""}{c.motivo ? ` · ${c.motivo}` : ""}</span></li>)}</ul>
      )}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}

/** Reparto semana a semana del objetivo anual: lo que tocaba, lo planificado y lo fichado. Las semanas futuras reparten lo que falta. */
function DialogoReparto({ fila, nombre, onCerrar }: { fila: ContadorSede; nombre: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [r, setR] = useState<RepartoAnual | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try { setR(await llamar<RepartoAnual>(cliente, "reparto_anual", { p_worker_ref: fila.worker_ref })); } catch (e) { setError((e as Error).message); }
  }, [cliente, fila.worker_ref]);
  useCargaDiferida(cargar);
  return (
    <Dialogo titulo={`Reparto anual de ${nombre}`} onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!r && !error ? <p role="status" className="suave">Cargando…</p> : null}
      {r ? (
        <>
          <p className="suave">Objetivo del año: {horas(r.objetivo_anual_min)}. Las semanas pasadas se miden con lo trabajado y las futuras reparten lo que falta por planificar entre las semanas que quedan, según el contrato.</p>
          <div style={{ maxHeight: "50vh", overflow: "auto" }}>
            <table className="tabla" data-testid="tabla-reparto">
              <thead><tr><th>Semana</th><th>Objetivo</th><th>Planificado</th><th>Fichado</th><th>Ausencia</th></tr></thead>
              <tbody>
                {r.semanas.map((s) => (
                  <tr key={s.lunes} style={s.tipo === "actual" ? { background: "var(--acento-suave)" } : undefined}>
                    <td>{rangoSemana(s.lunes)}{s.tipo === "actual" ? <> <span className="insignia">esta semana</span></> : null}</td>
                    <td>{horas(s.objetivo_min)}</td><td>{horas(s.planificado_min)}</td><td>{s.tipo === "futura" ? "—" : horas(s.fichado_min)}</td><td>{s.ausencia_min ? horas(s.ausencia_min) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      <div className="modal-pie"><div className="espacio" /><button type="button" className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}
