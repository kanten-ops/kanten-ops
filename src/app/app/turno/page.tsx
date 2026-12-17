"use client";

import { Suspense, useCallback, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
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

  const cargar = useCallback(async () => {
    if (!ref) return;
    try { setD(await llamar<DetalleTurno>(cliente, "detalle_turno", { p_turno_ref: ref })); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente, ref]);
  useCargaDiferida(cargar);

  async function marcar(id: string, hecha: boolean) {
    setD((x) => x && { ...x, tareas: x.tareas.map((t) => (t.id === id ? { ...t, hecha } : t)) });
    try { await llamar(cliente, "marcar_tarea", { p_tarea: id, p_hecha: hecha }); await cargar(); } catch (e) { setError((e as Error).message); await cargar(); }
  }
  async function comentar(e: FormEvent) {
    e.preventDefault();
    if (!ref || !texto.trim()) return;
    setOcupado(true);
    try { await llamar(cliente, "comentar_turno", { p_turno_ref: ref, p_texto: texto.trim() }); setTexto(""); await cargar(); } catch (x) { setError((x as Error).message); }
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
      const sube = await cliente.storage.from("adjuntos-turno").upload(objeto, f, { contentType: f.type, upsert: false });
      if (sube.error) throw new Error(`No se pudo subir el archivo: ${sube.error.message}`);
      await llamar(cliente, "adjuntar_a_turno", { p_turno_ref: ref, p_nombre: f.name.slice(0, 120), p_mime: f.type, p_bytes: f.size, p_huella: await huella(f), p_objeto: objeto });
      await cargar();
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
  const hechas = d?.tareas.filter((t) => t.hecha).length ?? 0;
  return (
    <>
      <p><Link href="/app/planificacion">‹ Mi planificación</Link></p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!d ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h1 data-testid="titulo-turno">{diaCorto(fechaLocal(d.inicio, tz))} {diaMes(fechaLocal(d.inicio, tz))} · {horaLocal(d.inicio, tz)} – {horaLocal(d.fin, tz)}</h1>
          <article className="tarjeta pila-s" style={{ padding: 14 }}>
            <p><strong>{d.puesto?.nombre ?? "Sin puesto"}</strong> · {d.sede}</p>
            <p className="suave">{formatearDuracion(minutosEntre(d.inicio, d.fin) - d.descanso_min)} de trabajo{d.descanso_min > 0 ? ` y ${d.descanso_min} min de descanso` : ""}</p>
            {d.proyecto ? <p data-testid="proyecto-turno"><span className="muestra-color" style={{ background: d.proyecto.color }} /><strong>{d.proyecto.nombre}</strong>{d.proyecto.cliente ? ` · ${d.proyecto.cliente}` : ""}{d.proyecto.lugar ? <><br /><span className="suave">{d.proyecto.lugar}</span></> : null}</p> : null}
            {d.nota ? <p className="pequeno">Nota: {d.nota}</p> : null}
          </article>

          <h2>Tareas {d.tareas.length > 0 ? <span className="suave pequeno">({hechas} de {d.tareas.length})</span> : null}</h2>
          {d.tareas.length === 0 ? <p className="suave">Este turno no tiene lista de tareas.</p> : (
            <ul className="lista-recibos" data-testid="lista-tareas" style={{ listStyle: "none", padding: 0 }}>
              {d.tareas.map((t) => (
                <li key={t.id} className="tarjeta" style={{ padding: 0 }}>
                  <label className="fila" style={{ minHeight: 52, padding: "8px 12px", cursor: d.rol === "trabajador" ? "pointer" : "default" }}>
                    <input type="checkbox" checked={t.hecha} disabled={d.rol !== "trabajador"} onChange={(e) => void marcar(t.id, e.target.checked)} style={{ width: 24, height: 24 }} />
                    <span style={{ textDecoration: t.hecha ? "line-through" : "none", color: t.hecha ? "var(--tinta-3)" : undefined }}>{t.texto}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}

          <h2>Archivos</h2>
          {d.adjuntos.length === 0 ? <p className="suave">Sin archivos.</p> : (
            <ul className="lista-recibos" data-testid="lista-adjuntos" style={{ listStyle: "none", padding: 0 }}>
              {d.adjuntos.map((a) => (
                <li key={a.id} className="tarjeta fila" style={{ padding: 10 }}>
                  <button className="btn btn-s" onClick={() => void abrir(a.objeto)}>{a.nombre}</button>
                  <span className="suave pequeno espacio">{Math.max(1, Math.round(a.bytes / 1024))} KB</span>
                  <button className="btn btn-s btn-peligro" aria-label={`Quitar ${a.nombre}`} onClick={() => void quitar(a.id)}>Quitar</button>
                </li>
              ))}
            </ul>
          )}
          <div>
            <input ref={entrada} type="file" hidden id="adj" accept={TIPOS_OK.join(",")} capture="environment" onChange={(e) => e.target.files?.[0] && void subir(e.target.files[0])} />
            <label htmlFor="adj" className="btn" style={{ minHeight: 48 }} aria-disabled={ocupado}>Añadir foto o archivo</label>
          </div>

          <h2>Comentarios</h2>
          {d.comentarios.length === 0 ? <p className="suave">Sin comentarios.</p> : (
            <ul className="lista-recibos" data-testid="lista-comentarios" style={{ listStyle: "none", padding: 0 }}>
              {d.comentarios.map((c) => (
                <li key={c.id} className="tarjeta" style={{ padding: 10, background: c.mio ? "var(--acento-suave)" : undefined }}>
                  <p className="pequeno suave">{c.mio ? "Tú" : c.rol === "gestion" ? "Gestión" : "Compañero"} · {diaMes(fechaLocal(c.en, tz))} {horaLocal(c.en, tz)}</p>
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
