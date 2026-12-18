"use client";

// Hojas de horas firmables, vistas por la empresa: crear tandas por semana o mes, enviar, seguir el
// estado de cada una (borrador, enviada, vista, firmada, rechazada, anulada), recordatorios, PDF y
// verificación del sello. OpskrOn no envía correo: los avisos van a la cola de la empresa.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { IcoDescarga, IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { lunesDe, sumarDias } from "@/lib/tiempo";
import { hojas } from "@/nomina/api-nomina";
import { descargarPdfHoja } from "@/nomina/pdf-descarga";
import { ESTADO_HOJA, fechaCorta, horasMin } from "@/nomina/textos";
import type { EstadoHoja, FilaHoja } from "@/nomina/tipos";

function hoyIso(): string { return new Date().toISOString().slice(0, 10); }

export default function PaginaHojas() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, trabajadores, puedeGestionar } = useDatosConsola();
  const [lista, setLista] = useState<FilaHoja[] | null>(null);
  const [estado, setEstado] = useState<"" | EstadoHoja>("");
  const [sede, setSede] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [nueva, setNueva] = useState(false);
  const [anulando, setAnulando] = useState<FilaHoja | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try { setLista(await hojas.lista(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const filas = useMemo(() => (lista ?? []).filter((h) => (!estado || h.estado === estado) && (!sede || h.sede_id === sede)), [lista, estado, sede]);
  const cuenta = useMemo(() => {
    const c: Record<string, number> = {};
    for (const h of lista ?? []) c[h.estado] = (c[h.estado] ?? 0) + 1;
    return c;
  }, [lista]);

  if (!perfil.modulos.includes("firma_hojas")) return <ModuloNoContratado nombre="La firma de hojas de horas" rol={perfil.rol} />;
  if (!(puedeGestionar)) return <Aviso tipo="info">Las hojas de horas las gestionan el administrador (con segundo factor) y los supervisores.</Aviso>;

  async function accion(h: FilaHoja, que: () => Promise<unknown>, mensaje: string) {
    setOcupada(h.id);
    try { const r = await que(); setOk(typeof r === "string" ? r : mensaje); setError(""); await cargar(); } catch (e) { setError((e as Error).message); setOk(""); }
    setOcupada(null);
  }

  return (
    <>
      <div className="cabecera-pagina"><h1>Hojas de horas</h1><div className="espacio" />
        <button className="btn" onClick={() => void accion({ id: "recordatorios" } as FilaHoja, async () => {
          const r = await hojas.procesarRecordatorios(cliente);
          return `${r.encolados} recordatorio${r.encolados === 1 ? "" : "s"} pasado${r.encolados === 1 ? "" : "s"} a la cola de avisos (no se envía nada desde aquí).`;
        }, "")}>Procesar recordatorios vencidos</button>
        <button className="btn btn-primario" onClick={() => setNueva(true)}><IcoMas width={16} height={16} /> Nueva tanda</button></div>
      <p className="suave">Cada hoja recoge las horas o los días de una persona en una semana o un mes. La persona la revisa y la firma con su firma manuscrita desde la app; al firmar queda sellada en el libro inalterable y ya no se puede cambiar.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="fila-envuelta" data-testid="resumen-estados">
        {(Object.keys(ESTADO_HOJA) as EstadoHoja[]).map((k) => (
          <button key={k} className={`btn btn-s${estado === k ? " btn-primario" : ""}`} aria-pressed={estado === k} onClick={() => setEstado(estado === k ? "" : k)}>{ESTADO_HOJA[k].texto} ({cuenta[k] ?? 0})</button>
        ))}
        {sedes.length > 1 ? (
          <select aria-label="Sede" value={sede} onChange={(e) => setSede(e.target.value)} style={{ width: "auto" }}><option value="">Todas las sedes</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        ) : null}
      </div>
      {lista === null ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">No hay hojas con este filtro.</div> : (
        <div style={{ overflowX: "auto" }}>
          <table className="tabla" data-testid="tabla-hojas">
            <thead><tr><th>Persona</th><th>Periodo</th><th>Jornada</th><th>Estado</th><th>Seguimiento</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>
              {filas.map((h) => {
                const e = ESTADO_HOJA[h.estado];
                const total = h.recordatorios_enviados + h.recordatorios_pendientes;
                return (
                  <tr key={h.id}>
                    <td><strong>{h.nombre ?? trabajadores.find((t) => t.worker_ref === h.worker_ref)?.nombre ?? `Ficha ${h.worker_ref.slice(0, 6)}`}</strong>{h.destinatario_correo ? <div className="ayuda">{h.destinatario_correo}</div> : null}</td>
                    <td>{fechaCorta(h.desde)} a {fechaCorta(h.hasta)}<div className="ayuda">{h.periodicidad === "semana" ? "Semana" : h.periodicidad === "mes" ? "Mes" : "Libre"}</div></td>
                    <td>{h.modo_jornada === "horas" ? horasMin(h.minutos ?? 0) : `${h.dias_trabajados ?? 0} días`}</td>
                    <td><span className={`insignia ${e.clase}`}>{e.texto}</span>{h.estado === "rechazada" && h.motivo ? <div className="ayuda">{h.motivo}</div> : null}</td>
                    <td>
                      {h.firmada_en ? <span className="ayuda">Firmada {new Date(h.firmada_en).toLocaleString("es-ES")}</span>
                        : h.estado === "enviada" || h.estado === "vista" ? <span className="ayuda">{h.vista_en ? "Vista · " : "Sin abrir · "}recordatorios {h.recordatorios_enviados}/{total}</span> : <span className="ayuda">—</span>}
                    </td>
                    <td>
                      <div className="fila-envuelta">
                        {h.estado === "borrador" ? <button className="btn btn-s btn-primario" disabled={ocupada === h.id} onClick={() => void accion(h, () => hojas.enviar(cliente, h.id), "Hoja enviada.")}>Enviar</button> : null}
                        {h.estado !== "borrador" ? <button className="btn btn-s" disabled={ocupada === h.id} onClick={() => void accion(h, () => descargarPdfHoja(cliente, h.id), "PDF generado y descargado.")}><IcoDescarga width={14} height={14} /> PDF</button> : null}
                        {h.estado === "firmada" ? <button className="btn btn-s" disabled={ocupada === h.id} onClick={() => void accion(h, async () => {
                          const v = await hojas.verificar(cliente, h.id);
                          if (!v.ok) throw new Error("La verificación falló: el contenido, la firma o el sello no coinciden.");
                        }, "Verificada: contenido, firma y sello del libro coinciden.")}>Verificar</button> : null}
                        {["borrador", "enviada", "vista"].includes(h.estado) ? <button className="btn btn-s btn-peligro" onClick={() => setAnulando(h)}>Anular</button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {nueva ? <DialogoTanda onCerrar={() => setNueva(false)} onHecho={async (m) => { setNueva(false); setOk(m); await cargar(); }} /> : null}
      {anulando ? <DialogoAnular h={anulando} onCerrar={() => setAnulando(null)} onHecho={async () => { setAnulando(null); setOk("Hoja anulada."); await cargar(); }} /> : null}
    </>
  );
}

function DialogoAnular({ h, onCerrar, onHecho }: { h: FilaHoja; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function anular(e: FormEvent) {
    e.preventDefault();
    try { await hojas.anular(cliente, h.id, motivo.trim()); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Anular hoja" onCerrar={onCerrar}>
      <form className="pila" onSubmit={anular}>
        <p>Hoja del {fechaCorta(h.desde)} al {fechaCorta(h.hasta)}. Una hoja anulada no se firma ya y sus recordatorios se cancelan. Puedes crear otra del mismo periodo.</p>
        <div className="campo"><label htmlFor="an-m">Motivo (mínimo 5 caracteres)</label><input id="an-m" required minLength={5} maxLength={400} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-peligro">Anular</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoTanda({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes, trabajadores } = useDatosConsola();
  const [periodicidad, setPeriodicidad] = useState<"semana" | "mes" | "libre">("semana");
  const [ancla, setAncla] = useState(() => sumarDias(lunesDe(hoyIso()), -7));
  const [libreHasta, setLibreHasta] = useState(() => sumarDias(lunesDe(hoyIso()), -1));
  const [modo, setModo] = useState<"horas" | "dias">("horas");
  const [sede, setSede] = useState("");
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [correos, setCorreos] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState("");
  const [enviar, setEnviar] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const activos = trabajadores.filter((t) => t.estado !== "baja" && (!sede || t.sede_id === sede));
  const rango = useMemo(() => {
    if (periodicidad === "semana") { const d = lunesDe(ancla); return { desde: d, hasta: sumarDias(d, 6) }; }
    if (periodicidad === "mes") {
      const [a, m] = ancla.split("-").map(Number) as [number, number];
      return { desde: `${a}-${String(m).padStart(2, "0")}-01`, hasta: new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) };
    }
    return { desde: ancla, hasta: libreHasta };
  }, [periodicidad, ancla, libreHasta]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const limpios = Object.fromEntries(Object.entries(correos).filter(([k, v]) => elegidos.includes(k) && v.trim()).map(([k, v]) => [k, v.trim()]));
      const r = await hojas.crear(cliente, { trabajadores: elegidos, desde: rango.desde, hasta: rango.hasta, periodicidad, modo, enviar, correos: limpios, mensaje: mensaje.trim() || null });
      await onHecho(`${r.creadas.length} hoja${r.creadas.length === 1 ? "" : "s"} ${enviar ? "enviada" : "creada"}${r.creadas.length === 1 ? "" : "s"}${r.omitidas.length ? `; ${r.omitidas.length} omitida${r.omitidas.length === 1 ? "" : "s"} porque ya existía una vigente` : ""}.`);
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }

  return (
    <Dialogo titulo="Nueva tanda de hojas de horas" ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={crear} data-testid="form-tanda">
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ta-p">Periodo</label><select id="ta-p" value={periodicidad} onChange={(e) => setPeriodicidad(e.target.value as typeof periodicidad)}><option value="semana">Una semana</option><option value="mes">Un mes</option><option value="libre">Fechas libres (hasta 93 días)</option></select></div>
          <div className="campo"><label htmlFor="ta-j">Jornada</label><select id="ta-j" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}><option value="horas">Por horas (entrada, salida y total)</option><option value="dias">Por días (días trabajados)</option></select></div>
          <div className="campo"><label htmlFor="ta-a">{periodicidad === "semana" ? "Cualquier día de la semana" : periodicidad === "mes" ? "Cualquier día del mes" : "Desde"}</label><input id="ta-a" type="date" required value={ancla} onChange={(e) => setAncla(e.target.value)} /></div>
          {periodicidad === "libre" ? <div className="campo"><label htmlFor="ta-h">Hasta</label><input id="ta-h" type="date" required value={libreHasta} onChange={(e) => setLibreHasta(e.target.value)} /></div> : <div className="campo"><span className="etiqueta">Abarca</span><p style={{ margin: 0 }}><strong>{fechaCorta(rango.desde)} a {fechaCorta(rango.hasta)}</strong></p></div>}
        </div>
        {sedes.length > 1 ? <div className="campo"><label htmlFor="ta-s">Sede</label><select id="ta-s" value={sede} onChange={(e) => { setSede(e.target.value); setElegidos([]); }}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Personas ({elegidos.length} de {activos.length})</legend>
          <div className="fila"><button type="button" className="btn btn-s" onClick={() => setElegidos(elegidos.length === activos.length ? [] : activos.map((t) => t.worker_ref))}>{elegidos.length === activos.length ? "Quitar todas" : "Elegir todas"}</button></div>
          <div style={{ maxHeight: 220, overflow: "auto", border: "1.5px solid var(--linea)", borderRadius: 10 }}>
            <table className="tabla" style={{ border: 0 }}><tbody>
              {activos.map((t) => {
                const marcado = elegidos.includes(t.worker_ref);
                const n = t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`;
                return (
                  <tr key={t.worker_ref}>
                    <td style={{ width: 28 }}><input type="checkbox" aria-label={`Incluir a ${n}`} checked={marcado} onChange={(e) => setElegidos(e.target.checked ? [...elegidos, t.worker_ref] : elegidos.filter((x) => x !== t.worker_ref))} /></td>
                    <td>{n}</td>
                    <td><input type="email" aria-label={`Correo de ${n} (opcional)`} placeholder="correo (opcional, campo abierto)" disabled={!marcado} value={correos[t.worker_ref] ?? ""} onChange={(e) => setCorreos({ ...correos, [t.worker_ref]: e.target.value })} /></td>
                  </tr>
                );
              })}
            </tbody></table>
          </div>
          <span className="ayuda">El correo es opcional: sin él, la hoja y sus recordatorios se ven en la app de la persona. Con él, los avisos quedan en la cola de avisos de tu empresa (OpskrOn no envía nada).</span>
        </fieldset>
        <div className="campo"><label htmlFor="ta-m">Mensaje para la persona (opcional)</label><input id="ta-m" maxLength={1000} value={mensaje} onChange={(e) => setMensaje(e.target.value)} /></div>
        <label className="fila"><input type="checkbox" checked={enviar} onChange={(e) => setEnviar(e.target.checked)} /> Enviar ahora (si no, quedan en borrador)</label>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || elegidos.length === 0}>{enviar ? "Crear y enviar" : "Crear en borrador"}</button></div>
      </form>
    </Dialogo>
  );
}
