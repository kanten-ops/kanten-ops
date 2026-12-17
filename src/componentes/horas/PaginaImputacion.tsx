"use client";

// Imputación de horas: qué horas se han imputado a cada servicio (fichajes, turnos y correcciones), asignación de turnos a servicios y
// corrección documentada. Una corrección es otro registro con su motivo: el libro y los turnos no se tocan, y se deshace con otra.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { uuidV4 } from "@/cola/identificadores";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { horas } from "@/horas/api";
import { horasTxt } from "@/horas/calculo";
import type { Correccion, FilaImputacion, Servicio, TurnoHoras } from "@/horas/tipos";
import { finDeMes, MarcoHoras, primeroDeMes, usePermisosHoras } from "./comun";

const ORIGEN: Record<string, string> = { fichaje: "Fichaje", turno: "Turno terminado", correccion: "Corrección" };
const dif = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000;
const horaTxt = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function PaginaImputacion() {
  const { cliente } = useSesionLista();
  const { sedes, trabajadores } = useDatosConsola();
  const { permisos } = usePermisosHoras();
  const [f, setF] = useState({ desde: primeroDeMes(), hasta: finDeMes(), sede: "", worker: "", servicio: "" });
  const [filas, setFilas] = useState<FilaImputacion[] | null>(null);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [turnos, setTurnos] = useState<TurnoHoras[]>([]);
  const [correcciones, setCorrecciones] = useState<Correccion[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [corrigiendo, setCorrigiendo] = useState<FilaImputacion | "nueva" | null>(null);
  const [revirtiendo, setRevirtiendo] = useState<Correccion | null>(null);
  const [soloSin, setSoloSin] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const largo = dif(f.desde, f.hasta) > 62;
      const [im, sv, co, tu] = await Promise.all([
        horas.imputaciones(cliente, f), horas.servicios(cliente), horas.correcciones(cliente, f.desde, f.hasta),
        largo || !permisos.gestion ? Promise.resolve([] as TurnoHoras[]) : horas.turnos(cliente, f.desde, f.hasta, f.sede || null).catch(() => [] as TurnoHoras[]),
      ]);
      setFilas(im); setServicios(sv); setCorrecciones(co); setTurnos(tu); setError("");
    } catch (e) { setError((e as Error).message); setFilas(null); }
  }, [cliente, f, permisos.gestion]);
  useCargaDiferida(cargar);

  const nombreServ = (id: string | null) => (id ? servicios.find((s) => s.id === id)?.nombre ?? "—" : "Sin imputar");
  const visibles = useMemo(() => (filas ?? []).filter((x) => !soloSin || x.servicio_id === null), [filas, soloSin]);
  const sin = useMemo(() => (filas ?? []).filter((x) => x.servicio_id === null).reduce((a, x) => a + x.horas, 0), [filas]);
  const gestion = permisos.gestion;

  async function asignar(t: TurnoHoras, servicio: string) {
    try { await horas.asignarTurno(cliente, t.turno_ref, servicio || null); setOk("Turno actualizado."); setError(""); await cargar(); } catch (e) { setError((e as Error).message); setOk(""); }
  }

  return (
    <MarcoHoras activa="/consola/rentabilidad/imputacion" titulo="Imputación de horas" testid="pagina-imputacion"
      acciones={gestion ? <button className="btn btn-primario" onClick={() => setCorrigiendo("nueva")} data-testid="nueva-correccion">Añadir o quitar horas</button> : null}>
      <p className="suave">Cada hora trabajada va a un servicio: la del fichaje toma el servicio de su turno, y el turno lo toma de su proyecto o de la asignación directa. Lo que no se puede imputar sale como «sin imputar». Las correcciones no tocan el libro: quedan como registros aparte, con su motivo.</p>
      <form className="filtros" onSubmit={(e) => { e.preventDefault(); void cargar(); }} aria-label="Filtros de la imputación">
        <div className="campo"><label htmlFor="i-desde">Desde</label><input id="i-desde" type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
        <div className="campo"><label htmlFor="i-hasta">Hasta</label><input id="i-hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></div>
        {sedes.length > 1 ? <div className="campo"><label htmlFor="i-sede">Sede</label><select id="i-sede" value={f.sede} onChange={(e) => setF({ ...f, sede: e.target.value })}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        <div className="campo"><label htmlFor="i-persona">Persona</label><select id="i-persona" value={f.worker} onChange={(e) => setF({ ...f, worker: e.target.value })}><option value="">Todas</option>{trabajadores.map((t) => <option key={t.id} value={t.worker_ref}>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</option>)}</select></div>
        <div className="campo"><label htmlFor="i-serv">Servicio</label><select id="i-serv" value={f.servicio} onChange={(e) => setF({ ...f, servicio: e.target.value })}><option value="">Todos</option>{servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <button className="btn btn-primario">Ver</button>
      </form>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {sin > 0 ? <Aviso tipo="aviso" rol="status"><strong>{horasTxt(sin)} sin imputar.</strong> <button className="btn btn-s" onClick={() => setSoloSin(!soloSin)}>{soloSin ? "Ver todo" : "Ver solo lo no imputado"}</button></Aviso> : null}

      <section className="pila-s">
        <h2>Horas imputadas</h2>
        {filas === null ? <p role="status" className="suave">Cargando…</p> : visibles.length === 0 ? <div className="vacio">No hay horas imputadas en este periodo con estos filtros.</div> : (
          <div style={{ overflowX: "auto" }}>
            <table className="tabla" data-testid="tabla-imputaciones"><thead><tr><th>Día</th><th>Persona</th><th>Servicio</th><th>Origen</th><th>Horas</th>{gestion ? <th><span className="solo-lector">Acciones</span></th> : null}</tr></thead>
              <tbody>{visibles.map((x, i) => (
                <tr key={i} data-testid="fila-imputacion">
                  <td>{x.fecha}</td><td>{x.nombre ?? `Ficha ${x.worker_ref.slice(0, 6)}`}</td>
                  <td>{x.servicio_id ? <>{x.servicio}<div className="ayuda">{x.cliente}</div></> : <span className="insignia error">Sin imputar</span>}</td>
                  <td>{ORIGEN[x.origen]}</td><td>{horasTxt(x.horas)}</td>
                  {gestion ? <td>{x.origen !== "correccion" || x.horas > 0 ? <button className="btn btn-s" onClick={() => setCorrigiendo(x)}>Corregir</button> : null}</td> : null}
                </tr>))}</tbody></table>
          </div>
        )}
      </section>

      {gestion ? (
        <section className="pila-s">
          <h2>Turnos del periodo</h2>
          {dif(f.desde, f.hasta) > 62 ? <p className="suave">Acota el periodo a 62 días o menos para asignar turnos.</p> : turnos.length === 0 ? <p className="suave">No hay turnos publicados en este periodo.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table className="tabla" data-testid="tabla-turnos"><thead><tr><th>Turno</th><th>Persona</th><th>Servicio</th></tr></thead>
                <tbody>{turnos.slice(0, 200).map((t) => (
                  <tr key={t.turno_ref}>
                    <td>{horaTxt(t.inicio)} a {new Date(t.fin).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}{t.proyecto ? <div className="ayuda">Proyecto: {t.proyecto}</div> : null}</td>
                    <td>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</td>
                    <td><select aria-label={`Servicio del turno de ${t.nombre ?? "la persona"} el ${horaTxt(t.inicio)}`} value={t.origen_servicio === "asignado" ? (t.servicio_id ?? "") : ""} onChange={(e) => void asignar(t, e.target.value)} style={{ width: "auto" }}>
                      <option value="">{t.origen_servicio === "proyecto" ? `Por proyecto: ${nombreServ(t.servicio_id)}` : "Sin asignar"}</option>
                      {servicios.filter((s) => s.sede_id === t.sede_id).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></td>
                  </tr>))}</tbody></table>
            </div>
          )}
        </section>
      ) : null}

      <section className="pila-s">
        <h2>Correcciones del periodo</h2>
        {correcciones.length === 0 ? <p className="suave">No hay correcciones en este periodo.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table className="tabla" data-testid="tabla-correcciones"><thead><tr><th>Registrada</th><th>Día</th><th>Persona</th><th>Qué se hizo</th><th>Motivo</th>{gestion ? <th /> : null}</tr></thead>
              <tbody>{Object.values(Object.groupBy(correcciones, (c) => c.grupo)).map((g) => {
                const c = g![0]!;
                return (
                  <tr key={c.grupo}>
                    <td>{new Date(c.creado_en).toLocaleString("es-ES")}</td><td>{c.fecha}</td><td>{c.nombre ?? `Ficha ${c.worker_ref.slice(0, 6)}`}</td>
                    <td>{g!.map((x) => <div key={x.id}>{x.minutos > 0 ? "+" : "−"}{Math.abs(x.minutos)} min {x.servicio_id ? `en ${nombreServ(x.servicio_id)}` : "sin imputar"}</div>)}
                      {c.tipo === "reversion" ? <span className="insignia neutra">Reversión</span> : c.revertida ? <span className="insignia aviso">Deshecha</span> : null}</td>
                    <td>{c.motivo}</td>
                    {gestion ? <td>{c.tipo !== "reversion" && !c.revertida ? <button className="btn btn-s" onClick={() => setRevirtiendo(c)}>Deshacer</button> : null}</td> : null}
                  </tr>);
              })}</tbody></table>
          </div>
        )}
      </section>
      {corrigiendo ? <FormCorreccion fila={corrigiendo === "nueva" ? null : corrigiendo} servicios={servicios} onCerrar={() => setCorrigiendo(null)} onHecho={async () => { setCorrigiendo(null); setOk("Corrección registrada."); await cargar(); }} /> : null}
      {revirtiendo ? <FormReversion c={revirtiendo} onCerrar={() => setRevirtiendo(null)} onHecho={async () => { setRevirtiendo(null); setOk("Corrección deshecha con otro registro."); await cargar(); }} /> : null}
    </MarcoHoras>
  );
}

