"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Aviso from "../ui/Aviso";
import { useCargaDiferida } from "../../lib/efectos";
import { esEnlaceWebSeguro, type EstadoExterno, type SalidaExterna } from "../../ia-externa/cliente";
import { PLANTILLA_ADVERTENCIA, TX } from "../../ia-externa/textos";
import estilos from "../conocimiento/conocimiento.module.css";
import type { PuertosExterno } from "./puertos-externo";

interface Props {
  pregunta: string;
  puertos: PuertosExterno;
  /** Ruta base del visor de procedimientos: /app/conocimiento o /consola/conocimiento. */
  baseConocimiento: string;
  /** Con la búsqueda automática de la empresa, el chat busca fuera sin pulsar el botón. El buscador nunca lo hace. */
  permitirAuto?: boolean;
  conRed?: boolean;
}

/**
 * Qué ve la persona cuando su base no tiene la respuesta: el aviso, el botón «Buscar fuera» y, tras pulsarlo, la
 * respuesta con fuentes, vídeos como enlaces y la advertencia obligatoria (siempre visible, sin botón para cerrarla).
 */
export default function BusquedaExterna({ pregunta, puertos, baseConocimiento, permitirAuto = false, conRed = true }: Props) {
  const [estado, setEstado] = useState<EstadoExterno | null>(null);
  const [fase, setFase] = useState<"cargando" | "buscando" | "hecha">("cargando");
  const [salida, setSalida] = useState<SalidaExterna | null>(null);
  const [valorada, setValorada] = useState<boolean | null>(null);
  const [avisado, setAvisado] = useState<string | null>(null);

  const buscar = useCallback(async (modo: "consultar" | "buscar_fuera" | "auto") => {
    setFase(modo === "buscar_fuera" ? "buscando" : "cargando");
    setValorada(null);
    const r = await puertos.consultar({ pregunta, modo });
    setSalida(r);
    setFase("hecha");
  }, [puertos, pregunta]);

  // Al aparecer, la función de borde decide con lo que tiene dentro (la base de la empresa y las categorías de
  // riesgo): no sale nada fuera, salvo que la empresa haya activado la búsqueda automática.
  const cargar = useCallback(async () => {
    if (!conRed) { setSalida({ ok: false, error: "sin_red", mensaje: "Sin conexión: buscar fuera de la base necesita red." }); setFase("hecha"); return; }
    setEstado(await puertos.estado());
    await buscar(permitirAuto ? "auto" : "consultar");
  }, [puertos, permitirAuto, conRed, buscar]);
  useCargaDiferida(cargar);

  async function valorar(util: boolean) {
    if (salida?.ok && salida.estado === "externa" && salida.uso_id) await puertos.valorar(salida.uso_id, util);
    setValorada(util);
  }
  async function avisar() {
    const r = await puertos.sugerir(pregunta);
    setAvisado(r.ok ? TX.avisado : (r.mensaje ?? "No se ha podido avisar."));
  }

  const botonAvisar = avisado ? <Aviso tipo={avisado === TX.avisado ? "ok" : "aviso"}>{avisado}</Aviso>
    : <button className="btn" onClick={() => void avisar()}>{TX.avisarResponsable}</button>;

  const procedimientos = (lista: { slug: string; titulo: string; resumen: string }[], titulo: string) => (
    <div className="pila" data-testid="base-resultados">
      <p><strong>{titulo}</strong></p>
      <ul className={estilos.lista}>{lista.map((r) => (
        <li key={r.slug}><Link className="tarjeta" href={`${baseConocimiento}/ver?p=${encodeURIComponent(r.slug)}`}><strong>{r.titulo}</strong><span className="suave" style={{ display: "block" }}>{r.resumen}</span></Link></li>
      ))}</ul>
    </div>
  );

  return (
    <section className="tarjeta pila" data-testid="busqueda-externa" aria-live="polite" style={{ whiteSpace: "normal", scrollMarginBottom: 220 }}>
      {fase === "cargando" ? <p role="status" className="suave">Comprobando tu base de conocimiento…</p> : null}
      {fase === "buscando" ? <p role="status">{TX.buscando}</p> : null}

      {fase === "hecha" && salida ? (
        <div className="pila" data-testid="resultado-externo">
          {salida.ok && salida.estado === "base_responde" ? procedimientos(salida.resultados, TX.baseSiResponde) : null}

          {salida.ok && salida.estado === "sin_base" ? (
            <>
              <p><strong>{salida.mensaje}</strong></p>
              {estado && !estado.configurada ? <Aviso tipo="info">{TX.sinConfigurar}</Aviso> : (
                <>
                  <p className="suave">{TX.sinBaseAyuda}</p>
                  <div className="fila"><button className="btn btn-primario" onClick={() => void buscar("buscar_fuera")}>{TX.buscarFuera}</button>
                    <span className="suave">{TX.quedanHoy(salida.restantes_hoy)}</span></div>
                  <p className="suave" style={{ fontSize: 13 }}>{TX.privacidad}</p>
                </>
              )}
              {salida.base_parcial.length > 0 ? procedimientos(salida.base_parcial, TX.quizaTeSirva) : null}
              <div>{botonAvisar}</div>
            </>
          ) : null}

          {salida.ok && salida.estado === "riesgo" ? (
            <>
              <Aviso tipo="aviso"><strong>{TX.riesgoTitulo}</strong><br />{salida.mensaje}</Aviso>
              {botonAvisar}
            </>
          ) : null}

          {salida.ok && salida.estado === "externa" ? (
            <>
              <div className="alerta aviso" role="note" data-testid="advertencia-externa" style={{ borderWidth: 2 }}>
                <div><strong>Antes de usar esta información</strong><br />{salida.advertencia || PLANTILLA_ADVERTENCIA}</div>
              </div>
              {salida.desde_cache ? <span className="insignia neutra" style={{ whiteSpace: "normal" }}>{TX.desdeCache}</span> : null}
              <h3>{TX.resumenExterno}</h3>
              <p style={{ whiteSpace: "pre-wrap" }} data-testid="resumen-externo">{salida.respuesta.resumen}</p>
              {salida.respuesta.sin_fuentes ? <Aviso tipo="aviso">{TX.sinFuentes}</Aviso> : null}
              {salida.respuesta.fuentes.length > 0 ? (
                <div><h3>{TX.fuentes}</h3>
                  <ol data-testid="fuentes-externas">{salida.respuesta.fuentes.filter((f) => esEnlaceWebSeguro(f.url)).map((f) => (
                    <li key={f.url}>[{f.n}] <a href={f.url} target="_blank" rel="noopener noreferrer">{f.titulo}</a> {f.titulo !== f.host ? <span className="suave"> ({f.host})</span> : null}</li>
                  ))}</ol></div>
              ) : null}
              <div><h3>{TX.videos}</h3>
                <ul data-testid="videos-externos">
                  {salida.respuesta.videos.filter((v) => esEnlaceWebSeguro(v.url)).map((v) => (
                    <li key={v.url}><a href={v.url} target="_blank" rel="noopener noreferrer">{v.titulo}</a> <span className="suave">({v.plataforma})</span></li>
                  ))}
                  <li><a href={salida.respuesta.busqueda_videos_url} target="_blank" rel="noopener noreferrer">{TX.buscarVideos}</a></li>
                </ul></div>
              {salida.base_parcial.length > 0 ? procedimientos(salida.base_parcial, TX.quizaTeSirva) : null}
              <p className="suave">{TX.quedanHoy(salida.restantes_hoy)}</p>
              <div className="fila-envuelta" style={{ scrollMarginBottom: 220 }}>
                {valorada === null ? (
                  <>
                    <button className="btn" onClick={() => void valorar(true)}>{TX.meSirvio}</button>
                    <button className="btn" onClick={() => void valorar(false)}>{TX.noMeSirvio}</button>
                  </>
                ) : <Aviso tipo="ok">{valorada ? TX.gracias : TX.noSirvioNota}</Aviso>}
              </div>
              <div>{botonAvisar}</div>
            </>
          ) : null}

          {!salida.ok ? (
            <>
              <p><strong>{TX.sinBaseTitulo}</strong></p>
              <Aviso tipo={salida.error === "sin_configurar" || salida.error === "limite_alcanzado" || salida.error === "externa_desactivada" ? "info" : "aviso"}>{salida.error === "externa_desactivada" ? TX.noActiva : salida.error === "sin_configurar" ? TX.sinConfigurar : salida.mensaje}</Aviso>
              {salida.error === "consulta_invalida" ? null : botonAvisar}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
