"use client";

// Ajustes de nómina: jornada, recargos, tolerancias y descuento, compensación de horas extra, gestoría
// y firma, festivos, recargos a medida, fichas de nómina, pluses y bolsa de horas. Todo es configurable
// por empresa: Kanten no impone ninguna política.
import Link from "next/link";
import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { nomina } from "@/nomina/api-nomina";
import { fechaCorta, horasMin } from "@/nomina/textos";
import type { ConfigNomina, Festivo, FichaNomina, PlusNomina, ReglaRecargo, SaldoBolsa } from "@/nomina/tipos";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function Seccion({ id, titulo, ayuda, children }: { id: string; titulo: string; ayuda?: string; children: ReactNode }) {
  return (
    <section id={id} className="tarjeta pila" aria-labelledby={`${id}-t`} style={{ scrollMarginTop: 16 }}>
      <div><h2 id={`${id}-t`} style={{ margin: 0 }}>{titulo}</h2>{ayuda ? <p className="suave" style={{ margin: "4px 0 0" }}>{ayuda}</p> : null}</div>
      {children}
    </section>
  );
}

export default function PaginaAjustesNomina() {
  const { perfil } = useSesionLista();
  if (!perfil.modulos.includes("cierre_nomina")) return <ModuloNoContratado nombre="El cierre de nómina" rol={perfil.rol} />;
  if (!(perfil.rol === "admin_tenant" && perfil.mfa)) return <Aviso tipo="info">Los ajustes de nómina son del administrador con segundo factor.</Aviso>;
  return <Ajustes />;
}

