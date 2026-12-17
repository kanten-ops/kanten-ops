"use client";

// Avisos de la jornada de la propia persona (las incidencias abiertas que el servidor calculó) con su comentario. El comentario no
// cierra la incidencia: la cierra quien gestiona, y el comentario le llega con ella.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useSesionLista } from "@/lib/sesion";
import { decidirIncidencia } from "@/pausas/api";
import { ROTULO_TIPO, TEXTO_TRABAJADOR, detalleIncidencia } from "@/pausas/textos";
import type { IncidenciaFila } from "@/pausas/tipos";
import { diaMes, horaLocal } from "@/lib/tiempo";

export default function AvisosPausas({ avisos, tz, conRed, alCambiar }: { avisos: IncidenciaFila[]; tz: string; conRed: boolean; alCambiar: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [abierta, setAbierta] = useState<IncidenciaFila | null>(null);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  if (avisos.length === 0) return null;
  const hora = (iso: string) => horaLocal(iso, tz);

  async function comentar() {
    if (!abierta) return;
    setGuardando(true);
    setError("");
    try {
      await decidirIncidencia(cliente, abierta.id, "comentada", texto);
      setAbierta(null);
      setTexto("");
      await alCambiar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="pila-s" aria-labelledby="h-avisos-jornada" data-testid="avisos-jornada">
      <h2 id="h-avisos-jornada">Avisos de tu jornada</h2>
      {avisos.map((a) => (
        <div key={a.id} className="alerta aviso" data-testid="aviso-incidencia">
          <div style={{ flex: 1 }}>
            <strong>{ROTULO_TIPO[a.tipo]}</strong> <span className="pequeno">· {diaMes(a.dia)}</span>
            <br />{TEXTO_TRABAJADOR[a.tipo]} <span className="pequeno">{detalleIncidencia(a.tipo, a.detalle, hora)}</span>
            {a.ultimo_origen === "trabajador" && a.ultimo_comentario ? <><br /><span className="pequeno">Tu comentario: «{a.ultimo_comentario}»</span></> : null}
            <div style={{ marginTop: 6 }}><button className="btn btn-s" onClick={() => { setAbierta(a); setTexto(""); setError(""); }} data-testid="comentar-incidencia">{a.ultimo_origen === "trabajador" ? "Añadir otro comentario" : "Comentar"}</button></div>
          </div>
        </div>
      ))}
      <p className="suave pequeno">Tu responsable puede resolverlas o justificarlas. Tu comentario le llega con el aviso.</p>
      {abierta ? (
        <Dialogo titulo="Comentar el aviso" onCerrar={() => setAbierta(null)}>
          <div className="pila">
            <p style={{ margin: 0 }}>{TEXTO_TRABAJADOR[abierta.tipo]}</p>
            {!conRed ? <Aviso tipo="info">Sin conexión. Para enviar el comentario necesitas red un momento.</Aviso> : null}
            <div className="campo"><label htmlFor="av-com">Qué ocurrió</label><textarea id="av-com" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} data-testid="texto-comentario" /></div>
            {error ? <Aviso tipo="error">{error}</Aviso> : null}
            <div className="modal-pie">
              <button className="btn" onClick={() => setAbierta(null)}>Cancelar</button>
              <button className="btn btn-primario" onClick={() => void comentar()} disabled={guardando || !conRed || texto.trim().length < 3} data-testid="enviar-comentario">Enviar comentario</button>
            </div>
          </div>
        </Dialogo>
      ) : null}
    </section>
  );
}
