"use client";

// Tareas de la persona: del día, con lista de comprobación, foto, nota y firma si la tarea las pide. Todo lo que hace se guarda
// primero en el teléfono (cola cifrada) y se envía solo al haber red; el servidor reconoce un envío repetido y no lo duplica.
import { useMemo, useRef, useState } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import Aviso from "@/componentes/ui/Aviso";
import FirmaTactil, { type ManejadorFirma } from "@/componentes/activos/FirmaTactil";
import { equipoApi } from "@/equipo/api";
import { faltaParaCompletar, ordenarTareas, superponerOperaciones, textoVencimiento } from "@/equipo/logica";
import type { ArchivoEnvio, MiTarea } from "@/equipo/tipos";
import { useAhora } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { Estado, Prioridad, estilos, useDatos, BotonFoto } from "./comun";
import { nuevoId, useEquipo } from "./ProveedorEquipo";

export function useMisTareas() {
  const { cliente } = useSesionLista();
  const eq = useEquipo();
  const { datos, error, recargar } = useDatos(async () => {
    try {
      const t = await equipoApi.misTareas(cliente);
      await eq.guardarCache("tareas", t);
      return { lista: t, copia: null as number | null };
    } catch (e) {
      const c = await eq.leerCache<MiTarea[]>("tareas");
      if (c) return { lista: c.valor, copia: c.guardado };
      throw e;
    }
  }, [eq.version, eq.conRed]);
  const tareas = useMemo(() => (datos ? ordenarTareas(superponerOperaciones(datos.lista, eq.ops)) : null), [datos, eq.ops]);
  return { tareas, error, recargar, copia: datos?.copia ?? null };
}

export default function AppTareas() {
  const eq = useEquipo();
  const { tareas, error, copia } = useMisTareas();
  const ahora = useAhora();
  const [abierta, setAbierta] = useState<string | null>(null);
  if (!eq.activo) return <Aviso tipo="info">Tareas y avisos no están contratados en tu empresa.</Aviso>;
  const pendientes = (tareas ?? []).filter((t) => t.mi_estado === "pendiente" || t.mi_estado === "en_curso");
  const cerradas = (tareas ?? []).filter((t) => !(t.mi_estado === "pendiente" || t.mi_estado === "en_curso"));
  return (
    <>
      <h1>Mis tareas</h1>
      {copia ? <Aviso tipo="aviso">Sin conexión: lo que ves es la copia guardada en el móvil. Lo que hagas se enviará al volver la red.</Aviso> : null}
      {error && !tareas ? <Aviso tipo="error">{error}</Aviso> : null}
      {eq.apartadas.map((a) => (
        <div key={a.id} className="alerta error" role="alert"><div style={{ flex: 1 }}><strong>{a.etiqueta}</strong>: el servidor no la aceptó. {a.motivo}</div>
          <button className="btn btn-s" onClick={() => void eq.reintentar(a.id)}>Reintentar</button><button className="btn btn-s" onClick={() => void eq.descartar(a.id)}>Descartar</button></div>
      ))}
      {tareas === null ? <p className="suave" role="status">Cargando…</p> : pendientes.length === 0 ? <div className="vacio" data-testid="sin-tareas">No tienes tareas pendientes.</div> : null}
      <div className="pila" data-testid="lista-tareas">
        {pendientes.map((t) => <TarjetaTarea key={t.id} t={t} ahora={ahora} abierta={abierta === t.id} onAbrir={() => setAbierta(abierta === t.id ? null : t.id)} />)}
      </div>
      {cerradas.length > 0 ? <h2>Hechas recientemente</h2> : null}
      <div className="pila">{cerradas.map((t) => <TarjetaTarea key={t.id} t={t} ahora={ahora} abierta={abierta === t.id} onAbrir={() => setAbierta(abierta === t.id ? null : t.id)} />)}</div>
    </>
  );
}

