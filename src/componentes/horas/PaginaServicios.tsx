"use client";

// Clientes y servicios de la empresa: alta, horas contratadas, vigencia, proyecto de planificación, tarifa por hora o fija al mes y
// facturado por mes. La tarifa y el facturado solo aparecen a quien el administrador ha dado permiso de importes.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { horas } from "@/horas/api";
import { dinero, horasTxt } from "@/horas/calculo";
import type { Cliente, Facturado, Proyecto, Servicio, Tarifa } from "@/horas/tipos";
import { hoy, MarcoHoras, usePermisosHoras } from "./comun";

type Dlg = null | { t: "cliente"; c: Cliente | null } | { t: "servicio"; s: Servicio | null; cliente?: string } | { t: "tarifa"; s: Servicio } | { t: "facturado"; s: Servicio };

export default function PaginaServicios() {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const { permisos } = usePermisosHoras();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [facturado, setFacturado] = useState<Facturado[]>([]);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [moneda, setMoneda] = useState("EUR");

  const cargar = useCallback(async () => {
    try {
      const [c, s, p, a] = await Promise.all([horas.clientes(cliente), horas.servicios(cliente), horas.proyectos(cliente).catch(() => []), horas.ajuste(cliente).catch(() => null)]);
      setClientes(c); setServicios(s); setProyectos(p); if (a) setMoneda(a.moneda);
      const [t, f] = await Promise.all([horas.tarifas(cliente).catch(() => []), horas.facturado(cliente).catch(() => [])]);
      setTarifas(t); setFacturado(f); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const tarifaActual = useMemo(() => {
    const m = new Map<string, Tarifa>();
    const dia = hoy();
    for (const t of [...tarifas].sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde) || a.creado_en.localeCompare(b.creado_en))) if (t.vigente_desde <= dia) m.set(t.servicio_id, t);
    return m;
  }, [tarifas]);

  async function importar() {
    try { const n = await horas.importarClientes(cliente); setOk(n === 0 ? "No había clientes de visitas pendientes de traer." : `${n} cliente${n === 1 ? "" : "s"} traído${n === 1 ? "" : "s"} del módulo de visitas.`); setError(""); await cargar(); }
    catch (e) { setError((e as Error).message); setOk(""); }
  }

  const gestion = permisos.gestion;
  return (
    <MarcoHoras activa="/consola/rentabilidad/servicios" titulo="Clientes y servicios" testid="pagina-servicios"
      acciones={gestion ? <><button className="btn" onClick={() => void importar()}>Traer clientes de visitas</button><button className="btn btn-primario" onClick={() => setDlg({ t: "cliente", c: null })} data-testid="nuevo-cliente"><IcoMas width={16} height={16} /> Nuevo cliente</button></> : null}>
      <p className="suave">Un cliente tiene uno o varios servicios (contratos). Cada servicio pertenece a una sede, tiene horas contratadas al mes y, si quieres, un proyecto de planificación: los turnos de ese proyecto se imputan solos al servicio.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {clientes === null ? <p role="status" className="suave">Cargando…</p> : clientes.length === 0 ? <div className="vacio">Todavía no hay clientes. Crea el primero o trae los de visitas.</div> : clientes.map((c) => {
        const mios = servicios.filter((s) => s.cliente_id === c.id);
        return (
          <section key={c.id} className="tarjeta pila-s" data-testid="tarjeta-cliente">
            <div className="fila" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <div><h2 style={{ margin: 0 }}>{c.nombre}{!c.activo ? " (archivado)" : ""}</h2><div className="suave">{[c.codigo, c.notas].filter(Boolean).join(" · ") || "Sin código ni notas"}</div></div>
              {gestion ? <div className="fila-envuelta"><button className="btn btn-s" onClick={() => setDlg({ t: "cliente", c })}>Editar</button><button className="btn btn-s" onClick={() => setDlg({ t: "servicio", s: null, cliente: c.id })} data-testid="nuevo-servicio">Nuevo servicio</button></div> : null}
            </div>
            {mios.length === 0 ? <p className="suave">Sin servicios.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tabla"><thead><tr><th>Servicio</th><th>Sede</th><th>Horas al mes</th><th>Vigencia</th>{permisos.margen ? <th>Tarifa</th> : null}<th><span className="solo-lector">Acciones</span></th></tr></thead>
                  <tbody>{mios.map((s) => {
                    const t = tarifaActual.get(s.id);
                    return (
                      <tr key={s.id} data-testid="fila-servicio">
                        <td><strong>{s.nombre}</strong>{!s.activo ? <span className="insignia neutra"> archivado</span> : null}{s.proyecto_id ? <div className="ayuda">Proyecto: {proyectos.find((p) => p.id === s.proyecto_id)?.nombre ?? "—"}</div> : null}</td>
                        <td>{sedes.find((x) => x.id === s.sede_id)?.nombre ?? "—"}</td><td>{s.horas_mes === null ? "—" : horasTxt(s.horas_mes)}</td>
                        <td>{s.vigente_desde}{s.vigente_hasta ? ` a ${s.vigente_hasta}` : " en adelante"}</td>
                        {permisos.margen ? <td>{t ? `${dinero(t.importe, moneda)} ${t.tipo === "hora" ? "por hora" : "al mes"}` : <span className="ayuda">Sin tarifa</span>}</td> : null}
                        <td><div className="fila-envuelta">
                          {gestion ? <button className="btn btn-s" onClick={() => setDlg({ t: "servicio", s })}>Editar</button> : null}
                          {permisos.margen ? <button className="btn btn-s" onClick={() => setDlg({ t: "tarifa", s })} data-testid="poner-tarifa">Tarifa</button> : null}
                          {permisos.margen ? <button className="btn btn-s" onClick={() => setDlg({ t: "facturado", s })}>Facturado</button> : null}
                        </div></td>
                      </tr>
                    );
                  })}</tbody></table>
              </div>
            )}
          </section>
        );
      })}
      {permisos.margen && facturado.length > 0 ? (
        <section className="tarjeta pila-s"><h2 style={{ margin: 0 }}>Facturado cargado</h2>
          <table className="tabla"><thead><tr><th>Mes</th><th>Servicio</th><th>Importe</th><th>Referencia</th><th>Cargado</th></tr></thead>
            <tbody>{facturado.slice(0, 30).map((x) => <tr key={x.id}><td>{x.mes.slice(0, 7)}</td><td>{servicios.find((s) => s.id === x.servicio_id)?.nombre ?? "—"}</td><td>{x.retirada ? <span className="ayuda">Retirado</span> : dinero(x.importe, moneda)}</td><td>{x.referencia ?? "—"}</td><td>{new Date(x.creado_en).toLocaleDateString("es-ES")}</td></tr>)}</tbody></table>
          <p className="ayuda">Vale el último importe cargado de cada servicio y mes; los anteriores quedan como historial.</p>
        </section>
      ) : null}
      {dlg?.t === "cliente" ? <FormCliente c={dlg.c} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await cargar(); }} /> : null}
      {dlg?.t === "servicio" ? <FormServicio s={dlg.s} clienteId={dlg.cliente} clientes={clientes ?? []} proyectos={proyectos} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await cargar(); }} /> : null}
      {dlg?.t === "tarifa" ? <FormTarifa s={dlg.s} moneda={moneda} historial={tarifas.filter((t) => t.servicio_id === dlg.s.id)} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await cargar(); }} /> : null}
      {dlg?.t === "facturado" ? <FormFacturado s={dlg.s} moneda={moneda} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); setOk("Importe cargado."); await cargar(); }} /> : null}
    </MarcoHoras>
  );
}

