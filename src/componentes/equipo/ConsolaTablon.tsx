"use client";

// Tablón de avisos: comunicados con acuse de lectura opcional, caducidad, fijado y seguimiento de quién ha leído.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import type { Destino } from "@/equipo/tipos";
import { aErrorApi } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { SelectorDestinos, aIso, fechaHora, useDatos } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

export default function ConsolaTablon() {
  const { cliente, perfil } = useSesionLista();
  const { datos, recargar, error } = useDatos(() => equipoApi.avisos(cliente), []);
  const [nuevo, setNuevo] = useState(false);
  const [seguir, setSeguir] = useState<string | null>(null);
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="El tablón de avisos" rol={perfil.rol} />;
  return (
    <>
      <div className="cabecera-pagina"><h1>Tablón de avisos</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nuevo-aviso" onClick={() => setNuevo(true)}>Nuevo aviso</button></div>
      <p className="suave">Los avisos con correo se dejan en la cola de envío; el servidor de correo lo configura cada empresa.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && datos.length === 0 ? <div className="vacio">No hay avisos.</div> : null}
      <table className="tabla" data-testid="tabla-avisos"><thead><tr><th>Aviso</th><th>Estado</th><th>Publicado</th><th>Leídos</th><th>Acuses</th><th /></tr></thead><tbody>
        {(datos ?? []).map((a) => (
          <tr key={a.id}><td>{a.fijado ? "📌 " : ""}{a.titulo}{a.acuse_obligatorio ? " (con acuse)" : ""}</td><td>{a.estado}</td><td>{fechaHora(a.publicado_en)}</td>
            <td>{a.n_leidos}/{a.n_destinatarios}</td><td>{a.acuse_obligatorio ? `${a.n_acuses}/${a.n_destinatarios}` : "—"}</td>
            <td className="fila-envuelta"><button className="btn btn-s" onClick={() => setSeguir(a.id)}>Seguimiento</button>
              {a.estado === "publicado" ? <button className="btn btn-s" onClick={() => void equipoApi.retirarAviso(cliente, a.id).then(recargar)}>Retirar</button> : null}</td></tr>))}</tbody></table>
      {nuevo ? <NuevoAviso onCerrar={() => setNuevo(false)} onPublicado={async () => { setNuevo(false); await recargar(); }} /> : null}
      {seguir ? <Seguimiento id={seguir} onCerrar={() => setSeguir(null)} /> : null}
    </>
  );
}

function NuevoAviso({ onCerrar, onPublicado }: { onCerrar: () => void; onPublicado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [p, setP] = useState({ titulo: "", cuerpo: "", nivel: "info", sede: "", acuse: false, fijado: false, correo: false, caduca: "" });
  const [destinos, setDestinos] = useState<Destino[]>([{ tipo: "todos", ref: null }]);
  const [error, setError] = useState("");
  async function publicar() {
    try {
      await equipoApi.guardarAviso(cliente, { id: nuevoId(), titulo: p.titulo, cuerpo: p.cuerpo, nivel: p.nivel, sede_id: p.sede || null, acuse_obligatorio: p.acuse, fijado: p.fijado, enviar_correo: p.correo, caduca_en: aIso(p.caduca), publicar: true, destinos });
      await onPublicado();
    } catch (e) { setError(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo="Nuevo aviso" onCerrar={onCerrar} ancho>
      <div className="campo"><label htmlFor="a-tit">Título</label><input id="a-tit" value={p.titulo} onChange={(e) => setP({ ...p, titulo: e.target.value })} /></div>
      <div className="campo"><label htmlFor="a-cuerpo">Mensaje</label><textarea id="a-cuerpo" value={p.cuerpo} onChange={(e) => setP({ ...p, cuerpo: e.target.value })} /></div>
      <div className="rejilla2">
        <div className="campo"><label htmlFor="a-nivel">Importancia</label><select id="a-nivel" value={p.nivel} onChange={(e) => setP({ ...p, nivel: e.target.value })}><option value="info">Informativo</option><option value="importante">Importante</option><option value="urgente">Urgente</option></select></div>
        <div className="campo"><label htmlFor="a-sede">Sede</label><select id="a-sede" value={p.sede} onChange={(e) => setP({ ...p, sede: e.target.value })}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="a-cad">Caduca</label><input id="a-cad" type="datetime-local" value={p.caduca} onChange={(e) => setP({ ...p, caduca: e.target.value })} /></div>
      </div>
      <div className="fila-envuelta">
        <label className="fila"><input type="checkbox" checked={p.acuse} onChange={(e) => setP({ ...p, acuse: e.target.checked })} /> Acuse de lectura obligatorio</label>
        <label className="fila"><input type="checkbox" checked={p.fijado} onChange={(e) => setP({ ...p, fijado: e.target.checked })} /> Fijar arriba</label>
        <label className="fila"><input type="checkbox" checked={p.correo} onChange={(e) => setP({ ...p, correo: e.target.checked })} /> Encolar correo</label></div>
      <div className="etiqueta">Dirigido a</div>
      <SelectorDestinos valor={destinos} onCambio={setDestinos} />
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="publicar-aviso" disabled={!p.titulo.trim() || destinos.length === 0} onClick={() => void publicar()}>Publicar</button></div>
    </Dialogo>
  );
}

function Seguimiento({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { datos, recargar, error } = useDatos(() => equipoApi.seguimientoAviso(cliente, id), [id]);
  const [msg, setMsg] = useState("");
  return (
    <Dialogo titulo="Seguimiento del aviso" onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos ? (
        <>
          <table className="tabla" data-testid="seguimiento-aviso"><thead><tr><th>Persona</th><th>Leído</th>{datos.acuse_obligatorio ? <th>Acuse</th> : null}</tr></thead><tbody>
            {datos.destinatarios.map((d) => <tr key={d.user_id}><td>{d.nombre}</td><td>{fechaHora(d.leido_en)}</td>{datos.acuse_obligatorio ? <td>{fechaHora(d.acuse_en)}</td> : null}</tr>)}</tbody></table>
          {msg ? <Aviso tipo="info">{msg}</Aviso> : null}
          <div className="modal-pie">
            {datos.acuse_obligatorio ? <button className="btn" onClick={() => void equipoApi.recordarAviso(cliente, id).then((r) => { setMsg(`Recordatorios enviados: ${r.recordados}`); return recargar(); }).catch((e) => setMsg(aErrorApi(e).message))}>Recordar a quien falta</button> : null}
            <button className="btn" onClick={onCerrar}>Cerrar</button></div>
        </>) : <p className="suave" role="status">Cargando…</p>}
    </Dialogo>
  );
}
