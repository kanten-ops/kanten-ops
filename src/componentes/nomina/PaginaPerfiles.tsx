"use client";

// Perfiles de exportación a la gestoría: columnas, códigos de concepto, separador y decimal editables
// por empresa. Los perfiles de programas concretos son plantillas sin verificar: ningún fabricante publica el diseño
// de su archivo de importación y OpskrOn no lo inventa (usa el asistente con un archivo de ejemplo de la gestoría).
import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import AsistenteFormato from "@/componentes/nomina/AsistenteFormato";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { nomina } from "@/nomina/api-nomina";
import { CAMPOS_CONCEPTO, CAMPOS_FIJOS, fechaCorta, ORIGEN_PERFIL } from "@/nomina/textos";
import type { ColumnaFija, Concepto, FormatoCantidad, PerfilExport } from "@/nomina/tipos";

const PREFIJOS = [["ausencia", "Ausencia (días), con la categoría"], ["plus", "Plus o concepto manual, con su código"], ["recargo", "Recargo a medida (minutos), con su código"]] as const;

export default function PaginaPerfiles() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<PerfilExport[] | null>(null);
  const [edit, setEdit] = useState<Partial<PerfilExport> | null>(null);
  const [asistente, setAsistente] = useState(false);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => { try { setLista(await nomina.perfiles(cliente)); setError(""); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);
  if (!perfil.modulos.includes("cierre_nomina")) return <ModuloNoContratado nombre="El cierre de nómina" rol={perfil.rol} />;
  if (!(perfil.rol === "admin_tenant" && perfil.mfa)) return <Aviso tipo="info">Los perfiles de exportación son del administrador con segundo factor.</Aviso>;
  return (
    <>
      <div className="cabecera-pagina"><h1>Perfiles de exportación</h1><div className="espacio" />
        <Link className="btn" href="/consola/nomina">Volver a Nómina</Link>
        <button className="btn" onClick={() => setAsistente(true)} data-testid="abrir-asistente-formato">Asistente de formato</button>
        <button className="btn btn-primario" onClick={() => setEdit({ nombre: "", plantilla_origen: "otro", formato: "ambos", separador: ";", decimal_sep: ",", codificacion: "utf-8-bom", con_cabecera: true, filas: "por_empleado", columnas_fijas: [{ campo: "codigo_empleado", titulo: "Código" }, { campo: "nombre", titulo: "Nombre" }], conceptos: [{ campo: "trabajadas", titulo: "Horas trabajadas", codigo: "", formato: "horas_decimal" }], titulos_largo: { concepto: "Código concepto", descripcion: "Concepto", cantidad: "Cantidad" }, verificado: false, notas: null, activo: true })}><IcoMas width={16} height={16} /> Nuevo perfil</button></div>
      <p className="suave">Cada gestoría pide sus columnas. Los dos perfiles genéricos funcionan sin saber nada del programa que use; las plantillas de programas concretos están sin verificar y se ajustan a mano.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : (
        <table className="tabla" data-testid="tabla-perfiles"><thead><tr><th>Perfil</th><th>Origen</th><th>Disposición</th><th>Formato</th><th>Estado</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{lista.map((p) => (
            <tr key={p.id}><td><strong>{p.nombre}</strong>{p.notas ? <div className="ayuda" style={{ maxWidth: 420 }}>{p.notas}</div> : null}</td>
              <td>{ORIGEN_PERFIL[p.plantilla_origen]}</td>
              <td>{p.filas === "por_empleado" ? "Una fila por persona" : "Una fila por persona y concepto"}<div className="ayuda">{p.conceptos.length} conceptos · separador «{p.separador === "\t" ? "tabulador" : p.separador}» · decimal «{p.decimal_sep}»</div></td>
              <td>{p.formato === "ambos" ? "Excel y CSV" : p.formato === "xlsx" ? "Excel" : "CSV"}</td>
              <td>{p.verificado ? <span className="insignia">Verificado</span> : <span className="insignia aviso">Sin verificar</span>}{p.activo ? null : <span className="insignia neutra">Oculto</span>}
                {p.verificacion?.hallazgo ? (
                  <details style={{ maxWidth: 360, marginTop: 6 }} data-testid="verificacion-fabricante">
                    <summary>Qué dice el fabricante</summary>
                    <p className="ayuda" style={{ margin: "4px 0" }}>{p.verificacion.hallazgo}</p>
                    {p.verificacion.fuentes?.length ? <ul className="ayuda" style={{ margin: "4px 0", paddingLeft: 18 }}>{p.verificacion.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a></li>)}</ul> : <p className="ayuda" style={{ margin: "4px 0" }}>Sin documentación del fabricante localizada.</p>}
                    {p.verificacion.accion ? <p className="ayuda" style={{ margin: "4px 0" }}><strong>Qué hacer:</strong> {p.verificacion.accion}</p> : null}
                    {p.verificacion.leido_el ? <p className="ayuda" style={{ margin: "4px 0" }}>Leído el {fechaCorta(p.verificacion.leido_el)}.</p> : null}
                  </details>
                ) : null}</td>
              <td className="fila"><button className="btn btn-s" onClick={() => setEdit(p)}>Editar</button>
                <button className="btn btn-s btn-peligro" onClick={() => void nomina.borrarPerfil(cliente, p.id).then(cargar).catch((e: Error) => setError(e.message))}>Borrar</button></td></tr>
          ))}</tbody></table>
      )}
      {asistente ? <AsistenteFormato onCerrar={() => setAsistente(false)} onGuardado={async () => { setAsistente(false); await cargar(); }} /> : null}
      {edit ? <DialogoPerfil perfil={edit} onCerrar={() => setEdit(null)} onGuardado={async () => { setEdit(null); await cargar(); }} /> : null}
    </>
  );
}

