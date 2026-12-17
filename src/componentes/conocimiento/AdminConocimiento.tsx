"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { IcoBorrar, IcoMas } from "../Iconos";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { aErrorApi } from "../../lib/api";
import { useCargaDiferida } from "../../lib/efectos";
import type { ClienteKanten } from "../../lib/supabase";
import type { Sede } from "../../lib/tipos";
import {
  adminConocimiento, slugDe, textoALista, validarBorrador,
  type Asignacion, type BorradorProcedimiento, type FilaPropia,
} from "../../conocimiento/api-supabase";
import { NOMBRE_SECTOR, SECTORES, type Aviso as AvisoProc, type NivelAviso } from "../../conocimiento/tipos";
import { T } from "../../conocimiento/textos";
import estilos from "./conocimiento.module.css";

const VACIO: BorradorProcedimiento = { slug: "", titulo: "", resumen: "", sectores: [], oficios: [], tareas: [], estado: "borrador", pasos: [], avisos: [], materiales: [] };

interface Props {
  cliente: ClienteKanten;
  esAdmin: boolean;
  sedes: Sede[];
  /** Ruta base del visor: /consola/conocimiento. */
  base: string;
}

export default function AdminConocimiento({ cliente, esAdmin, sedes, base }: Props) {
  const api = adminConocimiento(cliente);
  const [filas, setFilas] = useState<FilaPropia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [edicion, setEdicion] = useState<{ b: BorradorProcedimiento; nuevo: boolean } | null>(null);
  const [asignando, setAsignando] = useState<FilaPropia | null>(null);
  const [borrando, setBorrando] = useState<FilaPropia | null>(null);

  const recargar = async () => {
    const r = await adminConocimiento(cliente).propios().then((f) => ({ f, e: "" }), (e: unknown) => ({ f: null, e: aErrorApi(e).message }));
    if (r.f) setFilas(r.f);
    setError(r.e);
    setCargando(false);
  };
  useCargaDiferida(recargar);

  async function abrirEditar(f: FilaPropia) {
    try {
      const b = await api.cargar(f.id);
      if (b) setEdicion({ b, nuevo: false });
    } catch (e) { setError(aErrorApi(e).message); }
  }

  return (
    <div className="pila" data-testid="admin-conocimiento">
      <div className="cabecera-pagina">
        <h1>{T.adminTitulo}</h1>
        <div className="espacio" />
        {esAdmin ? <button className="btn btn-primario" onClick={() => setEdicion({ b: { ...VACIO }, nuevo: true })}><IcoMas width={16} height={16} /> {T.nuevo}</button> : null}
      </div>
      <p className="suave">{T.adminIntro}</p>
      {!esAdmin ? <Aviso tipo="info">{T.soloAdmin}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      <h2>{T.propios}</h2>
      {cargando ? <p role="status" className="suave">{T.cargando}</p> : filas.length === 0 ? <div className="vacio">{T.sinPropios}</div> : (
        <ul className={estilos.lista}>
          {filas.map((f) => (
            <li key={f.id} className="tarjeta pila">
              <div className="fila-envuelta">
                <Link href={`${base}/ver?p=${encodeURIComponent(f.slug)}`}><strong>{f.titulo}</strong></Link>
                <span className={`insignia ${f.estado === "publicado" ? "ok" : "neutra"}`}>{T.estados[f.estado as keyof typeof T.estados] ?? f.estado}</span>
                <span className="insignia neutra">v{f.version}</span>
              </div>
              {esAdmin ? (
                <div className="fila-envuelta">
                  <button className="btn btn-s" onClick={() => void abrirEditar(f)}>{T.editar}</button>
                  <button className="btn btn-s" onClick={() => setAsignando(f)}>{T.asignar}</button>
                  <button className="btn btn-s" onClick={() => setBorrando(f)}><IcoBorrar width={14} height={14} /> {T.borrar}</button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {edicion ? <Editor inicial={edicion.b} nuevo={edicion.nuevo} alCerrar={() => setEdicion(null)} alGuardar={async (b) => { await api.guardar(b); setEdicion(null); await recargar(); }} /> : null}
      {asignando ? <Asignar fila={asignando} sedes={sedes} cliente={cliente} alCerrar={() => setAsignando(null)} /> : null}
      {borrando ? (
        <Dialogo titulo={T.borrar} onCerrar={() => setBorrando(null)}>
          <p>{T.borrarPregunta}</p>
          <div className="fila">
            <button className="btn" onClick={() => setBorrando(null)}>{T.cancelar}</button>
            <button className="btn btn-primario" onClick={async () => { try { await api.borrar(borrando.id); setBorrando(null); await recargar(); } catch (e) { setError(aErrorApi(e).message); setBorrando(null); } }}>{T.borrar}</button>
          </div>
        </Dialogo>
      ) : null}
    </div>
  );
}

function Editor({ inicial, nuevo, alCerrar, alGuardar }: { inicial: BorradorProcedimiento; nuevo: boolean; alCerrar: () => void; alGuardar: (b: BorradorProcedimiento) => Promise<void> }) {
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [resumen, setResumen] = useState(inicial.resumen);
  const [sectores, setSectores] = useState<string[]>(inicial.sectores);
  const [oficios, setOficios] = useState(inicial.oficios.join(", "));
  const [tareas, setTareas] = useState(inicial.tareas.join(", "));
  const [pasos, setPasos] = useState(inicial.pasos.join("\n"));
  const [materiales, setMateriales] = useState(inicial.materiales.join("\n"));
  const [avisos, setAvisos] = useState<AvisoProc[]>(inicial.avisos);
  const [estado, setEstado] = useState(inicial.estado);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const b: BorradorProcedimiento = {
      id: inicial.id, slug: nuevo ? slugDe(titulo) : inicial.slug, titulo: titulo.trim(), resumen: resumen.trim(), sectores,
      oficios: oficios.split(",").map((x) => x.trim()).filter(Boolean), tareas: tareas.split(",").map((x) => x.trim()).filter(Boolean),
      estado, pasos: textoALista(pasos), avisos: avisos.filter((a) => a.texto.trim()), materiales: textoALista(materiales),
    };
    const m = validarBorrador(b);
    if (m) { setError(m); return; }
    setEnviando(true);
    try { await alGuardar(b); } catch (x) { setError(aErrorApi(x).message); setEnviando(false); }
  }

  return (
    <Dialogo titulo={nuevo ? T.nuevo : T.editar} onCerrar={alCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="campo"><label htmlFor="kb-t">{T.campoTitulo}</label><input id="kb-t" value={titulo} onChange={(e) => setTitulo(e.target.value)} /></div>
        <div className="campo"><label htmlFor="kb-r">{T.campoResumen}</label><textarea id="kb-r" rows={3} value={resumen} onChange={(e) => setResumen(e.target.value)} /></div>
        <fieldset className="campo">
          <legend>{T.campoSectores}</legend>
          <div className="fila-envuelta">
            {SECTORES.map((s) => (
              <label key={s} className={estilos.marcar}>
                <input type="checkbox" checked={sectores.includes(s)} onChange={() => setSectores((a) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s]))} />
                {NOMBRE_SECTOR[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className={estilos.cuadriculaForm}>
          <div className="campo"><label htmlFor="kb-o">{T.campoOficios}</label><input id="kb-o" value={oficios} onChange={(e) => setOficios(e.target.value)} /></div>
          <div className="campo"><label htmlFor="kb-ta">{T.campoTareas}</label><input id="kb-ta" value={tareas} onChange={(e) => setTareas(e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="kb-p">{T.campoPasos}</label><textarea id="kb-p" rows={6} value={pasos} onChange={(e) => setPasos(e.target.value)} /></div>
        <div className="campo"><label htmlFor="kb-m">{T.campoMateriales}</label><textarea id="kb-m" rows={3} value={materiales} onChange={(e) => setMateriales(e.target.value)} /></div>
        <fieldset className="campo">
          <legend>{T.campoAvisos}</legend>
          {avisos.map((a, i) => (
            <div key={i} className="fila">
              <select aria-label="Nivel" value={a.nivel} onChange={(e) => setAvisos((l) => l.map((x, j) => (j === i ? { ...x, nivel: e.target.value as NivelAviso } : x)))}>
                <option value="critico">{T.nivel.critico}</option><option value="atencion">{T.nivel.atencion}</option><option value="info">{T.nivel.info}</option>
              </select>
              <input aria-label={T.textoAviso} value={a.texto} onChange={(e) => setAvisos((l) => l.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))} />
              <button type="button" className="btn btn-s" onClick={() => setAvisos((l) => l.filter((_, j) => j !== i))}>{T.quitar}</button>
            </div>
          ))}
          <button type="button" className="btn btn-s" onClick={() => setAvisos((l) => [...l, { nivel: "atencion", texto: "" }])}>{T.agregarAviso}</button>
        </fieldset>
        <div className="campo">
          <label htmlFor="kb-e">{T.campoEstado}</label>
          <select id="kb-e" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)}>
            <option value="borrador">{T.estados.borrador}</option><option value="publicado">{T.estados.publicado}</option><option value="archivado">{T.estados.archivado}</option>
          </select>
        </div>
        <div className="fila">
          <button type="button" className="btn" onClick={alCerrar}>{T.cancelar}</button>
          <button type="submit" className="btn btn-primario" disabled={enviando}>{T.guardar}</button>
        </div>
      </form>
    </Dialogo>
  );
}

function Asignar({ fila, sedes, cliente, alCerrar }: { fila: FilaPropia; sedes: Sede[]; cliente: ClienteKanten; alCerrar: () => void }) {
  const api = adminConocimiento(cliente);
  const [lista, setLista] = useState<Asignacion[]>([]);
  const [destino, setDestino] = useState<Asignacion["destino"]>("todos");
  const [sede, setSede] = useState("");
  const [texto, setTexto] = useState("");
  const [obligatorio, setObligatorio] = useState(false);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => { try { setLista(await adminConocimiento(cliente).asignaciones(fila.id)); } catch (e) { setError(aErrorApi(e).message); } }, [cliente, fila.id]);
  useCargaDiferida(cargar);

  async function agregar() {
    try {
      await api.asignar(fila.id, destino, destino === "sede" ? sede || null : null, destino === "puesto" ? texto.trim() || null : null, destino === "tarea" ? texto.trim() || null : null, obligatorio);
      setError(""); await cargar();
    } catch (e) { setError(aErrorApi(e).message); }
  }
  const nombreSede = (id: string | null) => sedes.find((s) => s.id === id)?.nombre ?? "";

  return (
    <Dialogo titulo={`${T.asignar}: ${fila.titulo}`} onCerrar={alCerrar}>
      <div className="pila">
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <h3>{T.asignaciones}</h3>
        {lista.length === 0 ? <p className="suave">{T.sinAsignaciones}</p> : (
          <ul className={estilos.lista}>
            {lista.map((a) => (
              <li key={a.id} className="fila-envuelta">
                <span>{T.destinos[a.destino]}{a.sede_id ? `: ${nombreSede(a.sede_id)}` : a.puesto ? `: ${a.puesto}` : a.tarea ? `: ${a.tarea}` : ""}</span>
                {a.obligatorio ? <span className="insignia aviso">{T.obligatorio}</span> : null}
                <button className="btn btn-s" onClick={async () => { try { await api.quitarAsignacion(a.id); await cargar(); } catch (e) { setError(aErrorApi(e).message); } }}>{T.quitar}</button>
              </li>
            ))}
          </ul>
        )}
        <div className="campo">
          <label htmlFor="as-d">{T.destino}</label>
          <select id="as-d" value={destino} onChange={(e) => setDestino(e.target.value as Asignacion["destino"])}>
            {(["todos", "sede", "puesto", "tarea"] as const).map((d) => <option key={d} value={d}>{T.destinos[d]}</option>)}
          </select>
        </div>
        {destino === "sede" ? (
          <div className="campo"><label htmlFor="as-s">{T.sede}</label>
            <select id="as-s" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">—</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        ) : null}
        {destino === "puesto" || destino === "tarea" ? (
          <div className="campo"><label htmlFor="as-t">{destino === "puesto" ? T.puesto : T.tarea}</label><input id="as-t" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
        ) : null}
        <label className={estilos.marcar}><input type="checkbox" checked={obligatorio} onChange={(e) => setObligatorio(e.target.checked)} />{T.esObligatorio}</label>
        <div className="fila">
          <button className="btn" onClick={alCerrar}>{T.cerrar}</button>
          <button className="btn btn-primario" onClick={() => void agregar()}>{T.asignar}</button>
        </div>
      </div>
    </Dialogo>
  );
}
