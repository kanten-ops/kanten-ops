"use client";

// Apartados de los ajustes de nómina de la segunda entrega: calendario oficial de fiestas por comunidad
// autónoma (datos del BOE) y estado del planificador del servidor.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { hojas, nomina } from "@/nomina/api-nomina";
import { aniosDisponibles, calendarioDe, COMUNIDADES, nombreComunidad } from "@/nomina/calendarios";
import type { EstadoPlanificador } from "@/nomina/tipos";
import { fechaCorta } from "@/nomina/textos";
import { Seccion } from "./Seccion";

export default function CalendarioOficial() {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const anios = aniosDisponibles();
  const [anio, setAnio] = useState(anios[anios.length - 1] ?? 2027);
  const [comunidad, setComunidad] = useState("ES-MD");
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [porSede, setPorSede] = useState<Record<string, string | null>>({});
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const t = await nomina.tolerancias(cliente);
      setPorSede(Object.fromEntries(t.map((x) => [x.sede_id, x.comunidad])));
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const cal = useMemo(() => calendarioDe(anio, comunidad), [anio, comunidad]);
  const destino = elegidas.length > 0 ? elegidas : sedes.filter((s) => porSede[s.id] === comunidad).map((s) => s.id);

  async function ejecutar(que: () => Promise<string>) {
    setOcupado(true);
    try { setOk(await que()); setError(""); await cargar(); } catch (e) { setError((e as Error).message); setOk(""); }
    setOcupado(false);
  }

  return (
    <Seccion id="calendario" titulo="Calendario oficial por comunidad autónoma" ayuda="Carga las fiestas laborales que publica el BOE para una comunidad en las sedes que elijas. Las fiestas locales las publica cada comunidad y se añaden a mano más arriba. Lo que escribiste a mano no se pisa.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {sedes.length > 0 ? (
        <table className="tabla" data-testid="tabla-comunidades"><thead><tr><th>Sede</th><th>Comunidad autónoma</th></tr></thead><tbody>
          {sedes.map((s) => (
            <tr key={s.id}><td>{s.nombre}</td><td>
              <select aria-label={`Comunidad de ${s.nombre}`} value={porSede[s.id] ?? ""} onChange={(e) => void ejecutar(async () => { await nomina.guardarComunidadSede(cliente, s.id, e.target.value || null); return `Comunidad de ${s.nombre} guardada.`; })}>
                <option value="">Sin indicar</option>{COMUNIDADES.map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}
              </select></td></tr>
          ))}
        </tbody></table>
      ) : <div className="vacio">Sin sedes.</div>}
      <div className="cuadricula-2">
        <div className="campo"><label htmlFor="cal-a">Año</label><select id="cal-a" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>{anios.map((a) => <option key={a} value={a}>{a}</option>)}</select></div>
        <div className="campo"><label htmlFor="cal-c">Comunidad</label><select id="cal-c" value={comunidad} onChange={(e) => { setComunidad(e.target.value); setElegidas([]); }}>{COMUNIDADES.map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}</select></div>
      </div>
      {cal ? (
        <>
          <p className="suave" style={{ margin: 0 }}>{cal.festivos.length} fiestas de {nombreComunidad(comunidad)} en {anio}. {cal.calendario.fuente.cita}{" "}
            <a href={cal.calendario.fuente.url} target="_blank" rel="noreferrer">{cal.calendario.fuente.id}</a> (resolución publicada el {fechaCorta(cal.calendario.fuente.publicado)}, texto actualizado el {fechaCorta(cal.calendario.fuente.actualizado)}). Reordenado por comunidad; fechas y nombres sin cambios.</p>
          <div style={{ maxHeight: 180, overflow: "auto" }}>
            <table className="tabla" data-testid="tabla-calendario"><tbody>{cal.festivos.map((f) => <tr key={f.fecha + f.nombre}><td>{fechaCorta(f.fecha)}</td><td>{f.nombre}</td><td>{f.ambito === "nacional" ? "Nacional" : "Autonómica"}</td></tr>)}</tbody></table>
          </div>
          {cal.notas.map((n) => <Aviso key={n} tipo="info">{n}</Aviso>)}
        </>
      ) : <Aviso tipo="info">No hay calendario cargado para esa comunidad y ese año.</Aviso>}
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="etiqueta">Sedes donde cargarlo ({destino.length})</legend>
        <div className="fila-envuelta">{sedes.map((s) => (
          <label key={s.id} className="fila"><input type="checkbox" checked={destino.includes(s.id)} onChange={(e) => setElegidas(e.target.checked ? [...new Set([...destino, s.id])] : destino.filter((x) => x !== s.id))} /> {s.nombre}</label>
        ))}</div>
      </fieldset>
      <div className="fila-envuelta">
        <button className="btn btn-primario" disabled={ocupado || !cal || destino.length === 0} onClick={() => void ejecutar(async () => {
          const r = await nomina.importarCalendario(cliente, { comunidad, anio, festivos: cal!.festivos.map((f) => ({ fecha: f.fecha, nombre: f.nombre, ambito: f.ambito })), fuente: cal!.calendario.fuente.id, sedes: destino });
          return `${r.insertados} festivos nuevos, ${r.actualizados} actualizados y ${r.respetados_manuales} respetados por estar puestos a mano, en ${r.sedes} sede${r.sedes === 1 ? "" : "s"}.`;
        })}>Cargar el calendario de {anio}</button>
        <button className="btn btn-peligro" disabled={ocupado || destino.length === 0} onClick={() => void ejecutar(async () => `${await nomina.quitarCalendario(cliente, anio, destino)} festivos oficiales de ${anio} quitados.`)}>Quitar los oficiales de {anio}</button>
      </div>
    </Seccion>
  );
}

