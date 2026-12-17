"use client";

// Formularios de la hoja de almacén en digital: alta o entrada, salida o préstamo, devolución, parte de
// avería o pérdida y acuse o resolución del parte. Cada uno recoge lo que pide la hoja en papel, con firma
// táctil de quien entrega y de quien recibe. Se usan en la app del trabajador (a través de la bandeja sin
// red) y en la consola (llamada directa): el formulario no sabe cuál; recibe un «ejecutar».
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { comprimirFoto } from "@/activos/imagen";
import { uuidV4 } from "@/cola/identificadores";
import {
  ESTADOS_ACTIVO, NO_PRESTABLE, ROTULO_DEVOLUCION, ROTULO_ESTADO, ROTULO_INCIDENCIA, TIPOS_INCIDENCIA,
  type ActivoFila, type Categoria, type EstadoDevolucion, type FirmaEnvio, type PrestamoFila, type TipoIncidencia, type Ubicacion,
} from "@/activos/tipos";
import FirmaTactil, { type ManejadorFirma } from "./FirmaTactil";

export type Ejecutar = (fn: string, args: Record<string, unknown>, etiqueta: string, ambito: string) => Promise<void>;
export interface TrabajadorOpcion { worker_ref: string; nombre: string | null }

const ESTADOS_LLEGADA = ["bueno", "regular", "averia"] as const;
const hoy = () => new Date().toISOString().slice(0, 10);
const sumarDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export function useEnvio(ejecutar: () => Promise<void>, alTerminar: () => void) {
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try { await ejecutar(); alTerminar(); } catch (x) { setError((x as Error).message); setEnviando(false); }
  }
  return { error, enviando, enviar };
}

