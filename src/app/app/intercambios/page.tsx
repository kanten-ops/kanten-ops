"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useApp } from "@/lib/app-trabajador";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, horaLocal } from "@/lib/tiempo";
import type { Intercambio, TurnoJson } from "@/planificacion/tipos";

const ESTADO: Record<string, string> = { abierta: "Abierta", aceptada: "Esperando al responsable", aprobada: "Aprobada", rechazada: "Rechazada", no_valida: "Ya no es válida" };
const cuando = (t: Pick<TurnoJson, "inicio" | "fin" | "zona_horaria">) => `${diaCorto(fechaLocal(t.inicio, t.zona_horaria))} ${diaMes(fechaLocal(t.inicio, t.zona_horaria))} · ${horaLocal(t.inicio, t.zona_horaria)}–${horaLocal(t.fin, t.zona_horaria)}`;

export default function Intercambios() {
  const { cliente } = useSesionLista();
  const { turnos, sede, ahora } = useApp();
  const [lista, setLista] = useState<Intercambio[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try { setLista(await llamar<Intercambio[]>(cliente, "mis_intercambios", {})); setError(""); } catch (e) { setError((e as Error).message); setLista([]); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function aceptar(id: string) {
    setOcupado(id); setError(""); setAviso("");
    try {
      const r = await llamar<{ estado: string; motivo?: string }>(cliente, "aceptar_oferta", { p_oferta: id });
      if (r.estado === "rechazado") setError(r.motivo === "descanso_insuficiente" ? "No puedes aceptarlo: se cruzaría con tus turnos o no respetaría tu descanso entre jornadas. Si quieres ese turno, propón un cambio por el tuyo del mismo día." : r.motivo === "oferta_cerrada" ? "Esa oferta ya no está abierta." : `No se pudo aceptar (${r.motivo ?? "sin motivo"}).`);
      else setAviso("Aceptado. Falta la aprobación de un responsable.");
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }

  const mias = (lista ?? []).filter((o) => o.rol === "mia");
  const paraMi = (lista ?? []).filter((o) => o.rol === "para_mi");
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const futuros = (turnos ?? []).filter((t) => new Date(t.inicio).getTime() > ahora + 3_600_000);

  return (
    <>
      <p><Link href="/app/planificacion">‹ Mi planificación</Link></p>
      <h1>Intercambios</h1>
      <p className="suave">Cede uno de tus turnos o cámbialo por el de un compañero. Siempre decide un responsable al final.</p>
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-primario" style={{ minHeight: 52 }} disabled={futuros.length === 0} onClick={() => { setNuevo(true); setAviso(""); }}>Ofrecer un turno mío</button>
      {lista === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2>Para mí ({paraMi.length})</h2>
          {paraMi.length === 0 ? <div className="vacio">Nadie te ha ofrecido nada.</div> : (
            <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="intercambios-para-mi">
              {paraMi.map((o) => (
                <li key={o.id} className="tarjeta pila-s" style={{ padding: 12 }}>
                  <p><strong>{o.ofrece}</strong> {o.tipo === "cesion" ? "te cede" : "quiere cambiar"} el turno {cuando(o.turno)}{o.turno.puesto ? ` (${o.turno.puesto})` : ""}.</p>
                  {o.turno_contraparte ? <p className="suave">A cambio del tuyo: {cuando(o.turno_contraparte)}.</p> : null}
                  <button className="btn btn-primario" style={{ minHeight: 48 }} disabled={ocupado === o.id} onClick={() => void aceptar(o.id)}>Aceptar</button>
                </li>
              ))}
            </ul>
          )}
          <h2>Mis ofertas ({mias.length})</h2>
          {mias.length === 0 ? <div className="vacio">No has ofrecido ningún turno.</div> : (
            <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="intercambios-mios">
              {mias.map((o) => (
                <li key={o.id} className="tarjeta pila-s" style={{ padding: 12 }}>
                  <div className="fila"><strong>{o.tipo === "cesion" ? "Cesión" : "Cambio"} · {cuando(o.turno)}</strong><div className="espacio" /><span className={`insignia${o.estado === "aprobada" ? "" : o.estado === "rechazada" || o.estado === "no_valida" ? " neutra" : " info"}`}>{ESTADO[o.estado]}</span></div>
                  <p className="suave pequeno">{o.contraparte ? `Para ${o.contraparte}` : "Para cualquiera de la sede"}{o.acepta ? ` · lo acepta ${o.acepta}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {nuevo ? <FormOferta turnos={futuros.map((t) => ({ ref: t.turno_ref, texto: cuando({ inicio: t.inicio, fin: t.fin, zona_horaria: tz }) }))} onCerrar={() => setNuevo(false)} onHecho={async () => { setNuevo(false); setAviso("Oferta enviada."); await cargar(); }} /> : null}
    </>
  );
}

function FormOferta({ turnos, onCerrar, onHecho }: { turnos: { ref: string; texto: string }[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [ref, setRef] = useState(turnos[0]?.ref ?? "");
  const [tipo, setTipo] = useState<"cesion" | "intercambio">("cesion");
  const [candidatos, setCandidatos] = useState<TurnoJson[] | null>(null);
  const [cual, setCual] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function elegirTipo(t: "cesion" | "intercambio") {
    setTipo(t); setError("");
    if (t === "intercambio" && !candidatos) {
      try { const c = await llamar<TurnoJson[]>(cliente, "turnos_para_intercambio", { p_turno_ref: ref }); setCandidatos(c); setCual(c[0]?.turno_ref ?? ""); } catch (e) { setError((e as Error).message); }
    }
  }
  async function enviar() {
    setEnviando(true); setError("");
    try {
      const otro = tipo === "intercambio" ? candidatos?.find((c) => c.turno_ref === cual) : null;
      if (tipo === "intercambio" && !otro?.worker_ref) throw new Error("Elige el turno con el que quieres cambiar.");
      const r = await llamar<{ estado?: string; motivo?: string; id?: string }>(cliente, "ofrecer_turno", { p_turno_ref: ref, p_tipo: tipo, p_contraparte: otro?.worker_ref ?? null, p_turno_contraparte: otro?.turno_ref ?? null });
      if (r.estado === "rechazado") throw new Error(r.motivo === "periodo_cerrado" ? "Ese periodo ya está cerrado." : `No se pudo ofrecer (${r.motivo ?? "sin motivo"}).`);
      await onHecho();
    } catch (x) { setError((x as Error).message); setEnviando(false); }
  }
  return (
    <Dialogo titulo="Ofrecer un turno" onCerrar={onCerrar}>
      <div className="pila">
        <div className="campo"><label htmlFor="of-t">Mi turno</label><select id="of-t" value={ref} onChange={(e) => { setRef(e.target.value); setCandidatos(null); setTipo("cesion"); }}>{turnos.map((t) => <option key={t.ref} value={t.ref}>{t.texto}</option>)}</select></div>
        <div className="campo"><label htmlFor="of-k">Qué quiero</label>
          <select id="of-k" value={tipo} onChange={(e) => void elegirTipo(e.target.value as "cesion" | "intercambio")}><option value="cesion">Cederlo (que lo coja un compañero)</option><option value="intercambio">Cambiarlo por el turno de un compañero</option></select></div>
        {tipo === "intercambio" ? (
          candidatos === null ? <p className="suave">Buscando turnos…</p> : candidatos.length === 0 ? <Aviso tipo="info">No hay turnos de compañeros con los que cambiar.</Aviso> : (
            <div className="campo"><label htmlFor="of-c">Cambiar por</label>
              <select id="of-c" value={cual} onChange={(e) => setCual(e.target.value)}>{candidatos.map((c) => <option key={c.turno_ref} value={c.turno_ref}>{c.persona ?? "Compañero"} · {cuando(c)}</option>)}</select></div>
          )
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={enviando || !ref || (tipo === "intercambio" && !cual)} onClick={() => void enviar()}>Enviar oferta</button></div>
      </div>
    </Dialogo>
  );
}
