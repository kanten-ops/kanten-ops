"use client";

import { useState, type FormEvent } from "react";
import { IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Equipo } from "@/lib/tipos";

export default function Equipos() {
  const { perfil } = useSesionLista();
  const { sedes, sedeId, equipos, miembros, trabajadores, puedeGestionar, recargar, cargando } = useDatosConsola();
  const [edicion, setEdicion] = useState<Equipo | "nuevo" | null>(null);
  const sede = sedes.find((s) => s.id === sedeId);
  const puedeEscribir = puedeGestionar && perfil.modulos.includes("cuadrantes") && (perfil.rol === "admin_tenant" || perfil.sedes.some((s) => s.id === sedeId));
  const delaSede = equipos.filter((e) => e.sede_id === sedeId);
  const nombreDe = (id: string) => trabajadores.find((t) => t.id === id)?.nombre ?? "Persona";

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Equipos</h1>
        {sede ? <span className="insignia neutra">{sede.nombre}</span> : null}
        <div className="espacio" />
        {puedeEscribir ? <button className="btn btn-primario" onClick={() => setEdicion("nuevo")}><IcoMas width={16} height={16} /> Nuevo equipo</button> : null}
      </div>
      <p className="suave">Un equipo agrupa personas de una sede para filtrar la planificación. Cada persona puede estar en varios.</p>
      {cargando ? <p role="status" className="suave">Cargando…</p> : delaSede.length === 0 ? <div className="vacio">Esta sede todavía no tiene equipos.</div> : (
        <table className="tabla" data-testid="tabla-equipos">
          <thead><tr><th>Equipo</th><th>Miembros</th><th>Rotación</th>{puedeEscribir ? <th><span className="solo-lector">Acciones</span></th> : null}</tr></thead>
          <tbody>
            {delaSede.map((e) => {
              const ms = miembros.filter((m) => m.equipo_id === e.id);
              return (
                <tr key={e.id}>
                  <td><strong>{e.nombre}</strong></td>
                  <td>{ms.length === 0 ? <span className="suave">Sin miembros</span> : ms.map((m) => nombreDe(m.trabajador_id)).join(", ")}</td>
                  <td>{e.rotacion ? <span className="insignia info">Con rotación</span> : <span className="suave">No</span>}</td>
                  {puedeEscribir ? <td><button className="btn btn-s" onClick={() => setEdicion(e)}>Editar</button></td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {edicion && sedeId ? <FormularioEquipo equipo={edicion === "nuevo" ? null : edicion} sedeId={sedeId} onCerrar={() => setEdicion(null)} onGuardado={async () => { setEdicion(null); await recargar(); }} /> : null}
    </>
  );
}

function FormularioEquipo({ equipo, sedeId, onCerrar, onGuardado }: { equipo: Equipo | null; sedeId: string; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { trabajadores, miembros } = useDatosConsola();
  const posibles = trabajadores.filter((t) => t.sede_id === sedeId && t.estado !== "baja");
  const [nombre, setNombre] = useState(equipo?.nombre ?? "");
  const [rotacion, setRotacion] = useState(equipo?.rotacion ?? false);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set(equipo ? miembros.filter((m) => m.equipo_id === equipo.id).map((m) => m.trabajador_id) : []));
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const alternar = (id: string) => setElegidos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      if (equipo) await llamar(cliente, "editar_equipo", { p_id: equipo.id, p_nombre: nombre, p_rotacion: rotacion, p_miembros: [...elegidos] });
      else await llamar(cliente, "crear_equipo", { p_sede: sedeId, p_nombre: nombre, p_rotacion: rotacion, p_miembros: [...elegidos] });
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!equipo) return;
    setGuardando(true);
    try {
      await llamar(cliente, "borrar_equipo", { p_id: equipo.id });
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialogo titulo={equipo ? "Editar equipo" : "Nuevo equipo"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="e-nombre">Nombre</label><input id="e-nombre" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <label className="fila"><input type="checkbox" checked={rotacion} onChange={(e) => setRotacion(e.target.checked)} /> Rotación (el equipo turna sus horarios)</label>
        <fieldset style={{ border: "1.5px solid var(--linea)", borderRadius: 10, padding: 10 }}>
          <legend className="etiqueta">Miembros ({elegidos.size})</legend>
          {posibles.length === 0 ? <p className="suave">No hay personas activas en esta sede.</p> : (
            <div className="pila-s" style={{ maxHeight: 220, overflow: "auto" }}>
              {posibles.map((t) => (
                <label key={t.id} className="fila"><input type="checkbox" checked={elegidos.has(t.id)} onChange={() => alternar(t.id)} /> {t.nombre ?? `Persona ${t.worker_ref.slice(0, 4)}`}</label>
              ))}
            </div>
          )}
        </fieldset>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          {equipo ? <button type="button" className="btn btn-peligro" onClick={() => void borrar()} disabled={guardando}>Eliminar equipo</button> : null}
          <div className="espacio" />
          <button type="button" className="btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>Guardar</button>
        </div>
      </form>
    </Dialogo>
  );
}