/** Dos firmas (entrega y recibe) con el nombre de cada firmante. */
export function Firmas({ rotuloEntrega, rotuloRecibe, refEntrega, refRecibe, nombres, obligatorias = true }: {
  rotuloEntrega: string; rotuloRecibe: string; obligatorias?: boolean;
  refEntrega: React.RefObject<ManejadorFirma | null>; refRecibe: React.RefObject<ManejadorFirma | null>;
  nombres: { entrega: [string, (v: string) => void]; recibe: [string, (v: string) => void] };
}) {
  return (
    <fieldset className="pila" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="etiqueta">Firmas{obligatorias ? "" : " (opcionales)"}</legend>
      <div className="campo"><label htmlFor="n-entrega">Nombre de {rotuloEntrega.toLowerCase()}</label><input id="n-entrega" value={nombres.entrega[0]} onChange={(e) => nombres.entrega[1](e.target.value)} maxLength={120} /></div>
      <FirmaTactil ref={refEntrega} etiqueta={`Firma de ${rotuloEntrega.toLowerCase()}`} />
      <div className="campo"><label htmlFor="n-recibe">Nombre de {rotuloRecibe.toLowerCase()}</label><input id="n-recibe" value={nombres.recibe[0]} onChange={(e) => nombres.recibe[1](e.target.value)} maxLength={120} /></div>
      <FirmaTactil ref={refRecibe} etiqueta={`Firma de ${rotuloRecibe.toLowerCase()}`} />
    </fieldset>
  );
}
export function useFirmas(nombreInicial = "") {
  const entrega = useRef<ManejadorFirma>(null);
  const recibe = useRef<ManejadorFirma>(null);
  const [nE, setNE] = useState("");
  const [nR, setNR] = useState(nombreInicial);
  const sacar = (obligatorias: boolean): { fe: FirmaEnvio | null; fr: FirmaEnvio | null } => {
    const a = entrega.current?.exportar();
    const b = recibe.current?.exportar();
    if (obligatorias && (!a || !b)) throw new Error("Faltan las firmas de quien entrega y de quien recibe.");
    return { fe: a ? { png: a.png, nombre: nE.trim() } : null, fr: b ? { png: b.png, nombre: nR.trim() } : null };
  };
  return { refs: { entrega, recibe }, nombres: { entrega: [nE, setNE] as [string, (v: string) => void], recibe: [nR, setNR] as [string, (v: string) => void] }, sacar };
}
export const Pie = ({ error, enviando, onCerrar, texto }: { error: string; enviando: boolean; onCerrar: () => void; texto: string }) => (
  <>
    {error ? <Aviso tipo="error">{error}</Aviso> : null}
    <div className="modal-pie">
      <button type="button" className="btn" onClick={onCerrar} disabled={enviando}>Cancelar</button>
      <button type="submit" className="btn btn-primario" disabled={enviando}>{enviando ? "Guardando…" : texto}</button>
    </div>
  </>
);
export const Campo = ({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) => <div className="campo"><label htmlFor={id}>{titulo}</label>{children}</div>;

// ---- Alta (hoja 2: entrada de herramienta o equipo) -------------------------------------------------

export function FormAlta({ sedeId, categorias, ubicaciones, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho, crear }: {
  sedeId: string; categorias: Categoria[]; ubicaciones: Ubicacion[]; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
  /** Solo quien gestiona (y con red) puede crear categorías y ubicaciones nuevas desde el alta. */
  crear?: { categoria: (nombre: string) => Promise<string>; ubicacion: (nombre: string) => Promise<string> };
}) {
  const [catNueva, setCatNueva] = useState("");
  const [ubiNueva, setUbiNueva] = useState("");
  const f = useFirmas(miNombre);
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [serie, setSerie] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [estado, setEstado] = useState<(typeof ESTADOS_LLEGADA)[number]>("bueno");
  const [minima, setMinima] = useState("");
  const [entrega, setEntrega] = useState("");
  const [autoriza, setAutoriza] = useState("");
  const [obs, setObs] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    const { fe, fr } = f.sacar(exigirFirmas);
    const id = uuidV4();
    const cat = catNueva.trim() && crear ? await crear.categoria(catNueva.trim()) : categoria;
    const ubi = ubiNueva.trim() && crear ? await crear.ubicacion(ubiNueva.trim()) : ubicacion;
    await ejecutar("act_crear_activo", {
      p_id: id, p_sede: sedeId, p_nombre: nombre, p_categoria: cat || null, p_ubicacion: ubi || null, p_marca: marca || null, p_modelo: modelo || null,
      p_serie: serie || null, p_cantidad: Number(cantidad), p_estado: estado, p_unidad: "ud", p_minima: minima ? Number(minima) : null, p_observaciones: obs || null,
      p_entrega: entrega || null, p_autoriza: autoriza || null, p_firma_entrega: fe, p_firma_recibe: fr, p_fecha: new Date().toISOString(),
    }, `Alta de «${nombre}»`, id);
  }, onHecho);
  return (
    <Dialogo titulo="Alta de un elemento" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <Campo id="al-nombre" titulo="Nombre del elemento o equipo"><input id="al-nombre" required maxLength={160} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <div className="cuadricula-2">
          <Campo id="al-cat" titulo="Categoría"><select id="al-cat" value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Sin categoría</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
            {crear ? <input aria-label="Categoría nueva" placeholder="o escribe una categoría nueva" maxLength={60} value={catNueva} onChange={(e) => setCatNueva(e.target.value)} /> : null}</Campo>
          <Campo id="al-ubi" titulo="Ubicación en almacén"><select id="al-ubi" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)}><option value="">Sin ubicación</option>{ubicaciones.filter((u) => u.sede_id === sedeId).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
            {crear ? <input aria-label="Ubicación nueva" placeholder="o escribe una ubicación nueva" maxLength={80} value={ubiNueva} onChange={(e) => setUbiNueva(e.target.value)} /> : null}</Campo>
          <Campo id="al-marca" titulo="Marca"><input id="al-marca" maxLength={80} value={marca} onChange={(e) => setMarca(e.target.value)} /></Campo>
          <Campo id="al-modelo" titulo="Modelo / ref."><input id="al-modelo" maxLength={80} value={modelo} onChange={(e) => setModelo(e.target.value)} /></Campo>
          <Campo id="al-cant" titulo="Cantidad"><input id="al-cant" type="number" min={0} step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></Campo>
          <Campo id="al-serie" titulo="Nº de serie / ID (si tiene)"><input id="al-serie" maxLength={80} value={serie} onChange={(e) => setSerie(e.target.value)} /></Campo>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Estado al llegar</legend>
          <div className="fila-envuelta">{ESTADOS_LLEGADA.map((e) => <label key={e} className="fila"><input type="radio" name="al-estado" checked={estado === e} onChange={() => setEstado(e)} /> {e === "averia" ? "Malo / Avería" : ROTULO_ESTADO[e]}</label>)}</div>
        </fieldset>
        <div className="cuadricula-2">
          <Campo id="al-ent" titulo="Quién lo entrega"><input id="al-ent" maxLength={120} value={entrega} onChange={(e) => setEntrega(e.target.value)} /></Campo>
          <Campo id="al-aut" titulo="Autorizado por"><input id="al-aut" maxLength={120} value={autoriza} onChange={(e) => setAutoriza(e.target.value)} /></Campo>
          <Campo id="al-min" titulo="Aviso de poca existencia (opcional)"><input id="al-min" type="number" min={0} value={minima} onChange={(e) => setMinima(e.target.value)} /></Campo>
        </div>
        <Campo id="al-obs" titulo="Observaciones adicionales"><textarea id="al-obs" rows={2} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
        <Firmas rotuloEntrega="Quien entrega" rotuloRecibe="El trabajador que recibe" refEntrega={f.refs.entrega} refRecibe={f.refs.recibe} nombres={f.nombres} obligatorias={exigirFirmas} />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Dar de alta" />
      </form>
    </Dialogo>
  );
}

