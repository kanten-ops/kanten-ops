"use client";

// Informe «Rentabilidad por cliente»: horas contratadas, planificadas y trabajadas, desviación con alerta, y (solo con permiso) coste,
// ingreso, margen y coste de personal frente a ventas. Filtros por periodo, sede, cliente y servicio. Excel y PDF.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { IcoDescarga } from "@/componentes/Iconos";
import { descargar } from "@/activos/descarga";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { horas } from "@/horas/api";
import { agrupar, CLASE_ALERTA, dinero, horasTxt, mesTxt, pctTxt, ROTULO_ALERTA, totales, ventasPorMes, type Agrupacion } from "@/horas/calculo";
import { docRentabilidad, xlsxRentabilidad } from "@/horas/exportar";
import type { Cliente, InformeHoras, Servicio } from "@/horas/tipos";
import { finDeMes, MarcoHoras, primeroDeMes, usePermisosHoras } from "./comun";
import { generarPdf } from "@/activos/pdf";
import { clasePestana } from "@/componentes/activos/comun";

type Vista = Agrupacion | "mes" | "ventas" | "persona";
const VISTAS: { id: Vista; texto: string }[] = [
  { id: "cliente", texto: "Por cliente" }, { id: "servicio", texto: "Por servicio" }, { id: "sede", texto: "Por sede" }, { id: "mes", texto: "Por mes" },
  { id: "ventas", texto: "Coste y ventas" }, { id: "persona", texto: "Por persona" },
];

