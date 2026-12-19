"use client";

// Cierre mensual de nómina: periodos, validación guiada, informe de variables por empresa, sede o
// persona, cierre congelado y exportación a la gestoría. La lectura vale para el administrador y para
// el supervisor (de sus sedes); cerrar, reabrir y exportar es del administrador con segundo factor.
import Link from "next/link";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { IcoDescarga, IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { sumarDias } from "@/lib/tiempo";
import { nomina } from "@/nomina/api-nomina";
import { descargar, generarArchivo, problemasDelPerfil, sha256Hex } from "@/nomina/exportar";
import { CATEGORIA_AUSENCIA } from "@/lib/textos-planificacion";
import { ENLACE_PENDIENTE, ETIQUETA_PENDIENTE, fechaCorta, horasMin } from "@/nomina/textos";
import type { ConfigNomina, EnvioGestoria, InformeNomina, LineaInforme, PerfilExport, PeriodoNomina, Validacion } from "@/nomina/tipos";

function mesAnterior(): { desde: string; hasta: string; etiqueta: string } {
  const hoy = new Date();
  const primero = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth() - 1, 1));
  const ultimo = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth(), 0));
  const f = (d: Date) => d.toISOString().slice(0, 10);
  const nombre = primero.toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  return { desde: f(primero), hasta: f(ultimo), etiqueta: nombre.charAt(0).toUpperCase() + nombre.slice(1) };
}

