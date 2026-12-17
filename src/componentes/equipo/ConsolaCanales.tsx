"use client";

// Canales y moderación: alta de canales, ajustes, retención, exportación auditable y registro de moderación.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import { mensajesAXlsx } from "@/equipo/exportar";
import { aErrorApi } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { MIME_XLSX, descargar, fechaHora, useDatos } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

export default function ConsolaCanales() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const canales = useDatos(() => equipoApi.canalesGestion(cliente), []);
  const ajuste = useDatos(() => equipoApi.ajuste(cliente), []);
  const moderacion = useDatos(() => equipoApi.moderacion(cliente), []);
  const exportaciones = useDatos(() => equipoApi.exportaciones(cliente), []);
  const [nuevo, setNuevo] = useState(false);
  const [exportando, setExportando] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="El chat de equipo" rol={perfil.rol} />;
  const a = ajuste.datos;
  const cambiar = async (d: Record<string, unknown>) => { try { await equipoApi.guardarAjuste(cliente, d); await ajuste.recargar(); } catch (e) { setMsg(aErrorApi(e).message); } };
  return (
    <>
      <div className="cabecera-pagina"><h1>Canales de chat</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nuevo-canal" onClick={() => setNuevo(true)}>Nuevo canal</button></div>
      {msg ? <Aviso tipo="error">{msg}</Aviso> : null}
      <table className="tabla" data-testid="tabla-canales"><thead><tr><th>Canal</th><th>Tipo</th><th>Miembros</th><th>Mensajes</th><th>Retención</th><th /></tr></thead><tbody>
        {(canales.datos ?? []).filter((c) => !c.archivado_en).map((c) => (
          <tr key={c.id}><td>{c.nombre}{c.solo_lectura ? " (solo lectura)" : ""}</td><td>{c.tipo}{c.automatico ? " · automático" : ""}</td><td>{c.miembros}</td><td>{c.mensajes}</td>
            <td>{c.retencion_dias ? `${c.retencion_dias} días` : "Por defecto"}</td>
            <td className="fila-envuelta"><button className="btn btn-s" onClick={() => setExportando(c.id)}>Exportar</button>
              <button className="btn btn-s" onClick={() => void equipoApi.archivarCanal(cliente, c.id).then(canales.recargar)}>Archivar</button></td></tr>))}</tbody></table>
      <h2>Ajustes del chat</h2>
      {a ? (
        <div className="pila-s" data-testid="ajustes-chat">
          <label className="fila"><input type="checkbox" checked={a.chat_activo} onChange={(e) => void cambiar({ chat_activo: e.target.checked })} /> Chat activo</label>
          <label className="fila"><input type="checkbox" checked={a.directos_activos} onChange={(e) => void cambiar({ directos_activos: e.target.checked })} /> Mensajes directos entre personas</label>
          <label className="fila"><input type="checkbox" checked={a.admin_modera_directos} onChange={(e) => void cambiar({ admin_modera_directos: e.target.checked })} /> El administrador puede moderar mensajes directos</label>
          <label className="fila"><input type="checkbox" checked={a.supervisor_modera} onChange={(e) => void cambiar({ supervisor_modera: e.target.checked })} /> Los supervisores moderan sus canales</label>
          <label className="fila">Retención de canales (días, vacío = indefinida)
            <input type="number" min={1} defaultValue={a.retencion_canal_dias ?? ""} style={{ width: 90 }} onBlur={(e) => void cambiar({ retencion_canal_dias: e.target.value ? Number(e.target.value) : null })} /></label>
          <label className="fila">Retención de directos (días)
            <input type="number" min={1} defaultValue={a.retencion_directo_dias ?? ""} style={{ width: 90 }} onBlur={(e) => void cambiar({ retencion_directo_dias: e.target.value ? Number(e.target.value) : null })} /></label>
          <button className="btn" onClick={() => void equipoApi.aplicarRetencion(cliente).then((r) => setMsg(`Retención aplicada: ${r.mensajes} mensajes y ${r.archivos} archivos purgados.`)).catch((e) => setMsg(aErrorApi(e).message))}>Aplicar retención ahora</button>
        </div>) : null}
      <h2>Registro de moderación</h2>
      <ul>{(moderacion.datos ?? []).slice(0, 20).map((m) => <li key={m.id}>{fechaHora(m.creada_en)} · {m.por} · {m.accion}{m.motivo ? ` · ${m.motivo}` : ""}</li>)}</ul>
      <h2>Exportaciones</h2>
      <ul>{(exportaciones.datos ?? []).slice(0, 20).map((x) => <li key={x.id}>{fechaHora(x.creada_en)} · {x.por} · {x.n_mensajes} mensajes · «{x.motivo}» · huella {x.huella.slice(0, 12)}</li>)}</ul>
      {nuevo ? <NuevoCanal sedes={sedes} onCerrar={() => setNuevo(false)} onCreado={async () => { setNuevo(false); await canales.recargar(); }} /> : null}
      {exportando ? <Exportar canal={exportando} onCerrar={() => { setExportando(null); void exportaciones.recargar(); }} /> : null}
    </>
  );
}

