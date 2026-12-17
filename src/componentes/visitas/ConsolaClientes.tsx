"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import type { ClienteFinal, Inmueble } from "@/activos/tipos";
import { obtenerPosicion } from "@/visitas/posicion";

export default function ConsolaClientes() {
  const { perfil, cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [clientes, setClientes] = useState<ClienteFinal[] | null>(null);
  const [inmuebles, setInmuebles] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [formCliente, setFormCliente] = useState<ClienteFinal | "nuevo" | null>(null);
  const [formInmueble, setFormInmueble] = useState<{ inm: Inmueble | null; cliente: ClienteFinal } | null>(null);
  const [enlace, setEnlace] = useState<{ cliente: string; url: string } | null>(null);
  const puede = perfil.rol === "admin_tenant" ? perfil.mfa : true;

  const recargar = useCallback(async () => {
    try {
      const [c, i] = await Promise.all([leer<ClienteFinal>(cliente.from("act_clientes").select("*").order("nombre")), leer<Inmueble>(cliente.from("act_inmuebles").select("*").order("nombre"))]);
      setClientes(c); setInmuebles(i); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(recargar);

  async function verEnlace(c: ClienteFinal, regenerar: boolean) {
    try {
      const t = await llamar<string>(cliente, "act_enlace_portal", { p_cliente: c.id, p_regenerar: regenerar });
      setEnlace({ cliente: c.nombre, url: `${window.location.origin}/v/?p=${t}` });
      await recargar();
    } catch (e) { setError((e as Error).message); }
  }

  if (!perfil.modulos.includes("visitas")) return <Aviso tipo="info">El módulo de visitas no está contratado.</Aviso>;
  return (
    <div className="pila" data-testid="consola-clientes">
      <div className="cabecera-pagina"><h1>Clientes e inmuebles</h1><div className="espacio" />{puede ? <button className="btn btn-primario" onClick={() => setFormCliente("nuevo")}><IcoMas width={16} height={16} /> Nuevo cliente</button> : null}</div>
      <p className="suave">Los clientes finales son a quienes das servicio. Cada uno tiene sus inmuebles, donde se hacen las visitas, y un enlace de portal para ver el historial de sus informes.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {clientes === null ? <p role="status" className="suave">Cargando…</p> : clientes.length === 0 ? <div className="vacio">Todavía no hay clientes.</div> : clientes.map((c) => {
        const mios = inmuebles.filter((i) => i.cliente_id === c.id);
        return (
          <section key={c.id} className="tarjeta pila-s" data-testid="tarjeta-cliente">
            <div className="fila" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <div><h2 style={{ margin: 0 }}>{c.nombre}{!c.activo ? " (archivado)" : ""}</h2><div className="suave">{[c.contacto, c.telefono, c.correo].filter(Boolean).join(" · ") || "Sin datos de contacto"}</div></div>
              <div className={estilos.acciones}>
                {puede ? <button className="btn btn-s" onClick={() => setFormCliente(c)}>Editar</button> : null}
                {puede ? <button className="btn btn-s" onClick={() => setFormInmueble({ inm: null, cliente: c })}>Nuevo inmueble</button> : null}
                {puede ? <button className="btn btn-s" onClick={() => void verEnlace(c, false)}>Enlace del portal</button> : null}
              </div>
            </div>
            {mios.length === 0 ? <p className="suave">Sin inmuebles.</p> : (
              <table className="tabla"><thead><tr><th>Inmueble</th><th>Dirección</th><th>Sede</th><th>Zona de llegada</th>{puede ? <th /> : null}</tr></thead>
                <tbody>{mios.map((i) => <tr key={i.id}><td>{i.nombre}</td><td>{i.direccion ?? "—"}</td><td>{sedes.find((s) => s.id === i.sede_id)?.nombre ?? "—"}</td><td>{i.latitud !== null ? `${i.radio_m} m` : "Sin coordenadas"}</td>{puede ? <td><button className="btn btn-s" onClick={() => setFormInmueble({ inm: i, cliente: c })}>Editar</button></td> : null}</tr>)}</tbody></table>
            )}
          </section>
        );
      })}
      {formCliente ? <FormCliente c={formCliente === "nuevo" ? null : formCliente} onCerrar={() => setFormCliente(null)} onHecho={async () => { setFormCliente(null); await recargar(); }} /> : null}
      {formInmueble ? <FormInmueble inm={formInmueble.inm} c={formInmueble.cliente} onCerrar={() => setFormInmueble(null)} onHecho={async () => { setFormInmueble(null); await recargar(); }} /> : null}
      {enlace ? (
        <Dialogo titulo={`Portal de ${enlace.cliente}`} onCerrar={() => setEnlace(null)}>
          <p>Quien tenga este enlace ve el historial de visitas y los informes de los inmuebles de este cliente. No pide contraseña: compártelo solo con el cliente.</p>
          <input readOnly value={enlace.url} aria-label="Enlace del portal" onFocus={(e) => e.currentTarget.select()} data-testid="enlace-portal" />
          <div className="modal-pie">
            <button className="btn btn-peligro" onClick={() => { const c = clientes?.find((x) => x.nombre === enlace.cliente); if (c) void verEnlace(c, true); }}>Generar otro (anula este)</button>
            <button className="btn" onClick={() => void navigator.clipboard?.writeText(enlace.url)}>Copiar</button>
            <button className="btn btn-primario" onClick={() => setEnlace(null)}>Cerrar</button>
          </div>
        </Dialogo>
      ) : null}
    </div>
  );
}

function FormCliente({ c, onCerrar, onHecho }: { c: ClienteFinal | null; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ nombre: c?.nombre ?? "", contacto: c?.contacto ?? "", telefono: c?.telefono ?? "", correo: c?.correo ?? "", notas: c?.notas ?? "", activo: c?.activo ?? true });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault(); setGuardando(true); setError("");
    try { await llamar(cliente, "act_guardar_cliente", { p_id: c?.id ?? uuidV4(), p_nombre: f.nombre, p_contacto: f.contacto || null, p_telefono: f.telefono || null, p_correo: f.correo || null, p_notas: f.notas || null, p_activo: f.activo }); await onHecho(); }
    catch (x) { setError((x as Error).message); setGuardando(false); }
  }
  return (
    <Dialogo titulo={c ? "Editar cliente" : "Nuevo cliente"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="c-nombre">Nombre</label><input id="c-nombre" required maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="c-contacto">Persona de contacto</label><input id="c-contacto" value={f.contacto} onChange={(e) => setF({ ...f, contacto: e.target.value })} /></div>
          <div className="campo"><label htmlFor="c-tel">Teléfono</label><input id="c-tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="c-correo">Correo</label><input id="c-correo" type="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} /></div>
        <div className="campo"><label htmlFor="c-notas">Notas</label><textarea id="c-notas" rows={2} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
        {c ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={guardando}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormInmueble({ inm, c, onCerrar, onHecho }: { inm: Inmueble | null; c: ClienteFinal; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes, sedeId } = useDatosConsola();
  const [f, setF] = useState({ nombre: inm?.nombre ?? "", direccion: inm?.direccion ?? "", lat: inm?.latitud?.toString() ?? "", lon: inm?.longitud?.toString() ?? "", radio: String(inm?.radio_m ?? 150), sede: inm?.sede_id ?? "", notas: inm?.notas ?? "" });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  // Por defecto, la sede activa de la consola (la que se ve en la cabecera); si todavía no hay, la primera. Siempre un valor real, nunca vacío.
  const sedeElegida = f.sede || sedeId || sedes[0]?.id || "";
  async function aquí() {
    const p = await obtenerPosicion(8000, 0);
    if (p) setF((x) => ({ ...x, lat: p.latitud.toFixed(6), lon: p.longitud.toFixed(6) })); else setError("No se pudo obtener la ubicación de este equipo.");
  }
  async function guardar(e: FormEvent) {
    e.preventDefault(); setGuardando(true); setError("");
    try {
      await llamar(cliente, "act_guardar_inmueble", { p_id: inm?.id ?? uuidV4(), p_cliente: c.id, p_sede: sedeElegida, p_nombre: f.nombre, p_direccion: f.direccion || null,
        p_latitud: f.lat ? Number(f.lat) : null, p_longitud: f.lon ? Number(f.lon) : null, p_radio: Number(f.radio), p_notas: f.notas || null, p_activo: true });
      await onHecho();
    } catch (x) { setError((x as Error).message); setGuardando(false); }
  }
  return (
    <Dialogo titulo={inm ? `Editar inmueble de ${c.nombre}` : `Nuevo inmueble de ${c.nombre}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="i-nombre">Nombre del inmueble</label><input id="i-nombre" required maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="campo"><label htmlFor="i-dir">Dirección</label><input id="i-dir" maxLength={200} value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="i-sede">Sede que lo atiende (sus técnicos son los de esa sede)</label><select id="i-sede" required value={sedeElegida} onChange={(e) => setF({ ...f, sede: e.target.value })}>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="i-radio">Radio de llegada (m)</label><input id="i-radio" type="number" min={20} max={5000} value={f.radio} onChange={(e) => setF({ ...f, radio: e.target.value })} /></div>
          <div className="campo"><label htmlFor="i-lat">Latitud</label><input id="i-lat" inputMode="decimal" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></div>
          <div className="campo"><label htmlFor="i-lon">Longitud</label><input id="i-lon" inputMode="decimal" value={f.lon} onChange={(e) => setF({ ...f, lon: e.target.value })} /></div>
        </div>
        <div><button type="button" className="btn btn-s" onClick={() => void aquí()}>Usar la ubicación de este equipo</button> <span className="suave">Con coordenadas, la llegada del técnico se comprueba contra el radio.</span></div>
        <div className="campo"><label htmlFor="i-notas">Notas de acceso o instrucciones</label><textarea id="i-notas" rows={2} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={guardando}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}
