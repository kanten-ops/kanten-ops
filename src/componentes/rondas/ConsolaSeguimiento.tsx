"use client";
/* eslint-disable @next/next/no-img-element -- fotos de incidencias (data URL) */

// Seguimiento en vivo para supervisor y dispatcher: rondas en curso, retrasadas, omitidas y completadas, y las alertas abiertas.
// Se refresca solo cada 15 segundos; cada refresco evalúa en el servidor lo que venció (no hace falta un proceso aparte).
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaHora, hora } from "@/activos/formato";
import { CLASE_ESTADO, ROTULO_ALERTA, ROTULO_ESTADO, ROTULO_INCIDENCIA, ROTULO_MARCA, ROTULO_METODO, ROTULO_URGENCIA, motivoTexto } from "@/rondas/textos";
import { AJUSTE_POR_DEFECTO, type AjusteRondas, type Alerta, type FilaSeguimiento, type Seguimiento, type Situacion } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

const ORDEN_SIT: Situacion[] = ["retrasada", "en_curso", "programada", "incompleta", "omitida", "completada", "cancelada"];
const CLASE_SEV: Record<string, string> = { critica: "error", alerta: "aviso", aviso: "info" };

export default function ConsolaSeguimiento() {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [seg, setSeg] = useState<Seguimiento | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Situacion | "">("");
  const [detalle, setDetalle] = useState<string | null>(null);
  const [ajustes, setAjustes] = useState(false);

  const recargar = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([
        llamar<Seguimiento>(cliente, "ron_seguimiento", {}),
        leer<Alerta>(cliente.from("ron_alertas").select("*").neq("estado", "cerrada").order("creada_en", { ascending: false }).limit(100)),
      ]);
      setSeg(s); setAlertas(a); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(recargar);
  useEffect(() => { const t = setInterval(() => void recargar(), 15_000); return () => clearInterval(t); }, [recargar]);

  const nombreSede = (id: string | null) => p.sedes.find((s) => s.id === id)?.nombre ?? "";
  const filas = useMemo(() => (seg?.rondas ?? []).filter((r) => !filtro || r.situacion === filtro).sort((a, b) => ORDEN_SIT.indexOf(a.situacion) - ORDEN_SIT.indexOf(b.situacion) || a.inicio_previsto.localeCompare(b.inicio_previsto)), [seg, filtro]);

  async function gestionar(a: Alerta, accion: "reconocer" | "cerrar") {
    try { await llamar(cliente, "ron_alerta_gestionar", { p_id: a.id, p_accion: accion, p_comentario: null }); await recargar(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <MarcoRondas activa="/consola/rondas" titulo="Rondas" testid="consola-rondas" acciones={<>
      <button className="btn" onClick={() => void recargar()}>Actualizar</button>
      {p.esAdmin ? <button className="btn" onClick={() => setAjustes(true)} data-testid="boton-ajustes-rondas">Reglas y marca</button> : null}
    </>}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {seg === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <div className="fila-envuelta" data-testid="resumen-rondas">
            {ORDEN_SIT.filter((s) => s !== "cancelada").map((s) => (
              <button key={s} className={`btn btn-s${filtro === s ? " btn-primario" : ""}`} onClick={() => setFiltro(filtro === s ? "" : s)} data-testid={`filtro-${s}`}>
                {ROTULO_ESTADO[s]}: <strong>{seg.resumen[s] ?? 0}</strong>
              </button>
            ))}
            <span className="suave" style={{ fontSize: 12 }}>{seg.evaluado_en ? `Evaluado a las ${hora(seg.evaluado_en)}` : ""}</span>
          </div>

          <section className="pila-s" aria-label="Alertas abiertas">
            <h2 style={{ margin: 0, fontSize: 17 }}>Alertas abiertas ({alertas.length})</h2>
            {alertas.length === 0 ? <div className="vacio" data-testid="sin-alertas">No hay alertas abiertas.</div> : (
              <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="lista-alertas">
                {alertas.map((a) => (
                  <li key={a.id} className={estilos.item} data-alerta={a.severidad === "critica" ? "1" : "0"} data-testid="alerta" data-tipo={a.tipo}>
                    <div>
                      <strong>{ROTULO_ALERTA[a.tipo] ?? a.tipo}</strong> <span className={`insignia ${CLASE_SEV[a.severidad] ?? "neutra"}`}>{a.severidad}</span>{a.estado === "reconocida" ? <> <span className="insignia neutra">Reconocida</span></> : null}
                      <div className="suave" style={{ fontSize: 13 }}>{fechaHora(a.creada_en)}{a.sede_id ? ` · ${nombreSede(a.sede_id)}` : ""}{detalleAlerta(a)}</div>
                    </div>
                    <div className="fila">
                      {a.ronda_id ? <button className="btn btn-s" onClick={() => setDetalle(a.ronda_id)}>Ver ronda</button> : null}
                      {a.estado === "abierta" ? <button className="btn btn-s" onClick={() => void gestionar(a, "reconocer")} data-testid="reconocer-alerta">Reconocer</button> : null}
                      <button className="btn btn-s" onClick={() => void gestionar(a, "cerrar")} data-testid="cerrar-alerta">Cerrar</button>
                    </div>
                  </li>))}
              </ul>
            )}
          </section>

          <section className="pila-s" aria-label="Rondas">
            <h2 style={{ margin: 0, fontSize: 17 }}>Rondas de las últimas 12 horas y las próximas 12</h2>
            {filas.length === 0 ? <div className="vacio">No hay rondas con este filtro.</div> : (
              <table className="tabla" data-testid="tabla-seguimiento">
                <thead><tr><th>Ronda</th><th>Sede</th><th>Persona</th><th>Estado</th><th>Avance</th><th>Siguiente punto</th><th>Alertas</th></tr></thead>
                <tbody>{filas.map((r) => <FilaRonda key={r.id} r={r} sede={nombreSede(r.sede_id)} onVer={() => setDetalle(r.id)} />)}</tbody>
              </table>
            )}
          </section>
        </>
      )}
      {detalle ? <DetalleRonda id={detalle} onCerrar={() => setDetalle(null)} /> : null}
      {ajustes ? <Ajustes onCerrar={() => setAjustes(false)} onHecho={() => { setAjustes(false); void recargar(); }} /> : null}
    </MarcoRondas>
  );
}

function detalleAlerta(a: Alerta): string {
  const d = a.detalle ?? {};
  const partes: string[] = [];
  if (typeof d.nombre === "string") partes.push(d.nombre);
  if (typeof d.punto === "string" && typeof d.nombre !== "string") partes.push(d.punto);
  if (typeof d.motivo === "string") partes.push(motivoTexto(d.motivo));
  if (typeof d.ronda === "string") partes.push(d.ronda);
  return partes.length ? ` · ${partes.join(" · ")}` : "";
}

function FilaRonda({ r, sede, onVer }: { r: FilaSeguimiento; sede: string; onVer: () => void }) {
  return (
    <tr data-testid="fila-ronda" data-situacion={r.situacion}>
      <td><button className="btn btn-s" onClick={onVer}><strong>{r.nombre}</strong> · {hora(r.inicio_previsto)}</button></td>
      <td>{sede}</td>
      <td>{r.trabajador ?? (r.sin_asignar ? <span className="insignia aviso">Sin asignar</span> : "—")}</td>
      <td><span className={`insignia ${CLASE_ESTADO(r.situacion)}`}>{ROTULO_ESTADO[r.situacion]}</span></td>
      <td>{r.puntos_leidos}/{r.puntos_total}{r.obligatorios_pendientes > 0 && r.estado !== "programada" ? ` · faltan ${r.obligatorios_pendientes} obligatorios` : ""}</td>
      <td>{r.siguiente ?? "—"}</td>
      <td>{r.alertas_abiertas > 0 ? <span className="insignia error">{r.alertas_abiertas}</span> : "—"}</td>
    </tr>
  );
}

interface LecturaDet { id: string; punto: string | null; valida: boolean; motivo: string | null; metodo: keyof typeof ROTULO_METODO; grado: number; leida_en: string; geocerca: string | null; distancia_m: number | null;
  dispositivo_vinculado: boolean | null; intervalo_s: number | null; marcas: string[]; nota: string | null; foto: string | null; firma: string | null; huella: string }
interface DetalleDatos { id: string; nombre: string; estado: string; inicio_previsto: string; fin_previsto: string; trabajador: string | null; puntos: { punto: string; nombre: string; orden: number; obligatorio: boolean }[];
  lecturas_detalle: LecturaDet[]; incidencias: { id: string; tipo: keyof typeof ROTULO_INCIDENCIA; urgencia: keyof typeof ROTULO_URGENCIA; descripcion: string; foto: string | null; declarada_en: string }[];
  alertas: { id: number; tipo: string; severidad: string; estado: string; creada_en: string }[]; marcas: string[] }

export function DetalleRonda({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [d, setD] = useState<DetalleDatos | null>(null);
  const [error, setError] = useState("");
  const [fotos, setFotos] = useState<Record<string, string>>({});
  useCargaDiferida(useCallback(async () => {
    try {
      const x = await llamar<DetalleDatos>(cliente, "ron_detalle_ronda", { p_ronda: id });
      setD(x);
      const ids = [...x.lecturas_detalle.flatMap((l) => [l.foto, l.firma]), ...x.incidencias.map((i) => i.foto)].filter((v): v is string => !!v);
      const pares = await Promise.all(ids.map(async (f) => [f, await llamar<string | null>(cliente, "ron_archivo", { p_id: f })] as const));
      setFotos(Object.fromEntries(pares.filter(([, v]) => v)) as Record<string, string>);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, id]));
  const nombrePunto = (pid: string | null) => d?.puntos.find((q) => q.punto === pid)?.nombre ?? "—";
  return (
    <Dialogo titulo={d ? `${d.nombre} · ${hora(d.inicio_previsto)}` : "Ronda"} onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!d ? <p role="status" className="suave">Cargando…</p> : (
        <div className="pila" data-testid="detalle-ronda">
          <div className="suave">{ROTULO_ESTADO[d.estado as Situacion] ?? d.estado} · {d.trabajador ?? "Sin asignar"} · {fechaHora(d.inicio_previsto)} a {hora(d.fin_previsto)}{d.marcas.length ? ` · ${d.marcas.map((m) => ROTULO_MARCA[m] ?? m).join(", ")}` : ""}</div>
          <table className="tabla">
            <thead><tr><th>Punto</th><th>Hora</th><th>Método</th><th>Gar.</th><th>Zona</th><th>Marcas</th><th /></tr></thead>
            <tbody>
              {[...d.puntos].sort((a, b) => a.orden - b.orden).map((pt) => {
                const l = d.lecturas_detalle.find((x) => x.valida && x.punto === pt.punto);
                return (
                  <tr key={pt.punto} data-testid="fila-punto-detalle" data-leido={l ? "1" : "0"}>
                    <td>{pt.orden}. {pt.nombre}{pt.obligatorio ? "" : " (opcional)"}</td>
                    <td>{l ? hora(l.leida_en) : <span className="insignia error">No leído</span>}</td>
                    <td>{l ? ROTULO_METODO[l.metodo] : ""}</td><td>{l?.grado ?? ""}</td>
                    <td>{l?.geocerca ?? ""}{l?.distancia_m != null ? ` (${Math.round(l.distancia_m)} m)` : ""}</td>
                    <td>{l ? l.marcas.map((m) => ROTULO_MARCA[m] ?? m).join(", ") : ""}{l?.nota ? ` · ${l.nota}` : ""}</td>
                    <td>{l?.foto && fotos[l.foto] ? <img src={fotos[l.foto]} alt="Foto del punto" className={estilos.fotoMini} /> : null}{l?.firma && fotos[l.firma] ? <img src={fotos[l.firma]} alt="Firma" className={estilos.fotoMini} /> : null}</td>
                  </tr>);
              })}
            </tbody>
          </table>
          {d.lecturas_detalle.filter((l) => !l.valida).length > 0 ? (
            <div><strong>Lecturas rechazadas</strong>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{d.lecturas_detalle.filter((l) => !l.valida).map((l) => <li key={l.id}>{hora(l.leida_en)} · {ROTULO_METODO[l.metodo]} · {nombrePunto(l.punto)}: {motivoTexto(l.motivo)}{l.dispositivo_vinculado === false ? " (dispositivo no vinculado)" : ""}</li>)}</ul></div>
          ) : null}
          {d.incidencias.length > 0 ? (
            <div><strong>Incidencias</strong>
              {d.incidencias.map((i) => <div key={i.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
                {i.foto && fotos[i.foto] ? <img src={fotos[i.foto]} alt="Foto de la incidencia" className={estilos.fotoMini} /> : null}
                <div>{fechaHora(i.declarada_en)} · <span className="insignia error">{ROTULO_URGENCIA[i.urgencia]}</span> {ROTULO_INCIDENCIA[i.tipo]}<div>{i.descripcion}</div></div></div>)}</div>
          ) : null}
          {d.alertas.length > 0 ? <div><strong>Alertas</strong><ul style={{ margin: 0, paddingLeft: 18 }}>{d.alertas.map((a) => <li key={a.id}>{fechaHora(a.creada_en)} · {ROTULO_ALERTA[a.tipo] ?? a.tipo} · {a.estado}</li>)}</ul></div> : null}
        </div>
      )}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}

function Ajustes({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: () => void }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState<AjusteRondas>(AJUSTE_POR_DEFECTO);
  const [error, setError] = useState("");
  useCargaDiferida(useCallback(async () => {
    try { const r = await leer<AjusteRondas>(cliente.from("ron_ajuste").select("*")); if (r[0]) setF(r[0]); } catch (e) { setError((e as Error).message); }
  }, [cliente]));
  const n = (k: keyof AjusteRondas) => (e: { target: { value: string } }) => setF({ ...f, [k]: Number(e.target.value) });
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      await llamar(cliente, "ron_guardar_ajuste", { p_geocerca_modo: f.geocerca_modo, p_precision_max_m: f.precision_max_m, p_exigir_dispositivo: f.exigir_dispositivo, p_grado_minimo: f.grado_minimo,
        p_rechazar_fuera_de_orden: f.rechazar_fuera_de_orden, p_permitir_alternativa_manual: f.permitir_alternativa_manual, p_tolerancia_inicio_min: f.tolerancia_inicio_min, p_tolerancia_fin_min: f.tolerancia_fin_min,
        p_ventana_sin_red_h: f.ventana_sin_red_h, p_qr_dinamico_ventana_s: f.qr_dinamico_ventana_s, p_destinatarios: f.destinatarios || null, p_marca_nombre: f.marca_nombre || null, p_marca_color: f.marca_color,
        p_nombres_en_enlace: f.nombres_en_enlace, p_fotos_en_enlace: f.fotos_en_enlace });
      onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Reglas y marca de las rondas" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar} data-testid="form-ajustes-rondas">
        <p className="suave" style={{ margin: 0 }}>Cada regla es de tu empresa: OpskrOn ofrece valores por defecto y tú decides cuánto exigir.</p>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="aj-geo">Comprobar la zona del punto</label><select id="aj-geo" value={f.geocerca_modo} onChange={(e) => setF({ ...f, geocerca_modo: e.target.value as AjusteRondas["geocerca_modo"] })}><option value="off">No comprobar</option><option value="avisar">Avisar si está fuera</option><option value="exigir">Rechazar si está fuera</option></select></div>
          <div className="campo"><label htmlFor="aj-prec">Precisión máxima de la posición (m)</label><input id="aj-prec" type="number" min={10} max={1000} value={f.precision_max_m} onChange={n("precision_max_m")} /></div>
          <div className="campo"><label htmlFor="aj-dis">Dispositivo vinculado</label><select id="aj-dis" value={f.exigir_dispositivo} onChange={(e) => setF({ ...f, exigir_dispositivo: e.target.value as AjusteRondas["exigir_dispositivo"] })}><option value="off">No comprobar</option><option value="avisar">Avisar si no está vinculado</option><option value="exigir">Rechazar si no está vinculado</option></select></div>
          <div className="campo"><label htmlFor="aj-gr">Garantía mínima de una lectura (0 a 5)</label><input id="aj-gr" type="number" min={0} max={5} value={f.grado_minimo} onChange={n("grado_minimo")} /></div>
          <div className="campo"><label htmlFor="aj-ti">Tolerancia para empezar (min)</label><input id="aj-ti" type="number" min={0} max={240} value={f.tolerancia_inicio_min} onChange={n("tolerancia_inicio_min")} /></div>
          <div className="campo"><label htmlFor="aj-tf">Tolerancia al terminar (min)</label><input id="aj-tf" type="number" min={0} max={240} value={f.tolerancia_fin_min} onChange={n("tolerancia_fin_min")} /></div>
          <div className="campo"><label htmlFor="aj-sr">Horas para aceptar lecturas hechas sin red</label><input id="aj-sr" type="number" min={1} max={72} value={f.ventana_sin_red_h} onChange={n("ventana_sin_red_h")} /></div>
          <div className="campo"><label htmlFor="aj-qr">Duración de cada QR dinámico (s)</label><input id="aj-qr" type="number" min={30} max={600} value={f.qr_dinamico_ventana_s} onChange={n("qr_dinamico_ventana_s")} /></div>
        </div>
        <label className="fila"><input type="checkbox" checked={f.rechazar_fuera_de_orden} onChange={(e) => setF({ ...f, rechazar_fuera_de_orden: e.target.checked })} /> Rechazar las lecturas fuera de orden (si no, se aceptan y se avisa)</label>
        <label className="fila"><input type="checkbox" checked={f.permitir_alternativa_manual} onChange={(e) => setF({ ...f, permitir_alternativa_manual: e.target.checked })} /> Permitir la lectura manual con foto en un punto de otro método</label>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="aj-dest">Correos de aviso (separados por comas)</label><input id="aj-dest" value={f.destinatarios ?? ""} onChange={(e) => setF({ ...f, destinatarios: e.target.value })} /></div>
          <div className="campo"><label htmlFor="aj-marca">Nombre en los informes</label><input id="aj-marca" value={f.marca_nombre ?? ""} onChange={(e) => setF({ ...f, marca_nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="aj-color">Color de marca</label><input id="aj-color" type="color" value={f.marca_color} onChange={(e) => setF({ ...f, marca_color: e.target.value })} /></div>
        </div>
        <label className="fila"><input type="checkbox" checked={f.nombres_en_enlace} onChange={(e) => setF({ ...f, nombres_en_enlace: e.target.checked })} /> Mostrar el nombre de la persona en el enlace público del cliente</label>
        <label className="fila"><input type="checkbox" checked={f.fotos_en_enlace} onChange={(e) => setF({ ...f, fotos_en_enlace: e.target.checked })} /> Mostrar las fotos de las incidencias en el enlace público</label>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}
