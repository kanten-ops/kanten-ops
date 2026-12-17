"use client";

// Chat de equipo en el móvil: canales por sede, equipo o proyecto y mensajes directos. Un mensaje se guarda primero en el teléfono
// (aparece como «pendiente») y se envía con su identificador: si la respuesta se pierde y se reenvía, llega una sola vez. Los mensajes
// nuevos llegan por Supabase Realtime (el aviso lleva solo el número del mensaje; el texto se lee por la API).
import { useEffect, useMemo, useRef, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { equipoApi } from "@/equipo/api";
import { extraerMenciones, mensajesConPendientes, sugerirMenciones } from "@/equipo/logica";
import type { ArchivoEnvio, Canal, Mensaje, PersonaChat } from "@/equipo/tipos";
import { aErrorApi } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { Adjunto, BotonFoto, estilos, hora, useDatos } from "./comun";
import { nuevoId, useEquipo } from "./ProveedorEquipo";

export default function AppChat() {
  const eq = useEquipo();
  const { cliente } = useSesionLista();
  const [canalId, setCanalId] = useState<string | null>(null);
  const [directorio, setDirectorio] = useState<PersonaChat[] | null>(null);
  const [error, setError] = useState("");
  const canal = eq.canales.find((c) => c.id === canalId) ?? null;
  if (!eq.activo) return <Aviso tipo="info">El chat no está contratado en tu empresa.</Aviso>;
  if (canal) return <Conversacion canal={canal} onVolver={() => setCanalId(null)} />;
  const hay = eq.canales.filter((c) => c.tipo !== "directo");
  const directos = eq.canales.filter((c) => c.tipo === "directo");
  async function abrirDirecto(p: PersonaChat) {
    try { const id = await equipoApi.directo(cliente, p.user_id); await eq.recargar(); setDirectorio(null); setCanalId(id); } catch (e) { setError(aErrorApi(e).message); }
  }
  const fila = (c: Canal) => (
    <button key={c.id} type="button" className={estilos.canal} data-testid={`canal-${c.nombre}`} onClick={() => setCanalId(c.id)}>
      <span style={{ flex: 1 }}><strong>{c.tipo === "directo" ? c.nombre : `# ${c.nombre}`}</strong>{c.silenciado ? " 🔕" : ""}<br /><span className="pequeno suave">{c.extracto ?? "Sin mensajes"}</span></span>
      {c.no_leidos > 0 && !c.silenciado ? <span className="insignia-num" data-testid="no-leidos">{c.no_leidos}</span> : null}
      {c.menciones > 0 ? <span className="insignia-num" style={{ background: "var(--aviso)", color: "#000" }} title="Te mencionan">@</span> : null}
    </button>
  );
  return (
    <>
      <div className="fila"><h1 style={{ flex: 1 }}>Chat</h1><button className="btn btn-s" data-testid="nuevo-directo" onClick={async () => { try { setDirectorio(await equipoApi.directorio(cliente)); setError(""); } catch (e) { setError(aErrorApi(e).message); } }}>Mensaje directo</button></div>
      {!eq.conRed ? <Aviso tipo="aviso">Sin conexión: puedes escribir y se enviará al volver la red.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {directorio ? (
        <div className="tarjeta pila-s" data-testid="directorio">
          <strong>¿Con quién quieres hablar?</strong>
          {directorio.length === 0 ? <span className="suave">Los mensajes directos no están disponibles.</span> : null}
          {directorio.map((p) => <button key={p.user_id} className="btn" onClick={() => void abrirDirecto(p)}>{p.nombre} <span className="suave pequeno">({p.rol})</span></button>)}
          <button className="btn btn-s" onClick={() => setDirectorio(null)}>Cancelar</button>
        </div>
      ) : null}
      {eq.canales.length === 0 ? <div className="vacio">Todavía no estás en ningún canal.</div> : null}
      <div className="pila-s" data-testid="lista-canales">{hay.map(fila)}{directos.length ? <h2>Directos</h2> : null}{directos.map(fila)}</div>
    </>
  );
}

function Conversacion({ canal, onVolver }: { canal: Canal; onVolver: () => void }) {
  const eq = useEquipo();
  const { cliente, perfil } = useSesionLista();
  const [texto, setTexto] = useState("");
  const [adj, setAdj] = useState<{ a: ArchivoEnvio; vista: string }[]>([]);
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  const [personas, setPersonas] = useState<PersonaChat[]>([]);
  const [aviso, setAviso] = useState("");
  const fin = useRef<HTMLDivElement>(null);
  const ultimaEscritura = useRef(0);
  const { datos, recargar, error } = useDatos(async () => {
    try {
      const p = await equipoApi.mensajes(cliente, canal.id, { limite: 60 });
      await eq.guardarCache(`chat-${canal.id}`, p.mensajes);
      return { mensajes: p.mensajes, copia: false };
    } catch (e) {
      const c = await eq.leerCache<Mensaje[]>(`chat-${canal.id}`);
      if (c) return { mensajes: c.valor, copia: true };
      throw e;
    }
  }, [canal.id, eq.version]);
  useEffect(() => { void equipoApi.miembros(cliente, canal.id).then(setPersonas).catch(() => {}); }, [cliente, canal.id]);
  useEffect(() => eq.escuchar(canal.id, (e) => {
    if (e.tipo === "msg") void recargar();
    else if (e.tipo === "escribiendo") { setEscribiendo(e.nombre ?? "Alguien"); window.setTimeout(() => setEscribiendo(null), 3500); }
  }), [eq, canal.id, recargar]);
  const ultimoN = datos?.mensajes.at(-1)?.n ?? 0;
  useEffect(() => { if (ultimoN > canal.leido_hasta_n) void eq.encolar({ fn: "equipo_marcar_leido", args: { p_canal: canal.id, p_hasta_n: ultimoN } }, "Marcar leído"); }, [ultimoN]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => mensajesConPendientes(datos?.mensajes ?? [], eq.ops, canal.id, perfil.usuario, "Tú"), [datos, eq.ops, canal.id, perfil.usuario]);
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [lista.length]);
  const sug = sugerirMenciones(texto, personas.filter((p) => p.user_id !== perfil.usuario));

  async function enviar() {
    const t = texto.trim();
    if (!t && adj.length === 0) return;
    const m = extraerMenciones(t, personas);
    await eq.encolar({ fn: "equipo_enviar_mensaje", args: { p_id: nuevoId(), p_canal: canal.id, p_texto: t, p_adjuntos: adj.map((x) => x.a), p_menciones: m.ids, p_todos: m.todos, p_respuesta_a: null, p_hora_cliente: new Date().toISOString() } }, "Mensaje");
    setTexto(""); setAdj([]); setAviso("");
  }
  return (
    <div className={estilos.chat} data-testid="conversacion">
      <div className="fila">
        <button className="btn btn-s" onClick={onVolver}>← Canales</button>
        <h1 style={{ flex: 1, fontSize: 18 }}>{canal.tipo === "directo" ? canal.nombre : `# ${canal.nombre}`}</h1>
        <span className="pequeno suave" title="Conectados ahora">{eq.presentes(canal.id).length > 0 ? <><span className={estilos["punto-verde"]} /> {eq.presentes(canal.id).length}</> : null}</span>
        <button className="btn btn-s" onClick={() => void equipoApi.silenciar(cliente, canal.id, !canal.silenciado).then(() => eq.recargar()).catch((e) => setAviso(aErrorApi(e).message))}>{canal.silenciado ? "Activar avisos" : "Silenciar"}</button>
      </div>
      {datos?.copia ? <Aviso tipo="aviso">Sin conexión: mensajes guardados en el móvil.</Aviso> : null}
      {error && !datos ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className={estilos.hilo} data-testid="hilo">
        {lista.map((m) => (
          <div key={m.id} className={estilos.burbuja} data-mio={m.mio} data-pendiente={!!m.pendiente} data-mencion={m.me_mencionan} data-estado={m.estado} data-testid="mensaje">
            {!m.mio ? <div className={estilos.autor}>{m.autor_nombre}</div> : null}
            {m.respuesta_extracto ? <div className={estilos.cita}>{m.respuesta_autor}: {m.respuesta_extracto}</div> : null}
            {m.estado === "visible" ? <div className={estilos.cuerpo}>{m.texto}</div> : <div>{m.estado === "oculto" ? "Mensaje retirado por moderación" : "Mensaje eliminado"}</div>}
            {m.estado === "visible" ? m.adjuntos.map((x) => (m.pendiente ? <span key={x.id} className="pequeno">📷 foto en cola</span> : <Adjunto key={x.id} id={x.id} nombre={x.nombre} mime={x.mime} />)) : null}
            <div className={estilos.hora}>{m.pendiente ? "Pendiente de envío" : hora(m.creado_en)}{m.editado_en ? " · editado" : ""}</div>
          </div>
        ))}
        <div ref={fin} />
      </div>
      {escribiendo ? <div className="pequeno suave" role="status">{escribiendo} está escribiendo…</div> : null}
      {aviso ? <Aviso tipo="error">{aviso}</Aviso> : null}
      {!canal.puede_escribir ? <Aviso tipo="info">No puedes escribir en este canal.</Aviso> : (
        <>
          {sug.length > 0 ? <div className={estilos.sugerencias}>{sug.map((p) => <button key={p.user_id} className="btn btn-s" onClick={() => setTexto(texto.replace(/@[^\s@]*$/, `@${p.nombre} `))}>@{p.nombre}</button>)}</div> : null}
          {adj.length > 0 ? <div className={estilos.fotos}>{adj.map((f) => <img key={f.a.id} src={f.vista} alt="Foto para enviar" className={estilos.miniatura} />)}</div> : null}
          <div className={estilos.redactor}>
            <textarea value={texto} aria-label="Mensaje" placeholder="Escribe un mensaje" data-testid="redactor"
              onChange={(e) => { setTexto(e.target.value); if (Date.now() - ultimaEscritura.current > 2500) { ultimaEscritura.current = Date.now(); eq.avisarEscribiendo(canal.id, perfil.trabajadores[0]?.nombre?.split(" ")[0] ?? "Alguien"); } }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(); } }} />
            <BotonFoto etiqueta="📷" onFoto={(a, vista) => setAdj((x) => [...x, { a, vista }])} />
            <button className="btn btn-primario" data-testid="enviar-mensaje" onClick={() => void enviar()}>Enviar</button>
          </div>
        </>
      )}
    </div>
  );
}
