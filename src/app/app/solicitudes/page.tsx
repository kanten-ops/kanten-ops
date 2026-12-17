"use client";

import { useState, type FormEvent } from "react";
import { IcoAviso } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useApp } from "@/lib/app-trabajador";
import { horaCorta } from "@/lib/formato-sinred";
import { diasEntre, diaMes, fechaLocal } from "@/lib/tiempo";
import { CATEGORIA_AUSENCIA, ESTADO_AUSENCIA } from "@/lib/textos-planificacion";
import { esAusencia, type Mutacion } from "@/sinred/mutaciones";

const TIPOS = [
  { valor: "vacaciones", texto: "Vacaciones", clase: "solicitada" },
  { valor: "asuntos_propios", texto: "Asuntos propios", clase: "solicitada" },
  { valor: "permiso_retribuido", texto: "Permiso retribuido", clase: "solicitada" },
  { valor: "no_disponible", texto: "No disponible (aviso, sin descontar saldo)", clase: "indisponibilidad" },
] as const;

export default function SolicitudesApp() {
  const { ficha, sede, ausencias, mutaciones, descartarMutacion, desdeCopia, actualizadoEn, conRed } = useApp();
  const [pestana, setPestana] = useState<"espera" | "tratadas">("espera");
  const [nueva, setNueva] = useState(false);
  const [resultado, setResultado] = useState<{ tipo: "ok" | "aviso" | "error"; texto: string } | null>(null);

  // Lo guardado en el teléfono se superpone a lo que ya sabe el servidor: las pendientes y las
  // rechazadas con su explicación. Las enviadas ya salen en la lista del servidor.
  const pendientes = mutaciones.filter(esAusencia).filter((m) => m.estado === "pendiente" || m.estado === "enviando");
  const rechazadas = mutaciones.filter(esAusencia).filter((m) => m.estado === "rechazada");
  const filas = ausencias;
  const enEspera = (filas ?? []).filter((a) => a.clase === "solicitada" && a.estado === null);
  const tratadas = (filas ?? []).filter((a) => !(a.clase === "solicitada" && a.estado === null));
  const lista = pestana === "espera" ? enEspera : tratadas;
  const nEspera = enEspera.length + pendientes.length;

  return (
    <>
      <h1>Solicitudes</h1>
      {desdeCopia && actualizadoEn ? <p className="suave pequeno" data-testid="copia-solicitudes">Datos guardados en el móvil {horaCorta(actualizadoEn)}{conRed ? "" : ". Sin conexión"}.</p> : null}
      <div role="tablist" aria-label="Estado" className="fila">
        <button role="tab" aria-selected={pestana === "espera"} className={`btn${pestana === "espera" ? " btn-primario" : ""}`} onClick={() => setPestana("espera")}>En espera ({nEspera})</button>
        <button role="tab" aria-selected={pestana === "tratadas"} className={`btn${pestana === "tratadas" ? " btn-primario" : ""}`} onClick={() => setPestana("tratadas")}>Tratadas ({tratadas.length})</button>
      </div>
      {resultado && !(resultado.tipo === "aviso" && conRed && pendientes.length === 0) ? <Aviso tipo={resultado.tipo} rol="status">{resultado.texto}</Aviso> : null}
      {rechazadas.map((m) => (
        <div key={m.id} className="alerta error" role="alert" data-testid="solicitud-rechazada">
          <IcoAviso />
          <div>
            <strong>No se envió tu solicitud de {CATEGORIA_AUSENCIA[m.args.categoria] ?? m.args.categoria} ({diaMes(m.args.desde)} – {diaMes(m.args.hasta)})</strong>
            <p>{m.explicacion}</p>
            <button className="btn btn-s" onClick={() => void descartarMutacion(m.id)}>Entendido</button>
          </div>
        </div>
      ))}
      {filas === null && pendientes.length === 0 ? <p role="status" className="suave">Cargando…</p> : (pestana === "tratadas" ? lista.length === 0 : lista.length === 0 && pendientes.length === 0) ? <div className="vacio">{pestana === "espera" ? "No tienes solicitudes en espera." : "Todavía no hay solicitudes tratadas."}</div> : (
        <ul className="lista-recibos" data-testid="lista-solicitudes">
          {pestana === "espera" ? pendientes.map((m) => (
            <li key={m.id} className="tarjeta" style={{ padding: 12 }} data-testid="solicitud-pendiente">
              <div className="fila-envuelta">
                <strong>{CATEGORIA_AUSENCIA[m.args.categoria] ?? m.args.categoria}</strong>
                <div className="espacio" />
                <span className="insignia aviso">Pendiente de envío</span>
              </div>
              <p className="suave">{diaMes(m.args.desde)} – {diaMes(m.args.hasta)} · guardada en el móvil, se envía al volver la conexión</p>
            </li>
          )) : null}
          {lista.map((a) => (
            <li key={a.id} className="tarjeta" style={{ padding: 12 }}>
              <div className="fila-envuelta">
                <strong>{CATEGORIA_AUSENCIA[a.categoria] ?? a.categoria}</strong>
                <div className="espacio" />
                <span className={`insignia${a.estado === "rechazada" || a.estado === "cancelada" ? " neutra" : a.estado === null ? " info" : ""}`}>{a.estado ? ESTADO_AUSENCIA[a.estado] : "En espera"}</span>
              </div>
              <p className="suave">{diaMes(a.desde)} – {diaMes(a.hasta)}{a.clase === "solicitada" ? ` · ${a.dias} días` : ""}</p>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-primario" style={{ minHeight: 52 }} onClick={() => { setNueva(true); setResultado(null); }}>Nueva solicitud</button>
      {nueva && ficha ? (
        <FormularioSolicitud workerRef={ficha.worker_ref} hoy={fechaLocal(new Date().toISOString(), sede?.zona_horaria ?? "Europe/Madrid")} onCerrar={() => setNueva(false)}
          onEnviada={(r) => { setNueva(false); setResultado(r); }} />
      ) : null}
    </>
  );
}

function textoDeResultado(m: Mutacion, esAviso: boolean): { tipo: "ok" | "aviso" | "error"; texto: string } {
  if (m.estado === "rechazada") return { tipo: "error", texto: m.explicacion ?? "El servidor no aceptó la solicitud." };
  if (m.estado === "enviada") {
    const r = m.resultado as { avisos?: unknown[]; saldo?: number | null } | null;
    const choques = r?.avisos?.length ?? 0;
    return { tipo: "ok", texto: `${esAviso ? "Aviso registrado" : "Solicitud enviada"}.${choques > 0 ? ` Ojo: choca con ${choques} turno(s) ya planificados.` : ""}${r?.saldo !== undefined && r.saldo !== null ? ` Saldo actual: ${r.saldo} días.` : ""}` };
  }
  return { tipo: "aviso", texto: "Sin conexión: la solicitud queda guardada en tu móvil y se enviará sola cuando vuelva la red. La verás en «En espera» con la marca «Pendiente de envío»." };
}

function FormularioSolicitud({ workerRef, hoy, onCerrar, onEnviada }: { workerRef: string; hoy: string; onCerrar: () => void; onEnviada: (r: { tipo: "ok" | "aviso" | "error"; texto: string }) => void }) {
  const { solicitarAusencia } = useApp();
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]["valor"]>("vacaciones");
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [dias, setDias] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const rango = desde && hasta ? diasEntre(desde, hasta) + 1 : 0;
  const t = TIPOS.find((x) => x.valor === tipo)!;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (rango < 1) return setError("La fecha final no puede ser anterior a la inicial.");
    setEnviando(true);
    setError("");
    try {
      const m = await solicitarAusencia({
        worker_ref: workerRef, clase: t.clase, categoria: tipo, desde, hasta, dias: dias === "" || t.clase === "indisponibilidad" ? null : Number(dias),
      });
      onEnviada(textoDeResultado(m, t.clase !== "solicitada"));
    } catch (x) {
      setError((x as Error).message);
      setEnviando(false);
    }
  }

  return (
    <Dialogo titulo="Nueva solicitud" onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <div className="campo">
          <label htmlFor="s-tipo">Tipo</label>
          <select id="s-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>{TIPOS.map((x) => <option key={x.valor} value={x.valor}>{x.texto}</option>)}</select>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="s-desde">Desde</label><input id="s-desde" type="date" required value={desde} onChange={(e) => { setDesde(e.target.value); if (e.target.value > hasta) setHasta(e.target.value); }} /></div>
          <div className="campo"><label htmlFor="s-hasta">Hasta</label><input id="s-hasta" type="date" required value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></div>
        </div>
        {t.clase === "solicitada" ? (
          <div className="campo">
            <label htmlFor="s-dias">Días a descontar (opcional)</label>
            <input id="s-dias" type="number" step="0.5" min="0.5" max={rango || undefined} placeholder={String(rango)} value={dias} onChange={(e) => setDias(e.target.value)} />
            <span className="ayuda">Por defecto, todos los días del rango. Para medio día, pon 0,5.</span>
          </div>
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar} disabled={enviando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>
        </div>
      </form>
    </Dialogo>
  );
}
