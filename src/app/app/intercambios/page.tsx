"use client";

import { useState } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { IcoAviso } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useApp } from "@/lib/app-trabajador";
import { useCargaDiferida } from "@/lib/efectos";
import { horaCorta } from "@/lib/formato-sinred";
import { diaCorto, diaMes, fechaLocal, horaLocal } from "@/lib/tiempo";
import type { TurnoJson } from "@/planificacion/tipos";
import { esAceptacion, esOferta, type Mutacion } from "@/sinred/mutaciones";

const ESTADO: Record<string, string> = { abierta: "Abierta", aceptada: "Esperando al responsable", aprobada: "Aprobada", rechazada: "Rechazada", no_valida: "Ya no es válida" };
const cuando = (t: Pick<TurnoJson, "inicio" | "fin" | "zona_horaria">) => `${diaCorto(fechaLocal(t.inicio, t.zona_horaria))} ${diaMes(fechaLocal(t.inicio, t.zona_horaria))} · ${horaLocal(t.inicio, t.zona_horaria)}–${horaLocal(t.fin, t.zona_horaria)}`;

/** Lo que dice la pantalla cuando una oferta o una aceptación se guardó, salió o fue rechazada. */
function textoDeMutacion(m: Mutacion, cerrada = "Aceptado. Falta la aprobación de un responsable."): { tipo: "ok" | "aviso" | "error"; texto: string } {
  if (m.estado === "rechazada") return { tipo: "error", texto: m.explicacion ?? "El servidor no aceptó tu solicitud." };
  if (m.estado === "enviada") return { tipo: "ok", texto: m.tipo === "ofrecer_turno" ? "Oferta enviada." : cerrada };
  return { tipo: "aviso", texto: "Sin conexión: se guarda en tu móvil y se enviará sola cuando vuelva la red." };
}