export default function PaginaNomina() {
  const { cliente, perfil } = useSesionLista();
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const puedeLeer = esAdmin || perfil.rol === "supervisor";
  const [periodos, setPeriodos] = useState<PeriodoNomina[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [nuevo, setNuevo] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const p = await nomina.periodos(cliente);
      setPeriodos(p);
      setSel((actual) => actual && p.some((x) => x.id === actual) ? actual : (p[0]?.id ?? null));
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  if (!perfil.modulos.includes("cierre_nomina")) return <ModuloNoContratado nombre="El cierre de nómina" rol={perfil.rol} />;
  if (!puedeLeer) return <Aviso tipo="info">La nómina la ven el administrador (con segundo factor) y los supervisores de sus sedes.</Aviso>;
  const periodo = periodos?.find((p) => p.id === sel) ?? null;

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Nómina</h1>
        <div className="espacio" />
        {esAdmin ? <Link className="btn" href="/consola/nomina/ajustes">Ajustes</Link> : null}
        {esAdmin ? <Link className="btn" href="/consola/nomina/perfiles">Perfiles de exportación</Link> : null}
        {esAdmin ? <button className="btn btn-primario" onClick={() => setNuevo(true)}><IcoMas width={16} height={16} /> Nuevo periodo</button> : null}
      </div>
      <p className="suave">Cierra cada periodo cuando todo esté revisado: el cierre congela las variables de cada persona y deja la huella en el libro. Después, expórtalas a la gestoría.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {periodos === null ? <p role="status" className="suave">Cargando…</p> : periodos.length === 0 ? <div className="vacio">Todavía no hay periodos. Crea el primero con «Nuevo periodo».</div> : (
        <table className="tabla" data-testid="tabla-periodos">
          <thead><tr><th>Periodo</th><th>Fechas</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>
            {periodos.map((p) => (
              <tr key={p.id} aria-selected={p.id === sel}>
                <td><strong>{p.etiqueta}</strong></td>
                <td>{fechaCorta(p.desde)} a {fechaCorta(p.hasta)}</td>
                <td>{p.estado === "cerrado" ? <span className="insignia">Cerrado (versión {p.cierres})</span> : <span className="insignia aviso">Abierto{p.cierres > 0 ? ` (reabierto, ${p.cierres} cierre${p.cierres > 1 ? "s" : ""} previo${p.cierres > 1 ? "s" : ""})` : ""}</span>}</td>
                <td><button className="btn btn-s" aria-pressed={p.id === sel} onClick={() => setSel(p.id)}>{p.id === sel ? "Abierto abajo" : "Ver"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {periodo ? <DetallePeriodo key={periodo.id} periodo={periodo} esAdmin={esAdmin} onCambio={cargar} /> : null}
      {nuevo ? <DialogoPeriodo onCerrar={() => setNuevo(false)} onCreado={async (id) => { setNuevo(false); await cargar(); setSel(id); }} /> : null}
    </>
  );
}

function DialogoPeriodo({ onCerrar, onCreado }: { onCerrar: () => void; onCreado: (id: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [d, setD] = useState(() => mesAnterior());
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try { await onCreado(await nomina.crearPeriodo(cliente, d.desde, d.hasta, d.etiqueta)); }
    catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  return (
    <Dialogo titulo="Nuevo periodo de nómina" onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <p className="suave">Por defecto, el mes anterior. Puede abarcar de un día a varios meses (hasta 366 días).</p>
        <div className="campo"><label htmlFor="pn-etiqueta">Nombre</label><input id="pn-etiqueta" required maxLength={80} value={d.etiqueta} onChange={(e) => setD({ ...d, etiqueta: e.target.value })} /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pn-desde">Desde</label><input id="pn-desde" type="date" required value={d.desde} onChange={(e) => setD({ ...d, desde: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pn-hasta">Hasta</label><input id="pn-hasta" type="date" required value={d.hasta} min={d.desde} max={sumarDias(d.desde, 366)} onChange={(e) => setD({ ...d, hasta: e.target.value })} /></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado}>Crear periodo</button></div>
      </form>
    </Dialogo>
  );
}

function DetallePeriodo({ periodo, esAdmin, onCambio }: { periodo: PeriodoNomina; esAdmin: boolean; onCambio: () => Promise<void> }) {
  const { cliente, perfil } = useSesionLista();
  const [inf, setInf] = useState<InformeNomina | null>(null);
  const [val, setVal] = useState<Validacion | null>(null);
  const [cfg, setCfg] = useState<ConfigNomina | null>(null);
  const [perfiles, setPerfiles] = useState<PerfilExport[]>([]);
  const [envios, setEnvios] = useState<EnvioGestoria[]>([]);
  const [sede, setSede] = useState("");
  const [persona, setPersona] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [dialogo, setDialogo] = useState<"cerrar" | "reabrir" | "envio" | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [i, v, c] = await Promise.all([
        nomina.informe(cliente, periodo.id, sede || null, persona || null),
        nomina.validar(cliente, periodo.id),
        nomina.config(cliente),
      ]);
      setInf(i); setVal(v); setCfg(c);
      if (esAdmin) {
        const [pf, ev] = await Promise.all([nomina.perfiles(cliente), nomina.envios(cliente)]);
        setPerfiles(pf.filter((p) => p.activo));
        setEnvios(ev.filter((e) => e.periodo_id === periodo.id));
      }
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente, periodo.id, sede, persona, esAdmin]);
  useCargaDiferida(cargar);

  const cerrado = periodo.estado === "cerrado";
  const nombres = useMemo(() => new Map((inf?.lineas ?? []).map((l) => [l.worker_ref, l.nombre ?? `Ficha ${l.worker_ref.slice(0, 6)}`])), [inf]);
  const personas = useMemo(() => [...nombres.entries()].sort((a, b) => a[1].localeCompare(b[1], "es")), [nombres]);

  async function decidir(l: LineaInforme, modo: "pagar" | "recuperar") {
    setOcupado(true);
    try { await nomina.decidirCompensacion(cliente, periodo.id, l.worker_ref, modo); await cargar(); }
    catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  return (
    <section className="pila" style={{ marginTop: 20 }} aria-label={`Periodo ${periodo.etiqueta}`} data-testid="detalle-periodo">
      <div className="fila-envuelta">
        <h2 style={{ margin: 0 }}>{periodo.etiqueta}</h2>
        {cerrado
          ? <span className="insignia" data-testid="insignia-congelado" title={inf?.cierre ? `Huella ${inf.cierre.hash}` : undefined}>Congelado · versión {inf?.cierre?.version ?? periodo.cierres}{inf?.cierre?.forzado ? " · cerrado con pendientes" : ""}</span>
          : <span className="insignia aviso" data-testid="insignia-provisional">Informe provisional: se recalcula con cada cambio</span>}
        <div className="espacio" />
        <button className="btn btn-s" onClick={() => void cargar()}>Revisar de nuevo</button>
        {esAdmin && !cerrado ? <button className="btn btn-s btn-primario" onClick={() => setDialogo("cerrar")}>Cerrar periodo</button> : null}
        {esAdmin && cerrado ? <button className="btn btn-s btn-peligro" onClick={() => setDialogo("reabrir")}>Reabrir</button> : null}
      </div>
      {cerrado && inf?.cierre ? <p className="ayuda">Cerrado el {new Date(inf.cierre.cerrado_en).toLocaleString("es-ES")}. Huella del cierre: <code>{inf.cierre.hash.slice(0, 16)}…</code> (anotada en la cadena de auditoría del cliente).</p> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      {val ? <PanelValidacion val={val} nombres={nombres} exige={cfg?.cierre_exige_resolver ?? false} cerrado={cerrado} /> : null}

      <div className="tarjeta pila">
        <div className="fila-envuelta">
          <h3 style={{ margin: 0 }}>Variables por persona</h3>
          <div className="espacio" />
          <div className="filtros">
            {perfil.sedes.length > 1 ? (
              <div className="campo"><label htmlFor="f-sede">Sede</label>
                <select id="f-sede" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Toda la empresa</option>{perfil.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
            ) : null}
            <div className="campo"><label htmlFor="f-persona">Persona</label>
              <select id="f-persona" value={persona} onChange={(e) => setPersona(e.target.value)}><option value="">Todas</option>{personas.map(([ref, n]) => <option key={ref} value={ref}>{n}</option>)}</select></div>
          </div>
        </div>
        {inf === null ? <p role="status" className="suave">Calculando…</p> : inf.lineas.length === 0 ? <div className="vacio">No hay datos en este periodo para el filtro elegido.</div> : (
          <div style={{ overflowX: "auto" }}>
            <table className="tabla" data-testid="tabla-variables">
              <thead><tr><th>Persona</th><th>Código</th><th>Trabajadas</th><th>Ordinarias</th><th>Extra</th><th>Nocturnas</th><th>Festivas</th><th>Días</th><th>Retraso</th><th>Dto. retraso</th><th>Ausencias</th><th>Plus</th><th>Horas extra</th></tr></thead>
              <tbody>
                {inf.lineas.map((l) => {
                  const v = l.variables;
                  return (
                    <tr key={l.worker_ref}>
                      <td style={{ minWidth: 190 }}><strong>{l.nombre ?? `Ficha ${l.worker_ref.slice(0, 6)}`}</strong><div className="ayuda">{l.sede ?? "—"}</div></td>
                      <td>{v.ficha.codigo_empleado ?? <span className="insignia error">Falta</span>}</td>
                      <td>{horasMin(v.minutos.trabajados)}</td>
                      <td>{horasMin(v.minutos.ordinarios)}</td>
                      <td>{horasMin(v.minutos.extra)}</td>
                      <td>{horasMin(v.minutos.nocturnos)}</td>
                      <td>{horasMin(v.minutos.festivos)}</td>
                      <td>{v.dias_trabajados}</td>
                      <td>{v.retraso_min ? `${v.retraso_min} min` : "—"}</td>
                      <td>{v.descuento_retraso_min ? `${v.descuento_retraso_min} min` : "—"}</td>
                      <td>{Object.keys(v.ausencias).length === 0 ? "—" : Object.entries(v.ausencias).map(([k, d]) => `${CATEGORIA_AUSENCIA[k] ?? k}: ${d} d`).join(", ")}</td>
                      <td>{Object.keys(v.plus).length === 0 ? "—" : Object.entries(v.plus).map(([k, p]) => `${k.replace(/_/g, " ")}: ${p.cantidad}`).join(", ")}</td>
                      <td>
                        {v.minutos.extra === 0 ? "—" : cerrado || !esAdmin
                          ? <span className="insignia neutra">{v.compensacion?.modo === "recuperar" ? "Recuperar" : "Pagar"}</span>
                          : (
                            <select aria-label={`Horas extra de ${l.nombre ?? "la persona"}`} value={v.compensacion?.modo ?? "pagar"} disabled={ocupado} onChange={(e) => void decidir(l, e.target.value as "pagar" | "recuperar")}>
                              <option value="pagar">Pagar</option><option value="recuperar">Recuperar</option>
                            </select>
                          )}
                        {v.compensacion?.pendiente ? <div className="ayuda">Sin decidir: se pagan</div> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {esAdmin ? (
        <div className="tarjeta pila" data-testid="panel-exportar">
          <h3 style={{ margin: 0 }}>Exportar a la gestoría</h3>
          <p className="suave">Elige un perfil: cada empresa fija sus columnas, códigos de concepto y separador. {!cerrado ? "El periodo sigue abierto: el archivo saldrá marcado como provisional." : ""}</p>
          <ExportarPerfil perfiles={perfiles} inf={inf} cfg={cfg} onEnvio={async (m) => { setOk(m); await cargar(); }} onError={setError} periodoId={periodo.id} dialogoEnvio={dialogo === "envio"} abrirEnvio={() => setDialogo("envio")} cerrarEnvio={() => setDialogo(null)} />
          {envios.length > 0 ? (
            <table className="tabla" data-testid="tabla-envios">
              <thead><tr><th>Cuándo</th><th>Perfil</th><th>Archivo</th><th>Destinatario</th><th>Huella</th></tr></thead>
              <tbody>{envios.map((e) => (
                <tr key={e.id}><td>{new Date(e.en).toLocaleString("es-ES")}</td><td>{e.perfil_nombre}{e.provisional ? " (provisional)" : ""}</td><td>{e.archivo_nombre}</td><td>{e.destinatario ?? <span className="suave">sin destinatario</span>}</td><td><code>{e.archivo_sha256.slice(0, 12)}…</code></td></tr>
              ))}</tbody>
            </table>
          ) : null}
        </div>
      ) : null}

      {dialogo === "cerrar" && val ? <DialogoCerrar periodo={periodo} val={val} exige={cfg?.cierre_exige_resolver ?? false} onCerrar={() => setDialogo(null)} onHecho={async (m) => { setDialogo(null); setOk(m); await onCambio(); await cargar(); }} /> : null}
      {dialogo === "reabrir" ? <DialogoReabrir periodo={periodo} onCerrar={() => setDialogo(null)} onHecho={async (m) => { setDialogo(null); setOk(m); await onCambio(); await cargar(); }} /> : null}
    </section>
  );
}

function PanelValidacion({ val, nombres, exige, cerrado }: { val: Validacion; nombres: Map<string, string>; exige: boolean; cerrado: boolean }) {
  if (val.n === 0) return <Aviso tipo="ok">Todo en orden: no hay días pendientes ni fichas incompletas.</Aviso>;
  return (
    <div className="tarjeta pila" data-testid="panel-validacion">
      <div className="fila-envuelta">
        <h3 style={{ margin: 0 }}>Antes de cerrar</h3>
        {val.bloquean > 0 ? <span className="insignia error">{val.bloquean} por resolver</span> : null}
        {val.avisos > 0 ? <span className="insignia aviso">{val.avisos} aviso{val.avisos > 1 ? "s" : ""}</span> : null}
      </div>
      <p className="suave">
        {cerrado ? "Esto es lo que había pendiente en el cierre actual." : exige ? "Tu empresa exige resolver lo marcado «por resolver» antes de cerrar (se puede forzar con un motivo)." : "Puedes cerrar con pendientes: quedarán anotados en el cierre."}
      </p>
      <ul className="pila-s" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {val.issues.map((p, i) => {
          const en = ENLACE_PENDIENTE[p.tipo];
          return (
            <li key={i} className="fila-envuelta" style={{ borderTop: i ? "1px solid var(--linea)" : "none", paddingTop: i ? 8 : 0 }}>
              <span className={`insignia ${p.severidad === "bloquea" ? "error" : "aviso"}`}>{p.severidad === "bloquea" ? "Por resolver" : "Aviso"}</span>
              <span><strong>{ETIQUETA_PENDIENTE[p.tipo]}</strong> · {nombres.get(p.worker_ref) ?? `Ficha ${p.worker_ref.slice(0, 6)}`}{p.fecha ? ` · ${fechaCorta(p.fecha)}` : ""}</span>
              <span className="ayuda">{p.ayuda}</span>
              {en ? <Link className="btn btn-s" href={en.href}>{en.texto}</Link> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ExportarPerfil({ perfiles, inf, cfg, periodoId, onEnvio, onError, dialogoEnvio, abrirEnvio, cerrarEnvio }: {
  perfiles: PerfilExport[]; inf: InformeNomina | null; cfg: ConfigNomina | null; periodoId: string;
  onEnvio: (m: string) => Promise<void>; onError: (m: string) => void; dialogoEnvio: boolean; abrirEnvio: () => void; cerrarEnvio: () => void;
}) {
  const { cliente } = useSesionLista();
  const [id, setId] = useState("");
  const elegido = perfiles.find((p) => p.id === id) ?? perfiles.find((p) => p.plantilla_origen === "generico" && p.filas === "por_empleado") ?? perfiles[0] ?? null;
  const [ocupado, setOcupado] = useState(false);
  const formatos = elegido ? (elegido.formato === "ambos" ? (["xlsx", "csv"] as const) : ([elegido.formato] as const)) : [];

  async function bajar(ext: "xlsx" | "csv") {
    if (!elegido || !inf) return;
    setOcupado(true);
    try {
      const prob = problemasDelPerfil(elegido);
      if (prob.length > 0) { onError(prob.join(" ")); setOcupado(false); return; }
      const a = await generarArchivo(elegido, inf, ext);
      descargar(a);
      if (a.sustituidos) onError(`Atención: ${a.sustituidos} carácter(es) no caben en Latin-1 y salieron como «?». Revisa el archivo o cambia la codificación del perfil.`);
    } catch (e) { onError((e as Error).message); }
    setOcupado(false);
  }
  if (perfiles.length === 0) return <p className="suave">Cargando perfiles…</p>;
  return (
    <>
      <div className="filtros">
        <div className="campo" style={{ minWidth: 260 }}><label htmlFor="ex-perfil">Perfil</label>
          <select id="ex-perfil" value={elegido?.id ?? ""} onChange={(e) => setId(e.target.value)}>
            {perfiles.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.verificado ? "" : " (sin verificar)"}</option>)}
          </select></div>
        {formatos.map((f) => (
          <button key={f} className="btn" disabled={ocupado || !inf || inf.lineas.length === 0} onClick={() => void bajar(f)}><IcoDescarga width={16} height={16} /> {f === "xlsx" ? "Excel" : "CSV"}</button>
        ))}
        <button className="btn btn-primario" disabled={!inf || inf.lineas.length === 0} onClick={abrirEnvio}>Enviar a la gestoría</button>
      </div>
      {elegido && !elegido.verificado ? <Aviso tipo="aviso">Este perfil es una plantilla de {elegido.plantilla_origen === "otro" ? "tu empresa" : "un programa de nómina"} sin verificar: contrasta el formato con la gestoría o con la documentación del fabricante y ajusta columnas, códigos y separador en «Perfiles de exportación».</Aviso> : null}
      {dialogoEnvio && elegido && inf ? <DialogoEnvio perfil={elegido} inf={inf} destinoInicial={cfg?.gestoria_destinatario ?? ""} periodoId={periodoId} onCerrar={cerrarEnvio} onHecho={async (m) => { cerrarEnvio(); await onEnvio(m); }} cliente={cliente} /> : null}
    </>
  );
}

function DialogoEnvio({ perfil, inf, destinoInicial, periodoId, onCerrar, onHecho, cliente }: {
  perfil: PerfilExport; inf: InformeNomina; destinoInicial: string; periodoId: string; onCerrar: () => void;
  onHecho: (m: string) => Promise<void>; cliente: ReturnType<typeof useSesionLista>["cliente"];
}) {
  const [destino, setDestino] = useState(destinoInicial);
  const [ext, setExt] = useState<"xlsx" | "csv">(perfil.formato === "csv" ? "csv" : "xlsx");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function preparar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const prob = problemasDelPerfil(perfil);
      if (prob.length > 0) throw new Error(prob.join(" "));
      const a = await generarArchivo(perfil, inf, ext);
      const huella = await sha256Hex(a.bytes);
      const r = await nomina.registrarEnvio(cliente, { periodo: periodoId, perfil: perfil.id, formato: ext, destinatario: destino.trim() || null, nombre: a.nombre, sha256: huella, filas: a.filas });
      descargar(a);
      await onHecho(r.encolado
        ? `Archivo ${a.nombre} generado y descargado. El aviso para ${destino.trim()} quedó en la cola de avisos; adjunta el archivo cuando se envíe desde el correo de tu empresa.`
        : `Archivo ${a.nombre} generado y descargado. No había destinatario: adjúntalo tú al correo para la gestoría.`);
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  return (
    <Dialogo titulo="Enviar a la gestoría" onCerrar={onCerrar}>
      <form className="pila" onSubmit={preparar}>
        <p className="suave">OpskrOn no envía correo: genera el archivo con el perfil «{perfil.nombre}», lo descarga, anota su huella y, si indicas destinatario, deja el aviso en la cola de avisos de tu empresa.</p>
        <div className="campo"><label htmlFor="en-dest">Destinatario (campo abierto, opcional)</label>
          <input id="en-dest" type="email" value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="correo-de-la-gestoria@ejemplo.es" />
          <span className="ayuda">Puedes fijar uno por defecto en Ajustes, apartado «Gestoría».</span></div>
        {perfil.formato === "ambos" ? (
          <div className="campo"><label htmlFor="en-fmt">Formato</label><select id="en-fmt" value={ext} onChange={(e) => setExt(e.target.value as "xlsx" | "csv")}><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option></select></div>
        ) : null}
        {inf.provisional ? <Aviso tipo="aviso">El periodo está abierto: el archivo irá marcado como provisional.</Aviso> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado}>Generar y preparar envío</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoCerrar({ periodo, val, exige, onCerrar, onHecho }: { periodo: PeriodoNomina; val: Validacion; exige: boolean; onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const bloqueado = exige && val.bloquean > 0;
  async function cerrar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const r = await nomina.cerrar(cliente, periodo.id, bloqueado || motivo.trim().length >= 10, motivo.trim() || null);
      await onHecho(`Periodo cerrado: versión ${r.version}, ${r.n_lineas} personas, huella ${r.hash.slice(0, 12)}…`);
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  return (
    <Dialogo titulo={`Cerrar ${periodo.etiqueta}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={cerrar}>
        <p>El cierre congela las variables de cada persona y anota su huella en el libro. Si más tarde hay que corregir algo, se reabre el periodo con un motivo y se cierra de nuevo como versión siguiente.</p>
        {val.n > 0 ? <Aviso tipo={bloqueado ? "error" : "aviso"}>{val.bloquean} cosa{val.bloquean === 1 ? "" : "s"} por resolver y {val.avisos} aviso{val.avisos === 1 ? "" : "s"}. {bloqueado ? "Tu empresa exige resolverlas: para cerrar igualmente, explica por qué." : "Quedarán anotados en el cierre."}</Aviso> : null}
        {val.n > 0 ? (
          <div className="campo"><label htmlFor="ci-motivo">{bloqueado ? "Motivo del cierre forzado (obligatorio, mínimo 10 caracteres)" : "Nota del cierre (opcional, mínimo 10 caracteres)"}</label>
            <input id="ci-motivo" value={motivo} minLength={bloqueado ? 10 : undefined} required={bloqueado} maxLength={300} onChange={(e) => setMotivo(e.target.value)} /></div>
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado}>{bloqueado ? "Cerrar forzando" : "Cerrar periodo"}</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoReabrir({ periodo, onCerrar, onHecho }: { periodo: PeriodoNomina; onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function reabrir(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try { await nomina.reabrir(cliente, periodo.id, motivo.trim()); await onHecho("Periodo reabierto. El cierre anterior queda en el historial."); }
    catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  return (
    <Dialogo titulo={`Reabrir ${periodo.etiqueta}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={reabrir}>
        <Aviso tipo="aviso">Reabrir deshace el congelado: las horas que el cierre pasó a la bolsa se revierten y el periodo vuelve a calcularse en vivo. El cierre anterior y este motivo quedan registrados.</Aviso>
        <div className="campo"><label htmlFor="re-motivo">Motivo (mínimo 10 caracteres)</label><input id="re-motivo" required minLength={10} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-peligro" disabled={ocupado}>Reabrir periodo</button></div>
      </form>
    </Dialogo>
  );
}
