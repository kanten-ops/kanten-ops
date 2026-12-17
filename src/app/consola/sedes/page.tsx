"use client";

import { useState, type FormEvent } from "react";
import { IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Sede } from "@/lib/tipos";

const MODOS = { off: "Sin control de ubicación", avisar: "Avisar si se ficha fuera", exigir: "Exigir estar dentro para fichar" } as const;
const ZONAS_HORARIAS = ["Europe/Madrid", "Atlantic/Canary", "Europe/Lisbon", "Europe/Paris", "Europe/London", "America/Mexico_City", "America/Bogota", "America/Argentina/Buenos_Aires", "America/Santiago", "America/Lima", "UTC"];

export default function Sedes() {
  const { cliente } = useSesionLista();
  const { sedes, zonas, esAdmin, recargar, cargando } = useDatosConsola();
  const [edicion, setEdicion] = useState<Sede | "nueva" | null>(null);
  const [zonaNueva, setZonaNueva] = useState<{ sedeId: string; nombre: string } | null>(null);
  const [error, setError] = useState("");

  async function crearZona() {
    if (!zonaNueva) return;
    try {
      await llamar(cliente, "crear_zona", { p_sede: zonaNueva.sedeId, p_nombre: zonaNueva.nombre });
      setZonaNueva(null);
      setError("");
      await recargar();
    } catch (x) { setError((x as Error).message); }
  }
  async function borrarZona(id: string) {
    try { await llamar(cliente, "borrar_zona", { p_id: id }); setError(""); await recargar(); } catch (x) { setError((x as Error).message); }
  }

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Sedes y zonas</h1>
        <div className="espacio" />
        {esAdmin ? <button className="btn btn-primario" onClick={() => setEdicion("nueva")}><IcoMas width={16} height={16} /> Nueva sede</button> : null}
      </div>
      {!esAdmin ? <Aviso tipo="info">Solo el administrador con segundo factor crea o cambia sedes y zonas.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {cargando ? <p role="status" className="suave">Cargando…</p> : sedes.length === 0 ? <div className="vacio">Todavía no hay sedes.</div> : (
        <div className="pila" data-testid="lista-sedes">
          {sedes.map((s) => (
            <section key={s.id} className="tarjeta pila" aria-label={s.nombre}>
              <div className="fila-envuelta">
                <h2>{s.nombre}</h2>
                <span className="insignia neutra">{s.zona_horaria}</span>
                {s.geocerca_modo !== "off" ? <span className="insignia info">{MODOS[s.geocerca_modo]} · {s.radio_geocerca_m} m</span> : <span className="insignia neutra">{MODOS.off}</span>}
                <div className="espacio" />
                {esAdmin ? <button className="btn btn-s" onClick={() => setEdicion(s)}>Editar</button> : null}
              </div>
              <p className="suave">{s.direccion ?? "Sin dirección"}{s.latitud !== null ? ` · ${s.latitud}, ${s.longitud}` : ""}</p>
              <div>
                <h3>Zonas</h3>
                <ul style={{ margin: "6px 0", paddingLeft: 0, listStyle: "none", display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {zonas.filter((z) => z.sede_id === s.id).map((z) => (
                    <li key={z.id} className="insignia neutra">
                      {z.nombre}
                      {esAdmin ? <button className="btn btn-s btn-icono" style={{ minHeight: 22, minWidth: 22, border: 0, padding: 0 }} aria-label={`Quitar la zona ${z.nombre}`} onClick={() => void borrarZona(z.id)}>×</button> : null}
                    </li>
                  ))}
                  {zonas.filter((z) => z.sede_id === s.id).length === 0 ? <li className="suave">Sin zonas</li> : null}
                </ul>
                {esAdmin ? (
                  zonaNueva?.sedeId === s.id ? (
                    <form className="fila" onSubmit={(e) => { e.preventDefault(); void crearZona(); }}>
                      <label className="solo-lector" htmlFor={`z-${s.id}`}>Nombre de la zona</label>
                      <input id={`z-${s.id}`} required maxLength={80} value={zonaNueva.nombre} onChange={(e) => setZonaNueva({ sedeId: s.id, nombre: e.target.value })} style={{ maxWidth: 240 }} />
                      <button className="btn btn-s btn-primario" type="submit">Añadir zona</button>
                      <button className="btn btn-s" type="button" onClick={() => setZonaNueva(null)}>Cancelar</button>
                    </form>
                  ) : <button className="btn btn-s" onClick={() => setZonaNueva({ sedeId: s.id, nombre: "" })}><IcoMas width={14} height={14} /> Añadir zona</button>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      )}
      {edicion ? <FormularioSede sede={edicion === "nueva" ? null : edicion} onCerrar={() => setEdicion(null)} onGuardado={async () => { setEdicion(null); await recargar(); }} cliente={cliente} /> : null}
    </>
  );
}

function FormularioSede({ sede, onCerrar, onGuardado, cliente }: { sede: Sede | null; onCerrar: () => void; onGuardado: () => Promise<void>; cliente: ReturnType<typeof useSesionLista>["cliente"] }) {
  const [nombre, setNombre] = useState(sede?.nombre ?? "");
  const [tz, setTz] = useState(sede?.zona_horaria ?? "Europe/Madrid");
  const [direccion, setDireccion] = useState(sede?.direccion ?? "");
  const [lat, setLat] = useState(sede?.latitud?.toString() ?? "");
  const [lon, setLon] = useState(sede?.longitud?.toString() ?? "");
  const [radio, setRadio] = useState(String(sede?.radio_geocerca_m ?? 150));
  const [modo, setModo] = useState<Sede["geocerca_modo"]>(sede?.geocerca_modo ?? "off");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    const args = {
      p_nombre: nombre, p_zona_horaria: tz, p_direccion: direccion || null,
      p_latitud: lat === "" ? null : Number(lat), p_longitud: lon === "" ? null : Number(lon), p_radio_m: Number(radio), p_geocerca_modo: modo,
    };
    try {
      if (sede) await llamar(cliente, "editar_sede", { p_id: sede.id, ...args });
      else await llamar(cliente, "crear_sede", args);
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialogo titulo={sede ? "Editar sede" : "Nueva sede"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="s-nombre">Nombre</label><input id="s-nombre" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="campo">
            <label htmlFor="s-tz">Zona horaria</label>
            <select id="s-tz" value={tz} onChange={(e) => setTz(e.target.value)}>{(ZONAS_HORARIAS.includes(tz) ? ZONAS_HORARIAS : [tz, ...ZONAS_HORARIAS]).map((z) => <option key={z}>{z}</option>)}</select>
          </div>
        </div>
        <div className="campo"><label htmlFor="s-dir">Dirección</label><input id="s-dir" maxLength={200} value={direccion} onChange={(e) => setDireccion(e.target.value)} /></div>
        <fieldset style={{ border: "1.5px solid var(--linea)", borderRadius: 10, padding: 12 }} className="pila">
          <legend className="etiqueta">Ubicación para fichar</legend>
          <p className="ayuda">La posición no llega al servidor: el teléfono compara con esta zona en el momento de fichar y declara dentro, fuera o desconocida.</p>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="s-lat">Latitud</label><input id="s-lat" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></div>
            <div className="campo"><label htmlFor="s-lon">Longitud</label><input id="s-lon" inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} /></div>
          </div>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="s-radio">Radio (metros)</label><input id="s-radio" type="number" min={20} max={5000} value={radio} onChange={(e) => setRadio(e.target.value)} /></div>
            <div className="campo">
              <label htmlFor="s-modo">Modo</label>
              <select id="s-modo" value={modo} onChange={(e) => setModo(e.target.value as Sede["geocerca_modo"])}>
                {(Object.keys(MODOS) as (keyof typeof MODOS)[]).map((k) => <option key={k} value={k}>{MODOS[k]}</option>)}
              </select>
            </div>
          </div>
        </fieldset>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>Guardar</button>
        </div>
      </form>
    </Dialogo>
  );
}
