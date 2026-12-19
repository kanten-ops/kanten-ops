"use client";

// Informe de ejemplo de rentabilidad: las horas fichadas pasan de un cliente a cada servicio (o de un servicio a
// cada sede) y cada tramo lleva su tarifa y su coste por hora. Al pasar el ratón, enfocar o pulsar un nodo o un
// tramo se resalta el grupo, se muestra su lectura y se recalculan las horas, el ingreso, el coste y el margen.
// Los datos son de ejemplo y se rotulan así. Los nodos son botones, de modo que todo se puede hacer con teclado.
import "../app/informe.css";
import { useEffect, useMemo, useRef, useState } from "react";

export type NodoInforme = { id: string; texto: string };
export type TramoInforme = { de: string; a: string; horas: number; tarifa: number; coste: number };
export type VistaInforme = { id: string; pestana: string; subtitulo: string; izq: NodoInforme[]; der: NodoInforme[]; enlaces: TramoInforme[] };
export type TextosInforme = {
  titulo: string;
  texto: string;
  rotulo: string;
  aria: string;
  vistasAria: string;
  restablecer: string;
  lectura: string;
  horas: string;
  ingreso: string;
  coste: string;
  margen: string;
  unidadHoras: string;
  tramos: string;
  vistas: VistaInforme[];
};

type Sel = { tipo: "izq" | "der" | "enlace"; id: string };
const PASO = 54; // alto de cada nodo (44) más el hueco (10)
const NODO = 44;
const num = (n: number, d = 0) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const eur = (n: number) => `${num(n)} €`;
const idTramo = (e: TramoInforme) => `${e.de}>${e.a}`;