export default function Intercambios() {
  const { turnos, sede, ahora, intercambios: lista, intercambiosActualizadoEn, candidatos, cargarIntercambios, aceptarOferta, mutaciones, descartarMutacion, conRed, desdeCopia } = useApp();
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "ok" | "aviso"; texto: string } | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useCargaDiferida(cargarIntercambios);

  // Lo pendiente de enviar se superpone a lo que ya sabe el servidor.
  const enCurso = mutaciones.filter((m) => m.estado === "pendiente" || m.estado === "enviando");
  const ofertasPendientes = enCurso.filter(esOferta);
  const aceptadasPendientes = new Set(enCurso.filter(esAceptacion).map((m) => m.args.oferta));
  const rechazadas = mutaciones.filter((m) => m.estado === "rechazada" && (esOferta(m) || esAceptacion(m)));

  async function aceptar(id: string) {
    setOcupado(id); setError(""); setAviso(null);
    try {
      const m = await aceptarOferta({ oferta: id });
      const r = textoDeMutacion(m);
      if (r.tipo === "error") setError(r.texto); else setAviso({ tipo: r.tipo, texto: r.texto });
      await cargarIntercambios();
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }

  const mias = (lista ?? []).filter((o) => o.rol === "mia");
  const paraMi = (lista ?? []).filter((o) => o.rol === "para_mi");
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const futuros = (turnos ?? []).filter((t) => new Date(t.inicio).getTime() > ahora + 3_600_000);

  return (
    <>
      <p><EnlaceApp href="/app/planificacion">‹ Mi planificación</EnlaceApp></p>
      <h1>Intercambios</h1>
      <p className="suave">Cede uno de tus turnos o cámbialo por el de un compañero. Siempre decide un responsable al final.</p>
      {(desdeCopia || !conRed) && intercambiosActualizadoEn ? <p className="suave pequeno" data-testid="copia-intercambios">Datos guardados en el móvil {horaCorta(intercambiosActualizadoEn)}{conRed ? "" : ". Sin conexión"}.</p> : null}
      {aviso ? <Aviso tipo={aviso.tipo} rol="status">{aviso.texto}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {rechazadas.map((m) => (
        <div key={m.id} className="alerta error" role="alert" data-testid="intercambio-rechazado">
          <IcoAviso />
          <div>
            <strong>{m.tipo === "ofrecer_turno" ? "No se envió tu oferta" : "No se envió tu respuesta"}</strong>
            <p>{m.explicacion}</p>
            <button className="btn btn-s" onClick={() => void descartarMutacion(m.id)}>Entendido</button>
          </div>
        </div>
      ))}
      <button className="btn btn-primario" style={{ minHeight: 52 }} disabled={futuros.length === 0} onClick={() => { setNuevo(true); setAviso(null); }}>Ofrecer un turno mío</button>
      {lista === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2>Para mí ({paraMi.length})</h2>
          {paraMi.length === 0 ? <div className="vacio">Nadie te ha ofrecido nada.</div> : (
            <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="intercambios-para-mi">
              {paraMi.map((o) => (
                <li key={o.id} className="tarjeta pila-s" style={{ padding: 12 }}>
                  <p><strong>{o.ofrece}</strong> {o.tipo === "cesion" ? "te cede" : "quiere cambiar"} el turno {cuando(o.turno)}{o.turno.puesto ? ` (${o.turno.puesto})` : ""}.</p>
                  {o.turno_contraparte ? <p className="suave">A cambio del tuyo: {cuando(o.turno_contraparte)}.</p> : null}
                  {aceptadasPendientes.has(o.id)
                    ? <span className="insignia info" data-testid="aceptacion-pendiente">Pendiente de envío</span>
                    : <button className="btn btn-primario" style={{ minHeight: 48 }} disabled={ocupado === o.id} onClick={() => void aceptar(o.id)}>Aceptar</button>}
                </li>
              ))}
            </ul>
          )}
          <h2>Mis ofertas ({mias.length + ofertasPendientes.length})</h2>
          {mias.length + ofertasPendientes.length === 0 ? <div className="vacio">No has ofrecido ningún turno.</div> : (
            <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="intercambios-mios">
              {ofertasPendientes.map((m) => {
                const t = (turnos ?? []).find((x) => x.turno_ref === m.args.turno_ref);
                return (
                  <li key={m.id} className="tarjeta pila-s" style={{ padding: 12 }} data-testid="oferta-pendiente">
                    <div className="fila"><strong>{m.args.tipo === "cesion" ? "Cesión" : "Cambio"}{t ? ` · ${cuando({ inicio: t.inicio, fin: t.fin, zona_horaria: tz })}` : ""}</strong><div className="espacio" /><span className="insignia info">Pendiente de envío</span></div>
                    <p className="suave pequeno">Guardada en tu móvil: se enviará sola cuando haya conexión.</p>
                  </li>
                );
              })}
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
      {nuevo ? <FormOferta turnos={futuros.map((t) => ({ ref: t.turno_ref, texto: cuando({ inicio: t.inicio, fin: t.fin, zona_horaria: tz }) }))} candidatos={candidatos} onCerrar={() => setNuevo(false)} onHecho={async (m) => { setNuevo(false); const r = textoDeMutacion(m); if (r.tipo === "error") setError(r.texto); else setAviso({ tipo: r.tipo, texto: r.texto }); await cargarIntercambios(); }} /> : null}
    </>
  );
}

function FormOferta({ turnos, candidatos: cache, onCerrar, onHecho }: { turnos: { ref: string; texto: string }[]; candidatos: Record<string, TurnoJson[]>; onCerrar: () => void; onHecho: (m: Mutacion) => Promise<void> }) {
  const { ofrecerTurno, conRed } = useApp();
  const [ref, setRef] = useState(turnos[0]?.ref ?? "");
  const [tipo, setTipo] = useState<"cesion" | "intercambio">("cesion");
  const [cual, setCual] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Los turnos con los que cambiar se guardaron la última vez que hubo red: sirven también sin conexión.
  const candidatos = tipo === "intercambio" ? (cache[ref] ?? null) : null;
  const elegido = cual && candidatos?.some((c) => c.turno_ref === cual) ? cual : candidatos?.[0]?.turno_ref ?? "";

  async function enviar() {
    setEnviando(true); setError("");
    try {
      const otro = tipo === "intercambio" ? candidatos?.find((c) => c.turno_ref === elegido) : null;
      if (tipo === "intercambio" && !otro?.worker_ref) throw new Error("Elige el turno con el que quieres cambiar.");
      const m = await ofrecerTurno({ turno_ref: ref, tipo, contraparte: otro?.worker_ref ?? null, turno_contraparte: otro?.turno_ref ?? null });
      await onHecho(m);
    } catch (x) { setError((x as Error).message); setEnviando(false); }
  }
  return (
    <Dialogo titulo="Ofrecer un turno" onCerrar={onCerrar}>
      <div className="pila">
        <div className="campo"><label htmlFor="of-t">Mi turno</label><select id="of-t" value={ref} onChange={(e) => { setRef(e.target.value); setCual(""); }}>{turnos.map((t) => <option key={t.ref} value={t.ref}>{t.texto}</option>)}</select></div>
        <div className="campo"><label htmlFor="of-k">Qué quiero</label>
          <select id="of-k" value={tipo} onChange={(e) => { setTipo(e.target.value as "cesion" | "intercambio"); setError(""); }}><option value="cesion">Cederlo (que lo coja un compañero)</option><option value="intercambio">Cambiarlo por el turno de un compañero</option></select></div>
        {tipo === "intercambio" ? (
          candidatos === null ? <Aviso tipo="info">{conRed ? "Buscando turnos…" : "Sin conexión: todavía no se guardaron en el móvil los turnos de compañeros para este turno. Puedes cederlo, o esperar a tener red."}</Aviso>
          : candidatos.length === 0 ? <Aviso tipo="info">No hay turnos de compañeros con los que cambiar.</Aviso> : (
            <div className="campo"><label htmlFor="of-c">Cambiar por</label>
              <select id="of-c" value={elegido} onChange={(e) => setCual(e.target.value)}>{candidatos.map((c) => <option key={c.turno_ref} value={c.turno_ref}>{c.persona ?? "Compañero"} · {cuando(c)}</option>)}</select></div>
          )
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={enviando || !ref || (tipo === "intercambio" && !elegido)} onClick={() => void enviar()}>{conRed ? "Enviar oferta" : "Guardar oferta"}</button></div>
      </div>
    </Dialogo>
  );
}
