"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { IcoAviso, IcoMas, IcoNota } from "../Iconos";
import { CATEGORIA_AUSENCIA } from "@/lib/textos-planificacion";
import { horaLocal } from "@/lib/tiempo";
import { textoAlertas } from "@/planificacion/alertas";
import type { AlertaLegal } from "@/planificacion/tipos";
import type { AusenciaRejilla, Celda, Puesto } from "@/lib/tipos";
import css from "./planificacion.module.css";

export interface ExtraCelda { proyecto: string | null; tareas: number; alertas?: AlertaLegal[] }

interface TurnoProps {
  celda: Celda;
  extra?: ExtraCelda;
  tz: string;
  puesto: Puesto | undefined;
  nombrePersona: string;
  editable: boolean;
  onAbrir: (c: Celda) => void;
}

export function TurnoChip({ celda, extra, tz, puesto, nombrePersona, editable, onAbrir }: TurnoProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `turno:${celda.id}`, data: { celda }, disabled: !editable });
  const horario = `${horaLocal(celda.inicio, tz)}–${horaLocal(celda.fin, tz)}`;
  const estado = celda.estado === "nuevo" ? "nuevo, sin publicar" : celda.estado === "modificado" ? "cambiado, sin publicar" : "publicado";
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      className={`turno ${celda.estado}${isDragging ? " arrastrando" : ""}${extra?.alertas?.length ? ` ${css.turnoAlerta}` : ""}`}
      style={{ borderLeftColor: puesto?.color ?? "var(--tinta-3)" }}
      onClick={() => onAbrir(celda)}
      title={extra?.alertas?.length ? textoAlertas(extra.alertas) : undefined}
      aria-label={`Turno ${horario}, ${puesto?.nombre ?? "sin puesto"}, ${nombrePersona}, ${estado}${extra?.alertas?.length ? `, con ${extra.alertas.length} aviso(s) de descanso o jornada` : ""}`}
      aria-roledescription="turno que se puede arrastrar"
      data-testid="turno"
    >
      <span className="hora">{horario}{extra?.alertas?.length ? <span className={css.chipAlerta} data-testid="alerta-turno"> <IcoAviso width={13} height={13} aria-hidden="true" />{extra.alertas.length}</span> : null}</span>
      <span className="suave">{puesto?.nombre ?? "Sin puesto"}{celda.nota ? <> <IcoNota aria-label="Con nota" /></> : null}</span>
      {extra && (extra.proyecto || extra.tareas > 0) ? (
        <span className="pequeno suave" data-testid="extras-turno">{extra.proyecto ?? ""}{extra.proyecto && extra.tareas > 0 ? " · " : ""}{extra.tareas > 0 ? `${extra.tareas} tarea${extra.tareas === 1 ? "" : "s"}` : ""}</span>
      ) : null}
      {celda.estado !== "publicado" ? <span className="marca-estado" style={{ color: celda.estado === "nuevo" ? "var(--acento-fuerte)" : "var(--aviso)" }}>{celda.estado === "nuevo" ? "Nuevo" : "Cambiado"}</span> : null}
    </button>
  );
}

interface CeldaProps {
  clave: string;
  fecha: string;
  sin: boolean;
  celdas: Celda[];
  ausencias: AusenciaRejilla[];
  puestos: Puesto[];
  extras?: Record<string, ExtraCelda>;
  tz: string;
  nombrePersona: string;
  editable: boolean;
  onAbrir: (c: Celda) => void;
  onNuevo: (clave: string, fecha: string) => void;
}

export function CeldaRejilla({ clave, fecha, sin, celdas, ausencias, puestos, extras, tz, nombrePersona, editable, onAbrir, onNuevo }: CeldaProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `celda:${clave}:${fecha}`, disabled: !editable });
  return (
    <div ref={setNodeRef} className={`rg-celda${isOver ? " sobre" : ""}${sin ? " sin" : ""}`} role="gridcell" data-testid="celda" data-clave={clave} data-fecha={fecha}>
      {ausencias.map((a) => <span key={a.id} className="ausencia-bloque">{CATEGORIA_AUSENCIA[a.categoria] ?? a.categoria}</span>)}
      {celdas.map((c) => <TurnoChip key={c.id} celda={c} extra={extras?.[c.id]} tz={tz} puesto={puestos.find((p) => p.id === c.puesto_id)} nombrePersona={nombrePersona} editable={editable} onAbrir={onAbrir} />)}
      {editable ? (
        <button type="button" className="btn btn-s btn-icono rg-mas" aria-label={`Añadir turno: ${nombrePersona}, ${fecha}`} onClick={() => onNuevo(clave, fecha)}>
          <IcoMas width={16} height={16} />
        </button>
      ) : null}
    </div>
  );
}
