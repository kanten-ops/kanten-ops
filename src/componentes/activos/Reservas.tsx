"use client";

// Reservas de activos: reservar un periodo, cancelar y entregar lo reservado (que es una salida normal, con sus
// firmas, ligada a la reserva). La base comprueba que las unidades quepan en todo el periodo y no deja que un
// préstamo se coma lo reservado por otras personas.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { uuidV4 } from "@/cola/identificadores";
import { fechaHora } from "@/activos/formato";
import { ROTULO_RESERVA, type ActivoFila, type ReservaFila } from "@/activos/tipos";
import { Campo, Firmas, Pie, useEnvio, useFirmas, type Ejecutar, type TrabajadorOpcion } from "./Formularios";
import { estilos } from "./comun";

/** Valor de un input datetime-local (hora del navegador) para dentro de n horas, redondeado a la hora. */
function enHoras(n: number): string {
  const d = new Date(Date.now() + n * 3_600_000);
  d.setMinutes(0, 0, 0);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const aIso = (local: string) => new Date(local).toISOString();

export function FormReserva({ activo, activos, trabajadores, esOperario, ejecutar, onCerrar, onHecho }: {
  activo?: ActivoFila; activos?: ActivoFila[]; trabajadores: TrabajadorOpcion[]; esOperario: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const reservables = (activos ?? (activo ? [activo] : [])).filter((a) => ["bueno", "regular"].includes(a.estado) && !a.archivado_en);
  const [elegido, setElegido] = useState(activo?.id ?? reservables[0]?.id ?? "");
  const a = reservables.find((x) => x.id === elegido);
  const [cantidad, setCantidad] = useState("1");
  const [desde, setDesde] = useState(enHoras(24));
  const [hasta, setHasta] = useState(enHoras(48));
  const [quien, setQuien] = useState(esOperario ? "yo" : trabajadores[0]?.worker_ref ?? "externo");
  const [externo, setExterno] = useState("");
  const [destino, setDestino] = useState("");
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    if (!a) throw new Error("Elige un elemento reservable.");
    if (quien === "externo" && !externo.trim()) throw new Error("Indica quién reserva.");
    if (new Date(hasta) <= new Date(desde)) throw new Error("El fin de la reserva debe ser posterior al inicio.");
    await ejecutar("act_reservar", { p_id: uuidV4(), p_activo: a.id, p_cantidad: Number(cantidad), p_desde: aIso(desde), p_hasta: aIso(hasta),
      p_worker: quien === "yo" || quien === "externo" ? null : quien, p_nombre_externo: quien === "externo" ? externo : null, p_destino: destino || null, p_nota: nota || null },
      `Reserva de ${cantidad} × ${a.nombre}`, a.id);
  }, onHecho);
  return (
    <Dialogo titulo={activo ? `Reservar: ${activo.nombre}` : "Nueva reserva"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar} data-testid="form-reserva">
        {reservables.length === 0 ? <Aviso tipo="aviso">No hay elementos que se puedan reservar (deben estar en buen estado).</Aviso> : null}
        {!activo ? <Campo id="rs-act" titulo="Elemento"><select id="rs-act" value={elegido} onChange={(e) => setElegido(e.target.value)}>{reservables.map((x) => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}</select></Campo> : null}
        {a ? <p className="suave">{a.codigo} · En total {a.cantidad} {a.unidad}. La base comprueba que queden libres en todo el periodo.</p> : null}
        <div className="cuadricula-2">
          <Campo id="rs-cant" titulo="Cantidad"><input id="rs-cant" type="number" min={1} max={a?.cantidad} step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></Campo>
          <Campo id="rs-desde" titulo="Desde"><input id="rs-desde" type="datetime-local" required value={desde} onChange={(e) => setDesde(e.target.value)} /></Campo>
          <Campo id="rs-hasta" titulo="Hasta"><input id="rs-hasta" type="datetime-local" required value={hasta} onChange={(e) => setHasta(e.target.value)} /></Campo>
          {esOperario ? <Campo id="rs-quien" titulo="Quién reserva"><input id="rs-quien" value="Yo mismo" readOnly /></Campo> : (
            <Campo id="rs-quien" titulo="Quién reserva">
              <select id="rs-quien" value={quien} onChange={(e) => setQuien(e.target.value)}>
                {trabajadores.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}
                <option value="externo">Otra persona (indicar nombre)</option>
              </select>
            </Campo>
          )}
          {quien === "externo" ? <Campo id="rs-ext" titulo="Nombre de quien reserva"><input id="rs-ext" maxLength={120} value={externo} onChange={(e) => setExterno(e.target.value)} /></Campo> : null}
          <Campo id="rs-dest" titulo="Para qué obra o tarea"><input id="rs-dest" maxLength={160} value={destino} onChange={(e) => setDestino(e.target.value)} /></Campo>
        </div>
        <Campo id="rs-nota" titulo="Observaciones"><textarea id="rs-nota" rows={2} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Reservar" />
      </form>
    </Dialogo>
  );
}

export function FormCancelarReserva({ reserva, ejecutar, onCerrar, onHecho }: { reserva: ReservaFila; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void }) {
  const [motivo, setMotivo] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    await ejecutar("act_cancelar_reserva", { p_reserva: reserva.id, p_motivo: motivo || null }, `Cancelar la reserva de ${reserva.activo}`, reserva.activo_id);
  }, onHecho);
  return (
    <Dialogo titulo={`Cancelar la reserva de ${reserva.activo}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <p className="suave">{reserva.cantidad} × {reserva.codigo} · {fechaHora(reserva.desde)} a {fechaHora(reserva.hasta)}</p>
        <Campo id="cr-motivo" titulo="Motivo (opcional)"><input id="cr-motivo" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Cancelar la reserva" />
      </form>
    </Dialogo>
  );
}

export function FormEntregarReserva({ reserva, exigirFirmas, ejecutar, onCerrar, onHecho }: { reserva: ReservaFila; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void }) {
  const f = useFirmas();
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    const { fe, fr } = f.sacar(exigirFirmas);
    await ejecutar("act_entregar_reserva", { p_reserva: reserva.id, p_prestamo: uuidV4(), p_estado_salida: "bueno", p_nota: nota || null, p_firma_entrega: fe, p_firma_recibe: fr },
      `Entrega de la reserva de ${reserva.activo}`, reserva.activo_id);
  }, onHecho);
  return (
    <Dialogo titulo={`Entregar lo reservado: ${reserva.activo}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar} data-testid="form-entregar-reserva">
        <p className="suave">{reserva.cantidad} × {reserva.codigo} para {reserva.nombre ?? reserva.nombre_externo ?? "—"} · {fechaHora(reserva.desde)} a {fechaHora(reserva.hasta)}. Se registra como una salida, con la devolución prevista al terminar la reserva.</p>
        <Campo id="er-nota" titulo="Observaciones"><textarea id="er-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Firmas rotuloEntrega="Quien entrega (responsable)" rotuloRecibe="Quien se lo lleva" refEntrega={f.refs.entrega} refRecibe={f.refs.recibe} nombres={f.nombres} obligatorias={exigirFirmas} />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Entregar" />
      </form>
    </Dialogo>
  );
}