export function Planificador() {
  const { cliente } = useSesionLista();
  const [e, setE] = useState<EstadoPlanificador | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const cargar = useCallback(async () => { try { setE(await nomina.planificador(cliente)); setError(""); } catch (x) { setError((x as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  async function ahora() {
    try {
      const r = await hojas.procesarRecordatorios(cliente);
      setOk(`${r.encolados} recordatorios de hojas y ${r.documentos?.recordados ?? 0} de documentos pasados a la cola de avisos.`);
      setError(""); await cargar();
    } catch (x) { setError((x as Error).message); setOk(""); }
  }
  return (
    <Seccion id="planificador" titulo="Planificador del servidor" ayuda="Los recordatorios de firma vencen solos: el servidor ejecuta nomina.ejecutar_tareas() cada quince minutos con pg_cron. Pasan a la cola de avisos de tu empresa; OpskrOn no envía correo.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {e ? (
        <div className="pila-s" data-testid="estado-planificador">
          <p style={{ margin: 0 }}>pg_cron: <strong>{e.pg_cron ? "instalado" : "no instalado"}</strong> · Trabajo programado: <strong>{e.programado ? `sí (${e.trabajo?.cada ?? ""})` : "no"}</strong> · Recordatorios vencidos sin procesar: <strong>{e.recordatorios_vencidos}</strong>{e.ultimo_recordatorio ? ` · Último: ${new Date(e.ultimo_recordatorio).toLocaleString("es-ES")}` : ""}</p>
          {!e.programado ? <Aviso tipo="aviso">No hay un trabajo programado. En Supabase, activa la extensión pg_cron y ejecuta <code>select nomina.programar_tareas();</code>; o programa tú una llamada periódica a <code>nomina.ejecutar_tareas()</code> con la clave de servicio. Mientras tanto puedes procesar a mano.</Aviso> : null}
        </div>
      ) : <p role="status" className="suave">Cargando…</p>}
      <div><button className="btn" onClick={() => void ahora()}>Procesar los vencidos ahora</button></div>
    </Seccion>
  );
}
