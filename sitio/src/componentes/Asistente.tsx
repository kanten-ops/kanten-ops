"use client";

// Panel del asistente automático. Se carga solo cuando la persona abre el asistente (ver AsistenteCarga):
// no pesa en la primera carga de ninguna página. No guarda ni envía la conversación: vive en memoria y se
// pierde al cerrar o recargar. Las respuestas salen de src/lib/asistente.ts, con los datos de la propia web.
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "./Enlace";
import datos from "../datos/asistente.json";
import precios from "../datos/precios.json";
import { faq } from "../../messages/es.json";
import marca from "../generado/marca.json";
import { calcular } from "../lib/calculo";
import { inicial, responder, type Chip, type Contexto, type Estado, type Mensaje } from "../lib/asistente";

const TITULO = datos.titulo.replace("{marca}", marca.completo);

export default function Asistente({ idioma, onCerrar }: { idioma: string; onCerrar: () => void }) {
  const ctx = useMemo<Contexto>(
    () => ({ datos, precios: precios as never, faq: faq.lista, marca: marca.completo, ruta: (c) => `/${idioma}/${c}/`, calcular: calcular as never }),
    [idioma],
  );
  const [estado, setEstado] = useState<Estado>({ paso: "libre", necesidades: [] });
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [chips, setChips] = useState<Chip[]>([]);
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const registro = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const arrancar = () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    const s = inicial(ctx);
    setEstado(s.estado);
    setMensajes(s.mensajes);
    setChips(s.chips);
    setEscribiendo(false);
    setTexto("");
  };
  useEffect(() => {
    arrancar();
    campo.current?.focus();
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx]);
  useEffect(() => {
    registro.current?.scrollTo({ top: registro.current.scrollHeight });
  }, [mensajes, escribiendo]);

  const aplicar = (entrada: { chip?: string; texto?: string }) => {
    const s = responder(estado, entrada, ctx);
    const propios = s.mensajes.filter((m) => m.de === "yo");
    const respuestas = s.mensajes.filter((m) => m.de === "bot");
    const reducido = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!respuestas.length || reducido) {
      setMensajes((p) => [...p, ...s.mensajes]);
      setChips(s.chips);
      setEstado(s.estado);
      return;
    }
    // Un breve «escribiendo» para que la conversación se sienta como tal; no se usa con movimiento reducido.
    setMensajes((p) => [...p, ...propios]);
    setChips([]);
    setEscribiendo(true);
    temporizador.current = setTimeout(() => {
      setEscribiendo(false);
      setMensajes((p) => [...p, ...respuestas]);
      setChips(s.chips);
      setEstado(s.estado);
    }, 350 + Math.min(700, respuestas[0]!.texto.length * 5));
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t || escribiendo) return;
    setTexto("");
    aplicar({ texto: t });
  };

  return (
    <div className="asistente" role="dialog" aria-label={TITULO} onKeyDown={(e) => e.key === "Escape" && onCerrar()}>
      <header className="asistente-cabeza">
        <span className="asistente-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>
        </span>
        <div className="asistente-quien">
          <p className="asistente-titulo">{TITULO}</p>
          <p className="asistente-sub">{datos.subtitulo}</p>
        </div>
        <button type="button" className="asistente-icono" onClick={() => { arrancar(); campo.current?.focus(); }} aria-label={datos.reiniciar} title={datos.reiniciar}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
        </button>
        <button type="button" className="asistente-icono" onClick={onCerrar} aria-label={datos.cerrar} title={datos.cerrar}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      <div className="asistente-registro" ref={registro} role="log" aria-live="polite" aria-label={datos.conversacion}>
        {mensajes.map((m, i) => (
          <p key={i} className={`burbuja ${m.de}`}>
            {m.texto}
          </p>
        ))}
        {escribiendo ? (
          <p className="burbuja bot escribiendo" role="status" aria-label={datos.escribiendo}>
            <i /><i /><i />
          </p>
        ) : null}
      </div>
      <div className="asistente-opciones" role="group" aria-label={datos.opciones}>
        {chips.map((c) =>
          c.href ? (
            <Link key={c.id} className="chip chip-enlace" href={c.href}>
              {c.texto}
            </Link>
          ) : (
            <button key={c.id} type="button" className={`chip${c.activo ? " activo" : ""}${c.id === "nec:listo" ? " listo" : ""}`} aria-pressed={c.activo === undefined ? undefined : c.activo} onClick={() => aplicar({ chip: c.id })}>
              {c.texto}
            </button>
          ),
        )}
      </div>
      <form className="asistente-form" onSubmit={enviar}>
        <input ref={campo} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} placeholder={datos.escribe} aria-label={datos.escribe} autoComplete="off" enterKeyHint="send" />
        <button type="submit" className="asistente-enviar" aria-label={datos.enviar} disabled={!texto.trim() || escribiendo}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </div>
  );
}
