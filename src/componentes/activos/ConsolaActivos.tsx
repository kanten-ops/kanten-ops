"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { IcoMas } from "@/componentes/Iconos";
import { llamar, leer } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { descargar, nombreSeguro } from "@/activos/descarga";
import { fechaCorta, fechaHora } from "@/activos/formato";
import { filasParaImportar, inventarioACsv, inventarioAXlsx, leerLibroDeArchivo, type LibroLeido } from "@/activos/inventario";
import { docEtiquetas, docHojaCombinada, docHojaEntrada, docHojaIncidencia, docHojaSalida, docInventario, generarPdf } from "@/activos/pdf";
import { ESTADOS_ACTIVO, ROTULO_ESTADO, ROTULO_TIPO_CORTO, type FilaSeguimiento, type MovimientoFila } from "@/activos/tipos";
import { FormAlta, type Ejecutar } from "./Formularios";
import { FormCancelarReserva, FormEntregarReserva, FormReserva, ListaReservas } from "./Reservas";
import { Estado, estilos, useDatosActivos } from "./comun";
import { useAlmacen } from "./useAlmacen";

interface ResultadoInventario { validas: number; errores: { fila: number; error: string }[]; categorias_nuevas: number; ubicaciones_nuevas: number; existentes: number; omitidas: { fila: number; descripcion: string; motivo: string }[]; actualizadas: number }
interface ResultadoMovimientos { importadas: number; prestamos: number; incidencias: number; omitidas: { fila: number; motivo: string }[]; simulado: boolean }
type Pestana = "inventario" | "prestamos" | "reservas" | "partes" | "seguimiento" | "datos";
const PESTANAS: [Pestana, string][] = [["inventario", "Inventario"], ["prestamos", "Préstamos"], ["reservas", "Reservas"], ["partes", "Partes de incidencia"], ["seguimiento", "Seguimiento mensual"], ["datos", "Importar y exportar"]];

