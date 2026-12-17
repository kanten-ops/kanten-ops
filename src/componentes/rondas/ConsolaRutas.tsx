"use client";

// Rutas de ronda: secuencia de puntos con orden obligatorio u opcional y tiempos mínimo y máximo entre puntos.
import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import { ROTULO_METODO } from "@/rondas/textos";
import type { Punto, Ruta, RutaPunto } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

export default function ConsolaRutas() {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [rutas, setRutas] = useState<Ruta[] | null>(null);
  const [rp, setRp] = useState<RutaPunto[]>([]);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | { ruta: Ruta | null }>(null);

  const recargar = useCallback(async () => {
    if (!p.sedeId) return;
    try {
      const [r, pts] = await Promise.all([
        leer<Ruta>(cliente.from("ron_rutas").select("*").eq("sede_id", p.sedeId).order("nombre")),
        leer<Punto>(cliente.from("ron_puntos").select("*").eq("sede_id", p.sedeId).order("orden").order("codigo")),
      ]);
      const x = r.length ? await leer<RutaPunto>(cliente.from("ron_ruta_puntos").select("*").in("ruta_id", r.map((q) => q.id)).order("orden")) : [];
      setRutas(r); setPuntos(pts); setRp(x); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, p.sedeId]);
  useCargaDiferida(recargar);

  const nombrePunto = (id: string) => puntos.find((x) => x.id === id)?.nombre ?? "—";
  return (
    <MarcoRondas activa="/consola/rondas/rutas" titulo="Rutas de ronda" testid="consola-rutas" acciones={
      p.puedeEditar && p.sedeId ? <button className="btn btn-primario" onClick={() => setDlg({ ruta: null })} data-testid="nueva-ruta"><IcoMas width={16} height={16} /> Nueva ruta</button> : null}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!p.sedeId ? <div className="vacio">Elige una sede en la barra superior.</div> : rutas === null ? <p role="status" className="suave">Cargando…</p> : rutas.length === 0 ? <div className="vacio">Todavía no hay rutas. Crea los puntos de control y después la ruta.</div> : rutas.map((r) => {
        const pts = rp.filter((x) => x.ruta_id === r.id).sort((a, b) => a.orden - b.orden);
        return (
          <section key={r.id} className="tarjeta pila-s" data-testid="tarjeta-ruta">
            <div className="fila" style={{ justifyContent: "space-between" }}>
              <h2 style={{ margin: 0 }}>{r.nombre}{!r.activa ? " (desactivada)" : ""}</h2>
              {p.puedeEditar ? <button className="btn btn-s" onClick={() => setDlg({ ruta: r })}>Editar</button> : null}
            </div>
            <div className="suave">{r.orden_estricto ? "En el orden de la lista" : "En el orden que quiera quien la hace"} · {r.duracion_min} min · versión {r.version}{r.descripcion ? ` · ${r.descripcion}` : ""}</div>
            <ol style={{ margin: 0, paddingLeft: 20 }}>{pts.map((x) => <li key={x.punto_id}>{nombrePunto(x.punto_id)}{x.obligatorio ? "" : " (opcional)"}{x.min_s ? ` · mín. ${Math.round(x.min_s / 60 * 10) / 10} min` : ""}{x.max_s ? ` · máx. ${Math.round(x.max_s / 60 * 10) / 10} min` : ""}</li>)}</ol>
          </section>);
      })}
      {dlg ? <FormRuta ruta={dlg.ruta} sede={p.sedeId!} puntos={puntos.filter((x) => x.activo)} actuales={dlg.ruta ? rp.filter((x) => x.ruta_id === dlg.ruta!.id).sort((a, b) => a.orden - b.orden) : []}
        onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
    </MarcoRondas>
  );
}

interface Linea { punto: string; obligatorio: boolean; min: string; max: string }

function FormRuta({ ruta, sede, puntos, actuales, onCerrar, onHecho }: { ruta: Ruta | null; sede: string; puntos: Punto[]; actuales: RutaPunto[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ nombre: ruta?.nombre ?? "", descripcion: ruta?.descripcion ?? "", estricto: ruta?.orden_estricto ?? true, duracion: String(ruta?.duracion_min ?? 60), activa: ruta?.activa ?? true });
  const [lineas, setLineas] = useState<Linea[]>(actuales.map((x) => ({ punto: x.punto_id, obligatorio: x.obligatorio, min: x.min_s ? String(Math.round(x.min_s / 6) / 10) : "", max: x.max_s ? String(Math.round(x.max_s / 6) / 10) : "" })));
  const [error, setError] = useState("");
  const libres = puntos.filter((x) => !lineas.some((l) => l.punto === x.id));
  const mover = (i: number, d: -1 | 1) => setLineas((ls) => { const n = [...ls]; const j = i + d; if (j < 0 || j >= n.length) return ls; [n[i], n[j]] = [n[j]!, n[i]!]; return n; });
  const cambiar = (i: number, c: Partial<Linea>) => setLineas((ls) => ls.map((l, k) => (k === i ? { ...l, ...c } : l)));
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    if (lineas.length === 0) { setError("Añade al menos un punto."); return; }
    const aSeg = (m: string) => (m.trim() === "" ? null : Math.round(Number(m.replace(",", ".")) * 60));
    try {
      await llamar(cliente, "ron_guardar_ruta", { p_id: ruta?.id ?? uuidV4(), p_sede: sede, p_nombre: f.nombre, p_descripcion: f.descripcion || null, p_orden_estricto: f.estricto, p_duracion_min: Number(f.duracion) || 60,
        p_activa: f.activa, p_puntos: lineas.map((l) => ({ punto: l.punto, obligatorio: l.obligatorio, min_s: aSeg(l.min), max_s: aSeg(l.max) })) });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={ruta ? `Editar ${ruta.nombre}` : "Nueva ruta"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar} data-testid="form-ruta">
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="ru-nombre">Nombre</label><input id="ru-nombre" required maxLength={80} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="ru-dur">Duración de la ronda (min)</label><input id="ru-dur" type="number" min={5} max={1440} value={f.duracion} onChange={(e) => setF({ ...f, duracion: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="ru-desc">Descripción</label><input id="ru-desc" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></div>
        <label className="fila"><input type="checkbox" checked={f.estricto} onChange={(e) => setF({ ...f, estricto: e.target.checked })} data-testid="orden-estricto" /> Orden obligatorio (si no, se puede leer en cualquier orden)</label>
        {ruta ? <label className="fila"><input type="checkbox" checked={f.activa} onChange={(e) => setF({ ...f, activa: e.target.checked })} /> Activa</label> : null}
        <div>
          <strong>Puntos de la ruta</strong>
          {lineas.length === 0 ? <p className="suave">Añade puntos con la lista de abajo.</p> : (
            <table className="tabla" data-testid="lineas-ruta"><thead><tr><th>#</th><th>Punto</th><th>Obligatorio</th><th>Mín. (min)</th><th>Máx. (min)</th><th /></tr></thead>
              <tbody>{lineas.map((l, i) => {
                const pt = puntos.find((x) => x.id === l.punto);
                return (
                  <tr key={l.punto}>
                    <td>{i + 1}</td><td>{pt?.nombre ?? "—"} <span className="suave" style={{ fontSize: 12 }}>{pt ? ROTULO_METODO[pt.metodo] : ""}</span></td>
                    <td><input type="checkbox" aria-label="Obligatorio" checked={l.obligatorio} onChange={(e) => cambiar(i, { obligatorio: e.target.checked })} /></td>
                    <td><input aria-label="Tiempo mínimo desde el punto anterior en minutos" style={{ width: 70 }} inputMode="decimal" value={l.min} onChange={(e) => cambiar(i, { min: e.target.value })} /></td>
                    <td><input aria-label="Tiempo máximo desde el punto anterior en minutos" style={{ width: 70 }} inputMode="decimal" value={l.max} onChange={(e) => cambiar(i, { max: e.target.value })} /></td>
                    <td className="fila" style={{ gap: 4 }}>
                      <button type="button" className="btn btn-s" onClick={() => mover(i, -1)} aria-label="Subir" disabled={i === 0}>↑</button>
                      <button type="button" className="btn btn-s" onClick={() => mover(i, 1)} aria-label="Bajar" disabled={i === lineas.length - 1}>↓</button>
                      <button type="button" className="btn btn-s" onClick={() => setLineas(lineas.filter((_, k) => k !== i))}>Quitar</button></td>
                  </tr>);
              })}</tbody></table>
          )}
          <div className="fila" style={{ marginTop: 8 }}>
            <label htmlFor="ru-add" className="solo-lector">Añadir un punto</label>
            <select id="ru-add" value="" onChange={(e) => { if (e.target.value) setLineas([...lineas, { punto: e.target.value, obligatorio: true, min: "", max: "" }]); }} data-testid="anadir-punto">
              <option value="">Añadir un punto…</option>{libres.map((x) => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}
            </select>
            {libres.length > 0 ? <button type="button" className="btn btn-s" onClick={() => setLineas([...lineas, ...libres.map((x) => ({ punto: x.id, obligatorio: true, min: "", max: "" }))])}>Añadir todos</button> : null}
          </div>
          <p className="suave" style={{ margin: "6px 0 0" }}>El tiempo mínimo y máximo cuenta desde el punto anterior leído. Por debajo del mínimo la lectura se marca como demasiado rápida; por encima del máximo salta una alerta.</p>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-ruta">Guardar ruta</button></div>
      </form>
    </Dialogo>
  );
}
