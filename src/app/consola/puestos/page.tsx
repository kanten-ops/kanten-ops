"use client";

import { useState, type FormEvent } from "react";
import { IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Puesto } from "@/lib/tipos";

export default function Puestos() {
  const { cliente, perfil } = useSesionLista();
  const { puestos, puedeGestionar, recargar, cargando } = useDatosConsola();
  const [edicion, setEdicion] = useState<Puesto | "nuevo" | null>(null);
  const puedeEscribir = puedeGestionar && perfil.modulos.includes("cuadrantes");

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Puestos</h1>
        <div className="espacio" />
        {puedeEscribir ? <button className="btn btn-primario" onClick={() => setEdicion("nuevo")}><IcoMas width={16} height={16} /> Nuevo puesto</button> : null}
      </div>
      <p className="suave">Un puesto da color y descanso por defecto a los turnos. Los puestos son de toda la empresa.</p>
      {!perfil.modulos.includes("cuadrantes") ? <Aviso tipo="info">El módulo de cuadrantes no está contratado: solo se pueden consultar.</Aviso> : null}
      {cargando ? <p role="status" className="suave">Cargando…</p> : puestos.length === 0 ? <div className="vacio">Todavía no hay puestos.</div> : (
        <table className="tabla" data-testid="tabla-puestos">
          <thead><tr><th>Puesto</th><th>Descanso por defecto</th><th>Estado</th>{puedeEscribir ? <th><span className="solo-lector">Acciones</span></th> : null}</tr></thead>
          <tbody>
            {puestos.map((p) => (
              <tr key={p.id}>
                <td><span className="muestra-color" style={{ background: p.color }} aria-hidden="true" /> {p.nombre}</td>
                <td>{p.descanso_min} min</td>
                <td>{p.activo ? <span className="insignia">Activo</span> : <span className="insignia neutra">Archivado</span>}</td>
                {puedeEscribir ? <td><button className="btn btn-s" onClick={() => setEdicion(p)}>Editar</button></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {edicion ? <FormularioPuesto puesto={edicion === "nuevo" ? null : edicion} onCerrar={() => setEdicion(null)} onGuardado={async () => { setEdicion(null); await recargar(); }} cliente={cliente} /> : null}
    </>
  );
}

function FormularioPuesto({ puesto, onCerrar, onGuardado, cliente }: { puesto: Puesto | null; onCerrar: () => void; onGuardado: () => Promise<void>; cliente: ReturnType<typeof useSesionLista>["cliente"] }) {
  const [nombre, setNombre] = useState(puesto?.nombre ?? "");
  const [color, setColor] = useState(puesto?.color ?? "#0B7A6F");
  const [descanso, setDescanso] = useState(String(puesto?.descanso_min ?? 0));
  const [activo, setActivo] = useState(puesto?.activo ?? true);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      if (puesto) await llamar(cliente, "editar_puesto", { p_id: puesto.id, p_nombre: nombre, p_color: color, p_descanso_min: Number(descanso), p_activo: activo });
      else await llamar(cliente, "crear_puesto", { p_nombre: nombre, p_color: color, p_descanso_min: Number(descanso) });
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialogo titulo={puesto ? "Editar puesto" : "Nuevo puesto"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="p-nombre">Nombre</label><input id="p-nombre" required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="p-color">Color</label><input id="p-color" type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} style={{ padding: 4 }} /></div>
          <div className="campo"><label htmlFor="p-descanso">Descanso por defecto (min)</label><input id="p-descanso" type="number" min={0} max={480} step={5} value={descanso} onChange={(e) => setDescanso(e.target.value)} /></div>
        </div>
        {puesto ? <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo (un puesto archivado no se ofrece en turnos nuevos)</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>Guardar</button>
        </div>
      </form>
    </Dialogo>
  );
}
