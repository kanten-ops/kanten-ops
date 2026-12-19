"use client";

// Asistente para elegir el programa de la gestoría y dejar listo el perfil de exportación de las variables de nómina. Tres caminos:
//  - un formato propio de OpskrOn (genérico por persona o por concepto), que no depende de ningún programa;
//  - un programa concreto: se muestra qué se sabe de él y con qué grado de certeza, y se pide a la gestoría un archivo de ejemplo exportado por
//    su programa, del que se copian separador, decimales, fechas, codificación y columnas;
//  - un programa que se integra por API (Holded, Factorial, Sesame): se explica cómo.
// Nada de lo que sale de aquí se marca como verificado: lo confirma la gestoría con un archivo de prueba.
import Link from "next/link";
import { useMemo, useState, type ChangeEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useSesionLista } from "@/lib/sesion";
import { nomina } from "@/nomina/api-nomina";
import { aCsv, construirTabla, problemasDelPerfil } from "@/nomina/exportar";
import { DESTINOS, TEXTO_MARCA, type DestinoNomina, type Marca } from "@/nomina/formatos/catalogo";
import { INFORME_EJEMPLO } from "@/nomina/formatos/ejemplo-informe";
import { FORMATOS_FECHA } from "@/nomina/formatos/fechas";
import {
  analizarMuestra, analizarMuestraXlsx, perfilDesdeMuestra, plantillaDesdeSugerencias, sugerirColumnas,
  type AnalisisMuestra, type SugerenciaColumna,
} from "@/nomina/formatos/muestra";
import { CAMPOS_CONCEPTO, CAMPOS_FIJOS, fechaCorta } from "@/nomina/textos";
import type { FormatoCantidad, PerfilExport } from "@/nomina/tipos";

const CLASE_MARCA: Record<Marca, string> = { V: "", R: "aviso", NV: "aviso" };

function Insignia({ etiqueta, marca }: { etiqueta: string; marca: Marca }) {
  return <span className={`insignia ${CLASE_MARCA[marca]}`} title={TEXTO_MARCA[marca]}>{etiqueta}: {marca}</span>;
}

type Paso = "programa" | "muestra" | "ajustes";