function TarjetaTarea({ t, ahora, abierta, onAbrir }: { t: MiTarea; ahora: number; abierta: boolean; onAbrir: () => void }) {
  const eq = useEquipo();
  const [nota, setNota] = useState("");
  const [fotos, setFotos] = useState<{ a: ArchivoEnvio; vista: string }[]>([]);
  const [firmaId] = useState(nuevoId);
  const [hayFirma, setHayFirma] = useState(false);
  const [rechazo, setRechazo] = useState("");
  const [comentario, setComentario] = useState("");
  const [msg, setMsg] = useState("");
  const firmaRef = useRef<ManejadorFirma>(null);
  const venc = textoVencimiento(t.vence_en, ahora);
  const cerrada = t.mi_estado === "hecha" || t.mi_estado === "rechazada";
  const falta = faltaParaCompletar(t, { nota, fotos: fotos.length, firma: hayFirma });
  const hora = () => new Date().toISOString();
  const pend = (f: string) => eq.ops.some((o) => o.fn === f && "p_tarea" in o.args && o.args.p_tarea === t.id);
  const sinEnviar = pend("equipo_tarea_completar") || pend("equipo_tarea_item") || pend("equipo_tarea_rechazar");


  async function marcar(itemId: string, hecho: boolean) {
    const item = t.items.find((i) => i.id === itemId)!;
    if (hecho && (item.foto_obligatoria || item.nota_obligatoria)) { setMsg(`«${item.texto}» pide ${[item.foto_obligatoria ? "una foto" : "", item.nota_obligatoria ? "una nota" : ""].filter(Boolean).join(" y ")}: usa el botón del punto.`); return; }
    await eq.encolar({ fn: "equipo_tarea_item", args: { p_evento: nuevoId(), p_tarea: t.id, p_item: itemId, p_hecho: hecho, p_nota: null, p_fotos: [], p_hora_cliente: hora() } }, `Punto de «${t.titulo}»`);
  }
  async function marcarConPrueba(itemId: string, foto: ArchivoEnvio | null, texto: string | null) {
    await eq.encolar({ fn: "equipo_tarea_item", args: { p_evento: nuevoId(), p_tarea: t.id, p_item: itemId, p_hecho: true, p_nota: texto, p_fotos: foto ? [foto] : [], p_hora_cliente: hora() } }, `Punto de «${t.titulo}»`);
  }
  async function completar() {
    if (!falta.ok) { setMsg(`Falta: ${falta.faltan.join(", ")}.`); return; }
    const f = firmaRef.current?.exportar();
    await eq.encolar({ fn: "equipo_tarea_completar", args: { p_evento: nuevoId(), p_tarea: t.id, p_nota: nota.trim() || null, p_fotos: fotos.map((x) => x.a), p_firma: f ? { id: firmaId, png: f.png, nombre: "Firma" } : null, p_hora_cliente: hora() } }, `Completar «${t.titulo}»`);
    setFotos([]); setNota("");
  }

  return (
    <article className={estilos.tarea} data-vencida={t.vencida} data-hecha={t.mi_estado === "hecha"} data-testid={`tarea-${t.titulo}`}>
      <div className={estilos.cabecera}>
        <button type="button" className={estilos.titulo} onClick={onAbrir} aria-expanded={abierta} style={{ textAlign: "left", background: "none", border: 0, font: "inherit", fontWeight: 700, padding: 0, cursor: "pointer" }}>{t.titulo}</button>
        <Prioridad p={t.prioridad} /><Estado e={t.mi_estado} />
      </div>
      <div className="pequeno suave">{venc.texto}{t.mision ? ` · Misión: ${t.mision}` : ""}{t.items.length ? ` · ${t.items.filter((i) => i.hecho).length}/${t.items.length} puntos` : ""}{sinEnviar ? " · pendiente de envío" : ""}</div>
      {abierta ? (
        <div className="pila-s">
          {t.descripcion ? <p className={estilos.cuerpo}>{t.descripcion}</p> : null}
          {t.mi_estado === "rechazada" ? <Aviso tipo="aviso">Rechazaste esta tarea: {t.rechazo_motivo ?? "sin motivo"}. Tu responsable decidirá.</Aviso> : null}
          {t.verificada ? <Aviso tipo="ok">Tu responsable la ha dado por buena.</Aviso> : null}
          {t.items.map((i) => (
            <div key={i.id} className={estilos.punto}>
              <input type="checkbox" checked={i.hecho} disabled={cerrada} aria-label={i.texto} onChange={(e) => void marcar(i.id, e.target.checked)} />
              <div style={{ flex: 1 }}>
                <div>{i.texto}{i.obligatorio ? "" : " (opcional)"}</div>
                {(i.foto_obligatoria || i.nota_obligatoria) && !i.hecho && !cerrada ? <PruebaPunto foto={i.foto_obligatoria} nota={i.nota_obligatoria} onListo={(f, n) => void marcarConPrueba(i.id, f, n)} /> : null}
              </div>
            </div>
          ))}
          {!cerrada ? (
            <>
              <div className="campo"><label htmlFor={`nota-${t.id}`}>Nota{t.nota_obligatoria ? " (obligatoria)" : ""}</label><textarea id={`nota-${t.id}`} value={nota} onChange={(e) => setNota(e.target.value)} /></div>
              <div className={estilos.fotos}>
                {fotos.map((f) => <img key={f.a.id} src={f.vista} alt="Foto de la tarea" className={estilos.miniatura} />)}
                <BotonFoto etiqueta={t.foto_obligatoria ? "Añadir foto (obligatoria)" : "Añadir foto"} onFoto={(a, vista) => setFotos((x) => [...x, { a, vista }])} />
              </div>
              {t.firma !== "no" ? <div><div className="etiqueta">Firma{t.firma === "obligatoria" ? " (obligatoria)" : ""}</div><FirmaTactil ref={firmaRef} etiqueta="Firma de la tarea" alCambiar={setHayFirma} /></div> : null}
              {msg ? <Aviso tipo="aviso">{msg}</Aviso> : null}
              <div className="fila-envuelta">
                <button className="btn btn-primario" onClick={() => void completar()} data-testid="completar-tarea">Completar tarea</button>
                {t.mi_estado === "pendiente" ? <button className="btn" onClick={() => void eq.encolar({ fn: "equipo_tarea_iniciar", args: { p_evento: nuevoId(), p_tarea: t.id, p_hora_cliente: hora() } }, `Empezar «${t.titulo}»`)}>Empezar</button> : null}
              </div>
              <div className="fila"><input value={rechazo} onChange={(e) => setRechazo(e.target.value)} placeholder="Motivo si no puedes hacerla" aria-label="Motivo del rechazo" />
                <button className="btn btn-peligro" disabled={rechazo.trim().length < 3} onClick={() => void eq.encolar({ fn: "equipo_tarea_rechazar", args: { p_evento: nuevoId(), p_tarea: t.id, p_motivo: rechazo.trim(), p_hora_cliente: hora() } }, `Rechazar «${t.titulo}»`)}>Rechazar</button></div>
            </>
          ) : null}
          {t.comentarios.map((c) => <div key={c.id} className={estilos.cita}><strong>{c.autor}</strong>: {c.texto}</div>)}
          <div className="fila"><input value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Comentar" aria-label="Comentario" />
            <button className="btn btn-s" disabled={!comentario.trim()} onClick={() => { void eq.encolar({ fn: "equipo_tarea_comentar", args: { p_evento: nuevoId(), p_tarea: t.id, p_texto: comentario.trim(), p_hora_cliente: hora() } }, "Comentario"); setComentario(""); }}>Enviar</button></div>
        </div>
      ) : null}
    </article>
  );
}