/** Lista de reservas con sus acciones. Sin `reservas` no pinta nada. */
export function ListaReservas({ reservas, puedeCancelar, puedeEntregar, alCancelar, alEntregar, vacio = "Sin reservas." }: {
  reservas: ReservaFila[]; puedeCancelar: (r: ReservaFila) => boolean; puedeEntregar: boolean; alCancelar: (r: ReservaFila) => void; alEntregar: (r: ReservaFila) => void; vacio?: string;
}) {
  if (reservas.length === 0) return <p className="suave">{vacio}</p>;
  return (
    <div className="pila-s" data-testid="lista-reservas">
      {reservas.map((r) => (
        <div key={r.id} className={estilos.item} data-alerta={r.estado_efectivo === "no_presentada" ? "1" : "0"} data-testid="reserva">
          <div style={{ flex: 1 }}>
            <strong>{r.cantidad} × {r.activo}</strong> <span className="insignia neutra" data-testid="estado-reserva">{ROTULO_RESERVA[r.estado_efectivo]}</span>
            <div className="suave">{r.nombre ?? r.nombre_externo ?? "—"} · {fechaHora(r.desde)} a {fechaHora(r.hasta)}{r.destino ? ` · ${r.destino}` : ""}{r.motivo_cancelacion ? ` · ${r.motivo_cancelacion}` : ""}</div>
          </div>
          {r.estado === "reservada" && puedeEntregar && r.estado_efectivo === "reservada" ? <button className="btn btn-primario btn-s" onClick={() => alEntregar(r)}>Entregar</button> : null}
          {r.estado === "reservada" && puedeCancelar(r) ? <button className="btn btn-s" onClick={() => alCancelar(r)}>Cancelar</button> : null}
        </div>
      ))}
    </div>
  );
}