export default function AsistenteFormato({ onCerrar, onGuardado }: { onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [paso, setPaso] = useState<Paso>("programa");
  const [destino, setDestino] = useState<DestinoNomina | null>(null);
  const [muestra, setMuestra] = useState<AnalisisMuestra | null>(null);
  const [sug, setSug] = useState<SugerenciaColumna[]>([]);
  const [consts, setConsts] = useState<Record<number, string>>({});
  const [p, setP] = useState<Omit<PerfilExport, "id"> | null>(null);
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState("");

  function elegir(d: DestinoNomina) {
    setDestino(d); setMuestra(null); setError("");
    if (d.perfil) { setP(d.perfil); setNombre(d.perfil.nombre); }
    setPaso(d.tipo === "api_programa" ? "programa" : d.tipo === "archivo_propio" && d.id !== "plantilla_columnas" ? "ajustes" : "muestra");
  }

  async function leerArchivo(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const a = /\.xlsx$/i.test(f.name) ? await analizarMuestraXlsx(bytes) : analizarMuestra(bytes);
      setMuestra(a); setSug(sugerirColumnas(a.cabecera)); setConsts({}); setError("");
    } catch (x) { setError((x as Error).message); }
  }

  function usarMuestra() {
    if (!muestra || !destino) return;
    const cols = plantillaDesdeSugerencias(muestra.cabecera, sug, consts);
    const base = perfilDesdeMuestra(muestra, cols, nombre || `${destino.nombre} (de la gestoría)`);
    setP({ ...base, plantilla_origen: destino.origen === "generico" ? "plantilla_gestoria" : destino.origen });
    setPaso("ajustes");
  }

  const informe = INFORME_EJEMPLO;
  const completo = useMemo<PerfilExport | null>(() => (p ? { id: "vista", ...p, nombre: nombre || p.nombre } : null), [p, nombre]);
  const vista = useMemo(() => {
    if (!completo) return null;
    try { const t = construirTabla(completo, informe); return { t, csv: aCsv(t, completo), problemas: problemasDelPerfil(completo) }; } catch (x) { return { t: null, csv: "", problemas: [(x as Error).message] }; }
  }, [completo, informe]);

  async function guardar() {
    if (!completo) return;
    try { await nomina.guardarPerfil(cliente, { ...completo, id: undefined, verificado: false }); await onGuardado(); } catch (x) { setError((x as Error).message); }
  }

  return (
    <Dialogo titulo="Asistente de formato para la gestoría" ancho onCerrar={onCerrar}>
      <div className="pila" data-testid="asistente-formato">
        {error ? <Aviso tipo="error">{error}</Aviso> : null}

        {paso === "programa" ? (
          <>
            <p className="suave">Elige el programa que usa tu gestoría. Debajo de cada uno se dice qué se sabe de él: ningún fabricante español publica el diseño exacto de su archivo de importación de variables, así que el asistente parte de lo que sí se sabe y se cierra con un archivo de ejemplo de la gestoría.</p>
            <div className="pila-s">
              {DESTINOS.map((d) => (
                <button key={d.id} type="button" className="btn" style={{ textAlign: "left", display: "block", whiteSpace: "normal" }} onClick={() => elegir(d)} data-testid={`destino-${d.id}`}>
                  <strong>{d.nombre}</strong>{" "}
                  <Insignia etiqueta="Cómo entra" marca={d.marca_mecanismo} /> <Insignia etiqueta="Diseño del archivo" marca={d.marca_diseno} />
                  <div className="ayuda">{d.resumen}</div>
                </button>
              ))}
            </div>
            {destino?.tipo === "api_programa" ? (
              <Aviso tipo="info">
                <strong>{destino.nombre}</strong> se integra por API, no por archivo. {destino.resumen}
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {destino.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a> (leído el {fechaCorta(f.leido_el)}): {f.lo_leido}</li>)}
                </ul>
                <p style={{ margin: "6px 0 0" }}>Para que otro sistema lea los fichajes aprobados, las ausencias y las horas, crea una clave en <Link href="/consola/integraciones">Integraciones</Link>.</p>
              </Aviso>
            ) : null}
          </>
        ) : null}

        {paso === "muestra" && destino ? (
          <>
            <h3 style={{ margin: 0 }}>{destino.nombre}</h3>
            <div><Insignia etiqueta="Cómo entra" marca={destino.marca_mecanismo} /> <Insignia etiqueta="Diseño del archivo" marca={destino.marca_diseno} /></div>
            <p className="suave">{destino.resumen}</p>
            {destino.fuentes.length ? (
              <ul className="ayuda" style={{ margin: 0, paddingLeft: 18 }}>
                {destino.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a> (leído el {fechaCorta(f.leido_el)}): {f.lo_leido}</li>)}
              </ul>
            ) : null}
            <Aviso tipo="aviso"><strong>Qué pedir a la gestoría:</strong> {destino.pedir_a_la_gestoria}</Aviso>
            <div className="campo"><label htmlFor="af-archivo">Archivo de ejemplo de la gestoría (CSV, TXT o Excel)</label>
              <input id="af-archivo" type="file" accept=".csv,.txt,.xlsx" onChange={leerArchivo} /></div>
            <p className="ayuda">El archivo se lee en tu navegador y no se envía a ningún sitio. Debe llevar solo datos de prueba o de dos o tres personas.</p>
            {muestra ? (
              <>
                <p data-testid="resumen-muestra">Detectado: {muestra.origen === "xlsx" ? "libro de Excel" : `separador «${muestra.separador === "\t" ? "tabulador" : muestra.separador ?? "no detectado"}»`}, decimal «{muestra.decimal ?? "no detectado"}», fechas {muestra.formato_fecha ? FORMATOS_FECHA.find((f) => f.id === muestra.formato_fecha)?.ejemplo : "no detectadas"}, codificación {muestra.codificacion}, {muestra.con_cabecera ? "con títulos en la primera fila" : "sin títulos"}, {muestra.n_columnas} columnas.</p>
                {muestra.avisos.map((a) => <Aviso key={a} tipo="aviso">{a}</Aviso>)}
                <div style={{ overflowX: "auto" }}>
                  <table className="tabla"><thead><tr><th>Columna del archivo</th><th>Ejemplo</th><th>Qué es</th><th>Valor fijo</th></tr></thead>
                    <tbody>{muestra.cabecera.map((c, i) => {
                      const s = sug[i]!;
                      const valor = s.tipo === "fija" ? `f:${s.campo}` : s.tipo === "concepto" ? `c:${s.campo}` : "";
                      return (
                        <tr key={i}><td>{c}</td><td className="ayuda">{muestra.ejemplo[0]?.[i] ?? ""}</td>
                          <td><select aria-label={`Qué es la columna ${c}`} value={valor} onChange={(e) => {
                            const [t, ...r] = e.target.value.split(":");
                            const campo = r.join(":");
                            setSug(sug.map((x, j) => (j !== i ? x : t === "f" ? { ...x, tipo: "fija", campo, formato: null } : t === "c" ? { ...x, tipo: "concepto", campo, formato: campo.startsWith("ausencia:") || campo === "dias_trabajados" ? "numero" : (x.formato ?? "horas_decimal") } : { ...x, tipo: null, campo: null, formato: null })));
                          }}>
                            <option value="">Valor fijo o vacío</option>
                            <optgroup label="Identificación y periodo">{CAMPOS_FIJOS.map((x) => <option key={x.campo} value={`f:${x.campo}`}>{x.titulo}</option>)}</optgroup>
                            <optgroup label="Variables">{CAMPOS_CONCEPTO.map((x) => <option key={x.campo} value={`c:${x.campo}`}>{x.titulo}</option>)}
                              {["vacaciones", "permiso_retribuido", "asuntos_propios", "ausencia_justificada", "baja"].map((x) => <option key={x} value={`c:ausencia:${x}`}>Ausencia: {x.replace(/_/g, " ")}</option>)}</optgroup>
                          </select>{s.confianza !== "ninguna" ? <span className="ayuda"> sugerido ({s.confianza})</span> : null}</td>
                          <td>{valor === "" ? <input aria-label={`Valor fijo de ${c}`} maxLength={40} value={consts[i] ?? ""} onChange={(e) => setConsts({ ...consts, [i]: e.target.value })} /> : null}</td></tr>
                      );
                    })}</tbody></table>
                </div>
                <div className="modal-pie"><button type="button" className="btn" onClick={() => setPaso("programa")}>Atrás</button><button type="button" className="btn btn-primario" onClick={usarMuestra}>Usar estas columnas</button></div>
              </>
            ) : (
              <div className="modal-pie"><button type="button" className="btn" onClick={() => setPaso("programa")}>Atrás</button>
                {destino.perfil ? <button type="button" className="btn" onClick={() => setPaso("ajustes")}>Seguir sin archivo de ejemplo</button> : null}</div>
            )}
          </>
        ) : null}

        {paso === "ajustes" && p && completo && vista ? (
          <>
            {destino && destino.marca_diseno !== "V" ? <Aviso tipo="aviso">Diseño sin verificar ({destino.nombre}). Antes de enviar nada de verdad, manda a la gestoría un archivo de prueba y confirma que su programa lo acepta.</Aviso> : null}
            <div className="cuadricula-2">
              <div className="campo"><label htmlFor="af-n">Nombre del perfil</label><input id="af-n" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
              <div className="campo"><label htmlFor="af-s">Separador</label><select id="af-s" value={p.separador} onChange={(e) => setP({ ...p, separador: e.target.value as PerfilExport["separador"] })}><option value=";">Punto y coma</option><option value=",">Coma</option><option value={"\t"}>Tabulador</option><option value="|">Barra vertical</option></select></div>
              <div className="campo"><label htmlFor="af-d">Decimal</label><select id="af-d" value={p.decimal_sep} onChange={(e) => setP({ ...p, decimal_sep: e.target.value as "," | "." })}><option value=",">Coma (1,5)</option><option value=".">Punto (1.5)</option></select></div>
              <div className="campo"><label htmlFor="af-c">Codificación</label><select id="af-c" value={p.codificacion} onChange={(e) => setP({ ...p, codificacion: e.target.value as PerfilExport["codificacion"] })}><option value="utf-8-bom">UTF-8 con marca (Excel en español)</option><option value="utf-8">UTF-8</option><option value="latin1">Latin-1 (programas antiguos)</option></select></div>
              <div className="campo"><label htmlFor="af-f">Fechas</label><select id="af-f" value={p.fecha_formato ?? "iso"} onChange={(e) => setP({ ...p, fecha_formato: e.target.value as PerfilExport["fecha_formato"] })}>{FORMATOS_FECHA.map((f) => <option key={f.id} value={f.id}>{f.titulo} ({f.ejemplo})</option>)}</select></div>
              <div className="campo"><label htmlFor="af-e">Fin de línea</label><select id="af-e" value={p.fin_linea ?? "crlf"} onChange={(e) => setP({ ...p, fin_linea: e.target.value as "crlf" | "lf" })}><option value="crlf">Windows (CRLF)</option><option value="lf">Unix (LF)</option></select></div>
              <div className="campo"><label htmlFor="af-q">Comillas</label><select id="af-q" value={p.comillas ?? "cuando_necesario"} onChange={(e) => setP({ ...p, comillas: e.target.value as PerfilExport["comillas"] })}><option value="cuando_necesario">Solo cuando hacen falta</option><option value="siempre">En todos los textos</option><option value="nunca">Nunca (se quitan del texto)</option></select></div>
              <div className="campo"><label htmlFor="af-x">Decimales fijos</label><select id="af-x" value={p.decimales === undefined ? "" : String(p.decimales)} onChange={(e) => setP({ ...p, decimales: e.target.value === "" ? undefined : Number(e.target.value) })}><option value="">Los que hagan falta</option>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
              <label className="fila"><input type="checkbox" checked={p.con_cabecera} onChange={(e) => setP({ ...p, con_cabecera: e.target.checked })} /> Primera fila con los títulos</label>
              {p.filas === "por_empleado" ? <label className="fila"><input type="checkbox" checked={p.fila_totales ?? false} onChange={(e) => setP({ ...p, fila_totales: e.target.checked })} /> Fila de totales al final</label> : null}
            </div>
            {p.filas === "por_concepto" ? (
              <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Códigos de concepto de la gestoría</legend>
                <div style={{ overflowX: "auto" }}><table className="tabla"><thead><tr><th>Variable</th><th>Código de concepto</th><th>Cantidad</th></tr></thead>
                  <tbody>{p.conceptos.map((c, i) => (
                    <tr key={c.campo}><td>{c.titulo}</td>
                      <td><input aria-label={`Código de ${c.titulo}`} style={{ width: 110 }} maxLength={20} value={c.codigo ?? ""} onChange={(e) => setP({ ...p, conceptos: p.conceptos.map((x, j) => (j === i ? { ...x, codigo: e.target.value } : x)) })} /></td>
                      <td><select aria-label={`Cantidad de ${c.titulo}`} value={c.formato ?? "horas_decimal"} onChange={(e) => setP({ ...p, conceptos: p.conceptos.map((x, j) => (j === i ? { ...x, formato: e.target.value as FormatoCantidad } : x)) })}><option value="horas_decimal">Horas decimales</option><option value="horas_hhmm">Horas y minutos</option><option value="minutos">Minutos</option><option value="numero">Número</option></select></td></tr>
                  ))}</tbody></table></div>
                <p className="ayuda">Deja en blanco el código de las variables que no quieras enviar y quita esa fila en «Perfiles de exportación» después de guardar. Una variable sin valor para una persona no genera línea.</p>
              </fieldset>
            ) : null}
            {vista.problemas.length > 0 ? <Aviso tipo="aviso">{vista.problemas.join(" ")}</Aviso> : null}
            {vista.t ? (
              <div>
                <p className="etiqueta">Vista previa con datos de ejemplo (personas ficticias)</p>
                <pre data-testid="vista-previa" style={{ overflowX: "auto", background: "var(--fondo-suave, #f4f4f5)", padding: 8, fontSize: 12, margin: 0 }}>{vista.csv.replace(/^\uFEFF/, "").split(/\r?\n/).slice(0, 6).join("\n")}</pre>
              </div>
            ) : null}
            <div className="modal-pie">
              <button type="button" className="btn" onClick={() => setPaso(destino?.tipo === "archivo_propio" && destino.id !== "plantilla_columnas" ? "programa" : "muestra")}>Atrás</button>
              <button type="button" className="btn btn-primario" disabled={!nombre.trim() || vista.problemas.length > 0} onClick={() => void guardar()}>Guardar perfil</button>
            </div>
          </>
        ) : null}
        {paso === "programa" ? <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cerrar</button></div> : null}
      </div>
    </Dialogo>
  );
}