function PruebaPunto({ foto, nota, onListo }: { foto: boolean; nota: boolean; onListo: (f: ArchivoEnvio | null, n: string | null) => void }) {
  const [f, setF] = useState<ArchivoEnvio | null>(null);
  const [n, setN] = useState("");
  const ok = (!foto || f) && (!nota || n.trim());
  return (
    <div className="fila-envuelta" style={{ marginTop: 6 }}>
      {foto ? <BotonFoto etiqueta={f ? "Foto lista" : "Foto del punto"} onFoto={(a) => setF(a)} /> : null}
      {nota ? <input value={n} onChange={(e) => setN(e.target.value)} placeholder="Nota del punto" aria-label="Nota del punto" /> : null}
      <button className="btn btn-s" disabled={!ok} onClick={() => onListo(f, n.trim() || null)}>Marcar hecho</button>
    </div>
  );
}

/** Tareas pendientes del día para el Inicio. */
export function TareasHoy() {
  const eq = useEquipo();
  const { tareas } = useMisTareas();
  const ahora = useAhora();
  if (!eq.activo) return null;
  const hoy = (tareas ?? []).filter((t) => t.mi_estado === "pendiente" || t.mi_estado === "en_curso");
  return (
    <section aria-labelledby="h-tareas" className="pila" data-testid="tareas-hoy">
      <h2 id="h-tareas">Tareas de hoy{hoy.length ? ` (${hoy.length})` : ""}</h2>
      {tareas !== null && hoy.length === 0 ? <div className="vacio">No tienes tareas pendientes.</div> : null}
      {hoy.slice(0, 4).map((t) => (
        <EnlaceApp key={t.id} href="/app/tareas" className={estilos.tarea} style={{ textDecoration: "none", color: "inherit" }}>
          <div className={estilos.cabecera}><span className={estilos.titulo}>{t.titulo}</span><Prioridad p={t.prioridad} /><Estado e={t.mi_estado} /></div>
          <div className="pequeno suave">{textoVencimiento(t.vence_en, ahora).texto}</div>
        </EnlaceApp>
      ))}
      {hoy.length > 0 ? <EnlaceApp className="btn" href="/app/tareas">Ver todas mis tareas</EnlaceApp> : null}
    </section>
  );
}