// ---- Entrada de más unidades ------------------------------------------------------------------------

export function FormEntrada({ activo, ubicaciones, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho }: {
  activo: ActivoFila; ubicaciones: Ubicacion[]; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const f = useFirmas(miNombre);
  const [cantidad, setCantidad] = useState("1");
  const [ubicacion, setUbicacion] = useState(activo.ubicacion_id ?? "");
  const [entrega, setEntrega] = useState("");
  const [autoriza, setAutoriza] = useState("");
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    const { fe, fr } = f.sacar(exigirFirmas);
    const id = uuidV4();
    await ejecutar("act_entrada", { p_id: id, p_activo: activo.id, p_cantidad: Number(cantidad), p_estado: null, p_ubicacion: ubicacion || null, p_entrega: entrega || null,
      p_autoriza: autoriza || null, p_nota: nota || null, p_firma_entrega: fe, p_firma_recibe: fr }, `Entrada de ${cantidad} × ${activo.nombre}`, activo.id);
  }, onHecho);
  return (
    <Dialogo titulo={`Entrada: ${activo.nombre}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <p className="suave">Compra, reposición o devolución de algo que venía de fuera. {activo.codigo}</p>
        <div className="cuadricula-2">
          <Campo id="en-cant" titulo="Cantidad que entra"><input id="en-cant" type="number" min={1} step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></Campo>
          <Campo id="en-ubi" titulo="Ubicación en almacén"><select id="en-ubi" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)}><option value="">Sin ubicación</option>{ubicaciones.filter((u) => u.sede_id === activo.sede_id).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></Campo>
          <Campo id="en-ent" titulo="Quién lo entrega"><input id="en-ent" value={entrega} onChange={(e) => setEntrega(e.target.value)} /></Campo>
          <Campo id="en-aut" titulo="Autorizado por"><input id="en-aut" value={autoriza} onChange={(e) => setAutoriza(e.target.value)} /></Campo>
        </div>
        <Campo id="en-nota" titulo="Observaciones"><textarea id="en-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Firmas rotuloEntrega="Quien entrega" rotuloRecibe="El trabajador que recibe" refEntrega={f.refs.entrega} refRecibe={f.refs.recibe} nombres={f.nombres} obligatorias={exigirFirmas} />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Registrar entrada" />
      </form>
    </Dialogo>
  );
}

// ---- Salida o préstamo (hoja 3) ---------------------------------------------------------------------

export function FormSalida({ activo, trabajadores, esOperario, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho }: {
  activo: ActivoFila; trabajadores: TrabajadorOpcion[]; esOperario: boolean; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const f = useFirmas(esOperario ? miNombre : "");
  const [cantidad, setCantidad] = useState("1");
  const [quien, setQuien] = useState(esOperario ? "yo" : trabajadores[0]?.worker_ref ?? "externo");
  const [externo, setExterno] = useState("");
  const [destino, setDestino] = useState("");
  const [autoriza, setAutoriza] = useState("");
  const [prevista, setPrevista] = useState(sumarDias(7));
  const [nota, setNota] = useState("");
  const noPrestable = (NO_PRESTABLE as readonly string[]).includes(activo.estado);
  const { error, enviando, enviar } = useEnvio(async () => {
    if (quien === "externo" && !externo.trim()) throw new Error("Indica quién se lo lleva.");
    const { fe, fr } = f.sacar(exigirFirmas);
    const id = uuidV4();
    await ejecutar("act_salida", { p_prestamo: id, p_activo: activo.id, p_cantidad: Number(cantidad), p_worker: quien === "yo" || quien === "externo" ? null : quien,
      p_nombre_externo: quien === "externo" ? externo : null, p_destino: destino || null, p_autoriza: autoriza || null, p_prevista: prevista || null,
      p_estado_salida: activo.estado, p_nota: nota || null, p_firma_entrega: fe, p_firma_recibe: fr }, `Préstamo de ${cantidad} × ${activo.nombre}`, activo.id);
  }, onHecho);
  return (
    <Dialogo titulo={`Salida o préstamo: ${activo.nombre}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        {noPrestable ? <Aviso tipo="aviso">Este elemento está en estado «{ROTULO_ESTADO[activo.estado]}» y no se puede prestar.</Aviso> : null}
        <p className="suave">{activo.codigo} · Disponible: {activo.disponible} de {activo.cantidad} · Estado al salir: {ROTULO_ESTADO[activo.estado]}</p>
        <div className="cuadricula-2">
          <Campo id="sa-cant" titulo="Cantidad"><input id="sa-cant" type="number" min={1} max={activo.disponible} step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></Campo>
          <Campo id="sa-prev" titulo="Fecha prevista de devolución"><input id="sa-prev" type="date" min={hoy()} value={prevista} onChange={(e) => setPrevista(e.target.value)} /></Campo>
          {esOperario ? <Campo id="sa-quien" titulo="Quién se lo lleva"><input id="sa-quien" value="Yo mismo" readOnly /></Campo> : (
            <Campo id="sa-quien" titulo="Quién se lo lleva">
              <select id="sa-quien" value={quien} onChange={(e) => setQuien(e.target.value)}>
                {trabajadores.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}
                <option value="externo">Otra persona (indicar nombre)</option>
              </select>
            </Campo>
          )}
          {quien === "externo" ? <Campo id="sa-ext" titulo="Nombre de quien se lo lleva"><input id="sa-ext" maxLength={120} value={externo} onChange={(e) => setExterno(e.target.value)} /></Campo> : null}
          <Campo id="sa-dest" titulo="Destino / para qué comunidad o tarea"><input id="sa-dest" maxLength={160} value={destino} onChange={(e) => setDestino(e.target.value)} /></Campo>
          <Campo id="sa-aut" titulo="Autorizado por"><input id="sa-aut" maxLength={120} value={autoriza} onChange={(e) => setAutoriza(e.target.value)} /></Campo>
        </div>
        <Campo id="sa-nota" titulo="Observaciones"><textarea id="sa-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Firmas rotuloEntrega="Quien entrega (responsable)" rotuloRecibe="Quien se lo lleva" refEntrega={f.refs.entrega} refRecibe={f.refs.recibe} nombres={f.nombres} obligatorias={exigirFirmas} />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Registrar salida" />
      </form>
    </Dialogo>
  );
}

