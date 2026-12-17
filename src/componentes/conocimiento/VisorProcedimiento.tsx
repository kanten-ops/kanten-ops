"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IcoFlechaIzq, IcoInfo } from "../Iconos";
import Aviso from "../ui/Aviso";
import { useCargaDiferida } from "../../lib/efectos";
import { LectorVoz, motorDelNavegador, trozosParaLeer, type EstadoLectura } from "../../conocimiento/voz";
import type { Origen, ServicioConocimiento } from "../../conocimiento/servicio";
import { NOMBRE_SECTOR, type Medio, type Procedimiento } from "../../conocimiento/tipos";
import { T } from "../../conocimiento/textos";
import estilos from "./conocimiento.module.css";

interface Props {
  servicio: ServicioConocimiento;
  conRed: boolean;
  slug: string;
  volver: string;
  /** Si se pasa, se muestra el botón de adaptar la copia a la empresa (solo administrador). */
  adaptar?: (p: Procedimiento) => Promise<void>;
}

const NIVEL: Record<string, string> = { critico: "error", atencion: "aviso", info: "info" };

export default function VisorProcedimiento({ servicio, conRed, slug, volver, adaptar }: Props) {
  const [p, setP] = useState<Procedimiento | null | undefined>(undefined);
  const [origen, setOrigen] = useState<Origen>("local");
  const [hechos, setHechos] = useState<Set<number>>(new Set());
  const [estadoVoz, setEstadoVoz] = useState<EstadoLectura>("parada");
    const [mensaje, setMensaje] = useState("");
  const lector = useRef<LectorVoz | null>(null);
  const motor = useMemo(() => (typeof window === "undefined" ? null : motorDelNavegador()), []);

  const cargar = useCallback(async () => {
    const r = await servicio.leer(slug, conRed);
    setP(r.procedimiento);
    setOrigen(r.origen);
  }, [servicio, slug, conRed]);
  useCargaDiferida(cargar);

  useEffect(() => () => lector.current?.parar(), []);

  const trozos = useMemo(() => (p ? trozosParaLeer(p) : []), [p]);

  function empezarLectura() {
    if (!motor || !p) return;
    lector.current ??= new LectorVoz(motor, (e) => setEstadoVoz(e));
    lector.current.leer(trozos);
  }

  if (p === undefined) return <p role="status" className="suave">{T.cargando}</p>;
  if (p === null) {
    return (
      <div className="pila">
        <Link href={volver} className="btn"><IcoFlechaIzq width={16} height={16} /> {T.volver}</Link>
        <Aviso tipo="aviso">{T.noExiste}</Aviso>
      </div>
    );
  }

  const imagenes = p.medios.filter((m) => m.tipo === "imagen");
  const videos = p.medios.filter((m) => m.tipo === "video");
  const alternar = (i: number) => setHechos((h) => { const n = new Set(h); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <article className="pila" data-testid="visor-procedimiento">
      <Link href={volver} className="btn btn-s"><IcoFlechaIzq width={16} height={16} /> {T.volver}</Link>
      <header className="pila">
        <h1>{p.titulo}</h1>
        <p>{p.resumen}</p>
        <span className="fila-envuelta">
          {p.sectores.map((s) => <span key={s} className="insignia info">{NOMBRE_SECTOR[s as keyof typeof NOMBRE_SECTOR] ?? s}</span>)}
          <span className="insignia neutra">{p.origen === "plataforma" ? T.origenPlataforma : p.origen === "propio" ? T.origenPropio : T.origenAdaptado}</span>
          {origen === "local" ? <span className="insignia neutra">{T.desdeLocal}</span> : null}
        </span>
      </header>

      <div className={estilos.controlesVoz} role="group" aria-label={T.leer}>
        {!motor ? <span className="suave">{T.sinVoz}</span> : estadoVoz === "parada" ? (
          <button className={`btn btn-primario ${estilos.grande}`} onClick={empezarLectura}>{T.leer}</button>
        ) : (
          <>
            {estadoVoz === "leyendo" ? <button className={`btn ${estilos.grande}`} onClick={() => lector.current?.pausar()}>{T.pausar}</button>
              : <button className={`btn btn-primario ${estilos.grande}`} onClick={() => lector.current?.reanudar()}>{T.reanudar}</button>}
            <button className={`btn ${estilos.grande}`} onClick={() => lector.current?.parar()}>{T.parar}</button>
            <span className="suave" role="status">{estadoVoz === "leyendo" ? T.leyendo : T.pausada}</span>
          </>
        )}
      </div>

      {p.avisos.length > 0 ? (
        <section className="pila" aria-label={T.avisos}>
          <h2>{T.avisos}</h2>
          {p.avisos.map((a, i) => (
            <Aviso key={i} tipo={NIVEL[a.nivel] as "error" | "aviso" | "info"}>
              <strong>{T.nivel[a.nivel]}.</strong> {a.texto}
            </Aviso>
          ))}
        </section>
      ) : null}

      {p.materiales.length > 0 ? (
        <section className="pila" aria-label={T.materiales}>
          <h2>{T.materiales}</h2>
          <ul>{p.materiales.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </section>
      ) : null}

      <section className="pila" aria-label={T.pasos}>
        <h2>{T.pasos}</h2>
        <ol className={estilos.pasos}>
          {p.pasos.map((t, i) => (
            <li key={i} className={estilos.paso} data-hecho={hechos.has(i)}>
              <span className={estilos.numero} aria-hidden="true">{i + 1}</span>
              <div className={estilos.pasoCuerpo}>
                <span>{t}</span>
                <label className={estilos.marcar}>
                  <input type="checkbox" checked={hechos.has(i)} onChange={() => alternar(i)} />
                  <span>{`Paso ${i + 1} hecho`}</span>
                </label>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {imagenes.length > 0 ? (
        <section className="pila" aria-label={T.imagenes}>
          <h2>{T.imagenes}</h2>
          <ul className={estilos.imagenes}>
            {imagenes.map((m, i) => <FiguraMedio key={i} m={m} />)}
          </ul>
        </section>
      ) : null}

      {videos.length > 0 ? (
        <section className="pila" aria-label={T.videos}>
          <h2>{T.videos}</h2>
          {videos.map((m, i) => (
            <a key={i} className="tarjeta" href={m.url} target="_blank" rel="noopener noreferrer">
              <strong>{m.titulo}</strong>
              <span className="suave" style={{ display: "block" }}>{[m.autor, m.licencia].filter(Boolean).join(" · ")}</span>
              <span>{T.verVideo}</span>
            </a>
          ))}
        </section>
      ) : null}

      <section className="tarjeta pila" aria-label={T.fuente}>
        <h2>{T.fuente}</h2>
        <Aviso tipo="info">{T.avisoResumen}</Aviso>
        <dl className={estilos.fuente}>
          {p.organismo ? <><dt>{T.organismo}</dt><dd>{p.organismo}</dd></> : null}
          {p.licencia ? <><dt>{T.licencia}</dt><dd>{p.licencia_url ? <a href={p.licencia_url} target="_blank" rel="noopener noreferrer">{p.licencia}</a> : p.licencia}</dd></> : null}
          {p.fecha_consulta ? <><dt>{T.consultadoEl}</dt><dd>{p.fecha_consulta}</dd></> : null}
          {p.atribucion ? <><dt>{T.atribucion}</dt><dd>{p.atribucion}</dd></> : null}
          <dt>{T.version}</dt><dd>{p.version}</dd>
          <dt>{T.idioma}</dt><dd>{p.idioma}</dd>
        </dl>
        {p.nota_licencia ? <p className="suave"><IcoInfo width={14} height={14} /> {p.nota_licencia}</p> : null}
        {p.resumen_propio ? <p className="suave">{T.resumenPropio}</p> : null}
        {p.fuente_url ? <a className="btn" href={p.fuente_url} target="_blank" rel="noopener noreferrer">{T.abrirFuente}</a> : null}
        {adaptar && p.origen === "plataforma" ? (
          <button className="btn btn-primario" onClick={async () => { await adaptar(p); setMensaje(T.adaptado); }}>{T.adaptar}</button>
        ) : null}
        {mensaje ? <Aviso tipo="ok">{mensaje}</Aviso> : null}
      </section>
    </article>
  );
}

function FiguraMedio({ m }: { m: Medio }) {
  return (
    <li>
      <figure style={{ margin: 0 }}>
        {/* Las imágenes son externas o del paquete de la app: next/image no aporta nada sin servidor de imágenes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.url} alt={m.titulo} loading="lazy" />
        <figcaption className="suave">
          {m.generada ? <strong>{T.ilustracionGenerada} </strong> : null}
          {m.titulo}
          {m.autor ? ` · ${m.autor}` : ""}
          {m.licencia ? ` · ${m.licencia}` : ""}
          {m.herramienta ? ` · ${m.herramienta}` : ""}
        </figcaption>
      </figure>
    </li>
  );
}
