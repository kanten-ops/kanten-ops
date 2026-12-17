import Link from "next/link";
import { IcoNota } from "../Iconos";
import { TEXTO_CRUCE } from "@/lib/textos-app";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal, minutosEntre } from "@/lib/tiempo";
import type { MiTurno } from "@/lib/tipos";

export default function TarjetaTurno({ turno, tz, conDia = false }: { turno: MiTurno; tz: string; conDia?: boolean }) {
  const dia = fechaLocal(turno.inicio, tz);
  const cruce = TEXTO_CRUCE[turno.cruce];
  const neto = minutosEntre(turno.inicio, turno.fin) - turno.descanso_min;
  return (
    <article className="tarjeta turno-tarjeta" data-testid="tarjeta-turno" aria-label={`Turno ${horaLocal(turno.inicio, tz)} a ${horaLocal(turno.fin, tz)}`}>
      <span className="franja" style={{ background: turno.color ?? "var(--tinta-3)" }} aria-hidden="true" />
      <div className="pila-s" style={{ flex: 1 }}>
        <div className="fila-envuelta">
          {conDia ? <strong>{diaCorto(dia)} {diaMes(dia)}</strong> : null}
          <strong style={{ fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{horaLocal(turno.inicio, tz)} – {horaLocal(turno.fin, tz)}</strong>
          <div className="espacio" />
          <span className={`insignia ${cruce.tono}`} data-testid="cruce-turno">{cruce.texto}</span>
        </div>
        <p className="suave">{turno.puesto ?? "Sin puesto"} · {turno.sede} · {formatearDuracion(neto)} de trabajo{turno.descanso_min > 0 ? ` (${turno.descanso_min} min de descanso)` : ""}</p>
        {turno.nota ? <p className="pequeno"><IcoNota aria-label="Nota" /> {turno.nota}</p> : null}
        <Link className="pequeno" href={`/app/turno?ref=${turno.turno_ref}`} data-testid="ver-detalle-turno">
          Ver detalle{turno.proyecto ? ` · ${turno.proyecto}` : ""}{(turno.tareas_total ?? 0) > 0 ? ` · tareas ${turno.tareas_hechas ?? 0}/${turno.tareas_total}` : ""}
        </Link>
      </div>
    </article>
  );
}