function NuevoCanal({ sedes, onCerrar, onCreado }: { sedes: { id: string; nombre: string }[]; onCerrar: () => void; onCreado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [p, setP] = useState({ nombre: "", tipo: "personalizado", sede: "", soloLectura: false });
  const [error, setError] = useState("");
  async function crear() {
    try { await equipoApi.crearCanal(cliente, { id: nuevoId(), nombre: p.nombre, tipo: p.tipo, sede_id: p.sede || null, solo_lectura: p.soloLectura }); await onCreado(); }
    catch (e) { setError(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo="Nuevo canal" onCerrar={onCerrar}>
      <div className="campo"><label htmlFor="c-nom">Nombre</label><input id="c-nom" value={p.nombre} onChange={(e) => setP({ ...p, nombre: e.target.value })} /></div>
      <div className="campo"><label htmlFor="c-tipo">Tipo</label><select id="c-tipo" value={p.tipo} onChange={(e) => setP({ ...p, tipo: e.target.value })}><option value="personalizado">Personalizado</option><option value="sede">De una sede</option><option value="general">General</option></select></div>
      {p.tipo === "sede" ? <div className="campo"><label htmlFor="c-sede">Sede</label><select id="c-sede" value={p.sede} onChange={(e) => setP({ ...p, sede: e.target.value })}><option value="">—</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
      <label className="fila"><input type="checkbox" checked={p.soloLectura} onChange={(e) => setP({ ...p, soloLectura: e.target.checked })} /> Solo lectura (solo moderadores escriben)</label>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="crear-canal" disabled={!p.nombre.trim()} onClick={() => void crear()}>Crear canal</button></div>
    </Dialogo>
  );
}

function Exportar({ canal, onCerrar }: { canal: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [res, setRes] = useState("");
  async function ir() {
    try {
      const r = await equipoApi.exportarCanal(cliente, canal, null, null, motivo.trim());
      descargar(mensajesAXlsx(r.contenido), `canal-${r.canal.replace(/[^a-z0-9]+/gi, "-")}.xlsx`, MIME_XLSX);
      setRes(`Exportados ${r.mensajes} mensajes. Huella ${r.huella.slice(0, 16)}`);
    } catch (e) { setRes(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo="Exportar canal" onCerrar={onCerrar}>
      <p className="suave">La exportación queda registrada con su motivo y la huella del contenido; el contenido no se guarda en el registro.</p>
      <div className="campo"><label htmlFor="x-mot">Motivo (obligatorio)</label><input id="x-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
      {res ? <Aviso tipo="info">{res}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button><button className="btn btn-primario" data-testid="exportar-canal" disabled={motivo.trim().length < 3} onClick={() => void ir()}>Exportar a Excel</button></div>
    </Dialogo>
  );
}
