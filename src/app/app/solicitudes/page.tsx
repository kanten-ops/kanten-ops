"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { leer, llamar } from "@/lib/api";
import { useApp } from "@/lib/app-trabajador";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diasEntre, diaMes, fechaLocal } from "@/lib/tiempo";
import { CATEGORIA_AUSENCIA, ESTADO_AUSENCIA } from "@/lib/textos-planificacion";
import type { Ausencia } from "@/lib/tipos";

const TIPOS = [
  { valor: "vacaciones", texto: "Vacaciones", clase: "solicitada" },
  { valor: "asuntos_propios", texto: "Asuntos propios", clase: "solicitada" },
  { valor: "permiso_retribuido", texto: "Permiso retribuido", clase: "solicitada" },
  { valor: "no_disponible", texto: "No disponible (aviso, sin descontar saldo)", clase: "indisponibilidad" },
] as const;

export default function SolicitudesApp() {
  const { cliente } = useSesionLista();
  const { ficha, sede } = useApp();
  const [filas, setFilas] = useState<Ausencia[] | null>(null);
  const [pestana, setPestana] = useState<"espera" | "tratadas">("espera");
  const [error, setError] = useState("");
  const [nueva, setNueva] = useState(false);
  const [resultado, setResultado] = useState("");

  const cargar = useCallback(async () => {
    if (!ficha) return;
    try {
      const todas = await leer<Ausencia>(cliente.from("ausencias").select("*").eq("worker_ref", ficha.worker_ref).order("creada_en", { ascending: false }));
      setFilas(todas);
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente, ficha]);
  useCargaDiferida(cargar);

  const enEspera = (filas ?? []).filter((a) => a.clase === "solicitada" && a.estado === null);
  const tratadas = (filas ?? []).filter((a) => !(a.clase === "solicitada" && a.estado === null));
  const lista = pestana === "espera" ? enEspera : tratadas;

  return (
    <>
      <h1>Solicitudes</h1>
      <div role="tablist" aria-label="Estado" className="fila">
        <button role="tab" aria-selected={pestana === "espera"} className={`btn${pestana === "espera" ? " btn-primario" : ""}`} onClick={() => setPestana("espera")}>En espera ({enEspera.length})</button>
        <button role="tab" aria-selected={pestana === "tratadas"} className={`btn${pestana === "tratadas" ? " btn-primario" : ""}`} onClick={() => setPestana("tratadas")}>Tratadas ({tratadas.length})</button>
      </div>
      {resultado ? <Aviso tipo="ok" rol="status">{resultado}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {filas === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">{pestana === "espera" ? "No tienes solicitudes en espera." : "Todavía no hay solicitudes tratadas."}</div> : (
        <ul className="lista-recibos" data-testid="lista-solicitudes">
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
      <button className="btn btn-primario" style={{ minHeight: 52 }} onClick={() => { setNueva(true); setResultado(""); }}>Nueva solicitud</button>
      {nueva && ficha ? (
        <FormularioSolicitud workerRef={ficha.worker_ref} hoy={fechaLocal(new Date().toISOString(), sede?.zona_horaria ?? "Europe/Madrid")} onCerrar={() => setNueva(false)}
          onEnviada={async (texto) => { setNueva(false); setResultado(texto); await cargar(); }} />
      ) : null}
    </>
  );
}

function FormularioSolicitud({ workerRef, hoy, onCerrar, onEnviada }: { workerRef: string; hoy: string; onCerrar: () => void; onEnviada: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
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
      const r = await llamar<{ estado: string; motivo?: string; avisos?: unknown[]; saldo?: number }>(cliente, "solicitar_ausencia", {
        p_worker_ref: workerRef, p_clase: t.clase, p_categoria: tipo, p_desde: desde, p_hasta: hasta, p_dias: dias === "" || t.clase === "indisponibilidad" ? null : Number(dias),
      });
      if (r.estado === "rechazado") {
        setError(r.motivo === "categoria_sin_saldo" ? "Ese tipo de ausencia no tiene saldo en tu empresa." : r.motivo === "fecha_pasada_requiere_administrador" ? "Con fechas pasadas solo registra el administrador." : `No se pudo enviar (${r.motivo ?? "sin motivo"}).`);
        setEnviando(false);
        return;
      }
      const choques = r.avisos?.length ?? 0;
      await onEnviada(`${t.clase === "solicitada" ? "Solicitud enviada" : "Aviso registrado"}.${choques > 0 ? ` Ojo: choca con ${choques} turno(s) ya planificados.` : ""}${r.saldo !== undefined && r.saldo !== null ? ` Saldo actual: ${r.saldo} días.` : ""}`);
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
