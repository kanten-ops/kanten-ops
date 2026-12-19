"use client";

// Integraciones: claves de la API de lectura y webhooks firmados. OpskrOn es la capa de evidencia de campo: una suite de recursos humanos, un ERP o la
// gestoría leen con una clave los fichajes aprobados, las ausencias y las horas cerradas, y reciben avisos firmados cuando algo cambia.
// Las claves y los secretos se muestran una sola vez al crearlos. La página es del administrador con segundo factor.
import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { ALCANCES, EVENTOS, integraciones, type AccesoApi, type Alcance, type ClaveApi, type EntregaWebhook, type EventoWebhook, type Webhook } from "@/integraciones/api-integraciones";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaCorta } from "@/nomina/textos";

const fecha = (iso: string | null) => (iso ? `${fechaCorta(iso)} ${iso.slice(11, 16)}` : "nunca");

export default function PaginaIntegraciones() {
  const { cliente, perfil } = useSesionLista();
  const [claves, setClaves] = useState<ClaveApi[] | null>(null);
  const [hooks, setHooks] = useState<Webhook[]>([]);
  const [entregas, setEntregas] = useState<EntregaWebhook[]>([]);
  const [accesos, setAccesos] = useState<AccesoApi[]>([]);
  const [error, setError] = useState("");
  const [secreto, setSecreto] = useState<{ titulo: string; valor: string } | null>(null);
  const [nuevaClave, setNuevaClave] = useState(false);
  const [editarHook, setEditarHook] = useState<Partial<Webhook> | null>(null);
  const [revocar, setRevocar] = useState<ClaveApi | null>(null);
  const cargar = useCallback(async () => {
    try {
      const [c, h, e, a] = await Promise.all([integraciones.claves(cliente), integraciones.webhooks(cliente), integraciones.entregas(cliente), integraciones.accesos(cliente)]);
      setClaves(c); setHooks(h); setEntregas(e); setAccesos(a); setError("");
    } catch (x) { setError((x as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);
  if (!perfil.modulos.includes("api_webhooks")) return <ModuloNoContratado nombre="La API con claves y webhooks" rol={perfil.rol} />;
  if (!(perfil.rol === "admin_tenant" && perfil.mfa)) return <Aviso tipo="info">Las claves de API y los webhooks son del administrador con segundo factor.</Aviso>;
  const vivas = (claves ?? []).filter((c) => !c.revocada_en);
  return (
    <>
      <div className="cabecera-pagina"><h1>Integraciones</h1><div className="espacio" />
        <button className="btn btn-primario" onClick={() => setNuevaClave(true)} data-testid="nueva-clave">Crear clave de API</button>
        <button className="btn" onClick={() => setEditarHook({ nombre: "", url: "https://", eventos: ["periodo.cerrado"], activo: true })} data-testid="nuevo-webhook">Añadir webhook</button></div>
      <p className="suave">Una suite de recursos humanos, un ERP o tu gestoría pueden leer los fichajes aprobados, las ausencias y las horas de los periodos cerrados con una clave, y recibir un aviso firmado cuando se cierra un periodo o se aprueba una ausencia. No se envían nombres: solo la referencia interna y el código de empleado de la ficha de nómina. La documentación completa está en <code>docs/integraciones/openapi.yaml</code> y el conector de ejemplo en <code>scripts/conector-gestoria</code>.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {secreto ? <Aviso tipo="aviso" rol="alert"><strong>{secreto.titulo}</strong> Guárdalo ahora: no se vuelve a mostrar. <code data-testid="secreto-nuevo" style={{ wordBreak: "break-all" }}>{secreto.valor}</code>{" "}
        <button className="btn btn-s" onClick={() => setSecreto(null)}>Ya lo he guardado</button></Aviso> : null}

      <h2>Claves de API</h2>
      {claves === null ? <p role="status" className="suave">Cargando…</p> : claves.length === 0 ? <p className="suave">Todavía no hay claves.</p> : (
        <div style={{ overflowX: "auto" }}><table className="tabla" data-testid="tabla-claves"><thead><tr><th>Nombre</th><th>Prefijo</th><th>Alcances</th><th>Ritmo</th><th>Caduca</th><th>Último uso</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{claves.map((c) => (
            <tr key={c.id}><td>{c.nombre}</td><td><code>{c.prefijo}</code></td><td>{c.alcances.join(", ")}</td><td>{c.limite_min} por minuto</td><td>{fecha(c.caduca_en)}</td><td>{fecha(c.ultimo_uso)} ({c.usos})</td>
              <td>{c.revocada_en ? <span className="insignia neutra" title={c.motivo_revocacion ?? ""}>Revocada</span> : new Date(c.caduca_en) < new Date() ? <span className="insignia aviso">Caducada</span> : <span className="insignia">Activa</span>}</td>
              <td>{c.revocada_en ? null : <button className="btn btn-s btn-peligro" onClick={() => setRevocar(c)}>Revocar</button>}</td></tr>
          ))}</tbody></table></div>
      )}
      {vivas.length > 0 ? <p className="ayuda">La clave se envía como <code>Authorization: Bearer &lt;clave&gt;</code>. Revocar una clave la inutiliza al instante.</p> : null}

      <h2>Webhooks</h2>
      {hooks.length === 0 ? <p className="suave">Todavía no hay webhooks.</p> : (
        <div style={{ overflowX: "auto" }}><table className="tabla" data-testid="tabla-webhooks"><thead><tr><th>Nombre</th><th>Dirección</th><th>Eventos</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{hooks.map((h) => (
            <tr key={h.id}><td>{h.nombre}</td><td style={{ wordBreak: "break-all" }}>{h.url}</td><td>{h.eventos.join(", ")}</td><td>{h.activo ? <span className="insignia">Activo</span> : <span className="insignia neutra">Desactivado</span>}</td>
              <td className="fila-envuelta">
                <button className="btn btn-s" onClick={() => setEditarHook(h)}>Editar</button>
                <button className="btn btn-s" onClick={() => void integraciones.probarWebhook(cliente, h.id).then(cargar).catch((e: Error) => setError(e.message))}>Enviar prueba</button>
                <button className="btn btn-s" onClick={() => void integraciones.rotarSecreto(cliente, h.id, 24).then((r) => { setSecreto({ titulo: `Nuevo secreto de «${h.nombre}» (el anterior sigue valiendo 24 horas).`, valor: r.secreto }); return cargar(); }).catch((e: Error) => setError(e.message))}>Rotar secreto</button></td></tr>
          ))}</tbody></table></div>
      )}
      <p className="ayuda">Cada aviso lleva la cabecera <code>X-OpskrOn-Firma</code> (HMAC-SHA256 del instante y del cuerpo). Si no se responde con un 2xx, se reintenta 8 veces a lo largo de unos 3 días.</p>

      <h2>Últimos avisos enviados</h2>
      {entregas.length === 0 ? <p className="suave">Aún no se ha enviado ningún aviso.</p> : (
        <div style={{ overflowX: "auto" }}><table className="tabla"><thead><tr><th>Evento</th><th>Creado</th><th>Estado</th><th>Intentos</th><th>Respuesta</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{entregas.map((e) => (
            <tr key={e.id}><td>{e.evento}</td><td>{fecha(e.creada_en)}</td><td>{e.estado === "entregada" ? "Entregada" : e.estado === "agotada" ? "Agotada" : "Pendiente"}</td><td>{e.intentos}</td><td>{e.ultimo_status ?? ""} {e.ultimo_error ?? ""}</td>
              <td>{e.estado === "agotada" ? <button className="btn btn-s" onClick={() => void integraciones.reintentar(cliente, e.id).then(cargar).catch((x: Error) => setError(x.message))}>Reintentar</button> : null}</td></tr>
          ))}</tbody></table></div>
      )}

      <h2>Últimas llamadas a la API</h2>
      {accesos.length === 0 ? <p className="suave">Todavía no hay llamadas.</p> : (
        <div style={{ overflowX: "auto" }}><table className="tabla"><thead><tr><th>Cuándo</th><th>Clave</th><th>Ruta</th><th>Resultado</th><th>Filas</th></tr></thead>
          <tbody>{accesos.map((a) => <tr key={a.id}><td>{fecha(a.en)}</td><td><code>{claves?.find((c) => c.id === a.clave_id)?.prefijo ?? "—"}</code></td><td>{a.ruta}</td><td>{a.resultado}</td><td>{a.n_filas ?? ""}</td></tr>)}</tbody></table></div>
      )}

      {nuevaClave ? <DialogoClave onCerrar={() => setNuevaClave(false)} onCreada={async (clave, nombre) => { setNuevaClave(false); setSecreto({ titulo: `Clave «${nombre}».`, valor: clave }); await cargar(); }} /> : null}
      {editarHook ? <DialogoWebhook inicial={editarHook} onCerrar={() => setEditarHook(null)} onGuardado={async (r, nombre) => { setEditarHook(null); if (r.secreto) setSecreto({ titulo: `Secreto del webhook «${nombre}».`, valor: r.secreto }); await cargar(); }} /> : null}
      {revocar ? <DialogoRevocar clave={revocar} onCerrar={() => setRevocar(null)} onHecho={async () => { setRevocar(null); await cargar(); }} /> : null}
    </>
  );
}

function DialogoClave({ onCerrar, onCreada }: { onCerrar: () => void; onCreada: (clave: string, nombre: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [nombre, setNombre] = useState("");
  const [alcances, setAlcances] = useState<Alcance[]>(["fichajes", "ausencias", "horas"]);
  const [dias, setDias] = useState(365);
  const [limite, setLimite] = useState(60);
  const [error, setError] = useState("");
  async function crear(e: FormEvent) {
    e.preventDefault();
    try { const r = await integraciones.crearClave(cliente, { nombre: nombre.trim(), alcances, dias, limite }); await onCreada(r.clave, nombre.trim()); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Crear clave de API" onCerrar={onCerrar}>
      <form className="pila" onSubmit={crear} data-testid="form-clave">
        <div className="campo"><label htmlFor="ck-n">Nombre (para qué sistema es)</label><input id="ck-n" required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Qué puede leer</legend>
          {ALCANCES.map((a) => (
            <label key={a.id} className="fila"><input type="checkbox" checked={alcances.includes(a.id)} onChange={(e) => setAlcances(e.target.checked ? [...alcances, a.id] : alcances.filter((x) => x !== a.id))} /> <span><strong>{a.titulo}</strong> <span className="ayuda">{a.ayuda}</span></span></label>
          ))}</fieldset>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ck-d">Caduca en (días, de 1 a 730)</label><input id="ck-d" type="number" min={1} max={730} value={dias} onChange={(e) => setDias(Number(e.target.value))} /></div>
          <div className="campo"><label htmlFor="ck-l">Llamadas por minuto (de 1 a 600)</label><input id="ck-l" type="number" min={1} max={600} value={limite} onChange={(e) => setLimite(Number(e.target.value))} /></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={!nombre.trim() || alcances.length === 0}>Crear clave</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoWebhook({ inicial, onCerrar, onGuardado }: { inicial: Partial<Webhook>; onCerrar: () => void; onGuardado: (r: { secreto?: string }, nombre: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [h, setH] = useState<Partial<Webhook>>(inicial);
  const [error, setError] = useState("");
  const eventos = h.eventos ?? [];
  async function guardar(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await integraciones.guardarWebhook(cliente, { id: h.id, nombre: (h.nombre ?? "").trim(), url: (h.url ?? "").trim(), eventos, activo: h.activo ?? true });
      await onGuardado(r, (h.nombre ?? "").trim());
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={h.id ? `Editar «${h.nombre}»` : "Añadir webhook"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar} data-testid="form-webhook">
        <div className="campo"><label htmlFor="wh-n">Nombre</label><input id="wh-n" required maxLength={60} value={h.nombre ?? ""} onChange={(e) => setH({ ...h, nombre: e.target.value })} /></div>
        <div className="campo"><label htmlFor="wh-u">Dirección (https y pública)</label><input id="wh-u" type="url" required maxLength={500} value={h.url ?? ""} onChange={(e) => setH({ ...h, url: e.target.value })} />
          <p className="ayuda">No se admiten direcciones locales, IP ni redes privadas.</p></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Avisar cuando</legend>
          {EVENTOS.map((ev) => (
            <label key={ev.id} className="fila"><input type="checkbox" checked={eventos.includes(ev.id)} onChange={(e) => setH({ ...h, eventos: (e.target.checked ? [...eventos, ev.id] : eventos.filter((x) => x !== ev.id)) as EventoWebhook[] })} /> {ev.titulo}</label>
          ))}</fieldset>
        {h.id ? <label className="fila"><input type="checkbox" checked={h.activo ?? true} onChange={(e) => setH({ ...h, activo: e.target.checked })} /> Activo</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={eventos.length === 0}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoRevocar({ clave, onCerrar, onHecho }: { clave: ClaveApi; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try { await integraciones.revocarClave(cliente, clave.id, motivo.trim()); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Revocar «${clave.nombre}»`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <p>La clave <code>{clave.prefijo}</code> dejará de funcionar ahora mismo y no se puede reactivar. El motivo queda en la auditoría de la empresa.</p>
        <div className="campo"><label htmlFor="rv-m">Motivo (de 5 a 300 caracteres)</label><input id="rv-m" required minLength={5} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-peligro" disabled={motivo.trim().length < 5}>Revocar clave</button></div>
      </form>
    </Dialogo>
  );
}