function FormCliente({ c, onCerrar, onHecho }: { c: Cliente | null; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ nombre: c?.nombre ?? "", codigo: c?.codigo ?? "", notas: c?.notas ?? "", activo: c?.activo ?? true });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try { await horas.guardarCliente(cliente, { id: c?.id, nombre: f.nombre, codigo: f.codigo, notas: f.notas, activo: f.activo }); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={c ? "Editar cliente" : "Nuevo cliente"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="campo"><label htmlFor="hc-nombre">Nombre</label><input id="hc-nombre" required maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="campo"><label htmlFor="hc-codigo">Código interno</label><input id="hc-codigo" maxLength={40} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></div>
        <div className="campo"><label htmlFor="hc-notas">Notas</label><textarea id="hc-notas" rows={2} maxLength={500} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
        {c ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormServicio({ s, clienteId, clientes, proyectos, onCerrar, onHecho }: { s: Servicio | null; clienteId?: string; clientes: Cliente[]; proyectos: Proyecto[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes, sedeId } = useDatosConsola();
  const [f, setF] = useState({
    cliente_id: s?.cliente_id ?? clienteId ?? clientes[0]?.id ?? "", sede_id: s?.sede_id ?? sedeId ?? sedes[0]?.id ?? "", proyecto_id: s?.proyecto_id ?? "", nombre: s?.nombre ?? "",
    codigo: s?.codigo ?? "", horas_mes: s?.horas_mes?.toString() ?? "", vigente_desde: s?.vigente_desde ?? hoy().slice(0, 8) + "01", vigente_hasta: s?.vigente_hasta ?? "",
    umbral: s?.umbral_desviacion_pct?.toString() ?? "", notas: s?.notas ?? "", activo: s?.activo ?? true,
  });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      await horas.guardarServicio(cliente, {
        id: s?.id ?? null, cliente_id: f.cliente_id, sede_id: f.sede_id, proyecto_id: f.proyecto_id || null, nombre: f.nombre, codigo: f.codigo || null,
        horas_mes: f.horas_mes === "" ? null : Number(f.horas_mes), vigente_desde: f.vigente_desde, vigente_hasta: f.vigente_hasta || null,
        umbral_desviacion_pct: f.umbral === "" ? null : Number(f.umbral), notas: f.notas || null, activo: f.activo,
      });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={s ? "Editar servicio" : "Nuevo servicio"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="hs-cliente">Cliente</label><select id="hs-cliente" required value={f.cliente_id} onChange={(e) => setF({ ...f, cliente_id: e.target.value })}>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="hs-sede">Sede</label><select id="hs-sede" required value={f.sede_id} onChange={(e) => setF({ ...f, sede_id: e.target.value })}>{sedes.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></div>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="hs-nombre">Nombre del servicio</label><input id="hs-nombre" required maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="hs-codigo">Código</label><input id="hs-codigo" maxLength={40} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></div>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="hs-horas">Horas contratadas al mes</label><input id="hs-horas" type="number" min={0} max={20000} step="0.25" value={f.horas_mes} onChange={(e) => setF({ ...f, horas_mes: e.target.value })} /></div>
          <div className="campo"><label htmlFor="hs-umbral">Umbral de desviación propio (%)</label><input id="hs-umbral" type="number" min={0} max={100} step="0.5" placeholder="El de la empresa" value={f.umbral} onChange={(e) => setF({ ...f, umbral: e.target.value })} /></div>
        </div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="hs-desde">Vigente desde</label><input id="hs-desde" type="date" required value={f.vigente_desde} onChange={(e) => setF({ ...f, vigente_desde: e.target.value })} /></div>
          <div className="campo"><label htmlFor="hs-hasta">Vigente hasta</label><input id="hs-hasta" type="date" value={f.vigente_hasta} onChange={(e) => setF({ ...f, vigente_hasta: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="hs-proyecto">Proyecto de planificación</label>
          <select id="hs-proyecto" value={f.proyecto_id} onChange={(e) => setF({ ...f, proyecto_id: e.target.value })}><option value="">Ninguno (asignaré los turnos a mano)</option>{proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <span className="ayuda">Los turnos publicados con este proyecto se imputan a este servicio. Un proyecto solo puede apuntar a un servicio.</span></div>
        <div className="campo"><label htmlFor="hs-notas">Notas</label><textarea id="hs-notas" rows={2} maxLength={500} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
        {s ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormTarifa({ s, moneda, historial, onCerrar, onHecho }: { s: Servicio; moneda: string; historial: Tarifa[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ tipo: "hora", importe: "", desde: hoy().slice(0, 8) + "01", motivo: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try { await horas.guardarTarifa(cliente, { servicio: s.id, tipo: f.tipo, importe: Number(f.importe), desde: f.desde, motivo: f.motivo }); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Tarifa de ${s.nombre}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <p className="suave">Lo que cobras por este servicio. Una tarifa nueva no borra la anterior: vale desde su fecha.</p>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ht-tipo">Cómo cobras</label><select id="ht-tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="hora">Por hora trabajada</option><option value="fijo_mensual">Importe fijo al mes</option></select></div>
          <div className="campo"><label htmlFor="ht-importe">Importe ({moneda})</label><input id="ht-importe" type="number" min={0} step="0.01" required value={f.importe} onChange={(e) => setF({ ...f, importe: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="ht-desde">Vale desde</label><input id="ht-desde" type="date" required value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
        <div className="campo"><label htmlFor="ht-motivo">Motivo (opcional)</label><input id="ht-motivo" maxLength={200} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></div>
        {historial.length > 0 ? <div><div className="ayuda">Historial</div><ul className="suave" style={{ margin: 0, paddingLeft: 18 }}>{historial.map((t) => <li key={t.id}>{t.vigente_desde}: {dinero(t.importe, moneda)} {t.tipo === "hora" ? "por hora" : "al mes"}{t.motivo ? ` (${t.motivo})` : ""}</li>)}</ul></div> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar tarifa</button></div>
      </form>
    </Dialogo>
  );
}

function FormFacturado({ s, moneda, onCerrar, onHecho }: { s: Servicio; moneda: string; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ mes: hoy().slice(0, 7), importe: "", referencia: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent, retirar = false) {
    e.preventDefault(); setError("");
    try { await horas.guardarFacturado(cliente, { servicio: s.id, mes: `${f.mes}-01`, importe: retirar ? null : Number(f.importe), referencia: f.referencia }); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Facturado de ${s.nombre}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={(e) => void guardar(e)}>
        <p className="suave">Importe que has facturado a este cliente por el servicio en un mes. Sirve para comparar el coste de personal con las ventas; OpskrOn no lo verifica.</p>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="hf-mes">Mes</label><input id="hf-mes" type="month" required value={f.mes} onChange={(e) => setF({ ...f, mes: e.target.value })} /></div>
          <div className="campo"><label htmlFor="hf-importe">Importe facturado ({moneda})</label><input id="hf-importe" type="number" min={0} step="0.01" value={f.importe} onChange={(e) => setF({ ...f, importe: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="hf-ref">Referencia de la factura</label><input id="hf-ref" maxLength={60} value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="button" className="btn btn-peligro" onClick={(e) => void guardar(e as unknown as FormEvent, true)}>Retirar lo cargado</button><button className="btn btn-primario" disabled={f.importe === ""}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}
