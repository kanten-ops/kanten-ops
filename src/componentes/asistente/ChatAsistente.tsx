"use client";

import Link from "next/link";
import { Fragment, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Aviso from "../ui/Aviso";
import { dividirConCitas, type ErrorAsistente, type FuenteRespuesta, type PropuestaRespuesta, type RespuestaAsistente } from "../../asistente/cliente-asistente";
import { LectorVoz, motorDelNavegador } from "../../conocimiento/voz";
import { T } from "../../conocimiento/textos";
import estilos from "../conocimiento/conocimiento.module.css";
import BusquedaExterna from "./BusquedaExterna";
import type { PuertosExterno } from "./puertos-externo";

export interface PuertosChat {
  preguntar: (p: { pregunta: string; conversacion_id?: string; historial: { role: "user" | "assistant"; text: string }[] }) => Promise<RespuestaAsistente | ErrorAsistente>;
  decidir: (id: string, decision: "confirmada" | "rechazada") => Promise<string>;
}

interface Mensaje {
  quien: "yo" | "asistente";
  texto: string;
  fuentes?: FuenteRespuesta[];
  propuestas?: PropuestaRespuesta[];
  error?: boolean;
  /** Pregunta sin respuesta en la base: debajo se ofrece buscar fuera. */
  preguntaExterna?: string;
}

interface Props {
  puertos: PuertosChat;
  /** Ruta base de los procedimientos citados: /app/conocimiento o /consola/conocimiento. */
  baseConocimiento: string;
  /** En la consola el cuadro de entrada no se pega al borde inferior. */
  enConsola?: boolean;
  /** Búsqueda fuera de la base (módulo asistente_ia): si falta, no se ofrece. */
  externo?: PuertosExterno;
}

export default function ChatAsistente({ puertos, baseConocimiento, enConsola = false, externo }: Props) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [esperando, setEsperando] = useState(false);
  const [conversacion, setConversacion] = useState<string | undefined>();
  const [decididas, setDecididas] = useState<Record<string, string>>({});
  const motor = useMemo(() => (typeof window === "undefined" ? null : motorDelNavegador()), []);
  const lector = useRef<LectorVoz | null>(null);

  async function enviar(e?: FormEvent, forzada?: string) {
    e?.preventDefault();
    const pregunta = (forzada ?? texto).trim();
    if (!pregunta || esperando) return;
    const historial = mensajes.filter((m) => !m.error).map((m) => ({ role: m.quien === "yo" ? ("user" as const) : ("assistant" as const), text: m.texto })).slice(-12);
    setMensajes((l) => [...l, { quien: "yo", texto: pregunta }]);
    setTexto("");
    setEsperando(true);
    const r = await puertos.preguntar({ pregunta, conversacion_id: conversacion, historial });
    setEsperando(false);
    if (r.ok) {
      setConversacion(r.conversacion_id);
      setMensajes((l) => [...l, { quien: "asistente", texto: r.respuesta, fuentes: r.fuentes, propuestas: r.propuestas, preguntaExterna: externo && r.fuentes.length === 0 && r.propuestas.length === 0 ? pregunta : undefined }]);
    } else {
      setMensajes((l) => [...l, { quien: "asistente", texto: r.error === "asistente_sin_configurar" ? T.sinClave : r.mensaje, error: true }]);
    }
  }

  async function decidir(p: PropuestaRespuesta, d: "confirmada" | "rechazada") {
    try {
      const estado = await puertos.decidir(p.id, d);
      setDecididas((x) => ({ ...x, [p.id]: estado }));
    } catch (e) {
      setDecididas((x) => ({ ...x, [p.id]: `error:${(e as Error).message}` }));
    }
  }

  function leerRespuesta(t: string) {
    if (!motor) return;
    lector.current ??= new LectorVoz(motor, () => {});
    lector.current.leer([t.replace(/\[[PTFS]:[^\]]*\]/g, "")]);
  }

  const cita = (marca: string, ref: string, clave: string, nombre?: string): ReactNode =>
    marca === "P" ? <Link key={clave} href={`${baseConocimiento}/ver?p=${encodeURIComponent(ref)}`} className={estilos.cita}>Procedimiento: {nombre ?? ref}</Link>
      : <span key={clave} className={estilos.cita}>{marca === "T" ? "Turno" : marca === "F" ? "Fichaje" : "Saldo"}: {ref}</span>;

  return (
    <div className="pila" data-testid="chat-asistente">
      <header className="pila">
        <h1>{T.asistenteTitulo}</h1>
        <p className="suave">{T.asistenteIntro}</p>
      </header>
      <Aviso tipo="info">{T.avisoAsistente}</Aviso>

      {mensajes.length === 0 ? (
        <div className={estilos.sugerencias}>
          {T.sugerencias.map((s) => <button key={s} className={estilos.chip} onClick={() => void enviar(undefined, s)}>{s}</button>)}
        </div>
      ) : null}

      <div className={estilos.chat} aria-live="polite" data-testid="mensajes-chat">
        {mensajes.map((m, i) => (
          <Fragment key={i}>
          <div className={`${estilos.burbuja} ${m.quien === "yo" ? estilos.burbujaYo : estilos.burbujaAsistente}`}>
            {m.error ? <Aviso tipo="aviso">{m.texto}</Aviso> : m.quien === "yo" ? m.texto : (
              <>
                <div>{dividirConCitas(m.texto).map((s, j) => (s.tipo === "texto" ? <span key={j}>{s.texto}</span> : cita(s.marca, s.ref, `c${j}`, m.fuentes?.find((f) => f.ref === s.ref)?.etiqueta)))}</div>
                {m.fuentes && m.fuentes.length > 0 ? (
                  <div className={estilos.fuentes} aria-label={T.fuentesTitulo}>
                    {m.fuentes.map((f) => (f.tipo === "procedimiento" ? cita("P", f.ref, f.ref, f.etiqueta) : <span key={f.ref} className={estilos.cita}>{f.etiqueta}</span>))}
                  </div>
                ) : null}
                {m.propuestas && m.propuestas.length > 0 ? (
                  <div className="pila" style={{ marginTop: 10 }}>
                    <h3>{T.propuestasTitulo}</h3>
                    <p className="suave">{T.propuestaExplica}</p>
                    {m.propuestas.map((p) => {
                      const d = decididas[p.id];
                      return (
                        <div key={p.id} className={estilos.propuesta}>
                          <span>{p.descripcion}</span>
                          {!d ? (
                            <div className="fila">
                              <button className="btn btn-primario" onClick={() => void decidir(p, "confirmada")}>{T.confirmar}</button>
                              <button className="btn" onClick={() => void decidir(p, "rechazada")}>{T.rechazar}</button>
                            </div>
                          ) : d.startsWith("error:") ? <Aviso tipo="error">{d.slice(6)}</Aviso>
                            : <Aviso tipo={d === "confirmada" ? "ok" : "info"}>{d === "confirmada" ? T.confirmada : d === "rechazada" ? T.rechazada : T.caducada}</Aviso>}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {motor ? <button className="btn btn-s" style={{ marginTop: 8 }} onClick={() => leerRespuesta(m.texto)}>{T.leerRespuesta}</button> : null}
              </>
            )}
          </div>
          {m.preguntaExterna && externo ? <BusquedaExterna pregunta={m.preguntaExterna} puertos={externo} baseConocimiento={baseConocimiento} permitirAuto /> : null}
          </Fragment>
        ))}
        {esperando ? <p role="status" className="suave">{T.pensando}</p> : null}
      </div>

      <form className={`${estilos.entrada} ${enConsola ? estilos.entradaConsola : ""}`} onSubmit={(e) => void enviar(e)}>
        <div className="campo">
          <label htmlFor="as-pregunta">{T.preguntaEtiqueta}</label>
          <textarea id="as-pregunta" rows={2} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(); } }} />
        </div>
        <button type="submit" className={`btn btn-primario ${estilos.grande}`} disabled={esperando || texto.trim().length === 0}>{T.enviar}</button>
      </form>
    </div>
  );
}
