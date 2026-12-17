"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { IcoAviso } from "../Iconos";
import { horaLocal, instanteDe, sumarDias } from "@/lib/tiempo";
import type { AusenciaRejilla, Celda, Puesto } from "@/lib/tipos";
import { textoAlertas } from "@/planificacion/alertas";
import { apilarEnCarriles, desplazarConAjuste, filaDeY, marcasEscala, tiempoAX, vistaDeDias } from "@/planificacion/linea-tiempo";
import type { AlertaLegal } from "@/planificacion/tipos";
import css from "./planificacion.module.css";

export interface FilaLinea { clave: string; nombre: string; sin: boolean; celdas: Celda[]; ausencias: AusenciaRejilla[]; detalle?: string }
export interface Movimiento { celda: Celda; inicio: string; fin: string; claveDestino: string }

const ALTO_CARRIL = 34;
const PASO_MIN = 15;
const ANCHO_NOMBRES = 190;
const PX_SEMANA = 7 * 24 * 7; // 7 px por hora: la semana cabe en unos 1180 px
const PX_DIA = 24 * 56;       // 56 px por hora: un día con detalle

/**
 * Vista de línea de tiempo: una fila por persona y los turnos como barras sobre un eje horario continuo. Los turnos
 * que se solapan se apilan en carriles. Se arrastran con el puntero (el inicio se ajusta a 15 minutos y se puede
 * cambiar de fila) y con el teclado (Alt y flechas). La geometría vive en planificacion/linea-tiempo.ts.
 */