function campoBase(c: string): string { return c.includes(":") ? c.split(":")[0]! : c; }

function DialogoPerfil({ perfil, onCerrar, onGuardado }: { perfil: Partial<PerfilExport>; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [p, setP] = useState<Partial<PerfilExport>>(perfil);
  const [error, setError] = useState("");
  const fijas = p.columnas_fijas ?? [];
  const conceptos = p.conceptos ?? [];
  const setConc = (i: number, x: Partial<Concepto>) => setP({ ...p, conceptos: conceptos.map((c, j) => (j === i ? { ...c, ...x } : c)) });
  const setFija = (i: number, x: Partial<ColumnaFija>) => setP({ ...p, columnas_fijas: fijas.map((c, j) => (j === i ? { ...c, ...x } : c)) });
  async function guardar(e: FormEvent) {
    e.preventDefault();
    try { await nomina.guardarPerfil(cliente, p); await onGuardado(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={p.id ? `Editar «${p.nombre}»` : "Nuevo perfil"} ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar} data-testid="form-perfil">
        {p.id && !p.verificado ? <Aviso tipo="aviso">Plantilla sin verificar. Contrasta el formato con la documentación del fabricante o con tu gestoría; cuando lo hayas comprobado, marca «Verificado».</Aviso> : null}
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pf-n">Nombre</label><input id="pf-n" required maxLength={80} value={p.nombre ?? ""} onChange={(e) => setP({ ...p, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pf-o">Programa de nómina</label><select id="pf-o" value={p.plantilla_origen} onChange={(e) => setP({ ...p, plantilla_origen: e.target.value as PerfilExport["plantilla_origen"] })}>{Object.entries(ORIGEN_PERFIL).map(([k, t]) => <option key={k} value={k}>{t}</option>)}<option value="otro">Otro</option></select></div>
          <div className="campo"><label htmlFor="pf-f">Archivos</label><select id="pf-f" value={p.formato} onChange={(e) => setP({ ...p, formato: e.target.value as PerfilExport["formato"] })}><option value="ambos">Excel y CSV</option><option value="xlsx">Solo Excel</option><option value="csv">Solo CSV</option></select></div>
          <div className="campo"><label htmlFor="pf-l">Disposición</label><select id="pf-l" value={p.filas} onChange={(e) => setP({ ...p, filas: e.target.value as PerfilExport["filas"] })}><option value="por_empleado">Una fila por persona, una columna por concepto</option><option value="por_concepto">Una fila por persona y concepto (código y cantidad)</option></select></div>
          <div className="campo"><label htmlFor="pf-s">Separador del CSV</label><select id="pf-s" value={p.separador} onChange={(e) => setP({ ...p, separador: e.target.value as PerfilExport["separador"] })}><option value=";">Punto y coma</option><option value=",">Coma</option><option value={"\t"}>Tabulador</option><option value="|">Barra vertical</option></select></div>
          <div className="campo"><label htmlFor="pf-d">Decimal del CSV</label><select id="pf-d" value={p.decimal_sep} onChange={(e) => setP({ ...p, decimal_sep: e.target.value as "," | "." })}><option value=",">Coma (1,5)</option><option value=".">Punto (1.5)</option></select></div>
          <div className="campo"><label htmlFor="pf-c">Codificación del CSV</label><select id="pf-c" value={p.codificacion} onChange={(e) => setP({ ...p, codificacion: e.target.value as PerfilExport["codificacion"] })}><option value="utf-8-bom">UTF-8 con marca (Excel en español)</option><option value="utf-8">UTF-8</option><option value="latin1">Latin-1 (programas antiguos)</option></select></div>
          <label className="fila" style={{ alignSelf: "end" }}><input type="checkbox" checked={p.con_cabecera ?? true} onChange={(e) => setP({ ...p, con_cabecera: e.target.checked })} /> Primera fila con los títulos</label>
        </div>
        <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Columnas de identificación</legend>
          {fijas.map((f, i) => (
            <div key={i} className="fila-envuelta">
              <select aria-label={`Campo de la columna ${i + 1}`} value={f.campo} onChange={(e) => setFija(i, { campo: e.target.value })}>{CAMPOS_FIJOS.map((c) => <option key={c.campo} value={c.campo}>{c.titulo}</option>)}</select>
              <input aria-label={`Título de la columna ${i + 1}`} value={f.titulo} maxLength={60} onChange={(e) => setFija(i, { titulo: e.target.value })} />
              <button type="button" className="btn btn-s" onClick={() => setP({ ...p, columnas_fijas: fijas.filter((_, j) => j !== i) })}>Quitar</button>
            </div>
          ))}
          <div><button type="button" className="btn btn-s" onClick={() => setP({ ...p, columnas_fijas: [...fijas, { campo: "codigo_empleado", titulo: "Código" }] })}>Añadir columna</button></div>
        </fieldset>
        <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Conceptos (variables que se exportan)</legend>
          <div style={{ overflowX: "auto" }}><table className="tabla" data-testid="tabla-conceptos"><thead><tr><th>Variable</th><th>Título</th><th>Código de concepto</th><th>Cantidad</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>{conceptos.map((c, i) => {
              const base = campoBase(c.campo);
              const dinamico = PREFIJOS.some(([k]) => k === base) && c.campo.includes(":");
              return (
                <tr key={i}>
                  <td className="fila-envuelta"><select aria-label={`Variable ${i + 1}`} value={dinamico ? base : c.campo} onChange={(e) => setConc(i, { campo: PREFIJOS.some(([k]) => k === e.target.value) ? `${e.target.value}:` : e.target.value })}>
                    {CAMPOS_CONCEPTO.map((x) => <option key={x.campo} value={x.campo}>{x.titulo}</option>)}
                    {PREFIJOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
                    {dinamico ? <input aria-label={`Código de la variable ${i + 1}`} style={{ width: 130 }} placeholder="código" value={c.campo.split(":")[1] ?? ""} onChange={(e) => setConc(i, { campo: `${base}:${e.target.value}` })} /> : null}</td>
                  <td><input aria-label={`Título del concepto ${i + 1}`} value={c.titulo} maxLength={60} onChange={(e) => setConc(i, { titulo: e.target.value })} /></td>
                  <td><input aria-label={`Código del concepto ${i + 1}`} style={{ width: 110 }} maxLength={20} value={c.codigo ?? ""} onChange={(e) => setConc(i, { codigo: e.target.value })} /></td>
                  <td><select aria-label={`Cantidad del concepto ${i + 1}`} value={c.formato ?? "horas_decimal"} onChange={(e) => setConc(i, { formato: e.target.value as FormatoCantidad })}><option value="horas_decimal">Horas decimales (8,5)</option><option value="horas_hhmm">Horas y minutos (8:30)</option><option value="minutos">Minutos</option><option value="numero">Número tal cual</option></select></td>
                  <td><button type="button" className="btn btn-s" onClick={() => setP({ ...p, conceptos: conceptos.filter((_, j) => j !== i) })}>Quitar</button></td>
                </tr>
              );
            })}</tbody></table></div>
          <div><button type="button" className="btn btn-s" onClick={() => setP({ ...p, conceptos: [...conceptos, { campo: "extra", titulo: "Horas extra", codigo: "", formato: "horas_decimal" }] })}>Añadir concepto</button></div>
        </fieldset>
        {p.filas === "por_concepto" ? (
          <div className="cuadricula-2">
            {(["concepto", "descripcion", "cantidad"] as const).map((k) => (
              <div key={k} className="campo"><label htmlFor={`pf-t-${k}`}>Título de la columna «{k === "concepto" ? "código de concepto" : k}»</label>
                <input id={`pf-t-${k}`} value={p.titulos_largo?.[k] ?? ""} onChange={(e) => setP({ ...p, titulos_largo: { ...p.titulos_largo, [k]: e.target.value } })} /></div>
            ))}
          </div>
        ) : null}
        <div className="campo"><label htmlFor="pf-notas">Notas</label><textarea id="pf-notas" rows={2} maxLength={1000} value={p.notas ?? ""} onChange={(e) => setP({ ...p, notas: e.target.value })} /></div>
        <div className="fila-envuelta">
          <label className="fila"><input type="checkbox" checked={p.verificado ?? false} onChange={(e) => setP({ ...p, verificado: e.target.checked })} /> Verificado con la gestoría o con el fabricante</label>
          <label className="fila"><input type="checkbox" checked={p.activo ?? true} onChange={(e) => setP({ ...p, activo: e.target.checked })} /> Se ofrece al exportar</label>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar perfil</button></div>
      </form>
    </Dialogo>
  );
}