// ---- Devolución -------------------------------------------------------------------------------------

export function FormDevolucion({ prestamo, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho }: {
  prestamo: PrestamoFila; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const f = useFirmas();
  const [estado, setEstado] = useState<EstadoDevolucion>("bueno");
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    const { fe, fr } = f.sacar(exigirFirmas);
    const id = uuidV4();
    await ejecutar("act_devolucion", { p_mov: id, p_prestamo: prestamo.id, p_estado: estado, p_nota: nota || null, p_firma_entrega: fe, p_firma_recibe: fr },
      `Devolución de ${prestamo.activo}`, prestamo.activo_id);
  }, onHecho);
  void miNombre;
  return (
    <Dialogo titulo={`Devolución: ${prestamo.activo}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <p className="suave">{prestamo.cantidad} × {prestamo.codigo}{prestamo.prevista ? ` · prevista el ${prestamo.prevista.split("-").reverse().join("/")}` : ""}{prestamo.vencido ? ` · con ${prestamo.dias_retraso} día(s) de retraso` : ""}</p>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Estado al devolver</legend>
          <div className="pila-s">{(Object.keys(ROTULO_DEVOLUCION) as EstadoDevolucion[]).map((e) => <label key={e} className="fila"><input type="radio" name="dv-estado" checked={estado === e} onChange={() => setEstado(e)} /> {ROTULO_DEVOLUCION[e]}</label>)}</div>
        </fieldset>
        <Campo id="dv-nota" titulo="Observaciones al devolver"><textarea id="dv-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Firmas rotuloEntrega="Quien devuelve" rotuloRecibe="El responsable que recibe" refEntrega={f.refs.entrega} refRecibe={f.refs.recibe} nombres={f.nombres} obligatorias={exigirFirmas} />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Registrar devolución" />
      </form>
    </Dialogo>
  );
}

// ---- Parte de avería, daño, pérdida o robo (hoja 4) -------------------------------------------------

const ahoraLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function FormIncidencia({ activo, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho }: {
  activo: ActivoFila; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const firma = useRef<ManejadorFirma>(null);
  const [nombre, setNombre] = useState(miNombre);
  const [tipo, setTipo] = useState<TipoIncidencia>("averia");
  const [urgente, setUrgente] = useState(false);
  const [desc, setDesc] = useState("");
  const [cuando, setCuando] = useState(ahoraLocal());
  const [lugar, setLugar] = useState("");
  const [accion, setAccion] = useState("");
  const [foto, setFoto] = useState<{ b64: string; url: string } | null>(null);
  const { error, enviando, enviar } = useEnvio(async () => {
    const fr = firma.current?.exportar();
    if (exigirFirmas && !fr) throw new Error("Falta la firma de quien reporta.");
    const id = uuidV4();
    await ejecutar("act_incidencia", { p_id: id, p_activo: activo.id, p_tipo: tipo, p_urgente: urgente, p_descripcion: desc, p_detectada: new Date(cuando).toISOString(),
      p_lugar: lugar || null, p_accion: accion || null, p_foto: foto ? { b64: foto.b64 } : null, p_firma: fr ? { png: fr.png, nombre } : null },
      `Parte de ${activo.nombre}${urgente ? " (urgente)" : ""}`, activo.id);
  }, onHecho);
  async function elegirFoto(file: File | undefined) {
    if (!file) return;
    const c = await comprimirFoto(file);
    setFoto({ b64: c.b64, url: `data:image/jpeg;base64,${c.b64}` });
  }
  return (
    <Dialogo titulo={`Parte de incidencia: ${activo.nombre}`} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <p className="suave">{activo.codigo}. Rellena el parte siempre que algo se estropee, se rompa o no aparezca; no esperes al día siguiente.</p>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Tipo de incidencia</legend>
          <div className="pila-s">{TIPOS_INCIDENCIA.map((t) => <label key={t} className="fila"><input type="radio" name="in-tipo" checked={tipo === t} onChange={() => setTipo(t)} /> {ROTULO_INCIDENCIA[t]}</label>)}</div>
        </fieldset>
        <Campo id="in-desc" titulo="¿Qué ocurrió exactamente?"><textarea id="in-desc" rows={3} required maxLength={2000} value={desc} onChange={(e) => setDesc(e.target.value)} /></Campo>
        <div className="cuadricula-2">
          <Campo id="in-cuando" titulo="¿Cuándo se detectó?"><input id="in-cuando" type="datetime-local" value={cuando} onChange={(e) => setCuando(e.target.value)} /></Campo>
          <Campo id="in-lugar" titulo="¿Dónde ocurrió?"><input id="in-lugar" maxLength={160} value={lugar} onChange={(e) => setLugar(e.target.value)} /></Campo>
        </div>
        <label className="fila"><input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} /> <strong>Requiere acción urgente: notificar hoy mismo</strong></label>
        <Campo id="in-acc" titulo="Acción sugerida o solicitada"><input id="in-acc" maxLength={500} value={accion} onChange={(e) => setAccion(e.target.value)} /></Campo>
        <div className="campo">
          <label htmlFor="in-foto">Foto del daño</label>
          <input id="in-foto" type="file" accept="image/*" capture="environment" onChange={(e) => void elegirFoto(e.target.files?.[0])} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {foto ? <img src={foto.url} alt="Foto del parte" style={{ maxWidth: 180, borderRadius: 8 }} /> : null}
        </div>
        <Campo id="in-nombre" titulo="Nombre de quien reporta"><input id="in-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <FirmaTactil ref={firma} etiqueta="Firma del trabajador que reporta" />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Enviar parte" />
      </form>
    </Dialogo>
  );
}

// ---- Acuse y resolución (consola) -------------------------------------------------------------------

export function FormAcuse({ incidenciaId, activoId, miNombre, exigirFirmas, ejecutar, onCerrar, onHecho }: {
  incidenciaId: string; activoId: string; miNombre: string; exigirFirmas: boolean; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void;
}) {
  const firma = useRef<ManejadorFirma>(null);
  const [nombre, setNombre] = useState(miNombre);
  const { error, enviando, enviar } = useEnvio(async () => {
    const fr = firma.current?.exportar();
    if (exigirFirmas && !fr) throw new Error("Falta la firma del responsable.");
    await ejecutar("act_acusar_incidencia", { p_incidencia: incidenciaId, p_firma: fr ? { png: fr.png, nombre } : null }, "Acuse del parte", activoId);
  }, onHecho);
  return (
    <Dialogo titulo="Acuse de recibo del parte" onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <Campo id="ac-nombre" titulo="Nombre del responsable"><input id="ac-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <FirmaTactil ref={firma} etiqueta="Firma del responsable (acuse de recibo)" />
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Firmar acuse" />
      </form>
    </Dialogo>
  );
}

export function FormResolver({ incidenciaId, activoId, ejecutar, onCerrar, onHecho }: { incidenciaId: string; activoId: string; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void }) {
  const [estado, setEstado] = useState("bueno");
  const [texto, setTexto] = useState("");
  const [coste, setCoste] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    await ejecutar("act_resolver_incidencia", { p_incidencia: incidenciaId, p_estado_activo: estado, p_resolucion: texto || null, p_coste: coste ? Number(coste) : null }, "Resolución del parte", activoId);
  }, onHecho);
  return (
    <Dialogo titulo="Resolver el parte" onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <Campo id="rs-estado" titulo="Estado del elemento tras la resolución"><select id="rs-estado" value={estado} onChange={(e) => setEstado(e.target.value)}>{ESTADOS_ACTIVO.map((e) => <option key={e} value={e}>{ROTULO_ESTADO[e]}</option>)}</select></Campo>
        <Campo id="rs-texto" titulo="Qué se hizo"><textarea id="rs-texto" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
        <Campo id="rs-coste" titulo="Coste (opcional)"><input id="rs-coste" type="number" min={0} step="0.01" value={coste} onChange={(e) => setCoste(e.target.value)} /></Campo>
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Resolver" />
      </form>
    </Dialogo>
  );
}

export function FormEstado({ activo, ubicaciones, ejecutar, onCerrar, onHecho }: { activo: ActivoFila; ubicaciones: Ubicacion[]; ejecutar: Ejecutar; onCerrar: () => void; onHecho: () => void }) {
  const [estado, setEstado] = useState<string>(activo.estado);
  const [ubi, setUbi] = useState(activo.ubicacion_id ?? "");
  const [nota, setNota] = useState("");
  const { error, enviando, enviar } = useEnvio(async () => {
    if (estado !== activo.estado) await ejecutar("act_cambiar_estado", { p_id: uuidV4(), p_activo: activo.id, p_estado: estado, p_nota: nota || null }, `Estado de ${activo.nombre}`, activo.id);
    if ((ubi || null) !== activo.ubicacion_id) await ejecutar("act_trasladar", { p_id: uuidV4(), p_activo: activo.id, p_ubicacion: ubi || null, p_nota: nota || null }, `Traslado de ${activo.nombre}`, activo.id);
  }, onHecho);
  return (
    <Dialogo titulo={`Estado y ubicación: ${activo.nombre}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <Campo id="es-estado" titulo="Estado"><select id="es-estado" value={estado} onChange={(e) => setEstado(e.target.value)}>{ESTADOS_ACTIVO.map((e) => <option key={e} value={e}>{ROTULO_ESTADO[e]}</option>)}</select></Campo>
        <Campo id="es-ubi" titulo="Ubicación"><select id="es-ubi" value={ubi} onChange={(e) => setUbi(e.target.value)}><option value="">Sin ubicación</option>{ubicaciones.filter((u) => u.sede_id === activo.sede_id).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></Campo>
        <Campo id="es-nota" titulo="Motivo o nota"><textarea id="es-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <Pie error={error} enviando={enviando} onCerrar={onCerrar} texto="Guardar" />
      </form>
    </Dialogo>
  );
}