function FormCorreccion({ fila, servicios, onCerrar, onHecho }: { fila: FilaImputacion | null; servicios: Servicio[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [f, setF] = useState({
    tipo: fila ? "reasignar" : "anadir", worker: fila?.worker_ref ?? trabajadores[0]?.worker_ref ?? "", fecha: fila?.fecha ?? new Date().toISOString().slice(0, 10),
    origen: fila?.servicio_id ?? "", destino: "", minutos: fila ? String(Math.round(fila.horas * 60)) : "60", motivo: "",
  });
  const [id] = useState(() => uuidV4());
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      await horas.corregir(cliente, { id, tipo: f.tipo as "reasignar", worker: f.worker, fecha: f.fecha, origen: f.tipo === "anadir" ? null : f.origen || null, destino: f.tipo === "quitar" ? null : f.destino || null, minutos: Number(f.minutos), motivo: f.motivo });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Corregir la imputación" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <p className="suave">Esto no cambia el fichaje ni el turno: añade un registro aparte que suma o resta minutos a un servicio. Queda guardado con tu nombre y el motivo, y se puede deshacer.</p>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="co-tipo">Qué quieres hacer</label>
            <select id="co-tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
              <option value="reasignar">Pasar horas a otro servicio</option><option value="anadir">Añadir horas que no se fichó</option><option value="quitar">Quitar horas</option></select></div>
          <div className="campo"><label htmlFor="co-min">Minutos</label><input id="co-min" type="number" min={1} max={1440} required value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value })} /></div>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="co-persona">Persona</label><select id="co-persona" required value={f.worker} onChange={(e) => setF({ ...f, worker: e.target.value })} disabled={!!fila}>{trabajadores.map((t) => <option key={t.id} value={t.worker_ref}>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</option>)}</select></div>
          <div className="campo"><label htmlFor="co-fecha">Día</label><input id="co-fecha" type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} disabled={!!fila} /></div>
        </div>
        <div className="cuadricula-2">
          {f.tipo !== "anadir" ? <div className="campo"><label htmlFor="co-origen">De (servicio)</label><select id="co-origen" value={f.origen} onChange={(e) => setF({ ...f, origen: e.target.value })} required={f.tipo === "quitar"}><option value="">Sin imputar</option>{servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
          {f.tipo !== "quitar" ? <div className="campo"><label htmlFor="co-destino">A (servicio)</label><select id="co-destino" value={f.destino} onChange={(e) => setF({ ...f, destino: e.target.value })} required><option value="">Elige un servicio</option>{servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        </div>
        <div className="campo"><label htmlFor="co-motivo">Motivo (obligatorio)</label><textarea id="co-motivo" rows={2} required minLength={5} maxLength={300} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Registrar corrección</button></div>
      </form>
    </Dialogo>
  );
}

function FormReversion({ c, onCerrar, onHecho }: { c: Correccion; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [id] = useState(() => uuidV4());
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try { await horas.revertir(cliente, c.grupo, motivo, id); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Deshacer la corrección" onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <p className="suave">No se borra nada: se registra otra corrección que suma lo contrario y las dos quedan a la vista.</p>
        <div className="campo"><label htmlFor="rv-motivo">Motivo (obligatorio)</label><textarea id="rv-motivo" rows={2} required minLength={5} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Deshacer</button></div>
      </form>
    </Dialogo>
  );
}
