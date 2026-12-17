"use client";

// Puntos de control de una sede: alta y edición, placa NFC, etiquetas imprimibles con QR y pantalla de QR dinámico.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import { svgQr } from "@/activos/qr";
import { descargar } from "@/activos/descarga";
import { generarPdf } from "@/activos/pdf";
import { obtenerPosicion } from "@/visitas/posicion";
import { docEtiquetasPuntos } from "@/rondas/informe";
import { AYUDA_METODO, ROTULO_METODO } from "@/rondas/textos";
import type { MetodoPunto, Punto, Tarea } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

interface PlacaFila { id: string; uid_fin: string; estado: string; sede_id: string | null; punto_id: string | null; punto: string | null }
interface Codigo { codigo: string; nombre: string; qr_fijo: string; version: number; metodo: string }

export default function ConsolaPuntos() {
  const { cliente, perfil } = useSesionLista();
  const p = usePermisosRondas();
  const [puntos, setPuntos] = useState<Punto[] | null>(null);
  const [placas, setPlacas] = useState<PlacaFila[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | { punto: Punto | null } | { etiqueta: Punto } | { placa: Punto }>(null);
  const [sel, setSel] = useState<Record<string, boolean>>({});

  const recargar = useCallback(async () => {
    if (!p.sedeId) return;
    try {
      const [pts, pl] = await Promise.all([
        leer<Punto>(cliente.from("ron_puntos").select("*").eq("sede_id", p.sedeId).order("orden").order("codigo")),
        perfil.modulos.includes("placas_nfc") ? llamar<PlacaFila[]>(cliente, "ron_placas", {}).catch(() => [] as PlacaFila[]) : Promise.resolve([] as PlacaFila[]),
      ]);
      setPuntos(pts); setPlacas(pl); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, p.sedeId, perfil.modulos]);
  useCargaDiferida(recargar);

  const zona = (id: string | null) => p.zonas.find((z) => z.id === id)?.nombre ?? "";
  const sede = p.sedes.find((s) => s.id === p.sedeId);
  const elegidos = useMemo(() => (puntos ?? []).filter((x) => sel[x.id]), [puntos, sel]);

  async function imprimir(lista: Punto[]) {
    try {
      const codigos = await Promise.all(lista.map((x) => llamar<Codigo>(cliente, "ron_codigo_punto", { p_punto: x.id })));
      const def = docEtiquetasPuntos(codigos.map((c, i) => ({ codigo: c.codigo, nombre: c.nombre, qr: c.qr_fijo, metodo: ROTULO_METODO[lista[i]!.metodo], sede: sede?.nombre })), perfil.tenant.nombre);
      descargar(await generarPdf(def), `etiquetas-puntos-${new Date().toISOString().slice(0, 10)}.pdf`, "application/pdf");
      setAviso(`Se generaron ${lista.length} etiquetas.`);
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <MarcoRondas activa="/consola/rondas/puntos" titulo="Puntos de control" testid="consola-puntos" acciones={<>
      {elegidos.length > 0 ? <button className="btn" onClick={() => void imprimir(elegidos)} data-testid="imprimir-etiquetas">Imprimir etiquetas ({elegidos.length})</button> : null}
      {p.puedeEditar && p.sedeId ? <button className="btn btn-primario" onClick={() => setDlg({ punto: null })} data-testid="nuevo-punto"><IcoMas width={16} height={16} /> Nuevo punto</button> : null}
    </>}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {!p.sedeId ? <div className="vacio">Elige una sede en la barra superior.</div> : puntos === null ? <p role="status" className="suave">Cargando…</p> : puntos.length === 0 ? <div className="vacio">Todavía no hay puntos de control en {sede?.nombre ?? "esta sede"}.</div> : (
        <table className="tabla" data-testid="tabla-puntos">
          <thead><tr><th /><th>Código</th><th>Punto</th><th>Zona</th><th>Cómo se lee</th><th>Posición</th><th>Estado</th><th /></tr></thead>
          <tbody>{puntos.map((x) => (
            <tr key={x.id} data-testid="fila-punto">
              <td><input type="checkbox" aria-label={`Elegir ${x.nombre}`} checked={sel[x.id] === true} onChange={(e) => setSel({ ...sel, [x.id]: e.target.checked })} /></td>
              <td><strong>{x.codigo}</strong></td>
              <td>{x.nombre}{x.critico ? <> <span className="insignia error">Crítico</span></> : null}</td>
              <td>{zona(x.zona_id)}</td>
              <td>{ROTULO_METODO[x.metodo]}{x.metodo === "nfc_sdm" ? (x.placa_id ? " · con placa" : " · sin placa") : ""}</td>
              <td>{x.latitud != null && x.longitud != null ? `${x.radio_m ?? "—"} m` : <span className="suave">Sin zona</span>}</td>
              <td>{x.activo ? <span className="insignia">Activo</span> : <span className="insignia neutra">Desactivado</span>}</td>
              <td className="fila" style={{ gap: 6, justifyContent: "flex-end" }}>
                {x.metodo === "nfc_sdm" && p.puedeEditar ? <button className="btn btn-s" onClick={() => setDlg({ placa: x })} data-testid="asignar-placa">Placa</button> : null}
                {x.metodo === "qr_fijo" || x.metodo === "nfc_sdm" ? <button className="btn btn-s" onClick={() => setDlg({ etiqueta: x })} data-testid="ver-etiqueta">Etiqueta</button> : null}
                {x.metodo === "qr_dinamico" ? <Link className="btn btn-s" href={`/consola/rondas/pantalla?id=${x.id}`} target="_blank" data-testid="abrir-pantalla">Pantalla de QR</Link> : null}
                {p.puedeEditar ? <button className="btn btn-s" onClick={() => setDlg({ punto: x })}>Editar</button> : null}
              </td>
            </tr>))}
          </tbody>
        </table>
      )}
      {dlg && "punto" in dlg ? <FormPunto punto={dlg.punto} sede={p.sedeId!} zonas={p.zonas.filter((z) => z.sede_id === p.sedeId)} siguienteOrden={((puntos ?? []).reduce((m, x) => Math.max(m, x.orden), 0)) + 10}
        onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
      {dlg && "etiqueta" in dlg ? <Etiqueta punto={dlg.etiqueta} sede={sede?.nombre} onCerrar={() => setDlg(null)} onImprimir={() => imprimir([dlg.etiqueta])} onRotada={async () => { await recargar(); setAviso("La etiqueta anterior ya no vale. Imprime la nueva."); }} puedeRotar={p.puedeEditar} /> : null}
      {dlg && "placa" in dlg ? <Placa punto={dlg.placa} placas={placas} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
    </MarcoRondas>
  );
}

function FormPunto({ punto, sede, zonas, siguienteOrden, onCerrar, onHecho }: { punto: Punto | null; sede: string; zonas: { id: string; nombre: string }[]; siguienteOrden: number; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({
    nombre: punto?.nombre ?? "", zona: punto?.zona_id ?? "", metodo: (punto?.metodo ?? "qr_fijo") as MetodoPunto, orden: String(punto?.orden ?? siguienteOrden),
    lat: punto?.latitud != null ? String(punto.latitud) : "", lon: punto?.longitud != null ? String(punto.longitud) : "", radio: punto?.radio_m != null ? String(punto.radio_m) : "40",
    instrucciones: punto?.instrucciones ?? "", tareas: (punto?.tareas ?? []).map((t) => `${t.obligatoria ? "! " : ""}${t.texto}`).join("\n"),
    foto: punto?.foto_requerida ?? false, firma: punto?.firma_requerida ?? false, nota: punto?.nota_requerida ?? false, grado: punto?.grado_minimo != null ? String(punto.grado_minimo) : "",
    critico: punto?.critico ?? false, activo: punto?.activo ?? true,
  });
  const [error, setError] = useState("");
  const [pos, setPos] = useState("");
  async function usarPosicion() {
    setPos("Buscando tu posición…");
    const r = await obtenerPosicion(10_000, 60_000);
    if (!r) { setPos("No se pudo obtener la posición. Escribe las coordenadas a mano."); return; }
    setF((x) => ({ ...x, lat: r.latitud.toFixed(6), lon: r.longitud.toFixed(6) })); setPos(`Posición tomada (precisión ${Math.round(r.precisionM)} m). No se guarda nada más.`);
  }
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    const tareas: Tarea[] = f.tareas.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => {
      const obligatoria = l.startsWith("!");
      return { id: `t${i + 1}`, texto: (obligatoria ? l.slice(1) : l).trim(), obligatoria };
    });
    const conPos = f.lat.trim() !== "" && f.lon.trim() !== "";
    try {
      await llamar(cliente, "ron_guardar_punto", { p_id: punto?.id ?? uuidV4(), p_sede: sede, p_nombre: f.nombre, p_zona: f.zona || null, p_metodo: f.metodo, p_orden: Number(f.orden) || 0,
        p_lat: conPos ? Number(f.lat.replace(",", ".")) : null, p_lon: conPos ? Number(f.lon.replace(",", ".")) : null, p_radio_m: conPos ? Number(f.radio) || 40 : null,
        p_instrucciones: f.instrucciones || null, p_tareas: tareas, p_foto_requerida: f.foto, p_firma_requerida: f.firma, p_nota_requerida: f.nota,
        p_grado_minimo: f.grado === "" ? null : Number(f.grado), p_critico: f.critico, p_activo: f.activo });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={punto ? `Editar ${punto.codigo}` : "Nuevo punto de control"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar} data-testid="form-punto">
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pt-nombre">Nombre</label><input id="pt-nombre" required maxLength={80} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pt-zona">Zona</label><select id="pt-zona" value={f.zona} onChange={(e) => setF({ ...f, zona: e.target.value })}><option value="">Sin zona</option>{zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="pt-metodo">Cómo se lee</label><select id="pt-metodo" value={f.metodo} onChange={(e) => setF({ ...f, metodo: e.target.value as MetodoPunto })}>{(Object.keys(ROTULO_METODO) as MetodoPunto[]).map((m) => <option key={m} value={m}>{ROTULO_METODO[m]}</option>)}</select><span className="suave" style={{ fontSize: 12 }}>{AYUDA_METODO[f.metodo]}</span></div>
          <div className="campo"><label htmlFor="pt-orden">Orden en la sede</label><input id="pt-orden" type="number" value={f.orden} onChange={(e) => setF({ ...f, orden: e.target.value })} /></div>
        </div>
        <fieldset className="pila-s" style={{ border: "1.5px solid var(--linea)", borderRadius: 12, padding: 12 }}>
          <legend className="etiqueta">Zona del punto (opcional)</legend>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="pt-lat">Latitud</label><input id="pt-lat" inputMode="decimal" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></div>
            <div className="campo"><label htmlFor="pt-lon">Longitud</label><input id="pt-lon" inputMode="decimal" value={f.lon} onChange={(e) => setF({ ...f, lon: e.target.value })} /></div>
            <div className="campo"><label htmlFor="pt-radio">Radio (m)</label><input id="pt-radio" type="number" min={5} max={5000} value={f.radio} onChange={(e) => setF({ ...f, radio: e.target.value })} /></div>
          </div>
          <div className="fila"><button type="button" className="btn btn-s" onClick={() => void usarPosicion()}>Usar mi posición actual</button><span className="suave" style={{ fontSize: 12 }}>{pos}</span></div>
        </fieldset>
        <div className="campo"><label htmlFor="pt-ins">Instrucciones para quien hace la ronda</label><textarea id="pt-ins" rows={2} value={f.instrucciones} onChange={(e) => setF({ ...f, instrucciones: e.target.value })} /></div>
        <div className="campo"><label htmlFor="pt-tareas">Comprobaciones (una por línea; empieza por ! las obligatorias)</label><textarea id="pt-tareas" rows={3} value={f.tareas} onChange={(e) => setF({ ...f, tareas: e.target.value })} placeholder={"! Puerta cerrada\nLuces apagadas"} /></div>
        <div className="fila-envuelta">
          <label className="fila"><input type="checkbox" checked={f.foto} onChange={(e) => setF({ ...f, foto: e.target.checked })} /> Foto obligatoria</label>
          <label className="fila"><input type="checkbox" checked={f.firma} onChange={(e) => setF({ ...f, firma: e.target.checked })} /> Firma obligatoria</label>
          <label className="fila"><input type="checkbox" checked={f.nota} onChange={(e) => setF({ ...f, nota: e.target.checked })} /> Nota obligatoria</label>
          <label className="fila"><input type="checkbox" checked={f.critico} onChange={(e) => setF({ ...f, critico: e.target.checked })} /> Punto crítico</label>
          {punto ? <label className="fila"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label> : null}
        </div>
        <div className="campo" style={{ maxWidth: 260 }}><label htmlFor="pt-grado">Garantía mínima de este punto (vacío = la de la empresa)</label><input id="pt-grado" type="number" min={0} max={5} value={f.grado} onChange={(e) => setF({ ...f, grado: e.target.value })} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-punto">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function Etiqueta({ punto, sede, puedeRotar, onCerrar, onImprimir, onRotada }: { punto: Punto; sede?: string; puedeRotar: boolean; onCerrar: () => void; onImprimir: () => Promise<void>; onRotada: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [c, setC] = useState<Codigo | null>(null);
  const [error, setError] = useState("");
  useCargaDiferida(useCallback(async () => { try { setC(await llamar<Codigo>(cliente, "ron_codigo_punto", { p_punto: punto.id })); } catch (e) { setError((e as Error).message); } }, [cliente, punto.id]));
  async function rotar() {
    if (!window.confirm("La etiqueta impresa dejará de valer y habrá que imprimir y pegar la nueva. ¿Continuar?")) return;
    try { const r = await llamar<Codigo>(cliente, "ron_rotar_qr", { p_punto: punto.id }); setC({ ...(c as Codigo), ...r }); await onRotada(); } catch (e) { setError((e as Error).message); }
  }
  return (
    <Dialogo titulo={`Etiqueta de ${punto.codigo}`} onCerrar={onCerrar}>
      <div className="pila" data-testid="etiqueta-punto">
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {c ? (
          <div style={{ textAlign: "center" }}>
            <div role="img" aria-label={`QR de ${c.codigo}`} dangerouslySetInnerHTML={{ __html: svgQr(c.qr_fijo, 200) }} />
            <div style={{ fontSize: 22, fontWeight: 800 }} data-testid="codigo-etiqueta">{c.codigo}</div>
            <div>{c.nombre}</div><div className="suave" style={{ fontSize: 12 }}>{sede} · versión {c.version}</div>
            <code style={{ fontSize: 10, wordBreak: "break-all" }} data-testid="texto-qr">{c.qr_fijo}</code>
          </div>
        ) : <p role="status" className="suave">Cargando…</p>}
        {punto.metodo === "nfc_sdm" ? <p className="suave" style={{ margin: 0 }}>Este punto se lee con la placa NFC. La etiqueta sirve solo para identificarlo a simple vista.</p> : <p className="suave" style={{ margin: 0 }}>La etiqueta impresa se puede fotografiar: su garantía es 2 de 5. Si el punto lo pide, usa QR dinámico o placa NFC.</p>}
        <div className="modal-pie">
          {puedeRotar && punto.metodo === "qr_fijo" ? <button className="btn" onClick={() => void rotar()} data-testid="rotar-qr">Sustituir etiqueta</button> : null}
          <button className="btn" onClick={() => void onImprimir()} data-testid="descargar-etiqueta">Descargar PDF</button><button className="btn btn-primario" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </Dialogo>
  );
}

function Placa({ punto, placas, onCerrar, onHecho }: { punto: Punto; placas: PlacaFila[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [sel, setSel] = useState(punto.placa_id ?? "");
  const [error, setError] = useState("");
  const libres = placas.filter((x) => x.estado === "activa" && (!x.punto_id || x.punto_id === punto.id) && (!x.sede_id || x.sede_id === punto.sede_id));
  async function guardar() {
    try { await llamar(cliente, "ron_asignar_placa", { p_punto: punto.id, p_placa: sel || null }); await onHecho(); } catch (e) { setError((e as Error).message); }
  }
  return (
    <Dialogo titulo={`Placa NFC de ${punto.codigo}`} onCerrar={onCerrar}>
      <div className="pila">
        <p className="suave" style={{ margin: 0 }}>Cada placa sirve a un solo punto. Las placas activas se dan de alta en Métodos de fichaje.</p>
        {placas.length === 0 ? <Aviso tipo="info">No hay placas activas. Actívalas primero en Métodos de fichaje (módulo de placas NFC).</Aviso> : null}
        <div className="campo"><label htmlFor="pl-sel">Placa</label><select id="pl-sel" value={sel} onChange={(e) => setSel(e.target.value)} data-testid="sel-placa"><option value="">Sin placa</option>{libres.map((x) => <option key={x.id} value={x.id}>Placa …{x.uid_fin}</option>)}</select></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" onClick={() => void guardar()} data-testid="guardar-placa">Guardar</button></div>
      </div>
    </Dialogo>
  );
}
