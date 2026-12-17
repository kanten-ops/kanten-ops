"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import AjustesVisitas from "./AjustesVisitas";
import { IcoMas } from "@/componentes/Iconos";
import { clasePestana, estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import { fechaCorta } from "@/activos/formato";
import type { Inmueble, Programacion, Servicio, VisitaFila } from "@/activos/tipos";

type Pestana = "agenda" | "programacion" | "servicios" | "ajustes";
const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const ETIQ: Record<string, string> = { programada: "Programada", en_curso: "En curso", cerrada: "Cerrada", cancelada: "Cancelada" };
const hoy = () => new Date().toISOString().slice(0, 10);
const mas = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export default function ConsolaVisitas() {
  const { perfil, cliente } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [pestana, setPestana] = useState<Pestana>("agenda");
  const [desde, setDesde] = useState(mas(-7));
  const [hasta, setHasta] = useState(mas(14));
  const [estado, setEstado] = useState("");
  const [visitas, setVisitas] = useState<VisitaFila[] | null>(null);
  const [prog, setProg] = useState<Programacion[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [inmuebles, setInmuebles] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | "puntual" | "programacion" | { servicio: Servicio | null }>(null);
  const puede = perfil.rol !== "operario" && (perfil.rol !== "admin_tenant" || perfil.mfa);

  const recargar = useCallback(async () => {
    try {
      const [v, p, s, i] = await Promise.all([
        leer<VisitaFila>(cliente.from("act_visitas").select("*").gte("fecha", desde).lte("fecha", hasta).order("fecha").order("hora", { nullsFirst: false })),
        leer<Programacion>(cliente.from("act_programaciones").select("*").order("desde", { ascending: false })),
        leer<Servicio>(cliente.from("act_servicios").select("*").order("nombre")),
        leer<Inmueble>(cliente.from("act_inmuebles").select("*").eq("activo", true).order("nombre")),
      ]);
      setVisitas(v); setProg(p); setServicios(s); setInmuebles(i); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, desde, hasta]);
  useCargaDiferida(recargar);

  const filtradas = useMemo(() => (visitas ?? []).filter((v) => !estado || v.estado === estado), [visitas, estado]);
  const nombreInm = (id: string) => inmuebles.find((i) => i.id === id)?.nombre ?? "—";
  const nombreSrv = (id: string) => servicios.find((s) => s.id === id)?.nombre ?? "—";

  async function generar() {
    try { const n = await llamar<number>(cliente, "act_generar_visitas", { p_hasta: mas(60) }); setAviso(`Se crearon ${n} visitas nuevas hasta ${fechaCorta(mas(60))}.`); await recargar(); } catch (e) { setError((e as Error).message); }
  }
  async function alternar(p: Programacion) {
    try { await llamar(cliente, "act_programar", { p_id: p.id, p_inmueble: p.inmueble_id, p_servicio: p.servicio_id, p_worker: p.worker_ref, p_recurrencia: p.recurrencia, p_cada_semanas: p.cada_semanas, p_dias: p.dias_semana, p_dia_mes: p.dia_mes, p_hora: p.hora, p_desde: p.desde, p_hasta: p.hasta, p_activa: !p.activa }); await recargar(); } catch (e) { setError((e as Error).message); }
  }

  if (!perfil.modulos.includes("visitas")) return <Aviso tipo="info">El módulo de visitas no está contratado. La plataforma lo activa para tu empresa.</Aviso>;
  return (
    <div className="pila" data-testid="consola-visitas">
      <div className="cabecera-pagina">
        <h1>Visitas</h1><div className="espacio" />
        {puede ? <button className="btn" onClick={() => void generar()}>Generar próximas visitas</button> : null}
        {puede ? <button className="btn btn-primario" onClick={() => setDlg("puntual")}><IcoMas width={16} height={16} /> Visita puntual</button> : null}
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      <div className={clasePestana} role="tablist">
        {([["agenda", "Agenda"], ["programacion", "Programación recurrente"], ["servicios", "Servicios y listas de tareas"], ["ajustes", "Marca y reglas"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)}>{t}</button>)}
      </div>

      {pestana === "agenda" ? (
        <>
          <div className={estilos.filtros}>
            <div className="campo"><label htmlFor="v-desde">Desde</label><input id="v-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
            <div className="campo"><label htmlFor="v-hasta">Hasta</label><input id="v-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
            <div className="campo"><label htmlFor="v-est">Estado</label><select id="v-est" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{Object.entries(ETIQ).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
          </div>
          {visitas === null ? <p role="status" className="suave">Cargando…</p> : filtradas.length === 0 ? <div className="vacio">No hay visitas en este periodo.</div> : (
            <table className="tabla" data-testid="tabla-visitas">
              <thead><tr><th>Fecha</th><th>Inmueble</th><th>Cliente</th><th>Servicio</th><th>Técnico</th><th>Estado</th><th>Avance</th></tr></thead>
              <tbody>{filtradas.map((v) => (
                <tr key={v.id}>
                  <td><Link href={`/consola/visitas/ver?id=${v.id}`}><strong>{fechaCorta(v.fecha)}</strong>{v.hora ? ` ${v.hora.slice(0, 5)}` : ""}</Link></td>
                  <td>{v.inmueble}</td><td>{v.cliente}</td><td>{v.servicio}</td><td>{v.nombre ?? (v.worker_ref ? "Asignada" : <span className="insignia aviso">Sin asignar</span>)}</td>
                  <td><span className={`insignia ${v.estado === "cerrada" ? "" : v.estado === "en_curso" ? "info" : "neutra"}`}>{ETIQ[v.estado]}</span>{v.incidencias > 0 ? <> <span className="insignia error">{v.incidencias} incid.</span></> : null}</td>
                  <td>{v.estado === "programada" || v.estado === "cancelada" ? "—" : `${v.tareas_hechas}/${v.tareas_total} tareas · ${v.fotos} fotos`}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </>
      ) : null}

      {pestana === "ajustes" ? <AjustesVisitas puedeEditar={perfil.rol === "admin_tenant" && perfil.mfa} /> : null}

      {pestana === "programacion" ? (
        <>
          {puede ? <div><button className="btn" onClick={() => setDlg("programacion")}><IcoMas width={16} height={16} /> Nueva programación</button></div> : null}
          {prog.length === 0 ? <div className="vacio">No hay visitas recurrentes programadas.</div> : (
            <table className="tabla" data-testid="tabla-programaciones"><thead><tr><th>Inmueble</th><th>Servicio</th><th>Se repite</th><th>Técnico</th><th>Desde</th><th>Estado</th>{puede ? <th /> : null}</tr></thead>
              <tbody>{prog.map((p) => (
                <tr key={p.id}><td>{nombreInm(p.inmueble_id)}</td><td>{nombreSrv(p.servicio_id)}</td>
                  <td>{p.recurrencia === "semanal" ? `${p.cada_semanas === 1 ? "Cada semana" : `Cada ${p.cada_semanas} semanas`}: ${p.dias_semana.map((d) => DIAS[d - 1]).join(" ")}` : `Cada mes, día ${p.dia_mes}`}{p.hora ? ` · ${p.hora.slice(0, 5)}` : ""}</td>
                  <td>{p.nombre ?? "Sin asignar"}</td><td>{fechaCorta(p.desde)}{p.hasta ? ` – ${fechaCorta(p.hasta)}` : ""}</td><td>{p.activa ? <span className="insignia">Activa</span> : <span className="insignia neutra">Pausada</span>}</td>
                  {puede ? <td><button className="btn btn-s" onClick={() => void alternar(p)}>{p.activa ? "Pausar" : "Reanudar"}</button></td> : null}</tr>))}
              </tbody></table>
          )}
        </>
      ) : null}

      {pestana === "servicios" ? (
        <>
          {puede ? <div><button className="btn" onClick={() => setDlg({ servicio: null })}><IcoMas width={16} height={16} /> Nuevo servicio</button></div> : null}
          {servicios.length === 0 ? <div className="vacio">Todavía no hay servicios. Crea uno con su lista de tareas.</div> : servicios.map((s) => (
            <section key={s.id} className="tarjeta pila-s" data-testid="tarjeta-servicio">
              <div className="fila" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>{s.nombre}{!s.activo ? " (archivado)" : ""}</h2>{puede ? <button className="btn btn-s" onClick={() => setDlg({ servicio: s })}>Editar</button> : null}</div>
              <div className="suave">{s.tareas.length} tareas · {s.mediciones.length} lecturas · fotos mínimas: {s.fotos_antes_min} antes y {s.fotos_despues_min} después{s.firma_cliente_obligatoria ? " · firma del cliente obligatoria" : ""}</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{s.tareas.map((t, i) => <li key={i}>{t.texto}</li>)}</ul>
            </section>))}
        </>
      ) : null}

      {dlg === "puntual" ? <FormPuntual inmuebles={inmuebles} servicios={servicios} trabajadores={trabajadores} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
      {dlg === "programacion" ? <FormProgramacion inmuebles={inmuebles} servicios={servicios} trabajadores={trabajadores} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
      {dlg && typeof dlg === "object" ? <FormServicio s={dlg.servicio} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
    </div>
  );
}

type Trab = ReturnType<typeof useDatosConsola>["trabajadores"];

function SelectorTrabajador({ valor, onCambio, trabajadores, inmuebleSede }: { valor: string; onCambio: (v: string) => void; trabajadores: Trab; inmuebleSede: string | undefined }) {
  const lista = trabajadores.filter((t) => t.estado !== "baja" && (!inmuebleSede || t.sede_id === inmuebleSede));
  return <select value={valor} onChange={(e) => onCambio(e.target.value)} id="sel-trab"><option value="">Sin asignar</option>{lista.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}{inmuebleSede && lista.length === 0 ? <option value="" disabled>No hay personas en la sede de este inmueble</option> : null}</select>;
}

function FormPuntual({ inmuebles, servicios, trabajadores, onCerrar, onHecho }: { inmuebles: Inmueble[]; servicios: Servicio[]; trabajadores: Trab; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ inmueble: inmuebles[0]?.id ?? "", servicio: servicios.find((s) => s.activo)?.id ?? "", worker: "", fecha: hoy(), hora: "09:00" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try { await llamar(cliente, "act_visita_puntual", { p_id: uuidV4(), p_inmueble: f.inmueble, p_servicio: f.servicio, p_worker: f.worker || null, p_fecha: f.fecha, p_hora: f.hora || null }); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  const sede = inmuebles.find((i) => i.id === f.inmueble)?.sede_id;
  return (
    <Dialogo titulo="Visita puntual" onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        {inmuebles.length === 0 || servicios.length === 0 ? <Aviso tipo="aviso">Necesitas al menos un inmueble y un servicio.</Aviso> : null}
        <div className="campo"><label htmlFor="vp-inm">Inmueble</label><select id="vp-inm" value={f.inmueble} onChange={(e) => setF({ ...f, inmueble: e.target.value, worker: "" })}>{inmuebles.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="vp-srv">Servicio</label><select id="vp-srv" value={f.servicio} onChange={(e) => setF({ ...f, servicio: e.target.value })}>{servicios.filter((s) => s.activo).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="vp-fecha">Fecha</label><input id="vp-fecha" type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></div>
          <div className="campo"><label htmlFor="vp-hora">Hora</label><input id="vp-hora" type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="sel-trab">Técnico</label><SelectorTrabajador valor={f.worker} onCambio={(v) => setF({ ...f, worker: v })} trabajadores={trabajadores} inmuebleSede={sede} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Programar</button></div>
      </form>
    </Dialogo>
  );
}

function FormProgramacion({ inmuebles, servicios, trabajadores, onCerrar, onHecho }: { inmuebles: Inmueble[]; servicios: Servicio[]; trabajadores: Trab; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ inmueble: inmuebles[0]?.id ?? "", servicio: servicios.find((s) => s.activo)?.id ?? "", worker: "", rec: "semanal", cada: "1", dias: [1], diaMes: "1", hora: "09:00", desde: hoy(), hasta: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      const r = await llamar<{ visitas_nuevas: number }>(cliente, "act_programar", { p_id: uuidV4(), p_inmueble: f.inmueble, p_servicio: f.servicio, p_worker: f.worker || null, p_recurrencia: f.rec, p_cada_semanas: Number(f.cada),
        p_dias: f.rec === "semanal" ? f.dias : [], p_dia_mes: f.rec === "mensual" ? Number(f.diaMes) : null, p_hora: f.hora || null, p_desde: f.desde, p_hasta: f.hasta || null, p_activa: true });
      void r; await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  const sede = inmuebles.find((i) => i.id === f.inmueble)?.sede_id;
  return (
    <Dialogo titulo="Programación recurrente" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pg-inm">Inmueble</label><select id="pg-inm" value={f.inmueble} onChange={(e) => setF({ ...f, inmueble: e.target.value, worker: "" })}>{inmuebles.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="pg-srv">Servicio</label><select id="pg-srv" value={f.servicio} onChange={(e) => setF({ ...f, servicio: e.target.value })}>{servicios.filter((s) => s.activo).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="pg-rec">Se repite</label><select id="pg-rec" value={f.rec} onChange={(e) => setF({ ...f, rec: e.target.value })}><option value="semanal">Por semanas</option><option value="mensual">Una vez al mes</option></select></div>
          <div className="campo"><label htmlFor="sel-trab">Técnico</label><SelectorTrabajador valor={f.worker} onCambio={(v) => setF({ ...f, worker: v })} trabajadores={trabajadores} inmuebleSede={sede} /></div>
        </div>
        {f.rec === "semanal" ? (
          <>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Días de la semana</legend>
              <div className="fila-envuelta">{DIAS.map((d, i) => <label key={d} className="fila"><input type="checkbox" checked={f.dias.includes(i + 1)} onChange={(e) => setF({ ...f, dias: e.target.checked ? [...f.dias, i + 1].sort() : f.dias.filter((x) => x !== i + 1) })} /> {d}</label>)}</div></fieldset>
            <div className="campo"><label htmlFor="pg-cada">Cada cuántas semanas</label><select id="pg-cada" value={f.cada} onChange={(e) => setF({ ...f, cada: e.target.value })}><option value="1">Todas las semanas</option><option value="2">Cada 2 semanas</option><option value="4">Cada 4 semanas</option></select></div>
          </>
        ) : <div className="campo"><label htmlFor="pg-dm">Día del mes (1 a 28)</label><input id="pg-dm" type="number" min={1} max={28} value={f.diaMes} onChange={(e) => setF({ ...f, diaMes: e.target.value })} /></div>}
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pg-hora">Hora</label><input id="pg-hora" type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-desde">Desde</label><input id="pg-desde" type="date" required value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-hasta">Hasta (opcional)</label><input id="pg-hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Programar y crear visitas</button></div>
      </form>
    </Dialogo>
  );
}

function FormServicio({ s, onCerrar, onHecho }: { s: Servicio | null; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({
    nombre: s?.nombre ?? "", tareas: (s?.tareas ?? []).map((t) => t.texto).join("\n"), antes: String(s?.fotos_antes_min ?? 1), despues: String(s?.fotos_despues_min ?? 1),
    firma: s?.firma_cliente_obligatoria ?? false, activo: s?.activo ?? true,
    mediciones: (s?.mediciones ?? []).map((m) => `${m.etiqueta};${m.unidad};${m.min ?? ""};${m.max ?? ""};${m.obligatoria ? "obligatoria" : ""}`).join("\n"),
  });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      const tareas = f.tareas.split("\n").map((t) => t.trim()).filter(Boolean).map((texto) => ({ texto }));
      const mediciones = f.mediciones.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
        const [etiqueta = "", unidad = "", min = "", max = "", ob = ""] = l.split(";").map((x) => x.trim());
        return { etiqueta, unidad, min: min ? Number(min.replace(",", ".")) : null, max: max ? Number(max.replace(",", ".")) : null, obligatoria: ob.toLowerCase().startsWith("o") };
      });
      await llamar(cliente, "act_guardar_servicio", { p_id: s?.id ?? uuidV4(), p_nombre: f.nombre, p_tareas: tareas, p_mediciones: mediciones, p_fotos_antes: Number(f.antes), p_fotos_despues: Number(f.despues), p_firma_obligatoria: f.firma, p_activo: f.activo });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={s ? "Editar servicio" : "Nuevo servicio"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="sv-nombre">Nombre del servicio</label><input id="sv-nombre" required maxLength={80} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="campo"><label htmlFor="sv-tareas">Lista de tareas (una por línea)</label><textarea id="sv-tareas" rows={6} value={f.tareas} onChange={(e) => setF({ ...f, tareas: e.target.value })} /></div>
        <div className="campo"><label htmlFor="sv-med">Lecturas o mediciones (una por línea: nombre;unidad;mínimo;máximo;obligatoria)</label><textarea id="sv-med" rows={3} value={f.mediciones} onChange={(e) => setF({ ...f, mediciones: e.target.value })} placeholder="pH;;7,0;7,6;obligatoria" /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="sv-antes">Fotos de antes (mínimo)</label><input id="sv-antes" type="number" min={0} max={10} value={f.antes} onChange={(e) => setF({ ...f, antes: e.target.value })} /></div>
          <div className="campo"><label htmlFor="sv-despues">Fotos de después (mínimo)</label><input id="sv-despues" type="number" min={0} max={10} value={f.despues} onChange={(e) => setF({ ...f, despues: e.target.value })} /></div>
        </div>
        <label className="fila"><input type="checkbox" checked={f.firma} onChange={(e) => setF({ ...f, firma: e.target.checked })} /> Exigir la firma del cliente al cerrar</label>
        {s ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label> : null}
        <p className="suave">Cambiar la lista no altera las visitas ya programadas: cada visita guarda la lista con la que se creó.</p>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}
