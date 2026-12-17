"use client";

// Pausa y reanudación en la app del trabajador: estado claro («en pausa»), motivo, cuánto lleva y el máximo, y los botones que toca
// según el estado. Funciona sin red: el estado sale de los recibos guardados en el móvil (src/pausas/estado.ts).
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { botonesPausa, motivosPermitidos, progresoPausa, reglaDe, type EstadoJornada } from "@/pausas/estado";
import { AYUDA_MOTIVO, ROTULO_MOTIVO } from "@/pausas/textos";
import type { ConfigApp, MotivoPausa } from "@/pausas/tipos";
import { horaLocal } from "@/lib/tiempo";

export interface AccionPausa { tipo: "pausa_inicio" | "pausa_fin"; motivo?: MotivoPausa }

interface Props {
  estado: EstadoJornada;
  config: ConfigApp;
  ahora: number;
  tz: string;
  /** No se puede tocar nada: se está guardando o la sede exige estar dentro de su zona. */
  ocupado: boolean;
  onAccion: (a: AccionPausa) => void;
}

export default function ControlPausa({ estado, config, ahora, tz, ocupado, onAccion }: Props) {
  const botones = botonesPausa(estado, config);
  const permitidos = motivosPermitidos(config);
  const [eligiendo, setEligiendo] = useState(false);
  const [motivo, setMotivo] = useState<MotivoPausa | null>(null);
  const regla = reglaDe(config, estado.pausaMotivo);
  const prog = estado.enPausa ? progresoPausa(estado.pausaDesde, ahora, regla?.max_min ?? null) : null;
  const elegido = motivo && permitidos.includes(motivo) ? motivo : (permitidos[0] ?? null);

  function pausar() {
    if (botones.motivo === "directo" && permitidos[0]) onAccion({ tipo: "pausa_inicio", motivo: permitidos[0] });
    else setEligiendo(true);
  }

  return (
    <section className="tarjeta pila" aria-labelledby="h-pausa" data-testid="control-pausa">
      <h2 id="h-pausa">Pausa</h2>
      {estado.enPausa ? (
        <div className="alerta aviso" role="status" data-testid="estado-pausa">
          <div>
            <strong>En pausa{estado.pausaDesde ? ` desde las ${horaLocal(new Date(estado.pausaDesde).toISOString(), tz)}` : ""}</strong>
            {estado.pausaMotivo ? <> · {ROTULO_MOTIVO[estado.pausaMotivo]}{regla ? (regla.pagada ? " · pagada" : " · no pagada") : ""}</> : null}
            <br />
            <span className="pequeno" data-testid="progreso-pausa">{prog?.texto}{prog?.excedida ? " · te has pasado del máximo: reanuda cuando puedas" : ""}</span>
          </div>
        </div>
      ) : estado.dentro ? (
        <p className="suave" data-testid="estado-sin-pausa">Estás trabajando. {estado.nPausas > 0 ? `Llevas ${estado.nPausas} ${estado.nPausas === 1 ? "pausa" : "pausas"} en esta jornada.` : ""}</p>
      ) : (
        <p className="suave" data-testid="estado-fuera">{botones.porQue}</p>
      )}

      {botones.reanudar ? (
        <button className="boton-fichar" onClick={() => onAccion({ tipo: "pausa_fin" })} disabled={ocupado} data-testid="boton-reanudar" style={{ minHeight: 88 }}>
          Reanudar el trabajo
          <small>{ocupado ? "Guardando…" : "Un toque. Se guarda en el móvil."}</small>
        </button>
      ) : null}

      {botones.pausar && !eligiendo ? (
        <button className="btn" onClick={pausar} disabled={ocupado} data-testid="boton-pausar" style={{ minHeight: 56, fontSize: 17, fontWeight: 700 }}>
          Pausar
        </button>
      ) : null}
      {estado.dentro && !estado.enPausa && !botones.pausar && botones.porQue ? <p className="suave pequeno" data-testid="motivo-sin-pausar">{botones.porQue}</p> : null}

      {eligiendo ? (
        <div className="pila-s" data-testid="elegir-motivo">
          <div role="radiogroup" aria-label="Motivo de la pausa" className="pila-s">
            {permitidos.map((m) => {
              const r = config.motivos[m];
              return (
                <label key={m} className="fila" style={{ padding: "10px 12px", border: `1.5px solid ${elegido === m ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: elegido === m ? "var(--acento-suave)" : "#fff", minHeight: 52 }}>
                  <input type="radio" name="motivo-pausa" checked={elegido === m} onChange={() => setMotivo(m)} data-testid={`motivo-${m}`} />
                  <span><strong>{ROTULO_MOTIVO[m]}</strong> <span className="pequeno suave">hasta {r.max_min} min · {r.pagada ? "pagada" : "no pagada"}</span><br /><span className="pequeno suave">{AYUDA_MOTIVO[m]}</span></span>
                </label>
              );
            })}
          </div>
          <div className="fila-envuelta">
            <button className="btn btn-primario" onClick={() => { if (elegido) { setEligiendo(false); onAccion({ tipo: "pausa_inicio", motivo: elegido }); } }} disabled={ocupado || !elegido} data-testid="confirmar-pausa" style={{ minHeight: 48 }}>Empezar la pausa</button>
            <button className="btn" onClick={() => setEligiendo(false)} style={{ minHeight: 48 }}>Cancelar</button>
          </div>
        </div>
      ) : null}

      {estado.dentro && config.descanso_minimo_min > 0 ? (
        <p className="suave pequeno">Descanso mínimo de tu jornada: {config.descanso_minimo_min} min si pasa de {config.descanso_desde_jornada_h} h. Si no llegas, tu responsable lo verá como una incidencia.</p>
      ) : null}
      {config.avisos_convenio.length > 0 ? (
        <details className="pequeno" data-testid="avisos-convenio">
          <summary>Avisos orientativos de convenio</summary>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {config.avisos_convenio.map((a) => <li key={a.codigo}>{a.texto}</li>)}
          </ul>
        </details>
      ) : null}
      {config.convenio_nota ? <Aviso tipo="info">{config.convenio_nota}</Aviso> : null}
    </section>
  );
}