function Ajustes() {
  const { cliente } = useSesionLista();
  const [cfg, setCfg] = useState<ConfigNomina | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const cargar = useCallback(async () => {
    try { setCfg(await nomina.config(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);
  return (
    <>
      <div className="cabecera-pagina"><h1>Ajustes de nómina</h1><div className="espacio" /><Link className="btn" href="/consola/nomina">Volver a Nómina</Link></div>
      <nav className="fila-envuelta" aria-label="Apartados">
        {[["jornada", "Jornada y recargos"], ["tolerancias", "Tolerancias y descuento"], ["compensacion", "Compensación y cierre"], ["gestoria", "Gestoría y firma"], ["festivos", "Festivos"], ["reglas", "Recargos a medida"], ["fichas", "Fichas"], ["pluses", "Pluses"], ["bolsa", "Bolsa de horas"]].map(([id, t]) => <a key={id} className="btn btn-s" href={`#${id}`}>{t}</a>)}
      </nav>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {cfg ? <FormConfig cfg={cfg} onGuardado={(c) => { setCfg(c); setOk("Ajustes guardados."); setError(""); }} onError={setError} /> : <p role="status" className="suave">Cargando…</p>}
      <TolerSede />
      <Festivos />
      <Reglas />
      <Fichas />
      <Pluses />
      <Bolsa />
    </>
  );
}

function Num({ id, etiqueta, valor, onCambio, min, max, step, ayuda }: { id: string; etiqueta: string; valor: number; onCambio: (n: number) => void; min?: number; max?: number; step?: number; ayuda?: string }) {
  return (
    <div className="campo"><label htmlFor={id}>{etiqueta}</label>
      <input id={id} type="number" min={min} max={max} step={step ?? 1} value={Number.isFinite(valor) ? valor : 0} onChange={(e) => onCambio(Number(e.target.value))} />
      {ayuda ? <span className="ayuda">{ayuda}</span> : null}</div>
  );
}

function FormConfig({ cfg, onGuardado, onError }: { cfg: ConfigNomina; onGuardado: (c: ConfigNomina) => void; onError: (m: string) => void }) {
  const { cliente } = useSesionLista();
  const [c, setC] = useState<ConfigNomina>(cfg);
  const [ocupado, setOcupado] = useState(false);
  const set = <K extends keyof ConfigNomina>(k: K, v: ConfigNomina[K]) => setC((x) => ({ ...x, [k]: v }));
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try { onGuardado(await nomina.guardarConfig(cliente, { ...c, gestoria_destinatario: c.gestoria_destinatario?.trim() || null })); }
    catch (x) { onError((x as Error).message); }
    setOcupado(false);
  }
  const hora = (t: string) => t.slice(0, 5);
  return (
    <form className="pila" onSubmit={guardar} data-testid="form-config">
      <Seccion id="jornada" titulo="Jornada y recargos" ayuda="Cómo se reparten las horas trabajadas entre ordinarias, extra, nocturnas y festivas. Los porcentajes de recargo parten de cero: pon los de tu convenio.">
        <div className="cuadricula-2">
          <Num id="c-jd" etiqueta="Jornada ordinaria diaria (minutos)" valor={c.jornada_ordinaria_min_dia} min={0} max={1440} onCambio={(n) => set("jornada_ordinaria_min_dia", n)} ayuda={`${horasMin(c.jornada_ordinaria_min_dia)} al día. Cada persona puede tener la suya en su ficha.`} />
          <div className="campo"><label htmlFor="c-modo">Horas extra</label>
            <select id="c-modo" value={c.extra_modo} onChange={(e) => set("extra_modo", e.target.value as ConfigNomina["extra_modo"])}><option value="diaria">Lo que pasa de la jornada de cada día</option><option value="semanal">Lo que pasa del tope semanal</option></select></div>
          {c.extra_modo === "semanal" ? <Num id="c-js" etiqueta="Tope semanal (minutos)" valor={c.jornada_semanal_min} min={0} max={10080} onCambio={(n) => set("jornada_semanal_min", n)} ayuda={horasMin(c.jornada_semanal_min)} /> : null}
          <div className="campo"><label htmlFor="c-nd">Noche desde</label><input id="c-nd" type="time" value={hora(c.noche_desde)} onChange={(e) => set("noche_desde", e.target.value)} /></div>
          <div className="campo"><label htmlFor="c-nh">Noche hasta</label><input id="c-nh" type="time" value={hora(c.noche_hasta)} onChange={(e) => set("noche_hasta", e.target.value)} /></div>
          <Num id="c-rn" etiqueta="Recargo nocturno (%)" valor={c.recargo_nocturno_pct} min={0} max={1000} step={0.5} onCambio={(n) => set("recargo_nocturno_pct", n)} />
          <Num id="c-rf" etiqueta="Recargo festivo (%)" valor={c.recargo_festivo_pct} min={0} max={1000} step={0.5} onCambio={(n) => set("recargo_festivo_pct", n)} />
          <Num id="c-re" etiqueta="Recargo de horas extra (%)" valor={c.recargo_extra_pct} min={0} max={1000} step={0.5} onCambio={(n) => set("recargo_extra_pct", n)} />
        </div>
        <label className="fila"><input type="checkbox" checked={c.domingos_festivos} onChange={(e) => set("domingos_festivos", e.target.checked)} /> Contar los domingos como festivos</label>
      </Seccion>
      <Seccion id="tolerancias" titulo="Tolerancias y descuento por retraso" ayuda="Los retrasos se miden contra el turno publicado. Una sede puede tener su propia tolerancia (más abajo).">
        <div className="cuadricula-2">
          <Num id="c-tr" etiqueta="Tolerancia de entrada tardía (min)" valor={c.tolerancia_retraso_min} min={0} max={240} onCambio={(n) => set("tolerancia_retraso_min", n)} />
          <Num id="c-ts" etiqueta="Tolerancia de salida anticipada (min)" valor={c.tolerancia_salida_min} min={0} max={240} onCambio={(n) => set("tolerancia_salida_min", n)} />
          <div className="campo"><label htmlFor="c-rc">Si se pasa de la tolerancia, el retraso cuenta</label>
            <select id="c-rc" value={c.retraso_computa} onChange={(e) => set("retraso_computa", e.target.value as ConfigNomina["retraso_computa"])}><option value="total">Entero (desde la hora del turno)</option><option value="exceso">Solo el exceso sobre la tolerancia</option></select></div>
          <div className="campo"><label htmlFor="c-dr">Descuento por retraso</label>
            <select id="c-dr" value={c.descuento_retraso} onChange={(e) => set("descuento_retraso", e.target.value as ConfigNomina["descuento_retraso"])}><option value="ninguno">No descontar (solo informar)</option><option value="proporcional">Proporcional al retraso</option></select></div>
          <Num id="c-rd" etiqueta="Redondear el descuento a tramos de (min)" valor={c.descuento_redondeo_min} min={1} max={60} onCambio={(n) => set("descuento_redondeo_min", n)} />
        </div>
        <label className="fila"><input type="checkbox" checked={c.descuento_salida_anticipada} onChange={(e) => set("descuento_salida_anticipada", e.target.checked)} /> Descontar también las salidas anticipadas</label>
      </Seccion>
      <Seccion id="compensacion" titulo="Compensación de horas extra y cierre" ayuda="Las horas extra se pagan o se recuperan: lo recuperable pasa a la bolsa de horas de la persona al cerrar.">
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="c-ce">Si nadie decide, las horas extra</label>
            <select id="c-ce" value={c.compensacion_extra_defecto} onChange={(e) => set("compensacion_extra_defecto", e.target.value as ConfigNomina["compensacion_extra_defecto"])}><option value="decidir">Se avisan y, sin decisión, se pagan</option><option value="pagar">Se pagan siempre</option><option value="recuperar">Se recuperan siempre</option></select></div>
        </div>
        <label className="fila"><input type="checkbox" checked={c.cierre_exige_resolver} onChange={(e) => set("cierre_exige_resolver", e.target.checked)} /> Exigir resolver los pendientes antes de cerrar (se puede forzar con un motivo)</label>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Datos de la ficha que debe tener cada persona</legend>
          <div className="fila-envuelta">
            {([["codigo_empleado", "Código de empleado"], ["centro_coste", "Centro de coste"]] as const).map(([k, t]) => (
              <label key={k} className="fila"><input type="checkbox" checked={c.ficha_obligatorios.includes(k)} onChange={(e) => set("ficha_obligatorios", e.target.checked ? [...c.ficha_obligatorios, k] : c.ficha_obligatorios.filter((x) => x !== k))} /> {t}</label>
            ))}
          </div></fieldset>
      </Seccion>
      <Seccion id="gestoria" titulo="Gestoría y firma de hojas" ayuda="Kanten no conecta ningún servidor de correo: los avisos quedan en la cola de tu empresa. Los destinatarios son campos abiertos.">
        <div className="campo"><label htmlFor="c-gd">Destinatario por defecto del envío a la gestoría</label>
          <input id="c-gd" type="email" value={c.gestoria_destinatario ?? ""} onChange={(e) => set("gestoria_destinatario", e.target.value)} placeholder="correo-de-la-gestoria@ejemplo.es" /></div>
        <div className="campo"><label htmlFor="c-ga">Asunto</label><input id="c-ga" maxLength={200} value={c.gestoria_asunto} onChange={(e) => set("gestoria_asunto", e.target.value)} /></div>
        <div className="campo"><label htmlFor="c-gc">Cuerpo del mensaje</label><textarea id="c-gc" rows={3} maxLength={5000} value={c.gestoria_cuerpo} onChange={(e) => set("gestoria_cuerpo", e.target.value)} />
          <span className="ayuda">Admite {"{periodo}"} y {"{huella}"}.</span></div>
        <div className="cuadricula-2">
          <Num id="c-fr" etiqueta="Recordatorio de firma cada (días)" valor={c.firma_recordatorio_cada_dias} min={1} max={30} onCambio={(n) => set("firma_recordatorio_cada_dias", n)} />
          <Num id="c-fm" etiqueta="Número máximo de recordatorios" valor={c.firma_recordatorio_max} min={0} max={10} onCambio={(n) => set("firma_recordatorio_max", n)} />
          <div className="campo"><label htmlFor="c-fj">Jornada de las hojas por defecto</label>
            <select id="c-fj" value={c.firma_jornada_defecto} onChange={(e) => set("firma_jornada_defecto", e.target.value as "horas" | "dias")}><option value="horas">Por horas</option><option value="dias">Por días</option></select></div>
        </div>
      </Seccion>
      <div className="fila"><button className="btn btn-primario" disabled={ocupado}>Guardar ajustes</button></div>
    </form>
  );
}

function TolerSede() {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [t, setT] = useState<Record<string, { r: string; s: string }>>({});
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try {
      const f = await nomina.tolerancias(cliente);
      setT(Object.fromEntries(f.map((x) => [x.sede_id, { r: x.tolerancia_retraso_min?.toString() ?? "", s: x.tolerancia_salida_min?.toString() ?? "" }])));
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);
  async function guardar(sede: string) {
    const v = t[sede] ?? { r: "", s: "" };
    try { await nomina.guardarToleranciaSede(cliente, sede, v.r === "" ? null : Number(v.r), v.s === "" ? null : Number(v.s)); setError(""); }
    catch (e) { setError((e as Error).message); }
  }
  if (sedes.length === 0) return null;
  return (
    <Seccion id="tolerancias-sede" titulo="Tolerancias por sede" ayuda="Vacío = rige la del cliente.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <table className="tabla"><thead><tr><th>Sede</th><th>Entrada tardía (min)</th><th>Salida anticipada (min)</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
        <tbody>{sedes.map((s) => (
          <tr key={s.id}><td><strong>{s.nombre}</strong></td>
            <td><input aria-label={`Entrada tardía de ${s.nombre}`} type="number" min={0} max={240} style={{ width: 90 }} value={t[s.id]?.r ?? ""} onChange={(e) => setT({ ...t, [s.id]: { r: e.target.value, s: t[s.id]?.s ?? "" } })} /></td>
            <td><input aria-label={`Salida anticipada de ${s.nombre}`} type="number" min={0} max={240} style={{ width: 90 }} value={t[s.id]?.s ?? ""} onChange={(e) => setT({ ...t, [s.id]: { r: t[s.id]?.r ?? "", s: e.target.value } })} /></td>
            <td><button className="btn btn-s" onClick={() => void guardar(s.id)}>Guardar</button></td></tr>
        ))}</tbody></table>
    </Seccion>
  );
}

function Festivos() {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [lista, setLista] = useState<Festivo[]>([]);
  const [error, setError] = useState("");
  const [f, setF] = useState({ fecha: "", nombre: "", tipo: "dia", ambito: "empresa", sede: "" });
  const [masa, setMasa] = useState("");
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(async () => { try { setLista(await nomina.festivos(cliente)); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  async function crear(e: FormEvent) {
    e.preventDefault();
    try { await nomina.guardarFestivo(cliente, { id: null, sede: f.sede || null, fecha: f.fecha, nombre: f.nombre, tipo: f.tipo, ambito: f.ambito }); setF({ ...f, fecha: "", nombre: "" }); setError(""); await cargar(); }
    catch (x) { setError((x as Error).message); }
  }
  async function importar() {
    const filas = masa.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [fecha = "", nombre = "", ambito = "empresa"] = l.split(";").map((x) => x.trim());
      return { fecha, nombre, ambito };
    });
    try { const r = await nomina.importarFestivos(cliente, filas); setAviso(`${r.importados} importados, ${r.repetidos} ya existían.`); setMasa(""); setError(""); await cargar(); }
    catch (x) { setError((x as Error).message); }
  }
  return (
    <Seccion id="festivos" titulo="Festivos" ayuda="Día completo, solo mañana (hasta las 14:00) o solo tarde. Sin sede valen para todo el cliente; con sede, solo para ella (festivos autonómicos o locales).">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok">{aviso}</Aviso> : null}
      <form className="filtros" onSubmit={crear}>
        <div className="campo"><label htmlFor="fe-fecha">Fecha</label><input id="fe-fecha" type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></div>
        <div className="campo"><label htmlFor="fe-nombre">Nombre</label><input id="fe-nombre" required maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="campo"><label htmlFor="fe-tipo">Duración</label><select id="fe-tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="dia">Día completo</option><option value="manana">Solo mañana</option><option value="tarde">Solo tarde</option></select></div>
        <div className="campo"><label htmlFor="fe-amb">Ámbito</label><select id="fe-amb" value={f.ambito} onChange={(e) => setF({ ...f, ambito: e.target.value })}><option value="nacional">Nacional</option><option value="autonomico">Autonómico</option><option value="local">Local</option><option value="empresa">De la empresa</option></select></div>
        {sedes.length > 1 ? <div className="campo"><label htmlFor="fe-sede">Sede</label><select id="fe-sede" value={f.sede} onChange={(e) => setF({ ...f, sede: e.target.value })}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        <button className="btn btn-primario">Añadir</button>
      </form>
      {lista.length === 0 ? <div className="vacio">Sin festivos todavía.</div> : (
        <table className="tabla" data-testid="tabla-festivos"><thead><tr><th>Fecha</th><th>Nombre</th><th>Duración</th><th>Ámbito</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{lista.map((x) => (
            <tr key={x.id}><td>{fechaCorta(x.fecha)}</td><td>{x.nombre}{x.sede_id ? ` (${sedes.find((s) => s.id === x.sede_id)?.nombre ?? "sede"})` : ""}</td><td>{x.tipo === "dia" ? "Día completo" : x.tipo === "manana" ? "Mañana" : "Tarde"}</td><td>{x.ambito}</td>
              <td><button className="btn btn-s btn-peligro" onClick={() => void nomina.borrarFestivo(cliente, x.id).then(cargar).catch((e: Error) => setError(e.message))}>Quitar</button></td></tr>
          ))}</tbody></table>
      )}
      <details><summary className="etiqueta" style={{ cursor: "pointer" }}>Importar una lista (una por línea: AAAA-MM-DD;Nombre;ámbito)</summary>
        <div className="pila-s" style={{ marginTop: 8 }}>
          <textarea aria-label="Lista de festivos" rows={4} value={masa} onChange={(e) => setMasa(e.target.value)} placeholder={"2026-12-25;Navidad;nacional\n2026-12-08;Inmaculada;nacional"} />
          <div><button className="btn btn-s" disabled={!masa.trim()} onClick={() => void importar()}>Importar</button></div>
        </div></details>
    </Seccion>
  );
}

function Reglas() {
  const { cliente } = useSesionLista();
  const [lista, setLista] = useState<ReglaRecargo[]>([]);
  const [edit, setEdit] = useState<Partial<ReglaRecargo> | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => { try { setLista(await nomina.reglas(cliente)); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  return (
    <Seccion id="reglas" titulo="Recargos a medida" ayuda="Una franja horaria, unos días de la semana y, si quieres, solo festivos, con su porcentaje. La franja puede cruzar la medianoche (23:00 a 02:00).">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div><button className="btn btn-s btn-primario" onClick={() => setEdit({ nombre: "", codigo: "", hora_desde: null, hora_hasta: null, dias_semana: [1, 2, 3, 4, 5, 6, 7], solo_festivo: false, porcentaje: 0, activa: true })}>Nueva regla</button></div>
      {lista.length === 0 ? <div className="vacio">Sin recargos a medida.</div> : (
        <table className="tabla" data-testid="tabla-reglas"><thead><tr><th>Regla</th><th>Código</th><th>Franja</th><th>Días</th><th>%</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{lista.map((r) => (
            <tr key={r.id}><td><strong>{r.nombre}</strong></td><td><code>{r.codigo}</code></td><td>{r.hora_desde ? `${r.hora_desde.slice(0, 5)} a ${r.hora_hasta?.slice(0, 5)}` : "Todo el día"}{r.solo_festivo ? " · solo festivos" : ""}</td>
              <td>{r.dias_semana.map((d) => DIAS[d - 1]).join(" ")}</td><td>{r.porcentaje}</td><td>{r.activa ? <span className="insignia">Activa</span> : <span className="insignia neutra">Apagada</span>}</td>
              <td className="fila"><button className="btn btn-s" onClick={() => setEdit(r)}>Editar</button><button className="btn btn-s btn-peligro" onClick={() => void nomina.borrarRegla(cliente, r.id).then(cargar).catch((e: Error) => setError(e.message))}>Borrar</button></td></tr>
          ))}</tbody></table>
      )}
      {edit ? <DialogoRegla regla={edit} onCerrar={() => setEdit(null)} onGuardado={async () => { setEdit(null); await cargar(); }} /> : null}
    </Seccion>
  );
}

function DialogoRegla({ regla, onCerrar, onGuardado }: { regla: Partial<ReglaRecargo>; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [r, setR] = useState(regla);
  const [franja, setFranja] = useState(Boolean(regla.hora_desde));
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault();
    try { await nomina.guardarRegla(cliente, { ...r, hora_desde: franja ? (r.hora_desde ?? "22:00") : null, hora_hasta: franja ? (r.hora_hasta ?? "06:00") : null }); await onGuardado(); }
    catch (x) { setError((x as Error).message); }
  }
  const dias = r.dias_semana ?? [];
  return (
    <Dialogo titulo={r.id ? "Editar recargo" : "Nuevo recargo"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="rg-n">Nombre</label><input id="rg-n" required maxLength={80} value={r.nombre ?? ""} onChange={(e) => setR({ ...r, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="rg-c">Código (para exportar)</label><input id="rg-c" required pattern="[a-z][a-z0-9_]{1,30}" title="Minúsculas, números y guion bajo" value={r.codigo ?? ""} onChange={(e) => setR({ ...r, codigo: e.target.value })} /></div>
        </div>
        <label className="fila"><input type="checkbox" checked={franja} onChange={(e) => setFranja(e.target.checked)} /> Solo en una franja horaria (si no, cuenta el día entero)</label>
        {franja ? <div className="cuadricula-2">
          <div className="campo"><label htmlFor="rg-d">Desde</label><input id="rg-d" type="time" value={(r.hora_desde ?? "22:00").slice(0, 5)} onChange={(e) => setR({ ...r, hora_desde: e.target.value })} /></div>
          <div className="campo"><label htmlFor="rg-h">Hasta</label><input id="rg-h" type="time" value={(r.hora_hasta ?? "06:00").slice(0, 5)} onChange={(e) => setR({ ...r, hora_hasta: e.target.value })} /></div>
        </div> : null}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Días</legend>
          <div className="fila-envuelta">{DIAS.map((d, i) => (
            <label key={d} className="fila"><input type="checkbox" checked={dias.includes(i + 1)} onChange={(e) => setR({ ...r, dias_semana: e.target.checked ? [...dias, i + 1].sort() : dias.filter((x) => x !== i + 1) })} /> {d}</label>
          ))}</div></fieldset>
        <label className="fila"><input type="checkbox" checked={r.solo_festivo ?? false} onChange={(e) => setR({ ...r, solo_festivo: e.target.checked })} /> Solo en días festivos</label>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="rg-p">Recargo (%)</label><input id="rg-p" type="number" min={0} max={1000} step={0.5} value={r.porcentaje ?? 0} onChange={(e) => setR({ ...r, porcentaje: Number(e.target.value) })} /></div>
          <label className="fila" style={{ alignSelf: "end" }}><input type="checkbox" checked={r.activa ?? true} onChange={(e) => setR({ ...r, activa: e.target.checked })} /> Activa</label>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function Fichas() {
  const { cliente } = useSesionLista();
  const [lista, setLista] = useState<FichaNomina[] | null>(null);
  const [borr, setBorr] = useState<Record<string, { codigo: string; centro: string; tipo: "horas" | "dias"; jornada: string }>>({});
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const cargar = useCallback(async () => { try { setLista(await nomina.fichas(cliente)); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  async function guardar(f: FichaNomina) {
    const b = borr[f.worker_ref] ?? { codigo: f.codigo_empleado ?? "", centro: f.centro_coste ?? "", tipo: f.tipo_jornada, jornada: f.jornada_min_dia?.toString() ?? "" };
    try { await nomina.guardarFicha(cliente, { worker: f.worker_ref, codigo: b.codigo, centro: b.centro, tipo: b.tipo, jornada: b.jornada === "" ? null : Number(b.jornada) }); setOk(`Ficha de ${f.nombre ?? "la persona"} guardada.`); setError(""); await cargar(); }
    catch (e) { setError((e as Error).message); }
  }
  return (
    <Seccion id="fichas" titulo="Fichas de nómina" ayuda="Lo que la gestoría necesita de cada persona: su código, el centro de coste y si la jornada se registra por horas o por días. Una jornada diaria propia sustituye a la del cliente.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">No hay personas todavía.</div> : (
        <div style={{ overflowX: "auto" }}><table className="tabla" data-testid="tabla-fichas">
          <thead><tr><th>Persona</th><th>Código</th><th>Centro de coste</th><th>Jornada</th><th>Minutos/día propios</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{lista.map((f) => {
            const b = borr[f.worker_ref] ?? { codigo: f.codigo_empleado ?? "", centro: f.centro_coste ?? "", tipo: f.tipo_jornada, jornada: f.jornada_min_dia?.toString() ?? "" };
            const cambiar = (x: Partial<typeof b>) => setBorr({ ...borr, [f.worker_ref]: { ...b, ...x } });
            const n = f.nombre ?? `Ficha ${f.worker_ref.slice(0, 6)}`;
            return (
              <tr key={f.worker_ref}><td><strong>{n}</strong></td>
                <td><input aria-label={`Código de ${n}`} style={{ width: 120 }} maxLength={40} value={b.codigo} onChange={(e) => cambiar({ codigo: e.target.value })} /></td>
                <td><input aria-label={`Centro de coste de ${n}`} style={{ width: 120 }} maxLength={40} value={b.centro} onChange={(e) => cambiar({ centro: e.target.value })} /></td>
                <td><select aria-label={`Jornada de ${n}`} value={b.tipo} onChange={(e) => cambiar({ tipo: e.target.value as "horas" | "dias" })}><option value="horas">Por horas</option><option value="dias">Por días</option></select></td>
                <td><input aria-label={`Minutos diarios de ${n}`} type="number" min={0} max={1440} style={{ width: 90 }} value={b.jornada} placeholder="del cliente" onChange={(e) => cambiar({ jornada: e.target.value })} /></td>
                <td><button className="btn btn-s" onClick={() => void guardar(f)}>Guardar</button></td></tr>
            );
          })}</tbody></table></div>
      )}
    </Seccion>
  );
}

function Pluses() {
  const { cliente } = useSesionLista();
  const [lista, setLista] = useState<PlusNomina[]>([]);
  const [fichas, setFichas] = useState<FichaNomina[]>([]);
  const [p, setP] = useState({ worker: "", concepto: "", descripcion: "", cantidad: "", unidad: "importe", fecha: "" });
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try { const [a, b] = await Promise.all([nomina.pluses(cliente), nomina.fichas(cliente)]); setLista(a); setFichas(b); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);
  async function crear(e: FormEvent) {
    e.preventDefault();
    try { await nomina.guardarPlus(cliente, { ...p, cantidad: Number(p.cantidad) }); setP({ ...p, concepto: "", descripcion: "", cantidad: "" }); setError(""); await cargar(); }
    catch (x) { setError((x as Error).message); }
  }
  return (
    <Seccion id="pluses" titulo="Pluses y otros conceptos" ayuda="Importes, horas, unidades o días que suman al periodo de la persona (transporte, productividad, kilometraje…). El código es el que va a la exportación.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <form className="filtros" onSubmit={crear}>
        <div className="campo"><label htmlFor="pl-w">Persona</label><select id="pl-w" required value={p.worker} onChange={(e) => setP({ ...p, worker: e.target.value })}><option value="">Elige…</option>{fichas.map((f) => <option key={f.worker_ref} value={f.worker_ref}>{f.nombre ?? f.worker_ref.slice(0, 6)}</option>)}</select></div>
        <div className="campo"><label htmlFor="pl-c">Código del concepto</label><input id="pl-c" required pattern="[a-z][a-z0-9_]{1,30}" placeholder="plus_transporte" value={p.concepto} onChange={(e) => setP({ ...p, concepto: e.target.value })} /></div>
        <div className="campo"><label htmlFor="pl-q">Cantidad</label><input id="pl-q" type="number" step="0.01" required style={{ width: 110 }} value={p.cantidad} onChange={(e) => setP({ ...p, cantidad: e.target.value })} /></div>
        <div className="campo"><label htmlFor="pl-u">Unidad</label><select id="pl-u" value={p.unidad} onChange={(e) => setP({ ...p, unidad: e.target.value })}><option value="importe">Importe</option><option value="horas">Horas</option><option value="unidades">Unidades</option><option value="dias">Días</option></select></div>
        <div className="campo"><label htmlFor="pl-f">Fecha</label><input id="pl-f" type="date" required value={p.fecha} onChange={(e) => setP({ ...p, fecha: e.target.value })} /></div>
        <button className="btn btn-primario">Añadir</button>
      </form>
      {lista.filter((x) => !x.anulado).length === 0 ? <div className="vacio">Sin pluses.</div> : (
        <table className="tabla"><thead><tr><th>Fecha</th><th>Persona</th><th>Concepto</th><th>Cantidad</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{lista.filter((x) => !x.anulado).map((x) => (
            <tr key={x.id}><td>{fechaCorta(x.fecha)}</td><td>{x.nombre ?? "—"}</td><td><code>{x.concepto}</code>{x.descripcion ? ` · ${x.descripcion}` : ""}</td><td>{x.cantidad} {x.unidad}</td>
              <td><button className="btn btn-s btn-peligro" onClick={() => void nomina.anularPlus(cliente, x.id).then(cargar).catch((e: Error) => setError(e.message))}>Anular</button></td></tr>
          ))}</tbody></table>
      )}
    </Seccion>
  );
}

function Bolsa() {
  const { cliente } = useSesionLista();
  const [saldos, setSaldos] = useState<SaldoBolsa[]>([]);
  const [uso, setUso] = useState({ worker: "", minutos: "", fecha: "", motivo: "" });
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const cargar = useCallback(async () => { try { setSaldos(await nomina.bolsa(cliente)); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  async function usar(e: FormEvent) {
    e.preventDefault();
    try { const r = await nomina.usarBolsa(cliente, uso.worker, Number(uso.minutos), uso.fecha, uso.motivo || null); setOk(`Descanso compensatorio anotado. Saldo restante: ${horasMin(r.saldo_min)}.`); setError(""); await cargar(); }
    catch (x) { setError((x as Error).message); setOk(""); }
  }
  return (
    <Seccion id="bolsa" titulo="Bolsa de horas" ayuda="Las horas extra que se recuperan pasan aquí al cerrar el periodo. Aquí se anota el descanso compensatorio que las gasta.">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      <table className="tabla" data-testid="tabla-bolsa"><thead><tr><th>Persona</th><th>Saldo</th></tr></thead>
        <tbody>{saldos.map((s) => <tr key={s.worker_ref}><td>{s.nombre ?? s.worker_ref.slice(0, 6)}</td><td>{horasMin(s.minutos)}</td></tr>)}</tbody></table>
      <form className="filtros" onSubmit={usar}>
        <div className="campo"><label htmlFor="bo-w">Persona</label><select id="bo-w" required value={uso.worker} onChange={(e) => setUso({ ...uso, worker: e.target.value })}><option value="">Elige…</option>{saldos.filter((s) => s.minutos > 0).map((s) => <option key={s.worker_ref} value={s.worker_ref}>{s.nombre ?? s.worker_ref.slice(0, 6)} ({horasMin(s.minutos)})</option>)}</select></div>
        <div className="campo"><label htmlFor="bo-m">Minutos</label><input id="bo-m" type="number" min={1} required style={{ width: 100 }} value={uso.minutos} onChange={(e) => setUso({ ...uso, minutos: e.target.value })} /></div>
        <div className="campo"><label htmlFor="bo-f">Fecha del descanso</label><input id="bo-f" type="date" required value={uso.fecha} onChange={(e) => setUso({ ...uso, fecha: e.target.value })} /></div>
        <div className="campo"><label htmlFor="bo-o">Motivo</label><input id="bo-o" maxLength={300} value={uso.motivo} onChange={(e) => setUso({ ...uso, motivo: e.target.value })} /></div>
        <button className="btn">Anotar descanso</button>
      </form>
    </Seccion>
  );
}
