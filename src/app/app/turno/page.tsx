"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { abrirColaOperaciones } from "@/cola/cola-operaciones-app";
import type { VistaOperacion } from "@/cola/cola-operaciones";
import { llamar } from "@/lib/api";
import { useCargaDiferida, useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal, minutosEntre } from "@/lib/tiempo";
import type { DetalleTurno } from "@/planificacion/tipos";

const TIPOS_OK = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain"];
const MAX = 10 * 1024 * 1024;

export default function PaginaTurno() {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Detalle /></Suspense>;
}

async function huella(f: File): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", await f.arrayBuffer()));
  return "\\x" + Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}

function Detalle() {
  const ref = useSearchParams().get("ref");
  const { cliente, perfil } = useSesionLista();
  const [d, setD] = useState<DetalleTurno | null>(null);
  const [error, setError] = useState("");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const conRed = useConRed();
  const cola = useMemo(() => abrirColaOperaciones(cliente, perfil.usuario), [cliente, perfil.usuario]);
  const [pend, setPend] = useState<VistaOperacion[]>([]);
  const [desdeCache, setDesdeCache] = useState(false);

  const refrescarPend = useCallback(async () => { if (ref) setPend(await cola.operaciones(ref)); }, [cola, ref]);

  const cargar = useCallback(async () => {
    if (!ref) return;
    try {
      const det = await llamar<DetalleTurno>(cliente, "detalle_turno", { p_turno_ref: ref });
      setD(det); setDesdeCache(false); setError("");
      await cola.guardarVista(`turno:${ref}`, det);
    } catch (e) {
      // Sin red se muestra lo último que se vio de este turno; si nunca se abrió con red, no hay nada que enseñar.
      const guardado = await cola.leerVista<DetalleTurno>(`turno:${ref}`);
      if (guardado) { setD(guardado); setDesdeCache(true); setError(""); } else setError((e as Error).message);
    }
    await refrescarPend();
  }, [cliente, ref, cola, refrescarPend]);
  useCargaDiferida(cargar);

  // Envía lo pendiente al abrir, al volver la red y cada 20 segundos mientras quede algo.
  const enviar = useCallback(async () => {
    const r = await cola.sincronizar();
    await refrescarPend();
    if (r.enviadas > 0 && navigator.onLine) await cargar();
  }, [cola, refrescarPend, cargar]);
  useEffect(() => {
    const t = setTimeout(() => void enviar(), 0);
    const alVolver = () => void enviar();
    window.addEventListener("online", alVolver);
    const id = setInterval(() => void enviar(), 20_000);
    return () => { clearTimeout(t); clearInterval(id); window.removeEventListener("online", alVolver); };
  }, [enviar]);

  async function marcar(id: string, hecha: boolean) {
    if (!ref) return;
    setD((x) => x && { ...x, tareas: x.tareas.map((tt) => (tt.id === id ? { ...tt, hecha } : tt)) });
    try { await cola.encolar({ tipo: "marcar_tarea", turno_ref: ref, tarea: id, hecha }); await refrescarPend(); void enviar(); } catch (e) { setError((e as Error).message); }
  }
  async function comentar(e: FormEvent) {
    e.preventDefault();
    if (!ref || !texto.trim()) return;
    setOcupado(true);
    try { await cola.encolar({ tipo: "comentar", turno_ref: ref, texto: texto.trim() }); setTexto(""); await refrescarPend(); void enviar(); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  async function subir(f: File) {
    if (!ref) return;
    if (!TIPOS_OK.includes(f.type)) return setError("Solo se admiten fotos (JPG, PNG, WebP), PDF y texto.");
    if (f.size > MAX) return setError("El archivo pasa de 10 MB.");
    setOcupado(true); setError("");
    try {
      const limpio = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 80);
      const objeto = `${perfil.tenant.id}/${ref}/${crypto.randomUUID()}-${limpio}`;
      const contenido = new Uint8Array(await f.arrayBuffer());
      await cola.encolar({ tipo: "adjuntar", turno_ref: ref, nombre: f.name.slice(0, 120), mime: f.type, bytes: f.size, huella: await huella(f), objeto, contenido });
      await refrescarPend();
      void enviar();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
    if (entrada.current) entrada.current.value = "";
  }
  async function abrir(objeto: string) {
    const r = await cliente.storage.from("adjuntos-turno").createSignedUrl(objeto, 120);
    if (r.error || !r.data) return setError("No se pudo abrir el archivo.");
    window.open(r.data.signedUrl, "_blank", "noopener");
  }
  async function quitar(id: string) {
    try { await llamar(cliente, "borrar_adjunto_turno", { p_id: id }); await cargar(); } catch (x) { setError((x as Error).message); }
  }

  if (!ref) return <><h1>Turno</h1><Aviso tipo="aviso">Falta indicar el turno.</Aviso><Link className="btn" href="/app/planificacion">Volver a mi planificación</Link></>;
  const tz = "Europe/Madrid";
  const marcaPendiente = (id: string): boolean | null => {
    for (const o of pend) if (o.tipo === "marcar_tarea" && o.tarea === id && o.estado === "pendiente") return o.hecha;
    return null;
  };
  const tareas = (d?.tareas ?? []).map((x) => ({ ...x, hecha: marcaPendiente(x.id) ?? x.hecha, enviando: marcaPendiente(x.id) !== null }));
  const hechas = tareas.filter((x) => x.hecha).length;
  const comentariosPend = pend.filter((o): o is Extract<VistaOperacion, { tipo: "comentar" }> => o.tipo === "comentar" && o.estado === "pendiente");
  const adjuntosPend = pend.filter((o): o is Extract<VistaOperacion, { tipo: "adjuntar" }> => o.tipo === "adjuntar" && o.estado === "pendiente");
  const rechazadas = pend.filter((o) => o.estado === "rechazada");
  const nPend = pend.filter((o) => o.estado === "pendiente").length;
  return (
    <>
      <p><Link href="/app/planificacion">‹ Mi planificación</Link></p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!conRed || nPend > 0 || desdeCache ? (
        <Aviso tipo="info" rol="status">
          <span data-testid="estado-envio">
            {!conRed ? "Sin conexión. " : ""}{desdeCache ? "Esto es lo último que se vio de este turno. " : ""}
            {nPend > 0 ? `${nPend} cambio${nPend === 1 ? "" : "s"} pendiente${nPend === 1 ? "" : "s"} de enviar: se enviará${nPend === 1 ? "" : "n"} solo al volver la red.` : ""}
          </span>
        </Aviso>
      ) : null}
      {rechazadas.map((o) => (
        <Aviso key={o.id} tipo="error">
          <span data-testid="operacion-rechazada">No se pudo enviar {o.tipo === "comentar" ? "tu comentario" : o.tipo === "adjuntar" ? `el archivo ${o.nombre}` : "una marca de tarea"}: {o.motivo}</span>{" "}
          <button type="button" className="btn btn-s" onClick={() => void cola.descartar(o.id).then(refrescarPend)}>Descartar</button>
        </Aviso>
      ))}
      {!d ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h1 data-testid="titulo-turno">{diaCorto(fechaLocal(d.inicio, tz))} {diaMes(fechaLocal(d.inicio, tz))} · {horaLocal(d.inicio, tz)} – {horaLocal(d.fin, tz)}</h1>
          <article className="tarjeta pila-s" style={{ padding: 14 }}>
            <p><strong>{d.puesto?.nombre ?? "Sin puesto"}</strong> · {d.sede}</p>
            <p className="suave">{formatearDuracion(minutosEntre(d.inicio, d.fin) - d.descanso_min)} de trabajo{d.descanso_min > 0 ? ` y ${d.descanso_min} min de descanso` : ""}</p>
            {d.proyecto ? <p data-testid="proyecto-turno"><span className="muestra-color" style={{ background: d.proyecto.color }} /><strong>{d.proyecto.nombre}</strong>{d.proyecto.cliente ? ` · ${d.proyecto.cliente}` : ""}{d.proyecto.lugar ? <><br /><span className="suave">{d.proyecto.lugar}</span></> : null}</p> : null}
            {d.nota ? <p className="pequeno">Nota: {d.nota}</p> : null}
          </article>

          <h2>Tareas {tareas.length > 0 ? <span className="suave pequeno">({hechas} de {tareas.length})</span> : null}</h2>
          {tareas.length === 0 ? <p className="suave">Este turno no tiene lista de tareas.</p> : (
            <ul className="lista-recibos" data-testid="lista-tareas" style={{ listStyle: "none", padding: 0 }}>
              {tareas.map((t) => (
                <li key={t.id} className="tarjeta" style={{ padding: 0 }}>
                  <label className="fila" style={{ minHeight: 52, padding: "8px 12px", cursor: d.rol === "trabajador" ? "pointer" : "default" }}>
                    <input type="checkbox" checked={t.hecha} disabled={d.rol !== "trabajador"} onChange={(e) => void marcar(t.id, e.target.checked)} style={{ width: 24, height: 24 }} />
                    <span style={{ textDecoration: t.hecha ? "line-through" : "none", color: t.hecha ? "var(--tinta-3)" : undefined }}>{t.texto}</span>
                    {t.enviando ? <span className="insignia neutra pequeno espacio" data-testid="tarea-pendiente">Pendiente de enviar</span> : null}
                  </label>
                </li>
              ))}
            </ul>
          )}

          <h2>Archivos</h2>
          {d.adjuntos.length === 0 && adjuntosPend.length === 0 ? <p className="suave">Sin archivos.</p> : (
            <ul className="lista-recibos" data-testid="lista-adjuntos" style={{ listStyle: "none", padding: 0 }}>
              {d.adjuntos.map((a) => (
                <li key={a.id} className="tarjeta fila" style={{ padding: 10 }}>
                  <button className="btn btn-s" onClick={() => void abrir(a.objeto)}>{a.nombre}</button>
                  <span className="suave pequeno espacio">{Math.max(1, Math.round(a.bytes / 1024))} KB</span>
                  <button className="btn btn-s btn-peligro" aria-label={`Quitar ${a.nombre}`} onClick={() => void quitar(a.id)}>Quitar</button>
                </li>
              ))}
              {adjuntosPend.map((a) => (
                <li key={a.id} className="tarjeta fila" style={{ padding: 10 }} data-testid="adjunto-pendiente">
                  <span>{a.nombre}</span>
                  <span className="suave pequeno espacio">{Math.max(1, Math.round(a.bytes / 1024))} KB</span>
                  <span className="insignia neutra pequeno">Pendiente de enviar</span>
                </li>
              ))}
            </ul>
          )}
          <div>
            <input ref={entrada} type="file" hidden id="adj" accept={TIPOS_OK.join(",")} capture="environment" onChange={(e) => e.target.files?.[0] && void subir(e.target.files[0])} />
            <label htmlFor="adj" className="btn" style={{ minHeight: 48 }} aria-disabled={ocupado}>Añadir foto o archivo</label>
          </div>

          <h2>Comentarios</h2>
          {d.comentarios.length === 0 && comentariosPend.length === 0 ? <p className="suave">Sin comentarios.</p> : (
            <ul className="lista-recibos" data-testid="lista-comentarios" style={{ listStyle: "none", padding: 0 }}>
              {d.comentarios.map((c) => (
                <li key={c.id} className="tarjeta" style={{ padding: 10, background: c.mio ? "var(--acento-suave)" : undefined }}>
                  <p className="pequeno suave">{c.mio ? "Tú" : c.rol === "gestion" ? "Gestión" : "Compañero"} · {diaMes(fechaLocal(c.en, tz))} {horaLocal(c.en, tz)}</p>
                  <p>{c.texto}</p>
                </li>
              ))}
              {comentariosPend.map((c) => (
                <li key={c.id} className="tarjeta" style={{ padding: 10, background: "var(--acento-suave)" }} data-testid="comentario-pendiente">
                  <p className="pequeno suave">Tú · pendiente de enviar</p>
                  <p>{c.texto}</p>
                </li>
              ))}
            </ul>
          )}
          <form className="pila-s" onSubmit={comentar}>
            <label htmlFor="com" className="etiqueta">Escribir un comentario</label>
            <textarea id="com" rows={3} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button type="submit" className="btn btn-primario" style={{ minHeight: 48 }} disabled={ocupado || !texto.trim()}>Enviar comentario</button>
          </form>
        </>
      )}
    </>
  );
}