export default function LineaTiempo({ desde, tz, filas, puestos, extras, alertas, editable, onAbrir, onNuevo, onMover }: {
  desde: string; tz: string; filas: FilaLinea[]; puestos: Puesto[];
  extras?: Record<string, { proyecto: string | null; tareas: number }>;
  alertas: Record<string, AlertaLegal[]>; editable: boolean;
  onAbrir: (c: Celda, clave: string) => void; onNuevo: (clave: string, fecha: string) => void; onMover: (m: Movimiento) => Promise<void>;
}) {
  const [zoom, setZoom] = useState<"semana" | "dia">("semana");
  const [dia, setDia] = useState(desde);
  const diaActivo = zoom === "dia" && dia >= desde && dia <= sumarDias(desde, 6) ? dia : desde;
  const v = useMemo(() => zoom === "semana" ? vistaDeDias(desde, 7, tz, PX_SEMANA) : vistaDeDias(diaActivo, 1, tz, PX_DIA), [zoom, desde, diaActivo, tz]);
  const marcas = useMemo(() => marcasEscala(v, tz), [v, tz]);

  const filasCalc = useMemo(() => filas.map((f) => {
    const elementos = f.celdas.map((c) => ({ id: c.id, inicio: Date.parse(c.inicio), fin: Date.parse(c.fin) }))
      .filter((e) => e.fin > v.inicio && e.inicio < v.fin);
    const { carril, carriles } = apilarEnCarriles(elementos);
    return { f, carril, carriles, alto: carriles * ALTO_CARRIL + 8, visibles: new Set(elementos.map((e) => e.id)) };
  }), [filas, v]);
  const alturas = filasCalc.map((x) => x.alto);

  const [arrastre, setArrastre] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const origen = useRef<{ x: number; y: number; celda: Celda; fila: number; moved: boolean } | null>(null);
  const [error, setError] = useState("");
  // Tras soltar un arrastre el navegador lanza un clic: se ignora para no abrir el turno.
  const arrastroReciente = useRef(false);

  const topFila = (i: number) => alturas.slice(0, i).reduce((a, b) => a + b, 0);

  function alBajar(e: PointerEvent<HTMLButtonElement>, c: Celda, fila: number) {
    if (!editable || e.button !== 0) return;
    origen.current = { x: e.clientX, y: e.clientY, celda: c, fila, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function alMover(e: PointerEvent<HTMLButtonElement>) {
    const o = origen.current;
    if (!o) return;
    const dx = e.clientX - o.x;
    const dy = e.clientY - o.y;
    if (!o.moved && Math.hypot(dx, dy) < 5) return;
    o.moved = true;
    setArrastre({ id: o.celda.id, dx, dy });
  }
  async function alSoltar(e: PointerEvent<HTMLButtonElement>, c: Celda) {
    const o = origen.current;
    origen.current = null;
    setArrastre(null);
    if (!o) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!o.moved) return;
    arrastroReciente.current = true;
    setTimeout(() => { arrastroReciente.current = false; }, 0);
    const dx = e.clientX - o.x;
    const dy = e.clientY - o.y;
    const calc = filasCalc[o.fila]!;
    const yCentro = topFila(o.fila) + 4 + (calc.carril[c.id] ?? 0) * ALTO_CARRIL + ALTO_CARRIL / 2 + dy;
    const destino = filaDeY(yCentro, alturas);
    const n = desplazarConAjuste(Date.parse(c.inicio), Date.parse(c.fin), dx, v, PASO_MIN);
    await mover(c, n.inicio, n.fin, filas[destino]!.clave);
  }
  async function mover(c: Celda, inicio: number, fin: number, claveDestino: string) {
    if (inicio === Date.parse(c.inicio) && claveDestino === (c.worker_ref ?? "sin-asignar")) return;
    try {
      setError("");
      await onMover({ celda: c, inicio: new Date(inicio).toISOString(), fin: new Date(fin).toISOString(), claveDestino });
    } catch (x) {
      setError((x as Error).message);
    }
  }
  function alTeclear(e: KeyboardEvent<HTMLButtonElement>, c: Celda, fila: number) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onAbrir(c, filas[fila]!.clave); return; }
    if (!editable || !e.altKey) return;
    const ini = Date.parse(c.inicio);
    const fin = Date.parse(c.fin);
    const paso = PASO_MIN * 60_000;
    if (e.key === "ArrowLeft") { e.preventDefault(); void mover(c, ini - paso, fin - paso, filas[fila]!.clave); }
    else if (e.key === "ArrowRight") { e.preventDefault(); void mover(c, ini + paso, fin + paso, filas[fila]!.clave); }
    else if (e.key === "ArrowUp" && fila > 0) { e.preventDefault(); void mover(c, ini, fin, filas[fila - 1]!.clave); }
    else if (e.key === "ArrowDown" && fila < filas.length - 1) { e.preventDefault(); void mover(c, ini, fin, filas[fila + 1]!.clave); }
  }

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(desde, i));

  return (
    <div className={css.linea} data-testid="linea-tiempo">
      <div className={css.lineaBarra}>
        <div className={css.pestanas} role="group" aria-label="Zoom de la línea de tiempo">
          <button type="button" className={`btn btn-s${zoom === "semana" ? " btn-primario" : ""}`} aria-pressed={zoom === "semana"} onClick={() => setZoom("semana")}>Semana</button>
          <button type="button" className={`btn btn-s${zoom === "dia" ? " btn-primario" : ""}`} aria-pressed={zoom === "dia"} onClick={() => setZoom("dia")}>Día</button>
        </div>
        {zoom === "dia" ? (
          <div className={css.pestanas} role="group" aria-label="Día mostrado">
            {dias.map((d) => <button key={d} type="button" className={`btn btn-s${d === diaActivo ? " btn-primario" : ""}`} aria-pressed={d === diaActivo} onClick={() => setDia(d)}>{d.slice(8)}/{d.slice(5, 7)}</button>)}
          </div>
        ) : null}
        <span className="pequeno suave">{editable ? "Arrastra un turno para moverlo (pasos de 15 min) o cambiarlo de persona; con el teclado, Alt y las flechas." : "Solo lectura."}</span>
      </div>
      {error ? <p role="alert" className={css.lineaError}>{error}</p> : null}
      <div className={css.lineaMarco}>
        <div className={css.lineaCuerpo} style={{ width: ANCHO_NOMBRES + v.ancho }}>
          <div className={css.lineaCab}>
            <div className={css.lineaNombre} style={{ width: ANCHO_NOMBRES }}>Personas</div>
            <div className={css.lineaEje} style={{ width: v.ancho }}>
              {marcas.map((m) => <span key={m.t} className={`${css.marca}${m.mayor ? ` ${css.marcaMayor}` : ""}`} style={{ left: m.x }}>{m.etiqueta}</span>)}
            </div>
          </div>
          {filasCalc.map(({ f, carril, alto, visibles }, i) => (
            <div key={f.clave} className={css.lineaFila} style={{ height: alto }} data-testid="fila-linea" data-clave={f.clave}>
              <div className={`${css.lineaNombre} ${f.sin ? css.lineaSin : ""}`} style={{ width: ANCHO_NOMBRES }}>
                <strong>{f.nombre}</strong>
                {f.detalle ? <span className="pequeno suave">{f.detalle}</span> : null}
              </div>
              <div className={css.lineaPista} style={{ width: v.ancho }}
                onDoubleClick={(e) => {
                  if (!editable) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const t = v.inicio + ((e.clientX - r.left) / v.ancho) * (v.fin - v.inicio);
                  onNuevo(f.clave, dias.find((d) => Date.parse(instanteDe(d, "00:00", tz)) <= t && t < Date.parse(instanteDe(sumarDias(d, 1), "00:00", tz))) ?? desde);
                }}>
                {marcas.filter((m) => m.mayor).map((m) => <span key={m.t} className={css.lineaDia} style={{ left: m.x }} />)}
                {f.ausencias.map((a) => {
                  const x1 = tiempoAX(Date.parse(instanteDe(a.desde, "00:00", tz)), v);
                  const x2 = tiempoAX(Date.parse(instanteDe(sumarDias(a.hasta, 1), "00:00", tz)), v);
                  if (x2 <= 0 || x1 >= v.ancho) return null;
                  return <span key={a.id} className={css.lineaAusencia} style={{ left: Math.max(0, x1), width: Math.min(v.ancho, x2) - Math.max(0, x1) }} title={`Ausencia: ${a.categoria}`} />;
                })}
                {f.celdas.filter((c) => visibles.has(c.id)).map((c) => {
                  const x1 = tiempoAX(Date.parse(c.inicio), v);
                  const x2 = tiempoAX(Date.parse(c.fin), v);
                  const puesto = puestos.find((p) => p.id === c.puesto_id);
                  const al = alertas[c.id];
                  const mov = arrastre?.id === c.id ? arrastre : null;
                  const horario = `${horaLocal(c.inicio, tz)}–${horaLocal(c.fin, tz)}`;
                  const ex = extras?.[c.id];
                  return (
                    <button key={c.id} type="button" data-testid="barra-turno" data-celda={c.id}
                      className={`${css.barra} ${css[`barra_${c.estado}`] ?? ""}${mov ? ` ${css.barraArrastrando}` : ""}${al ? ` ${css.barraAlerta}` : ""}`}
                      style={{ left: x1, width: Math.max(26, x2 - x1), top: 4 + (carril[c.id] ?? 0) * ALTO_CARRIL, height: ALTO_CARRIL - 4, borderLeftColor: puesto?.color ?? "var(--tinta-3)",
                        transform: mov ? `translate(${mov.dx}px, ${mov.dy}px)` : undefined }}
                      title={`${horario} · ${puesto?.nombre ?? "Sin puesto"}${al ? `\n${textoAlertas(al)}` : ""}`}
                      aria-label={`Turno ${horario}, ${puesto?.nombre ?? "sin puesto"}, ${f.nombre}${al ? `, con ${al.length} aviso(s)` : ""}`}
                      onPointerDown={(e) => alBajar(e, c, i)} onPointerMove={alMover} onPointerUp={(e) => void alSoltar(e, c)} onPointerCancel={() => { origen.current = null; setArrastre(null); }}
                      onClick={() => { if (!arrastroReciente.current) onAbrir(c, f.clave); }} onKeyDown={(e) => alTeclear(e, c, i)}>
                      {al ? <IcoAviso width={13} height={13} aria-hidden="true" /> : null}
                      <span className={css.barraHora}>{horario}</span>
                      <span className={css.barraTexto}>{puesto?.nombre ?? "Sin puesto"}{ex?.proyecto ? ` · ${ex.proyecto}` : ""}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="pequeno suave">Doble clic en una fila crea un turno ese día. Estudiado de react-calendar-timeline (MIT) y reescrito sin sus dependencias.</p>
    </div>
  );
}