export default function PaginaRentabilidad() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const { permisos, listos } = usePermisosHoras();
  const [f, setF] = useState({ desde: primeroDeMes(), hasta: finDeMes(), sede: "", cliente: "", servicio: "", detalle: false });
  const [inf, setInf] = useState<InformeHoras | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [vista, setVista] = useState<Vista>("cliente");
  const [exportando, setExportando] = useState<"" | "xlsx" | "pdf">("");

  const cargar = useCallback(async () => {
    if (!perfil.modulos.includes("rentabilidad")) return;
    setCargando(true);
    try {
      const [i, c, s] = await Promise.all([horas.informe(cliente, f), horas.clientes(cliente).catch(() => []), horas.servicios(cliente).catch(() => [])]);
      setInf(i); setClientes(c); setServicios(s); setError("");
    } catch (e) { setError((e as Error).message); setInf(null); }
    setCargando(false);
  }, [cliente, f, perfil.modulos]);
  useCargaDiferida(cargar);

  const din = !!inf?.permisos.margen;
  const nombresSede = useMemo(() => Object.fromEntries(sedes.map((s) => [s.id, s.nombre])), [sedes]);
  const filas = useMemo(() => (inf ? agrupar(inf.servicios, vista === "mes" || vista === "ventas" || vista === "persona" ? "cliente" : vista, din) : []), [inf, vista, din]);
  const total = useMemo(() => (inf ? totales(inf.servicios, din) : null), [inf, din]);
  const ventas = useMemo(() => (inf && din ? ventasPorMes(inf.meses) : []), [inf, din]);
  const alertas = useMemo(() => (inf ? inf.servicios.filter((s) => s.alerta === "sobre" || s.alerta === "bajo") : []), [inf]);
  const sinImputar = useMemo(() => (inf ? inf.servicios.filter((s) => s.servicio_id === null).reduce((a, s) => a + s.horas_trabajadas, 0) : 0), [inf]);
  const serviciosFiltrables = servicios.filter((s) => !f.cliente || s.cliente_id === f.cliente);
  const nombreServicio = (id: string | null) => (id ? inf?.servicios.find((s) => s.servicio_id === id)?.servicio ?? "—" : "Sin imputar");
  const m = inf?.moneda ?? "EUR";

  async function exportar(tipo: "xlsx" | "pdf") {
    if (!inf) return;
    setExportando(tipo);
    try {
      const nombre = `rentabilidad_${inf.periodo.desde}_${inf.periodo.hasta}`;
      if (tipo === "xlsx") descargar(new Blob([xlsxRentabilidad(inf, nombresSede) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${nombre}.xlsx`);
      else {
        const filtros = [f.sede ? nombresSede[f.sede] : "", f.cliente ? clientes.find((c) => c.id === f.cliente)?.nombre : "", f.servicio ? servicios.find((s) => s.id === f.servicio)?.nombre : ""].filter(Boolean).join(" · ");
        descargar(await generarPdf(docRentabilidad(inf, { empresa: perfil.tenant.nombre, filtros, generado: new Date() })), `${nombre}.pdf`);
      }
    } catch (e) { setError((e as Error).message); }
    setExportando("");
  }

  const acciones = (
    <>
      <button className="btn" disabled={!inf || exportando !== ""} onClick={() => void exportar("xlsx")} data-testid="exportar-excel"><IcoDescarga width={16} height={16} /> Excel</button>
      <button className="btn" disabled={!inf || exportando !== ""} onClick={() => void exportar("pdf")} data-testid="exportar-pdf"><IcoDescarga width={16} height={16} /> PDF</button>
    </>
  );

  return (
    <MarcoHoras activa="/consola/rentabilidad" titulo="Rentabilidad por cliente" acciones={acciones} testid="pagina-rentabilidad">
      <p className="suave">Las horas salen de los fichajes y de los turnos publicados, imputadas a cada servicio. {din ? "Con los costes por hora y las tarifas que has cargado, el informe calcula ingreso y margen." : "Los importes (costes, ingresos y márgenes) solo los ven quienes tienen permiso."}</p>
      <form className="filtros" onSubmit={(e) => { e.preventDefault(); void cargar(); }} aria-label="Filtros del informe">
        <div className="campo"><label htmlFor="f-desde">Desde</label><input id="f-desde" type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
        <div className="campo"><label htmlFor="f-hasta">Hasta</label><input id="f-hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></div>
        {sedes.length > 1 ? <div className="campo"><label htmlFor="f-sede">Sede</label><select id="f-sede" value={f.sede} onChange={(e) => setF({ ...f, sede: e.target.value })}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        <div className="campo"><label htmlFor="f-cliente">Cliente</label><select id="f-cliente" value={f.cliente} onChange={(e) => setF({ ...f, cliente: e.target.value, servicio: "" })}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="f-servicio">Servicio</label><select id="f-servicio" value={f.servicio} onChange={(e) => setF({ ...f, servicio: e.target.value })}><option value="">Todos</option>{serviciosFiltrables.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        {listos && permisos.coste_trabajador ? <label className="fila" style={{ minHeight: 44 }}><input type="checkbox" checked={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.checked })} /> Detalle por persona</label> : null}
        <button className="btn btn-primario" disabled={cargando}>{cargando ? "Calculando…" : "Calcular"}</button>
      </form>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {inf && total ? (
        <>
          <div className="cuadricula-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }} data-testid="resumen-horas">
            <Cifra t="Contratadas" v={horasTxt(total.horas_contratadas)} />
            <Cifra t="Planificadas" v={horasTxt(total.horas_planificadas)} />
            <Cifra t="Trabajadas" v={horasTxt(total.horas_trabajadas)} />
            <Cifra t="Desviación" v={total.desviacion_pct === null ? "—" : pctTxt(total.desviacion_pct)} />
            {din ? <><Cifra t="Coste de personal" v={dinero(total.coste, m)} /><Cifra t="Ingreso" v={dinero(total.ingreso, m)} /><Cifra t="Margen" v={dinero(total.margen, m)} aviso={(total.margen ?? 0) < 0} /><Cifra t="Margen %" v={pctTxt(total.margen_pct)} /></> : null}
          </div>
          {alertas.length > 0 ? <Aviso tipo="aviso" rol="status"><strong>{alertas.length} servicio{alertas.length === 1 ? "" : "s"} fuera del margen de desviación:</strong> {alertas.map((a) => `${a.servicio} (${pctTxt(a.desviacion_pct)})`).join(", ")}.</Aviso> : null}
          {sinImputar > 0 ? <Aviso tipo="aviso" rol="status"><strong>{horasTxt(sinImputar)} sin imputar a ningún servicio.</strong> Asigna el turno a un servicio o corrige la imputación en «Imputación de horas».</Aviso> : null}
          {din && inf.servicios.some((s) => s.coste_incompleto) ? <Aviso tipo="aviso" rol="status">Hay horas de personas sin coste por hora cargado: el coste y el margen salen incompletos. Cárgalo en «Ajustes y costes».</Aviso> : null}
          {din && inf.servicios.some((s) => s.sin_tarifa) ? <Aviso tipo="info" rol="status">Hay servicios sin tarifa: su ingreso cuenta como cero.</Aviso> : null}
          <div className={clasePestana} role="tablist" aria-label="Vista del informe">
            {VISTAS.filter((v) => (v.id !== "ventas" || din) && (v.id !== "persona" || !!inf.trabajadores)).map((v) => <button key={v.id} role="tab" aria-selected={vista === v.id} onClick={() => setVista(v.id)}>{v.texto}</button>)}
          </div>
          <div style={{ overflowX: "auto" }}>
            {vista === "mes" ? (
              <table className="tabla" data-testid="tabla-meses"><thead><tr><th>Mes</th><th>Servicio</th><th>Contratadas</th><th>Planificadas</th><th>Trabajadas</th>{din ? <><th>Coste</th><th>Ingreso</th><th>Margen</th><th>Facturado</th></> : null}</tr></thead>
                <tbody>{inf.meses.map((x, i) => <tr key={i}><td>{mesTxt(x.mes)}</td><td>{nombreServicio(x.servicio_id)}</td><td>{horasTxt(x.horas_contratadas)}</td><td>{horasTxt(x.horas_planificadas)}</td><td>{horasTxt(x.horas_trabajadas)}</td>
                  {din ? <><td>{dinero(x.coste, m)}</td><td>{dinero(x.ingreso, m)}</td><td>{dinero(x.margen, m)}</td><td>{dinero(x.facturado, m)}</td></> : null}</tr>)}</tbody></table>
            ) : vista === "ventas" ? (
              <>
                <table className="tabla" data-testid="tabla-ventas"><thead><tr><th>Mes</th><th>Horas</th><th>Coste de personal</th><th>Ingreso por tarifa</th><th>Facturado</th><th>Coste sobre ventas</th><th>Facturado menos coste</th></tr></thead>
                  <tbody>{ventas.map((x) => <tr key={x.mes}><td>{mesTxt(x.mes)}</td><td>{horasTxt(x.horas)}</td><td>{dinero(x.coste, m)}</td><td>{dinero(x.ingreso, m)}</td><td>{x.facturado === null ? <span className="ayuda">Sin cargar</span> : dinero(x.facturado, m)}</td>
                    <td>{x.coste_sobre_ventas_pct === null ? "—" : <><strong>{pctTxt(x.coste_sobre_ventas_pct)}</strong> <span className="ayuda">{barra(x.coste_sobre_ventas_pct)}</span></>}</td><td>{dinero(x.margen_facturado, m)}</td></tr>)}</tbody></table>
                <p className="ayuda">El facturado lo carga la empresa en «Clientes y servicios». Si falta un mes, no se calcula el porcentaje de ese mes.</p>
              </>
            ) : vista === "persona" ? (
              <table className="tabla" data-testid="tabla-personas"><thead><tr><th>Servicio</th><th>Persona</th><th>Horas</th><th>Coste</th></tr></thead>
                <tbody>{(inf.trabajadores ?? []).map((x, i) => <tr key={i}><td>{nombreServicio(x.servicio_id)}</td><td>{x.nombre ?? `Ficha ${x.worker_ref.slice(0, 6)}`}</td><td>{horasTxt(x.horas)}</td><td>{x.coste === null ? <span className="ayuda">Sin coste cargado</span> : dinero(x.coste, m)}{x.horas_sin_coste ? <div className="ayuda">{horasTxt(x.horas_sin_coste)} sin coste</div> : null}</td></tr>)}</tbody></table>
            ) : (
              <table className="tabla" data-testid="tabla-informe">
                <thead><tr><th>{vista === "cliente" ? "Cliente" : vista === "sede" ? "Sede" : "Servicio"}</th><th>Contratadas</th><th>Planificadas</th><th>Trabajadas</th><th>Desviación</th>{din ? <><th>Coste</th><th>Ingreso</th><th>Margen</th></> : null}</tr></thead>
                <tbody>
                  {filas.map((g) => (
                    <tr key={g.clave} data-testid="fila-informe">
                      <td><strong>{g.titulo}</strong>{g.subtitulo ? <div className="ayuda">{g.subtitulo}</div> : null}</td>
                      <td>{horasTxt(g.horas_contratadas)}</td><td>{horasTxt(g.horas_planificadas)}</td><td>{horasTxt(g.horas_trabajadas)}</td>
                      <td><span className={`insignia ${CLASE_ALERTA[g.alerta]}`}>{ROTULO_ALERTA[g.alerta]}</span>{g.desviacion_pct !== null ? <div className="ayuda">{pctTxt(g.desviacion_pct)}</div> : null}</td>
                      {din ? <><td>{dinero(g.coste, m)}{g.coste_incompleto ? <div className="ayuda">incompleto</div> : null}</td><td>{dinero(g.ingreso, m)}</td>
                        <td>{g.alerta === "sin_servicio" ? <span className="ayuda">Sin ingreso que comparar</span> : <><strong style={(g.margen ?? 0) < 0 ? { color: "var(--peligro)" } : undefined}>{dinero(g.margen, m)}</strong><div className="ayuda">{pctTxt(g.margen_pct)}</div></>}</td></> : null}
                    </tr>
                  ))}
                  {filas.length === 0 ? <tr><td colSpan={din ? 8 : 5}><div className="vacio">No hay horas ni servicios en este periodo con estos filtros.</div></td></tr> : null}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : cargando ? <p role="status" className="suave">Calculando…</p> : null}
    </MarcoHoras>
  );
}

const barra = (p: number): string => "█".repeat(Math.max(0, Math.min(10, Math.round(p / 10)))) + "░".repeat(10 - Math.max(0, Math.min(10, Math.round(p / 10))));

function Cifra({ t, v, aviso }: { t: string; v: string; aviso?: boolean }) {
  return <div className="tarjeta pila-s" style={{ padding: 12 }}><div className="ayuda">{t}</div><div style={{ fontSize: 22, fontWeight: 800, color: aviso ? "var(--peligro)" : undefined }}>{v}</div></div>;
}