export default function ConsolaActivos() {
  const { perfil, cliente } = useSesionLista();
  const { sedeId, sedes, trabajadores } = useDatosConsola();
  const [dlgReserva, setDlgReserva] = useState<null | "nueva" | { cancelar: string } | { entregar: string }>(null);
  const [avisoReserva, setAvisoReserva] = useState<string | null>(null);
  const almacen = useAlmacen();
  const [version, setVersion] = useState(0);
  const d = useDatosActivos(sedeId, version);
  const [pestana, setPestana] = useState<Pestana>("inventario");
  const [alta, setAlta] = useState(false);
  const [busca, setBusca] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroCat, setFiltroCat] = useState("");
  const [filtroUbi, setFiltroUbi] = useState("");
  const gestiona = (perfil.rol === "admin_tenant" && perfil.mfa) || perfil.rol === "supervisor";
  const operativo = gestiona;
  const sede = sedes.find((s) => s.id === sedeId);
  const tieneModulo = perfil.modulos.includes("activos");
  const ejecutar: Ejecutar = useCallback(async (fn, args) => { await almacen.llamar(fn, args); }, [almacen]);

  const filtrados = useMemo(() => d.activos.filter((a) =>
    (!busca || `${a.codigo} ${a.nombre} ${a.marca ?? ""} ${a.modelo ?? ""} ${a.num_serie ?? ""}`.toLowerCase().includes(busca.toLowerCase()))
    && (!filtroEstado || a.estado === filtroEstado) && (!filtroCat || a.categoria_id === filtroCat) && (!filtroUbi || a.ubicacion_id === filtroUbi)), [d.activos, busca, filtroEstado, filtroCat, filtroUbi]);

  if (!tieneModulo) return <Aviso tipo="info">El módulo de control de activos no está contratado. La plataforma lo activa para tu empresa.</Aviso>;
  if (!sedeId) return <p role="status" className="suave">Cargando…</p>;
  const r = d.resumen;
  const vencidos = d.prestamos.filter((p) => p.vencido);

  return (
    <div className="pila" data-testid="consola-activos">
      <div className="cabecera-pagina">
        <h1>Control de activos</h1>
        <span className="suave">{sede?.nombre}</span>
        <div className="espacio" />
        {operativo ? <button className="btn btn-primario" onClick={() => setAlta(true)}><IcoMas width={16} height={16} /> Nuevo elemento</button> : null}
      </div>
      {d.error ? <Aviso tipo="error">{d.error}</Aviso> : null}
      {vencidos.length > 0 ? (
        <Aviso tipo="error" rol="alert"><strong>{vencidos.length} préstamo(s) vencido(s):</strong> {vencidos.slice(0, 4).map((p) => `${p.activo} (${p.nombre ?? p.nombre_externo ?? "—"}, ${p.dias_retraso} d)`).join("; ")}{vencidos.length > 4 ? "…" : ""} <button className="btn btn-s" onClick={() => setPestana("prestamos")}>Ver préstamos</button></Aviso>
      ) : null}
      <div className={estilos.cifras}>
        <div className={estilos.cifra}><strong>{r?.referencias ?? "–"}</strong><span>referencias</span></div>
        <div className={estilos.cifra}><strong>{r?.unidades ?? "–"}</strong><span>unidades</span></div>
        <div className={estilos.cifra}><strong>{r?.prestamos_abiertos ?? "–"}</strong><span>préstamos abiertos</span></div>
        <div className={estilos.cifra} data-alerta={(r?.prestamos_vencidos ?? 0) > 0 ? "1" : "0"}><strong>{r?.prestamos_vencidos ?? "–"}</strong><span>préstamos vencidos</span></div>
        <div className={estilos.cifra} data-alerta={(r?.incidencias_urgentes ?? 0) > 0 ? "1" : "0"}><strong>{r?.incidencias_abiertas ?? "–"}</strong><span>partes abiertos ({r?.incidencias_urgentes ?? 0} urgentes)</span></div>
      </div>

      <div className={estilos.pestanas} role="tablist" aria-label="Secciones">
        {PESTANAS.map(([k, t]) => <button key={k} role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)}>{t}</button>)}
      </div>

      {pestana === "inventario" ? (
        <>
          <div className={estilos.filtros}>
            <div className="campo" style={{ flex: 1, minWidth: 200 }}><label htmlFor="f-busca">Buscar</label><input id="f-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Código, nombre, marca…" /></div>
            <div className="campo"><label htmlFor="f-est">Estado</label><select id="f-est" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}><option value="">Todos</option>{ESTADOS_ACTIVO.map((e) => <option key={e} value={e}>{ROTULO_ESTADO[e]}</option>)}</select></div>
            <div className="campo"><label htmlFor="f-cat">Categoría</label><select id="f-cat" value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)}><option value="">Todas</option>{d.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
            <div className="campo"><label htmlFor="f-ubi">Ubicación</label><select id="f-ubi" value={filtroUbi} onChange={(e) => setFiltroUbi(e.target.value)}><option value="">Todas</option>{d.ubicaciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
          </div>
          {d.cargando ? <p role="status" className="suave">Cargando…</p> : filtrados.length === 0 ? <div className="vacio">No hay elementos con esos filtros. {operativo ? "Da de alta uno o importa el inventario desde Excel." : ""}</div> : (
            <table className="tabla" data-testid="tabla-inventario">
              <thead><tr><th>Código</th><th>Elemento</th><th>Categoría</th><th>Estado</th><th>Disponible</th><th>Ubicación</th></tr></thead>
              <tbody>
                {filtrados.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={`/consola/activos/ver?c=${a.codigo}`}><strong>{a.codigo}</strong></Link></td>
                    <td>{a.nombre}<div className="suave" style={{ fontSize: 12 }}>{[a.marca, a.modelo].filter(Boolean).join(" ")}</div></td>
                    <td>{a.categoria ?? "—"}</td>
                    <td><Estado e={a.estado} />{a.con_incidencia ? <> <span className="insignia aviso">Parte</span></> : null}</td>
                    <td>{a.disponible} / {a.cantidad}{a.prestamos_vencidos > 0 ? <> <span className="insignia error">Vencido</span></> : null}{a.stock_bajo ? <> <span className="insignia aviso">Poca existencia</span></> : null}</td>
                    <td>{a.ubicacion ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      ) : null}

      {pestana === "prestamos" ? (
        d.prestamos.length === 0 ? <div className="vacio">Todavía no hay préstamos.</div> : (
          <table className="tabla" data-testid="tabla-prestamos">
            <thead><tr><th>Elemento</th><th>Cant.</th><th>Quién</th><th>Destino</th><th>Salida</th><th>Devolución prevista</th><th>Estado</th></tr></thead>
            <tbody>
              {d.prestamos.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/consola/activos/ver?c=${p.codigo}`}>{p.activo}</Link></td><td>{p.cantidad}</td><td>{p.nombre ?? p.nombre_externo ?? "—"}</td><td>{p.destino ?? "—"}</td>
                  <td>{fechaCorta(p.salida_en)}</td><td>{p.prevista ? fechaCorta(p.prevista) : "Sin fecha"}</td>
                  <td>{p.vencido ? <span className="insignia error">Vencido {p.dias_retraso} d</span> : p.estado === "abierto" ? <span className="insignia info">Abierto</span> : p.estado === "perdido" ? <span className="insignia error">Perdido</span> : <span className="insignia">Devuelto{p.estado_devolucion ? ` (${p.estado_devolucion})` : ""}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : null}

      {pestana === "reservas" ? (
        <section className="pila" data-testid="panel-reservas">
          <div className="fila"><h2 style={{ margin: 0 }}>Reservas de la sede</h2><div className="espacio" /><button className="btn btn-primario" onClick={() => setDlgReserva("nueva")} data-testid="nueva-reserva">Nueva reserva</button></div>
          {avisoReserva ? <Aviso tipo="ok" rol="status">{avisoReserva}</Aviso> : null}
          <ListaReservas reservas={d.reservas} puedeCancelar={() => operativo} puedeEntregar={operativo} alCancelar={(r) => setDlgReserva({ cancelar: r.id })} alEntregar={(r) => setDlgReserva({ entregar: r.id })} vacio="Todavía no hay reservas." />
        </section>
      ) : null}
      {dlgReserva === "nueva" ? <FormReserva activos={d.activos} trabajadores={trabajadores.filter((t) => t.sede_id === sedeId).map((t) => ({ worker_ref: t.worker_ref, nombre: t.nombre }))} esOperario={false} ejecutar={ejecutar}
        onCerrar={() => setDlgReserva(null)} onHecho={() => { setDlgReserva(null); setAvisoReserva("Reserva registrada."); setVersion((v) => v + 1); }} /> : null}
      {dlgReserva && typeof dlgReserva === "object" && "cancelar" in dlgReserva ? (() => { const r = d.reservas.find((x) => x.id === dlgReserva.cancelar); return r ? <FormCancelarReserva reserva={r} ejecutar={ejecutar} onCerrar={() => setDlgReserva(null)} onHecho={() => { setDlgReserva(null); setAvisoReserva("Reserva cancelada."); setVersion((v) => v + 1); }} /> : null; })() : null}
      {dlgReserva && typeof dlgReserva === "object" && "entregar" in dlgReserva ? (() => { const r = d.reservas.find((x) => x.id === dlgReserva.entregar); return r ? <FormEntregarReserva reserva={r} exigirFirmas={d.ajuste.exigir_firmas} ejecutar={ejecutar} onCerrar={() => setDlgReserva(null)} onHecho={() => { setDlgReserva(null); setAvisoReserva("Reserva entregada: queda un préstamo abierto."); setVersion((v) => v + 1); }} /> : null; })() : null}

      {pestana === "partes" ? (
        d.incidencias.length === 0 ? <div className="vacio">No hay partes de incidencia.</div> : (
          <div className="pila-s" data-testid="lista-partes">
            {d.incidencias.map((i) => (
              <Link key={i.id} href={`/consola/activos/ver?c=${i.codigo}`} className={`${estilos.item} ${estilos.itemLink}`} data-alerta={i.urgente && i.estado !== "resuelta" ? "1" : "0"}>
                <div><strong>{i.activo}</strong> · {ROTULO_TIPO_CORTO[i.tipo]}{i.urgente ? " · URGENTE" : ""}<div className="suave">{i.descripcion} · {fechaHora(i.detectada_en)}{i.reportada_nombre ? ` · ${i.reportada_nombre}` : ""}</div></div>
                <span className="insignia neutra">{i.estado === "abierta" ? "Abierto" : i.estado === "en_revision" ? "En revisión" : "Resuelto"}</span>
              </Link>
            ))}
          </div>
        )
      ) : null}

      {pestana === "seguimiento" ? <Seguimiento sedeId={sedeId} puedeEscribir={operativo} /> : null}
      {pestana === "datos" ? <ImportarExportar sedeId={sedeId} sedeNombre={sede?.nombre ?? ""} empresa={perfil.tenant.nombre} puedeImportar={gestiona} alImportar={() => setVersion((v) => v + 1)} activos={d.activos} /> : null}

      {alta ? <FormAlta sedeId={sedeId} categorias={d.categorias} ubicaciones={d.ubicaciones} miNombre={perfil.trabajadores[0]?.nombre ?? ""} exigirFirmas={d.ajuste.exigir_firmas} ejecutar={ejecutar} onCerrar={() => setAlta(false)} onHecho={() => { setAlta(false); setVersion((v) => v + 1); }}
        crear={{ categoria: (n) => llamar<string>(cliente, "act_crear_categoria", { p_nombre: n }), ubicacion: (n) => llamar<string>(cliente, "act_crear_ubicacion", { p_sede: sedeId, p_nombre: n, p_padre: null }) }} /> : null}
    </div>
  );
}

function mesActual() { return new Date().toISOString().slice(0, 7); }

function Seguimiento({ sedeId, puedeEscribir }: { sedeId: string; puedeEscribir: boolean }) {
  const { cliente } = useSesionLista();
  const [mes, setMes] = useState(mesActual());
  const [filas, setFilas] = useState<FilaSeguimiento[] | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async (m: string) => {
    try { setFilas(await llamar<FilaSeguimiento[]>(cliente, "act_seguimiento_mensual", { p_sede: sedeId, p_mes: `${m}-01` })); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente, sedeId]);
  useCargaDiferida(useCallback(() => cargar(mes), [cargar, mes]));
  async function guardar(f: FilaSeguimiento, cambios: Partial<FilaSeguimiento>) {
    const n = { ...f, ...cambios };
    setFilas((x) => x?.map((y) => (y.activo_id === f.activo_id ? n : y)) ?? null);
    try { await llamar(cliente, "act_nota_seguimiento", { p_activo: f.activo_id, p_mes: `${mes}-01`, p_requiere: n.requiere_accion, p_accion: n.accion, p_atendido: n.atendido, p_obs: n.observaciones }); } catch (e) { setError((e as Error).message); }
  }
  return (
    <div className="pila">
      <div className="fila"><div className="campo"><label htmlFor="seg-mes">Mes</label><input id="seg-mes" type="month" value={mes} onChange={(e) => setMes(e.target.value || mesActual())} /></div></div>
      <p className="suave">El estado al inicio y al fin del mes sale del historial de movimientos. Anota aquí qué requiere acción y si se atendió.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!filas ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">No hay elementos en este mes.</div> : (
        <table className="tabla" data-testid="tabla-seguimiento">
          <thead><tr><th>Elemento</th><th>Inicio de mes</th><th>Fin de mes</th><th>Cambio detectado</th><th>Requiere acción</th><th>Acción solicitada</th><th>Atendido</th></tr></thead>
          <tbody>{filas.map((f) => (
            <tr key={f.activo_id}>
              <td>{f.codigo} {f.nombre}</td><td>{f.estado_inicio ? ROTULO_ESTADO[f.estado_inicio as keyof typeof ROTULO_ESTADO] ?? f.estado_inicio : "—"}</td><td>{ROTULO_ESTADO[f.estado_fin as keyof typeof ROTULO_ESTADO] ?? f.estado_fin}</td>
              <td>{f.cambio ?? "—"}</td>
              <td><input type="checkbox" aria-label={`Requiere acción: ${f.nombre}`} checked={f.requiere_accion} disabled={!puedeEscribir} onChange={(e) => void guardar(f, { requiere_accion: e.target.checked })} /></td>
              <td><input aria-label={`Acción solicitada: ${f.nombre}`} defaultValue={f.accion ?? ""} disabled={!puedeEscribir} maxLength={500} onBlur={(e) => { if (e.target.value !== (f.accion ?? "")) void guardar(f, { accion: e.target.value || null }); }} /></td>
              <td><input type="checkbox" aria-label={`Atendido: ${f.nombre}`} checked={f.atendido} disabled={!puedeEscribir || !f.requiere_accion} onChange={(e) => void guardar(f, { atendido: e.target.checked })} /></td>
            </tr>))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ImportarExportar({ sedeId, sedeNombre, empresa, puedeImportar, alImportar, activos }: {
  sedeId: string; sedeNombre: string; empresa: string; puedeImportar: boolean; alImportar: () => void; activos: import("@/activos/tipos").ActivoFila[];
}) {
  const { cliente } = useSesionLista();
  const entrada = useRef<HTMLInputElement>(null);
  const [libro, setLibro] = useState<LibroLeido | null>(null);
  const [sim, setSim] = useState<ResultadoInventario | null>(null);
  const [actualizar, setActualizar] = useState(false);
  const [simMov, setSimMov] = useState<ResultadoMovimientos | null>(null);
  const [mes, setMes] = useState(mesActual());
  const [error, setError] = useState("");
  const [ok, setOk] = useState<string[]>([]);
  const [omitidas, setOmitidas] = useState<{ fila: number; motivo: string }[]>([]);
  const [trabajando, setTrabajando] = useState(false);
  const lectura = libro?.inventario ?? null;

  async function elegir(f: File | undefined) {
    if (!f) return;
    setError(""); setOk([]); setOmitidas([]); setSim(null); setSimMov(null); setLibro(null); setActualizar(false);
    try {
      const l = await leerLibroDeArchivo(new Uint8Array(await f.arrayBuffer()));
      setLibro(l);
      if (l.seguimiento?.mes) setMes(l.seguimiento.mes.slice(0, 7));
      if (l.inventario) setSim(await llamar<ResultadoInventario>(cliente, "act_importar", { p_sede: sedeId, p_filas: filasParaImportar(l.inventario), p_simular: true, p_actualizar: false }));
      if (l.movimientos) setSimMov(await llamar<ResultadoMovimientos>(cliente, "act_importar_movimientos", { p_sede: sedeId, p_filas: l.movimientos.filas, p_simular: true }));
    } catch (e) { setError((e as Error).message); }
  }
  // En orden: primero el inventario (para que existan los elementos), luego lo que habla de ellos.
  async function importar() {
    if (!libro) return;
    setTrabajando(true); setError(""); setOk([]); setOmitidas([]);
    const hecho: string[] = [];
    const sobran: { fila: number; motivo: string }[] = [];
    try {
      if (libro.inventario && sim && (sim.validas > 0 || (actualizar && sim.existentes > 0))) {
        const r = await llamar<ResultadoInventario>(cliente, "act_importar", { p_sede: sedeId, p_filas: filasParaImportar(libro.inventario), p_simular: false, p_actualizar: actualizar });
        hecho.push(`Importados ${r.validas} elementos.`);
        if (actualizar) hecho.push(`Actualizados ${r.actualizadas} elementos que ya existían.`);
        sobran.push(...r.omitidas.map((o) => ({ fila: o.fila, motivo: o.motivo })));
      }
      if (libro.movimientos && libro.movimientos.filas.length > 0) {
        const r = await llamar<ResultadoMovimientos>(cliente, "act_importar_movimientos", { p_sede: sedeId, p_filas: libro.movimientos.filas, p_simular: false });
        hecho.push(`Importados ${r.importadas} movimientos (${r.prestamos} préstamos, ${r.incidencias} incidencias).`);
        sobran.push(...r.omitidas);
      }
      if (libro.seguimiento && libro.seguimiento.filas.length > 0) {
        const r = await llamar<{ importadas: number; omitidas: { fila: number; motivo: string }[] }>(cliente, "act_importar_seguimiento", { p_sede: sedeId, p_mes: `${mes}-01`, p_filas: libro.seguimiento.filas, p_simular: false });
        hecho.push(`Importadas ${r.importadas} ${r.importadas === 1 ? "fila" : "filas"} de seguimiento de ${mes.split("-").reverse().join(" / ")}.`);
        sobran.push(...r.omitidas);
      }
      setOk(hecho); setOmitidas(sobran);
      setLibro(null); setSim(null); setSimMov(null);
      alImportar();
    } catch (e) { setError((e as Error).message); setOk(hecho); } finally { setTrabajando(false); }
  }
  async function exportarXlsx() {
    const [movimientos, seguimiento] = await Promise.all([
      leer<MovimientoFila>(cliente.from("act_movimientos").select("*").in("activo_id", activos.map((a) => a.id)).order("fecha")),
      llamar<FilaSeguimiento[]>(cliente, "act_seguimiento_mensual", { p_sede: sedeId, p_mes: `${mesActual()}-01` }),
    ]);
    const bytes = inventarioAXlsx({ empresa, sede: sedeNombre, fecha: new Date(), activos, movimientos, seguimiento, mes: mesActual().split("-").reverse().join(" / ") });
    descargar(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `inventario_${nombreSeguro(sedeNombre)}.xlsx`);
  }
  const datos = { empresa, sede: sedeNombre };
  return (
    <div className="pila" data-testid="importar-exportar">
      {puedeImportar ? (
        <section className="tarjeta pila">
          <h2 style={{ margin: 0 }}>Importar desde Excel</h2>
          <p className="suave">Acepta el libro del almacén con sus tres hojas: «Inventario» (categoría, descripción, marca y modelo, estado, cantidad, ubicación, responsable y observaciones), «Movimientos y Préstamos» y «Seguimiento Mensual». Cualquiera puede faltar. Primero se comprueba y después se importa, en ese orden. Los movimientos son historia: no cambian existencias ni estados, y los préstamos sin devolver quedan abiertos.</p>
          <div className="fila-envuelta"><input ref={entrada} type="file" accept=".xlsx" aria-label="Archivo de Excel (.xlsx)" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void elegir(f); }} /></div>
          {error ? <Aviso tipo="error">{error}</Aviso> : null}
          {ok.map((t) => <Aviso key={t} tipo="ok">{t}</Aviso>)}
          {omitidas.length > 0 ? (
            <div className="pila-s" data-testid="omitidas"><strong>{omitidas.length} filas no se importaron:</strong>
              {omitidas.slice(0, 10).map((o, i) => <div key={i} className="suave">Fila {o.fila}: {o.motivo}</div>)}</div>
          ) : null}
          {libro ? (
            <div className="pila-s" data-testid="resumen-importacion">
              {lectura && sim ? (
                <>
                  <Aviso tipo={sim.errores.length ? "aviso" : "ok"}>Hoja «{lectura.hoja}»: {lectura.filas.length} filas leídas, {sim.validas} válidas{sim.errores.length ? `, ${sim.errores.length} con errores` : ""}.</Aviso>
                  {sim.errores.slice(0, 8).map((e) => <div key={e.fila} className="suave">Fila {e.fila}: {e.error}</div>)}
                  {sim.existentes > 0 ? (
                    <div className="pila-s" data-testid="ya-existen">
                      <Aviso tipo="aviso">{sim.existentes} de esas filas ya existen en el inventario de la sede ({sim.validas} son nuevas). Por defecto se omiten: importar dos veces el mismo archivo no duplica nada.</Aviso>
                      {sim.omitidas.slice(0, 5).map((o) => <div key={o.fila} className="suave">Fila {o.fila}: {o.descripcion}. {o.motivo}</div>)}
                      <label className="fila"><input type="checkbox" checked={actualizar} onChange={(e) => setActualizar(e.target.checked)} data-testid="actualizar-existentes" /> Actualizar los que ya existen con los datos del Excel (los cambios de cantidad o de estado quedan en su historial)</label>
                    </div>
                  ) : null}
                  {lectura.avisos.slice(0, 3).map((a) => <div key={a} className="suave">{a}</div>)}
                  <table className="tabla"><thead><tr><th>Categoría</th><th>Descripción</th><th>Marca</th><th>Estado</th><th>Cant.</th><th>Ubicación</th></tr></thead>
                    <tbody>{lectura.filas.slice(0, 6).map((f, i) => <tr key={i}><td>{f.categoria}</td><td>{f.descripcion}</td><td>{f.marca}</td><td>{f.estado}</td><td>{f.cantidad}</td><td>{f.ubicacion}</td></tr>)}</tbody></table>
                  {lectura.filas.length > 6 ? <p className="suave">… y {lectura.filas.length - 6} más.</p> : null}
                </>
              ) : null}
              {libro.movimientos ? (
                <Aviso tipo="ok"><span data-testid="resumen-movimientos">Hoja «{libro.movimientos.hoja}»: {libro.movimientos.filas.length} movimientos leídos{simMov ? `; ${simMov.importadas} casan ya con el inventario` : ""}. Los elementos del Excel que se importen ahora también se casarán al importar.</span></Aviso>
              ) : null}
              {libro.seguimiento ? (
                <div className="pila-s">
                  <Aviso tipo="ok"><span data-testid="resumen-seguimiento">Hoja «{libro.seguimiento.hoja}»: {libro.seguimiento.filas.length} {libro.seguimiento.filas.length === 1 ? "fila" : "filas"} con algo que importar.</span></Aviso>
                  <div className="campo"><label htmlFor="mes-seg">Mes del seguimiento{libro.seguimiento.mes ? "" : " (la hoja no lo trae)"}</label><input id="mes-seg" type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></div>
                </div>
              ) : null}
              <div><button className="btn btn-primario" onClick={() => void importar()} disabled={trabajando || (!((sim?.validas ?? 0) > 0) && !(actualizar && (sim?.existentes ?? 0) > 0) && !libro.movimientos?.filas.length && !libro.seguimiento?.filas.length)}>{trabajando ? "Importando…" : "Importar todo"}</button></div>
            </div>
          ) : null}
        </section>
      ) : null}
      <section className="tarjeta pila">
        <h2 style={{ margin: 0 }}>Exportar y listados</h2>
        <div className={estilos.acciones}>
          <button className="btn" onClick={() => void exportarXlsx()}>Excel (inventario, movimientos y seguimiento)</button>
          <button className="btn" onClick={() => descargar(inventarioACsv(activos), `inventario_${nombreSeguro(sedeNombre)}.csv`, "text/csv;charset=utf-8")}>CSV del inventario</button>
          <button className="btn" onClick={async () => descargar(await generarPdf(docInventario({ ...datos, fecha: new Date(), activos })), `inventario_${nombreSeguro(sedeNombre)}.pdf`)}>Informe del inventario en PDF</button>
          <button className="btn" onClick={async () => descargar(await generarPdf(docEtiquetas(activos, window.location.origin, empresa)), `etiquetas_${nombreSeguro(sedeNombre)}.pdf`)}>Etiquetas QR en PDF</button>
        </div>
        <h3 style={{ marginBottom: 0 }}>Hojas en blanco para imprimir</h3>
        <p className="suave">Las mismas hojas del almacén en papel, por si un día no hay móvil.</p>
        <div className={estilos.acciones}>
          <button className="btn btn-s" onClick={async () => descargar(await generarPdf(docHojaCombinada(datos)), "hoja_movimientos_combinada.pdf")}>Hoja combinada</button>
          <button className="btn btn-s" onClick={async () => descargar(await generarPdf(docHojaEntrada(datos)), "hoja_entrada.pdf")}>Solo entrada</button>
          <button className="btn btn-s" onClick={async () => descargar(await generarPdf(docHojaSalida(datos)), "hoja_salida_prestamo.pdf")}>Solo salida o préstamo</button>
          <button className="btn btn-s" onClick={async () => descargar(await generarPdf(docHojaIncidencia(datos)), "hoja_averia_incidencia.pdf")}>Avería o incidencia</button>
        </div>
      </section>
    </div>
  );
}