function trayecto(x1: number, y1: number, x2: number, y2: number) {
  const m = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`;
}

export default function Informe({ t }: { t: TextosInforme }) {
  const [vi, setVi] = useState(0);
  const vista = t.vistas[vi]!;
  const inicial = (v: VistaInforme): Sel => ({ tipo: "izq", id: v.izq[0]!.id });
  const [sel, setSel] = useState<Sel>(inicial(vista));
  const [ancho, setAncho] = useState(200);
  const hueco = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hueco.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(40, Math.round(el.getBoundingClientRect().width)));
    medir();
    if (!("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activos = useMemo(() => {
    const e = vista.enlaces;
    if (sel.tipo === "izq") return e.filter((x) => x.de === sel.id);
    if (sel.tipo === "der") return e.filter((x) => x.a === sel.id);
    return e.filter((x) => idTramo(x) === sel.id);
  }, [vista, sel]);

  const suma = useMemo(() => {
    const horas = activos.reduce((s, x) => s + x.horas, 0);
    const ingreso = activos.reduce((s, x) => s + x.horas * x.tarifa, 0);
    const coste = activos.reduce((s, x) => s + x.horas * x.coste, 0);
    return { horas, ingreso, coste, margen: ingreso > 0 ? ((ingreso - coste) / ingreso) * 100 : 0 };
  }, [activos]);

  const maxHoras = Math.max(...vista.enlaces.map((x) => x.horas));
  const idsActivos = new Set(activos.map(idTramo));
  const izqActivos = new Set(activos.map((x) => x.de));
  const derActivos = new Set(activos.map((x) => x.a));
  const filas = Math.max(vista.izq.length, vista.der.length);
  const alto = filas * PASO - (PASO - NODO);
  const total = (id: string, lado: "de" | "a") => vista.enlaces.filter((x) => x[lado] === id).reduce((s, x) => s + x.horas, 0);
  const nombre = (lista: NodoInforme[], id: string) => lista.find((x) => x.id === id)?.texto ?? id;

  const lectura = (() => {
    if (!activos.length) return "";
    if (sel.tipo === "enlace") {
      const e = activos[0]!;
      return `${nombre(vista.izq, e.de)} → ${nombre(vista.der, e.a)}`;
    }
    const base = sel.tipo === "izq" ? nombre(vista.izq, sel.id) : nombre(vista.der, sel.id);
    return `${base} · ${activos.length} ${t.tramos}`;
  })();

  const elegirVista = (k: number) => {
    setVi(k);
    setSel(inicial(t.vistas[k]!));
  };
  const centro = (k: number) => NODO / 2 + k * PASO;

  return (
    <div className="inf">
      <div className="inf-cabeza">
        <div className="inf-vistas" role="group" aria-label={t.vistasAria}>
          {t.vistas.map((v, k) => (
            <button key={v.id} type="button" aria-pressed={k === vi} onClick={() => elegirVista(k)}>
              {v.pestana}
            </button>
          ))}
        </div>
        <button type="button" className="inf-reset" onClick={() => setSel(inicial(vista))}>
          {t.restablecer}
        </button>
      </div>
      <p className="inf-sub">{vista.subtitulo}</p>

      <div className="inf-flujo" role="group" aria-label={t.aria}>
        <ul className="inf-col" style={{ height: alto }}>
          {vista.izq.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className="inf-nodo"
                data-activo={izqActivos.has(n.id) ? "1" : "0"}
                aria-pressed={sel.tipo === "izq" && sel.id === n.id}
                onMouseEnter={() => setSel({ tipo: "izq", id: n.id })}
                onFocus={() => setSel({ tipo: "izq", id: n.id })}
                onClick={() => setSel({ tipo: "izq", id: n.id })}
              >
                <span>{n.texto}</span>
                <small>{num(total(n.id, "de"))} {t.unidadHoras}</small>
              </button>
            </li>
          ))}
        </ul>
        <div className="inf-svg" ref={hueco} style={{ height: alto }}>
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" focusable="false">
            {vista.enlaces.map((e) => {
              const y1 = centro(vista.izq.findIndex((x) => x.id === e.de));
              const y2 = centro(vista.der.findIndex((x) => x.id === e.a));
              const d = trayecto(2, y1, ancho - 2, y2);
              const on = idsActivos.has(idTramo(e));
              const w = 3 + (e.horas / maxHoras) * 11;
              return (
                <g key={`${vista.id}-${idTramo(e)}`}>
                  <path
                    className="inf-tramo"
                    data-activo={on ? "1" : "0"}
                    d={d}
                    strokeWidth={w}
                    onMouseEnter={() => setSel({ tipo: "enlace", id: idTramo(e) })}
                    onClick={() => setSel({ tipo: "enlace", id: idTramo(e) })}
                  />
                  {on ? <path className="inf-pulso" d={d} pathLength={100} strokeWidth={Math.max(2, w * 0.4)} /> : null}
                </g>
              );
            })}
          </svg>
        </div>
        <ul className="inf-col" style={{ height: alto }}>
          {vista.der.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className="inf-nodo"
                data-activo={derActivos.has(n.id) ? "1" : "0"}
                aria-pressed={sel.tipo === "der" && sel.id === n.id}
                onMouseEnter={() => setSel({ tipo: "der", id: n.id })}
                onFocus={() => setSel({ tipo: "der", id: n.id })}
                onClick={() => setSel({ tipo: "der", id: n.id })}
              >
                <span>{n.texto}</span>
                <small>{num(total(n.id, "a"))} {t.unidadHoras}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="inf-lectura" aria-live="polite">
        <span>{t.lectura}</span>
        <b>{lectura}</b>
      </p>

      <dl className="inf-kpis">
        <div>
          <dt>{t.horas}</dt>
          <dd>
            {num(suma.horas)} <small>{t.unidadHoras}</small>
          </dd>
        </div>
        <div>
          <dt>{t.ingreso}</dt>
          <dd>{eur(suma.ingreso)}</dd>
        </div>
        <div>
          <dt>{t.coste}</dt>
          <dd>{eur(suma.coste)}</dd>
        </div>
        <div>
          <dt>{t.margen}</dt>
          <dd>
            {num(suma.margen, 1)} <small>%</small>
            <span className="inf-medidor" aria-hidden="true">
              <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, suma.margen / 40))})` }} />
            </span>
          </dd>
        </div>
      </dl>
      <p className="inf-rotulo">{t.rotulo}</p>
    </div>
  );
}
