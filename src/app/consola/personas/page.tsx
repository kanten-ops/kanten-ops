"use client";

import { useState, type FormEvent } from "react";
import { IcoMas } from "@/componentes/Iconos";
import RolesCuenta from "@/componentes/altas/RolesCuenta";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Trabajador } from "@/lib/tipos";

export default function Personas() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, sedeId, trabajadores, equipos, miembros, esAdmin, recargar, cargando } = useDatosConsola();
  const [edicion, setEdicion] = useState<Trabajador | "nuevo" | null>(null);
  const [roles, setRoles] = useState<Trabajador | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const sede = sedes.find((s) => s.id === sedeId);
  const lista = trabajadores.filter((t) => (verTodas || t.sede_id === sedeId));
  const sedeNombre = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "—";
  const equiposDe = (id: string) => miembros.filter((m) => m.trabajador_id === id).map((m) => equipos.find((e) => e.id === m.equipo_id)?.nombre).filter(Boolean).join(", ");

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Personas</h1>
        {sede ? <span className="insignia neutra">{verTodas ? "Todas las sedes" : sede.nombre}</span> : null}
        <div className="espacio" />
        {sedes.length > 1 ? <label className="fila"><input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} /> Todas las sedes</label> : null}
        {esAdmin ? <button className="btn btn-primario" onClick={() => setEdicion("nuevo")}><IcoMas width={16} height={16} /> Nueva persona</button> : null}
      </div>
      {perfil.rol === "dispatcher" ? <Aviso tipo="info">El dispatcher no ve los nombres: solo un código de cada ficha.</Aviso> : null}
      {perfil.rol === "admin_tenant" && !perfil.mfa ? <Aviso tipo="info">Sin segundo factor no se muestran los nombres ni se puede editar.</Aviso> : null}
      {cargando ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">No hay personas en esta vista.</div> : (
        <table className="tabla" data-testid="tabla-personas">
          <thead><tr><th>Nombre</th><th>Sede</th><th>Equipos</th><th>Estado</th><th>Cuenta</th>{esAdmin ? <th><span className="solo-lector">Acciones</span></th> : null}</tr></thead>
          <tbody>
            {lista.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</strong></td>
                <td>{sedeNombre(t.sede_id)}</td>
                <td>{equiposDe(t.id) || <span className="suave">—</span>}</td>
                <td>{t.estado === "activo" ? <span className="insignia">Activa</span> : t.estado === "baja" ? <span className="insignia neutra">De baja</span> : <span className="insignia info">Temporal</span>}</td>
                <td>{t.con_cuenta ? <span className="insignia">Con cuenta</span> : <span className="insignia neutra">Sin cuenta</span>}</td>
                {esAdmin ? <td className="fila-envuelta"><button className="btn btn-s" onClick={() => setEdicion(t)}>Editar</button>{t.con_cuenta ? <button className="btn btn-s" data-testid="roles-persona" onClick={() => setRoles(t)}>Roles</button> : null}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {roles ? <RolesCuenta persona={roles} onCerrar={() => setRoles(null)} /> : null}
      {edicion ? <FormularioPersona persona={edicion === "nuevo" ? null : edicion} sedeInicial={sedeId} onCerrar={() => setEdicion(null)} onGuardado={async () => { setEdicion(null); await recargar(); }} cliente={cliente} /> : null}
    </>
  );
}

function FormularioPersona({ persona, sedeInicial, onCerrar, onGuardado, cliente }: { persona: Trabajador | null; sedeInicial: string | null; onCerrar: () => void; onGuardado: () => Promise<void>; cliente: ReturnType<typeof useSesionLista>["cliente"] }) {
  const { sedes } = useDatosConsola();
  const [nombre, setNombre] = useState(persona?.nombre ?? "");
  const [sede, setSede] = useState(persona?.sede_id ?? sedeInicial ?? sedes[0]?.id ?? "");
  const [estado, setEstado] = useState(persona?.estado === "baja" ? "baja" : "activo");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      if (persona) await llamar(cliente, "editar_trabajador", { p_id: persona.id, p_nombre: nombre, p_sede: sede, p_estado: estado });
      else await llamar(cliente, "crear_trabajador", { p_nombre: nombre, p_sede: sede });
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialogo titulo={persona ? "Editar persona" : "Nueva persona"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="pe-nombre">Nombre</label><input id="pe-nombre" required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <div className="campo">
          <label htmlFor="pe-sede">Sede</label>
          <select id="pe-sede" value={sede} onChange={(e) => setSede(e.target.value)}>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        </div>
        {persona ? (
          <div className="campo">
            <label htmlFor="pe-estado">Estado</label>
            <select id="pe-estado" value={estado} onChange={(e) => setEstado(e.target.value)} disabled={persona.estado === "temporal"}>
              <option value="activo">Activa</option><option value="baja">De baja</option>
            </select>
          </div>
        ) : <p className="ayuda">La cuenta de acceso se enlaza después, con el alta por código o la invitación. El nombre se guarda cifrado.</p>}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>Guardar</button>
        </div>
      </form>
    </Dialogo>
  );
}
