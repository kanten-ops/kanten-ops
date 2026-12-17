"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import css from "@/componentes/planificacion/planificacion.module.css";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes, fechaLocal } from "@/lib/tiempo";
import { CATEGORIA_AUSENCIA } from "@/lib/textos-planificacion";
import type { Festivo, PlanDevengo, SaldosPersona, TipoAusencia } from "@/planificacion/tipos";

type Pestana = "saldos" | "tipos" | "devengo" | "festivos";
const dias = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const CLASES: Record<string, string> = { solicitada: "Se solicita y se aprueba", indisponibilidad: "Indisponibilidad del trabajador", registrada: "La registra la empresa (baja, justificada)" };

export default function Ausencias() {
  const { cliente, perfil } = useSesionLista();
  const { sedeId, sedes, puedeGestionar, esAdmin } = useDatosConsola();
  const moduloActivo = perfil.modulos.includes("ausencias");
  const puede = moduloActivo && puedeGestionar;
  const [pestana, setPestana] = useState<Pestana>("saldos");
  const [tipos, setTipos] = useState<TipoAusencia[]>([]);
  const [planes, setPlanes] = useState<PlanDevengo[]>([]);
  const [festivos, setFestivos] = useState<Festivo[]>([]);
  const [saldos, setSaldos] = useState<SaldosPersona[]>([]);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [edit, setEdit] = useState<{ tipo: "tipo" | "plan" | "festivo" | "ajuste"; id: string | null } | null>(null);
  const anio = Number(fechaLocal(new Date().toISOString(), "Europe/Madrid").slice(0, 4));

  const cargar = useCallback(async () => {
    try {
      const [t, p, f] = await Promise.all([
        leer<TipoAusencia>(cliente.from("tipos_ausencia").select("*").order("orden").order("nombre")),
        leer<PlanDevengo>(cliente.from("planes_devengo").select("*").order("nombre")),
        leer<Festivo>(cliente.from("festivos").select("*").order("fecha")),
      ]);
      setTipos(t); setPlanes(p); setFestivos(f);
      if (sedeId) setSaldos(await llamar<SaldosPersona[]>(cliente, "saldos_sede", { p_sede: sedeId }));
      setError("");
    } catch (e) { setError((e as Error).message); }
    setCargado(true);
  }, [cliente, sedeId]);
  useCargaDiferida(cargar);

  async function accion(texto: string, nombre: string, args: Record<string, unknown> = {}) {
    try {
      const r = await llamar<Record<string, unknown> | number>(cliente, nombre, args);
      const n = typeof r === "number" ? r : (r.creados ?? r.apuntes ?? r.personas ?? r.n) as number | undefined;
      setAviso(n !== undefined ? `${texto}: ${n}.` : `${texto}.`);
      await cargar();
    } catch (e) { setError((e as Error).message); }
  }
  async function hecho(texto: string) { setAviso(texto); setEdit(null); await cargar(); }

  const sede = sedes.find((s) => s.id === sedeId);
  const buckets = [...new Set(saldos.flatMap((s) => s.saldos.map((c) => c.bucket)))];
  const nombreCubo = (b: string) => saldos.flatMap((s) => s.saldos).find((c) => c.bucket === b)?.nombre ?? b;

  return (
    <>
      <div className="cabecera-pagina"><h1>Ausencias: tipos, saldos y devengo</h1></div>
      {!moduloActivo ? <Aviso tipo="info">El módulo de ausencias no está contratado.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div role="tablist" aria-label="Ausencias" className={css.pestanas}>
        {([["saldos", "Saldos"], ["tipos", "Tipos de permiso"], ["devengo", "Devengo"], ["festivos", "Festivos"]] as const).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={pestana === k} className={`btn${pestana === k ? " btn-primario" : ""}`} onClick={() => setPestana(k)}>{t}</button>
        ))}
      </div>
      {!cargado ? <p role="status" className="suave">Cargando…</p> : null}

      {cargado && pestana === "saldos" ? (
        <section className={css.panel} aria-label="Saldos">
          <p className="suave">Días de cada bolsa por persona en {sede?.nombre ?? "la sede"}: acreditado, tomado, planificado (aprobado y futuro) y pendiente de aprobar.</p>
          {saldos.length === 0 ? <div className="vacio">No hay personas en la sede.</div> : (
            <table className="tabla" data-testid="tabla-saldos">
              <thead><tr><th>Persona</th>{buckets.map((b) => <th key={b}>{nombreCubo(b)}</th>)}<th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{saldos.map((p) => (
                <tr key={p.worker_ref}>
                  <td><strong>{p.nombre ?? p.worker_ref.slice(0, 6)}</strong></td>
                  {buckets.map((b) => { const c = p.saldos.find((x) => x.bucket === b); return <td key={b} className={css.puntos}>{c ? <><strong>{dias(c.saldo)}</strong><div className="pequeno suave">de {dias(c.acreditado + c.ajustes_negativos)} · tomados {dias(c.tomado)} · plan. {dias(c.planificado)}{c.pendiente ? ` · pend. ${dias(c.pendiente)}` : ""}</div></> : "—"}</td>; })}
                  <td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "ajuste", id: p.worker_ref })}>Ajustar</button> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {cargado && pestana === "tipos" ? (
        <section className={css.panel} aria-label="Tipos de permiso">
          <div className="fila"><p className="suave">El catálogo es de cada empresa. Cada tipo dice si descuenta de un saldo, si admite medio día o horas y si exige justificante.</p><div className="espacio" />
            {puede && tipos.length === 0 ? <button className="btn" onClick={() => void accion("Tipos básicos creados", "sembrar_tipos_ausencia")}>Crear los tipos básicos</button> : null}
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "tipo", id: null })}><IcoMas width={16} height={16} /> Nuevo tipo</button> : null}</div>
          {tipos.length === 0 ? <div className="vacio">El catálogo está vacío.</div> : (
            <table className="tabla" data-testid="tabla-tipos">
              <thead><tr><th>Tipo</th><th>Clase</th><th>Descuenta de</th><th>Admite</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{tipos.map((t) => (
                <tr key={t.id}>
                  <td><span className="muestra-color" style={{ background: t.color }} /><strong>{t.nombre}</strong>{!t.activo ? <> <span className="insignia neutra">Archivado</span></> : null}<div className="pequeno suave">{CATEGORIA_AUSENCIA[t.categoria_base] ?? t.categoria_base} · {t.retribuida ? "retribuido" : "no retribuido"}</div></td>
                  <td className="pequeno">{CLASES[t.clase]}</td>
                  <td>{t.saldo_bucket ?? "—"}</td>
                  <td className="pequeno">{[t.permite_medio_dia ? "medio día" : "", t.permite_horas ? "horas" : "", t.requiere_adjunto ? "justificante" : ""].filter(Boolean).join(", ") || "día completo"}</td>
                  <td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "tipo", id: t.id })}>Editar</button> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {cargado && pestana === "devengo" ? (
        <section className={css.panel} aria-label="Devengo">
          <div className="fila"><p className="suave">Un plan acredita días cada mes o cada año. Con tramos de antigüedad, tope y arrastre al año siguiente (con caducidad opcional).</p><div className="espacio" />
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "plan", id: null })}><IcoMas width={16} height={16} /> Nuevo plan</button> : null}</div>
          {planes.length === 0 ? <div className="vacio">No hay planes de devengo.</div> : (
            <table className="tabla" data-testid="tabla-planes">
              <thead><tr><th>Plan</th><th>Bolsa</th><th>Días al año</th><th>Frecuencia</th><th>Arrastre</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{planes.map((p) => (
                <tr key={p.id}><td><strong>{p.nombre}</strong>{!p.activo ? <> <span className="insignia neutra">Archivado</span></> : null}</td><td>{p.saldo_bucket}</td><td>{dias(p.dias_anuales)}{p.tramos_antiguedad.length ? <span className="pequeno suave"> (+{p.tramos_antiguedad.length} tramos)</span> : null}</td><td>{p.frecuencia}</td><td>{p.arrastre_max === null ? "—" : `hasta ${dias(p.arrastre_max)}`}</td><td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "plan", id: p.id })}>Editar</button> : null}</td></tr>
              ))}</tbody>
            </table>
          )}
          {puede ? (
            <div className="fila-envuelta">
              <button className="btn" onClick={() => void accion("Devengo de hoy aplicado", "devengar_periodo", {})}>Devengar hoy</button>
              {esAdmin ? <button className="btn" onClick={() => void accion(`Cierre de ${anio - 1} y arrastres`, "cerrar_anio_saldos", { p_anio: anio - 1 })}>Cerrar el año {anio - 1}</button> : null}
              <button className="btn" onClick={() => void accion("Arrastres caducados", "caducar_arrastres", {})}>Caducar arrastres</button>
            </div>
          ) : null}
        </section>
      ) : null}

      {cargado && pestana === "festivos" ? (
        <section className={css.panel} aria-label="Festivos">
          <div className="fila"><p className="suave">Los festivos no descuentan días de vacaciones y se tienen en cuenta en los contadores. Pueden ser de toda la empresa o de una sede.</p><div className="espacio" />
            {puede ? <button className="btn" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => void accion(`Festivos nacionales de ${anio} cargados`, "cargar_festivos", { p_anio: anio, p_region: "ES" })}>Cargar festivos de {anio}</button> : null}
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "festivo", id: null })}><IcoMas width={16} height={16} /> Nuevo festivo</button> : null}</div>
          {festivos.length === 0 ? <div className="vacio">No hay festivos.</div> : (
            <table className="tabla" data-testid="tabla-festivos">
              <thead><tr><th>Fecha</th><th>Nombre</th><th>Alcance</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{festivos.map((f) => (
                <tr key={f.id}><td>{diaMes(f.fecha)} {f.fecha.slice(0, 4)}</td><td>{f.nombre}{f.medio_dia ? <> <span className="insignia neutra">medio día</span></> : null}</td><td>{f.sede_id ? sedes.find((s) => s.id === f.sede_id)?.nombre : "Toda la empresa"}</td>
                  <td>{puede ? <button className="btn btn-s btn-peligro" onClick={() => void accion("Festivo borrado", "borrar_festivo", { p_id: f.id })}>Borrar</button> : null}</td></tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {edit?.tipo === "tipo" ? <FormTipo tipo={tipos.find((t) => t.id === edit.id) ?? null} onCerrar={() => setEdit(null)} onHecho={hecho} /> : null}
      {edit?.tipo === "plan" ? <FormPlan plan={planes.find((t) => t.id === edit.id) ?? null} buckets={[...new Set([...tipos.map((t) => t.saldo_bucket).filter((x): x is string => !!x), ...planes.map((p) => p.saldo_bucket)])]} onCerrar={() => setEdit(null)} onHecho={hecho} /> : null}
      {edit?.tipo === "festivo" ? <FormFestivo onCerrar={() => setEdit(null)} onHecho={hecho} /> : null}
      {edit?.tipo === "ajuste" ? <FormAjuste persona={saldos.find((p) => p.worker_ref === edit.id)!} onCerrar={() => setEdit(null)} onHecho={hecho} /> : null}
    </>
  );
}

function FormTipo({ tipo, onCerrar, onHecho }: { tipo: TipoAusencia | null; onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({
    codigo: tipo?.codigo ?? "", nombre: tipo?.nombre ?? "", categoria: tipo?.categoria_base ?? "permiso_retribuido", clase: tipo?.clase ?? "solicitada", bucket: tipo?.saldo_bucket ?? "",
    retribuida: tipo?.retribuida ?? true, medio: tipo?.permite_medio_dia ?? false, horas: tipo?.permite_horas ?? false, adjunto: tipo?.requiere_adjunto ?? false,
    exportacion: tipo?.categoria_exportacion ?? "ausencia", color: tipo?.color ?? "#7A5AA6", activo: tipo?.activo ?? true,
  });
  const [error, setError] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  function cambiarClase(c: string) {
    setF((x) => ({ ...x, clase: c as TipoAusencia["clase"], categoria: c === "indisponibilidad" ? "no_disponible" : c === "registrada" ? "baja" : x.categoria === "no_disponible" || x.categoria === "baja" ? "permiso_retribuido" : x.categoria }));
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      await llamar(cliente, "guardar_tipo_ausencia", {
        p_id: tipo?.id ?? null, p_codigo: f.codigo, p_nombre: f.nombre, p_categoria_base: f.categoria, p_clase: f.clase, p_saldo_bucket: f.bucket || null, p_retribuida: f.retribuida,
        p_medio_dia: f.medio, p_horas: f.horas, p_requiere_adjunto: f.adjunto, p_exportacion: f.exportacion, p_color: f.color, p_orden: tipo?.orden ?? 100, p_activo: f.activo,
      });
      await onHecho(`Tipo «${f.nombre}» guardado.`);
    } catch (x) { setError((x as Error).message); }
  }
  const categorias = f.clase === "indisponibilidad" ? ["no_disponible"] : f.clase === "registrada" ? ["baja", "ausencia_justificada"] : ["vacaciones", "permiso_retribuido", "asuntos_propios", "ausencia_justificada"];
  return (
    <Dialogo titulo={tipo ? "Editar tipo de permiso" : "Nuevo tipo de permiso"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ti-n">Nombre</label><input id="ti-n" required maxLength={80} value={f.nombre} onChange={(e) => set("nombre", e.target.value)} /></div>
          <div className="campo"><label htmlFor="ti-c">Código</label><input id="ti-c" required pattern="[a-z0-9_]+" title="Minúsculas, números y guion bajo" maxLength={40} value={f.codigo} readOnly={!!tipo} onChange={(e) => set("codigo", e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="ti-cl">Cómo funciona</label>
          <select id="ti-cl" value={f.clase} onChange={(e) => cambiarClase(e.target.value)}>{Object.entries(CLASES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ti-ca">Categoría</label>
            <select id="ti-ca" value={f.categoria} onChange={(e) => set("categoria", e.target.value)}>{categorias.map((k) => <option key={k} value={k}>{CATEGORIA_AUSENCIA[k] ?? k}</option>)}</select></div>
          <div className="campo"><label htmlFor="ti-b">Descuenta de la bolsa</label><input id="ti-b" placeholder="vacaciones, asuntos_propios…" pattern="[a-z0-9_]*" maxLength={40} value={f.bucket} onChange={(e) => set("bucket", e.target.value)} /></div>
        </div>
        <div className="fila-envuelta">
          <label className="fila"><input type="checkbox" checked={f.retribuida} onChange={(e) => set("retribuida", e.target.checked)} /> Retribuido</label>
          <label className="fila"><input type="checkbox" checked={f.medio} onChange={(e) => set("medio", e.target.checked)} /> Admite medio día</label>
          <label className="fila"><input type="checkbox" checked={f.horas} onChange={(e) => set("horas", e.target.checked)} /> Admite horas</label>
          <label className="fila"><input type="checkbox" checked={f.adjunto} onChange={(e) => set("adjunto", e.target.checked)} /> Pide justificante</label>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ti-e">Categoría en la exportación a nómina</label><input id="ti-e" maxLength={40} value={f.exportacion} onChange={(e) => set("exportacion", e.target.value)} /></div>
          <div className="campo"><label htmlFor="ti-k">Color</label><input id="ti-k" type="color" value={f.color} onChange={(e) => set("color", e.target.value)} /></div>
        </div>
        {tipo ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => set("activo", e.target.checked)} /> Activo (si no, queda archivado)</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormPlan({ plan, buckets, onCerrar, onHecho }: { plan: PlanDevengo | null; buckets: string[]; onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [nombre, setNombre] = useState(plan?.nombre ?? "");
  const [bucket, setBucket] = useState(plan?.saldo_bucket ?? buckets[0] ?? "vacaciones");
  const [sede, setSede] = useState(plan?.sede_id ?? "");
  const [anuales, setAnuales] = useState(String(plan?.dias_anuales ?? 22));
  const [frecuencia, setFrecuencia] = useState<PlanDevengo["frecuencia"]>(plan?.frecuencia ?? "mensual");
  const [tope, setTope] = useState(plan?.tope === null || plan?.tope === undefined ? "" : String(plan.tope));
  const [arrastre, setArrastre] = useState(plan?.arrastre_max === null || plan?.arrastre_max === undefined ? "" : String(plan.arrastre_max));
  const [caducidad, setCaducidad] = useState(plan?.caducidad_arrastre_mes ? String(plan.caducidad_arrastre_mes) : "");
  const [tramos, setTramos] = useState(plan?.tramos_antiguedad ?? []);
  const [activo, setActivo] = useState(plan?.activo ?? true);
  const [error, setError] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      await llamar(cliente, "guardar_plan_devengo", {
        p_id: plan?.id ?? null, p_nombre: nombre, p_bucket: bucket, p_sede: sede || null, p_dias_anuales: Number(anuales), p_frecuencia: frecuencia,
        p_tope: tope ? Number(tope) : null, p_arrastre_max: arrastre ? Number(arrastre) : null, p_caducidad_mes: caducidad ? Number(caducidad) : null, p_tramos: tramos, p_activo: activo,
      });
      await onHecho(`Plan «${nombre}» guardado.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={plan ? "Editar plan de devengo" : "Nuevo plan de devengo"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pl-n">Nombre</label><input id="pl-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pl-b">Bolsa</label><input id="pl-b" required list="pl-bl" pattern="[a-z0-9_]+" maxLength={40} value={bucket} onChange={(e) => setBucket(e.target.value)} /><datalist id="pl-bl">{buckets.map((b) => <option key={b} value={b} />)}</datalist></div>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pl-d">Días al año</label><input id="pl-d" type="number" min={0} max={365} step="0.5" required value={anuales} onChange={(e) => setAnuales(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pl-f">Se acredita</label><select id="pl-f" value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as typeof frecuencia)}><option value="mensual">Cada mes</option><option value="anual">De golpe al empezar el año</option></select></div>
        </div>
        <div className="campo"><label htmlFor="pl-s">Sede</label><select id="pl-s" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pl-t">Tope de saldo</label><input id="pl-t" type="number" min={0} step="0.5" value={tope} onChange={(e) => setTope(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pl-a">Arrastre máximo al año siguiente</label><input id="pl-a" type="number" min={0} step="0.5" value={arrastre} onChange={(e) => setArrastre(e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="pl-c">El arrastre caduca al acabar el mes (1 a 12)</label><input id="pl-c" type="number" min={1} max={12} value={caducidad} onChange={(e) => setCaducidad(e.target.value)} /></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
          <legend className="etiqueta">Más días por antigüedad</legend>
          {tramos.map((t, i) => (
            <div key={i} className="fila">
              <label className="fila">Desde <input aria-label={`Años del tramo ${i + 1}`} type="number" min={1} max={60} style={{ width: 70 }} value={t.desde_anios} onChange={(e) => setTramos((x) => x.map((y, k) => (k === i ? { ...y, desde_anios: Number(e.target.value) } : y)))} /> años</label>
              <label className="fila">→ <input aria-label={`Días del tramo ${i + 1}`} type="number" min={0} max={365} step="0.5" style={{ width: 80 }} value={t.dias_anuales} onChange={(e) => setTramos((x) => x.map((y, k) => (k === i ? { ...y, dias_anuales: Number(e.target.value) } : y)))} /> días</label>
              <button type="button" className="btn btn-s btn-peligro" onClick={() => setTramos((x) => x.filter((_, k) => k !== i))}>Quitar</button>
            </div>
          ))}
          <div><button type="button" className="btn btn-s" onClick={() => setTramos((x) => [...x, { desde_anios: (x[x.length - 1]?.desde_anios ?? 0) + 5, dias_anuales: Number(anuales) + 1 }])}>Añadir tramo</button></div>
        </fieldset>
        {plan ? <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormFestivo({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [fecha, setFecha] = useState(fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [nombre, setNombre] = useState("");
  const [sede, setSede] = useState("");
  const [medio, setMedio] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialogo titulo="Nuevo festivo" onCerrar={onCerrar}>
      <form className="pila" onSubmit={(e) => { e.preventDefault(); llamar(cliente, "guardar_festivo", { p_id: null, p_sede: sede || null, p_fecha: fecha, p_nombre: nombre, p_medio_dia: medio }).then(() => onHecho(`Festivo «${nombre}» guardado.`)).catch((x: Error) => setError(x.message)); }}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="fe-f">Fecha</label><input id="fe-f" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
          <div className="campo"><label htmlFor="fe-n">Nombre</label><input id="fe-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="fe-s">Alcance</label><select id="fe-s" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <label className="fila"><input type="checkbox" checked={medio} onChange={(e) => setMedio(e.target.checked)} /> Solo medio día</label>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormAjuste({ persona, onCerrar, onHecho }: { persona: SaldosPersona; onCerrar: () => void; onHecho: (t: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [bucket, setBucket] = useState(persona.saldos[0]?.bucket ?? "vacaciones");
  const [d, setD] = useState("1");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialogo titulo={`Ajustar saldo · ${persona.nombre ?? ""}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={(e) => { e.preventDefault(); llamar(cliente, "ajustar_saldo", { p_worker_ref: persona.worker_ref, p_bucket: bucket, p_dias: Number(d), p_motivo: motivo }).then(() => onHecho("Saldo ajustado.")).catch((x: Error) => setError(x.message)); }}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="aj-b">Bolsa</label><select id="aj-b" value={bucket} onChange={(e) => setBucket(e.target.value)}>{persona.saldos.map((c) => <option key={c.bucket} value={c.bucket}>{c.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="aj-d">Días (negativo resta)</label><input id="aj-d" type="number" step="0.5" required value={d} onChange={(e) => setD(e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="aj-m">Motivo</label><input id="aj-m" required minLength={3} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Aplicar ajuste</button></div>
      </form>
    </Dialogo>
  );
}
