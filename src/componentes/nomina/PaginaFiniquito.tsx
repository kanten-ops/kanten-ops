"use client";

// Finiquito parcial: el tramo de la última nómina que ningún periodo cerrado ha recogido, los saldos de
// vacaciones y de bolsa de horas, y los conceptos a favor y a cargo de la persona, con los que añada la
// administración. Al cerrarlo se congela con su huella y su sello. OpskrOn no calcula importes ni impuestos:
// los conceptos sin importe los valora la gestoría.
import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { IcoDescarga, IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { finiquitos, nomina } from "@/nomina/api-nomina";
import { descargar, generarArchivo, sha256Hex } from "@/nomina/exportar";
import { definicionFiniquito, informeDeFiniquito, textoCantidad } from "@/nomina/finiquito";
import { generarPdf } from "@/nomina/pdf-base";
import { fechaCorta, horasMin } from "@/nomina/textos";
import type { CalculoFiniquito, ConceptoFiniquito, FilaFiniquito, PerfilExport } from "@/nomina/tipos";

interface Manual { sentido: "a_favor" | "a_cargo"; codigo: string; descripcion: string; cantidad: string; unidad: ConceptoFiniquito["unidad"]; importe: string }
const MANUAL_VACIO: Manual = { sentido: "a_favor", codigo: "", descripcion: "", cantidad: "1", unidad: "eur", importe: "" };
const eur = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });

export default function PaginaFiniquito() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<FilaFiniquito[] | null>(null);
  const [perfiles, setPerfiles] = useState<PerfilExport[]>([]);
  const [nuevo, setNuevo] = useState(false);
  const [anulando, setAnulando] = useState<FilaFiniquito | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [perfilId, setPerfilId] = useState("");

  const cargar = useCallback(async () => {
    try {
      const [l, p] = await Promise.all([finiquitos.lista(cliente), nomina.perfiles(cliente)]);
      setLista(l); setPerfiles(p.filter((x) => x.activo)); setPerfilId((a) => a || (p.find((x) => x.activo && x.verificado)?.id ?? p.find((x) => x.activo)?.id ?? "")); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  if (!perfil.modulos.includes("cierre_nomina")) return <ModuloNoContratado nombre="El cierre de nómina" rol={perfil.rol} />;
  if (!(perfil.rol === "admin_tenant" && perfil.mfa)) return <Aviso tipo="info">Los finiquitos son del administrador con segundo factor.</Aviso>;

  async function accion(id: string, que: () => Promise<string>) {
    setOcupado(id);
    try { setOk(await que()); setError(""); await cargar(); } catch (e) { setError((e as Error).message); setOk(""); }
    setOcupado(null);
  }

  return (
    <>
      <div className="cabecera-pagina"><h1>Finiquitos parciales</h1><div className="espacio" />
        <Link className="btn" href="/consola/nomina">Volver a Nómina</Link>
        <button className="btn btn-primario" onClick={() => setNuevo(true)}><IcoMas width={16} height={16} /> Nuevo finiquito</button></div>
      <p className="suave">Cuando alguien causa baja a mitad de periodo, aquí se calcula su último tramo: las variables desde el cierre anterior hasta la baja, las vacaciones no disfrutadas, el saldo de la bolsa de horas y los conceptos que añadas. Se envía a la gestoría con el mismo perfil que la nómina.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {perfiles.length > 0 ? <div className="campo" style={{ maxWidth: 360 }}><label htmlFor="fq-p">Perfil de exportación</label><select id="fq-p" value={perfilId} onChange={(e) => setPerfilId(e.target.value)}>{perfiles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">Todavía no hay finiquitos.</div> : (
        <div style={{ overflowX: "auto" }}>
          <table className="tabla" data-testid="tabla-finiquitos"><thead><tr><th>Persona</th><th>Baja</th><th>Tramo</th><th>Importes</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>{lista.map((f) => (
              <tr key={f.id}>
                <td><strong>{f.nombre ?? `Ficha ${f.worker_ref.slice(0, 6)}`}</strong><div className="ayuda">{f.motivo}</div></td>
                <td>{fechaCorta(f.fecha_baja)}</td><td>{fechaCorta(f.desde)} a {fechaCorta(f.hasta)}</td>
                <td>A favor {eur(f.total_a_favor_eur)}<div className="ayuda">A cargo {eur(f.total_a_cargo_eur)}</div></td>
                <td>{f.anulado ? <span className="insignia neutra">Anulado</span> : <span className="insignia">Cerrado</span>}<div className="ayuda">Apunte n.º {f.auditoria_seq}</div></td>
                <td><div className="fila-envuelta">
                  <button className="btn btn-s" disabled={ocupado === f.id} onClick={() => void accion(f.id, async () => {
                    const c = await finiquitos.obtener(cliente, f.id);
                    const bytes = await generarPdf(definicionFiniquito(c));
                    descargar({ nombre: `finiquito_${f.fecha_baja}_${f.worker_ref.slice(0, 8)}.pdf`, bytes, mime: "application/pdf", filas: 0 });
                    return `PDF del finiquito descargado (huella del PDF ${(await sha256Hex(bytes)).slice(0, 12)}…).`;
                  })}><IcoDescarga width={14} height={14} /> PDF</button>
                  {(["xlsx", "csv"] as const).map((ext) => (
                    <button key={ext} className="btn btn-s" disabled={ocupado === f.id || !perfilId} onClick={() => void accion(f.id, async () => {
                      const p = perfiles.find((x) => x.id === perfilId);
                      if (!p) throw new Error("Elige un perfil de exportación");
                      const c = await finiquitos.obtener(cliente, f.id);
                      const a = await generarArchivo(p, informeDeFiniquito(c), ext);
                      descargar(a);
                      return `${a.nombre} descargado (${a.filas} fila${a.filas === 1 ? "" : "s"}). Envíalo a la gestoría desde tu correo.`;
                    })}>{ext === "xlsx" ? "Excel" : "CSV"}</button>
                  ))}
                  <button className="btn btn-s" disabled={ocupado === f.id} onClick={() => void accion(f.id, async () => {
                    const v = await finiquitos.verificar(cliente, f.id);
                    if (!v.ok) throw new Error("La verificación falló: la huella, el sello o la cadena no coinciden.");
                    return "Verificado: la huella del finiquito, su sello y la cadena de auditoría coinciden.";
                  })}>Verificar</button>
                  {!f.anulado ? <button className="btn btn-s btn-peligro" onClick={() => setAnulando(f)}>Anular</button> : null}
                </div></td>
              </tr>
            ))}</tbody></table>
        </div>
      )}
      {nuevo ? <DialogoNuevo onCerrar={() => setNuevo(false)} onHecho={async (m) => { setNuevo(false); setOk(m); await cargar(); }} /> : null}
      {anulando ? <DialogoAnular f={anulando} onCerrar={() => setAnulando(null)} onHecho={async () => { setAnulando(null); setOk("Finiquito anulado; la bolsa de horas vuelve a su saldo."); await cargar(); }} /> : null}
    </>
  );
}

function DialogoAnular({ f, onCerrar, onHecho }: { f: FilaFiniquito; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function anular(e: FormEvent) {
    e.preventDefault();
    try { await finiquitos.anular(cliente, f.id, motivo.trim()); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Anular finiquito" onCerrar={onCerrar}>
      <form className="pila" onSubmit={anular}>
        <p>Finiquito de {f.nombre ?? "la persona"} con baja el {fechaCorta(f.fecha_baja)}. Queda anulado pero consta; podrás cerrar otro.</p>
        <div className="campo"><label htmlFor="fa-m">Motivo (mínimo 5 caracteres)</label><input id="fa-m" required minLength={5} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-peligro">Anular</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoNuevo({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [worker, setWorker] = useState("");
  const [baja, setBaja] = useState("");
  const [desde, setDesde] = useState("");
  const [calc, setCalc] = useState<CalculoFiniquito | null>(null);
  const [manuales, setManuales] = useState<Manual[]>([]);
  const [motivo, setMotivo] = useState("");
  const [liquidar, setLiquidar] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function calcular(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try { setCalc(await finiquitos.calcular(cliente, worker, baja, desde || null)); setError(""); } catch (x) { setError((x as Error).message); setCalc(null); }
    setOcupado(false);
  }
  async function cerrar() {
    setOcupado(true);
    try {
      const r = await finiquitos.cerrar(cliente, {
        worker, baja, desde: desde || null, motivo: motivo.trim(), liquidarBolsa: liquidar,
        manuales: manuales.map((m) => ({ sentido: m.sentido, codigo: m.codigo, descripcion: m.descripcion, cantidad: Number(m.cantidad), unidad: m.unidad, importe_eur: m.importe === "" ? null : Number(m.importe) })),
      });
      await onHecho(`Finiquito cerrado y sellado (apunte n.º ${r.auditoria_seq}). Neto con importe: ${eur(r.totales.neto_eur)}.`);
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  const actualiza = (i: number, c: Partial<Manual>) => setManuales(manuales.map((m, k) => (k === i ? { ...m, ...c } : m)));

  return (
    <Dialogo titulo="Nuevo finiquito parcial" ancho onCerrar={onCerrar}>
      <div className="pila" data-testid="dialogo-finiquito">
        <form className="cuadricula-2" onSubmit={calcular}>
          <div className="campo"><label htmlFor="fn-p">Persona</label><select id="fn-p" required value={worker} onChange={(e) => { setWorker(e.target.value); setCalc(null); }}><option value="">— elegir —</option>{trabajadores.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</option>)}</select></div>
          <div className="campo"><label htmlFor="fn-b">Fecha de baja</label><input id="fn-b" type="date" required value={baja} onChange={(e) => { setBaja(e.target.value); setCalc(null); }} /></div>
          <div className="campo"><label htmlFor="fn-d">Tramo desde (opcional)</label><input id="fn-d" type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setCalc(null); }} /><span className="ayuda">Vacío: desde el día siguiente al último periodo cerrado, o el día 1 del mes de la baja.</span></div>
          <div className="fila" style={{ alignItems: "flex-end" }}><button className="btn btn-primario" disabled={ocupado || !worker || !baja}>Calcular</button></div>
        </form>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {calc ? (
          <>
            {calc.avisos.map((a) => <Aviso key={a.tipo} tipo="aviso">{a.texto}</Aviso>)}
            <p style={{ margin: 0 }}><strong>{calc.trabajador.nombre ?? "La persona"}</strong> · tramo {fechaCorta(calc.desde)} a {fechaCorta(calc.hasta)} · trabajadas {horasMin(calc.variables.minutos.trabajados)} (extra {horasMin(calc.variables.minutos.extra)}, nocturnas {horasMin(calc.variables.minutos.nocturnos)}, festivas {horasMin(calc.variables.minutos.festivos)}) · {calc.variables.dias_trabajados} días trabajados</p>
            <p className="ayuda" style={{ margin: 0 }}>Saldos: vacaciones {calc.saldos.vacaciones} días · bolsa de horas {horasMin(calc.saldos.bolsa_min)}.</p>
            <table className="tabla" data-testid="tabla-conceptos"><thead><tr><th>Concepto</th><th>Sentido</th><th>Cantidad</th><th>Importe</th><th /></tr></thead>
              <tbody>
                {calc.conceptos.map((c) => <tr key={c.codigo}><td>{c.descripcion}</td><td>{c.sentido === "a_favor" ? "A favor" : "A cargo"}</td><td>{textoCantidad(c)}</td><td className="ayuda">Lo valora la gestoría</td><td /></tr>)}
                {manuales.map((m, i) => (
                  <tr key={i}>
                    <td><input aria-label="Descripción" required maxLength={160} placeholder="Descripción" value={m.descripcion} onChange={(e) => actualiza(i, { descripcion: e.target.value })} />
                      <input aria-label="Código" required pattern="[a-z0-9_]{1,40}" title="Minúsculas, números y guion bajo" placeholder="codigo_concepto" value={m.codigo} onChange={(e) => actualiza(i, { codigo: e.target.value })} /></td>
                    <td><select aria-label="Sentido" value={m.sentido} onChange={(e) => actualiza(i, { sentido: e.target.value as Manual["sentido"] })}><option value="a_favor">A favor</option><option value="a_cargo">A cargo</option></select></td>
                    <td><input aria-label="Cantidad" type="number" min="0.01" step="0.01" required value={m.cantidad} onChange={(e) => actualiza(i, { cantidad: e.target.value })} />
                      <select aria-label="Unidad" value={m.unidad} onChange={(e) => actualiza(i, { unidad: e.target.value as Manual["unidad"] })}><option value="eur">€</option><option value="horas">horas</option><option value="dias">días</option><option value="unidades">unidades</option></select></td>
                    <td><input aria-label="Importe en euros" type="number" min="0" step="0.01" placeholder="€ (opcional)" value={m.importe} onChange={(e) => actualiza(i, { importe: e.target.value })} /></td>
                    <td><button type="button" className="btn btn-s" aria-label="Quitar concepto" onClick={() => setManuales(manuales.filter((_, k) => k !== i))}>Quitar</button></td>
                  </tr>
                ))}
              </tbody></table>
            <div><button type="button" className="btn btn-s" onClick={() => setManuales([...manuales, { ...MANUAL_VACIO }])}>Añadir un concepto</button></div>
            <div className="campo"><label htmlFor="fn-m">Motivo de la baja</label><input id="fn-m" required minLength={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: fin de contrato, baja voluntaria" /></div>
            {calc.saldos.bolsa_min !== 0 ? <label className="fila"><input type="checkbox" checked={liquidar} onChange={(e) => setLiquidar(e.target.checked)} /> Dejar a cero la bolsa de horas ({horasMin(calc.saldos.bolsa_min)}) al cerrar</label> : null}
            <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || motivo.trim().length < 3 || manuales.some((m) => !m.codigo || !m.descripcion)} onClick={() => void cerrar()}>Cerrar el finiquito</button></div>
          </>
        ) : <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>}
      </div>
    </Dialogo>
  );
}
