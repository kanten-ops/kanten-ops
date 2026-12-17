"use client";

import { useBandeja } from "./ProveedorBandeja";

/** Franja de la app: cuántas operaciones esperan red y, si la API rechazó alguna, por qué (con reintento). */
export default function AvisoBandeja() {
  const { pendientes, apartadas, enviando, reintentar, descartar, sincronizar, conRed } = useBandeja();
  if (pendientes === 0 && apartadas.length === 0) return null;
  return (
    <div className="pila-s" data-testid="aviso-bandeja" style={{ padding: "8px 16px 0" }}>
      {pendientes > 0 ? (
        <div className="alerta info" role="status">
          <div style={{ flex: 1 }}>{pendientes} {pendientes === 1 ? "operación guardada" : "operaciones guardadas"} en el móvil, {conRed ? (enviando ? "enviando…" : "pendientes de envío") : "se enviarán al volver la red"}.</div>
          {conRed && !enviando ? <button className="btn btn-s" onClick={() => void sincronizar()}>Enviar ahora</button> : null}
        </div>
      ) : null}
      {apartadas.map((a) => (
        <div key={a.id} className="alerta error" role="alert">
          <div style={{ flex: 1 }}><strong>{a.etiqueta}</strong>: el servidor la rechazó. {a.motivo}</div>
          <button className="btn btn-s" onClick={() => void reintentar(a.id)}>Reintentar</button>
          <button className="btn btn-s" onClick={() => void descartar(a.id)}>Descartar</button>
        </div>
      ))}
    </div>
  );
}
