"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { comprobarExistentes, importar, sha256Hex, type ResultadoImportacion } from "@/altas/cliente-altas";
import { informeCsv, informeExcel, nombreInforme } from "@/altas/informe";
import { ErrorLectura, leerTabla, type TablaLeida } from "@/altas/lector";
import { CAMPOS, problemasDeMapeo, proponerMapeo, type Campo, type Mapeo } from "@/altas/mapeo";
import { avisoTexto, motivoTexto } from "@/altas/textos";
import { resumir, validarFilas, type Existentes, type ResultadoFila } from "@/altas/validar";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import estilos from "./altas.module.css";

type Paso = "archivo" | "columnas" | "revision" | "resultado";
const PASOS: { id: Paso; texto: string }[] = [
  { id: "archivo", texto: "Archivo" }, { id: "columnas", texto: "Columnas" }, { id: "revision", texto: "Revisión" }, { id: "resultado", texto: "Resultado" },
];

function descargar(nombre: string, contenido: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function AsistenteImportacion() {
  const { cliente } = useSesionLista();
  const { sedes, esAdmin, recargar } = useDatosConsola();
  const [paso, setPaso] = useState<Paso>("archivo");
  const [archivo, setArchivo] = useState<{ nombre: string; sha256: string; bytes: Uint8Array } | null>(null);
  const [tabla, setTabla] = useState<TablaLeida | null>(null);
  const [mapeo, setMapeo] = useState<Mapeo>([]);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [sedeDefecto, setSedeDefecto] = useState("");
  const [crearSedes, setCrearSedes] = useState(false);
  const [crearEquipos, setCrearEquipos] = useState(true);
  const [nombreDeCorreo, setNombreDeCorreo] = useState(false);
  const [existentes, setExistentes] = useState<Existentes | undefined>();
  const [vista, setVista] = useState<"problemas" | "validas" | "todas">("problemas");
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const clave = useRef(uuidV4());
  const entrada = useRef<HTMLInputElement>(null);

  const sedeDefectoNombre = sedes.find((s) => s.id === sedeDefecto)?.nombre ?? null;
  const resultados = useMemo<ResultadoFila[]>(
    () => (tabla ? validarFilas(tabla, mapeo, { nombreDesdeCorreo: nombreDeCorreo, sedeDefecto: sedeDefectoNombre, sedesConocidas: sedes.map((s) => s.nombre), crearSedes }, existentes) : []),
    [tabla, mapeo, nombreDeCorreo, sedeDefectoNombre, sedes, crearSedes, existentes],
  );
  const resumen = useMemo(() => resumir(resultados), [resultados]);
  const problemas = tabla ? problemasDeMapeo(mapeo, nombreDeCorreo) : [];

  const cargar = useCallback(async (f: File, hoja?: string) => {
    setError("");
    setOcupado(true);
    try {
      const bytes = hoja && archivo ? archivo.bytes : new Uint8Array(await f.arrayBuffer());
      const t = await leerTabla(bytes, f.name, hoja);
      setArchivo(hoja && archivo ? archivo : { nombre: f.name, sha256: await sha256Hex(bytes), bytes });
      setTabla(t);
      setMapeo(proponerMapeo(t.cabeceras));
      setExistentes(undefined);
      clave.current = uuidV4();
      setPaso("columnas");
    } catch (e) {
      setError(e instanceof ErrorLectura ? e.message : "No se pudo leer el archivo.");
    } finally {
      setOcupado(false);
    }
  }, [archivo]);

  async function irARevision() {
    setError("");
    setOcupado(true);
    try {
      // Primero se valida el archivo solo; luego se cruza con lo que la empresa ya tiene.
      const previa = validarFilas(tabla!, mapeo, { nombreDesdeCorreo: nombreDeCorreo, sedeDefecto: sedeDefectoNombre, sedesConocidas: sedes.map((s) => s.nombre), crearSedes });
      setExistentes(await comprobarExistentes(cliente, previa));
      setVista("problemas");
      setPaso("revision");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar() {
    if (!archivo) return;
    setError("");
    setOcupado(true);
    try {
      const r = await importar(cliente, {
        clave: clave.current, archivo: archivo.nombre, sha256: archivo.sha256, resultados,
        opciones: { sede_defecto: sedeDefecto || null, crear_sedes: crearSedes, crear_equipos: crearEquipos },
      });
      setResultado(r);
      setPaso("resultado");
      await recargar();
    } catch (e) {
      setError(`${(e as Error).message} No se importó nada: puedes volver a intentarlo.`);
    } finally {
      setOcupado(false);
    }
  }

  // Resultado final: lo que la base decidió sobre cada fila sustituye a lo que preveía la validación.
  const finales = useMemo<ResultadoFila[]>(() => {
    if (!resultado) return resultados;
    const porFila = new Map(resultado.filas.map((f) => [f.fila, f]));
    return resultados.map((r) => {
      const s = porFila.get(r.fila);
      if (!s || s.resultado === "creada") return s?.avisos ? { ...r, avisos: s.avisos } : r;
      return { ...r, estado: s.resultado === "duplicada" ? "duplicada" : "rechazada", motivos: [s.motivo ?? "rechazada"] };
    });
  }, [resultados, resultado]);

  const asignar = (i: number, campo: Campo | null) => setMapeo((m) => m.map((c, k) => (k === i ? campo : c)));
  const hayQueImportar = resumen.validas > 0;
  const sinSede = !sedeDefecto && !mapeo.includes("sede");
  const filasVista = resultados.filter((r) => (vista === "todas" ? true : vista === "validas" ? r.estado === "valida" : r.estado !== "valida" || r.avisos.length > 0)).slice(0, 100);

  if (!esAdmin) return <Aviso tipo="info">La importación solo está disponible para el administrador con segundo factor.</Aviso>;

  return (
    <div className="pila">
      <ol className={estilos.pasos} aria-label="Pasos de la importación">
        {PASOS.map((p, i) => (
          <li key={p.id} className={estilos.paso} aria-current={p.id === paso ? "step" : undefined} data-hecho={PASOS.findIndex((x) => x.id === paso) > i}>
            <span className={estilos.num} aria-hidden="true">{i + 1}</span>{p.texto}
          </li>
        ))}
      </ol>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      {paso === "archivo" ? (
        <section className="pila" aria-labelledby="t-archivo">
          <h2 id="t-archivo">Sube un archivo CSV o Excel</h2>
          <div
            className={estilos.zona}
            data-activa={arrastrando}
            onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => { e.preventDefault(); setArrastrando(false); const f = e.dataTransfer.files[0]; if (f) void cargar(f); }}
          >
            <p><strong>Arrastra aquí el archivo</strong> o elígelo desde tu equipo</p>
            <p className="suave pequeno">CSV (UTF-8 o Excel en español) o Excel .xlsx. Hasta 5.000 filas y 15 MB. El archivo se lee en tu navegador: no se sube hasta que confirmes.</p>
            <input ref={entrada} id="archivo-altas" data-testid="archivo-altas" type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm,text/csv" className="solo-lector" onChange={(e) => { const f = e.target.files?.[0]; if (f) void cargar(f); }} />
            <label htmlFor="archivo-altas" className="btn btn-primario" style={{ cursor: "pointer" }}>{ocupado ? "Leyendo…" : "Elegir archivo"}</label>
          </div>
          <Aviso tipo="info">Cada persona necesita al menos un nombre. Los correos y teléfonos se guardan cifrados y sirven para detectar duplicados. Las cuentas de acceso se crean después, con códigos de invitación.</Aviso>
        </section>
      ) : null}

      {paso === "columnas" && tabla ? (
        <section className="pila" aria-labelledby="t-columnas">
          <div className="fila-envuelta">
            <h2 id="t-columnas">Asigna las columnas</h2>
            <span className="insignia neutra">{archivo?.nombre}</span>
            <span className="insignia neutra">{tabla.filas.length} filas</span>
            {tabla.hojas.length > 1 ? (
              <label className="fila">Hoja <select value={tabla.hoja ?? ""} onChange={(e) => archivo && void cargar(new File([], archivo.nombre), e.target.value)} style={{ width: "auto" }}>{tabla.hojas.map((h) => <option key={h}>{h}</option>)}</select></label>
            ) : null}
          </div>
          {tabla.avisos.map((a) => <Aviso key={a} tipo="aviso">{a}</Aviso>)}
          <p className="suave">Ya propusimos una asignación según los títulos. Corrígela si hace falta; lo que quede en «No importar» se ignora.</p>
          <div className={estilos.envoltorio}>
            <table className={`tabla ${estilos.tablaMapeo}`} data-testid="tabla-mapeo">
              <thead><tr><th>Columna del archivo</th><th>Primeros valores</th><th>Es…</th></tr></thead>
              <tbody>
                {tabla.cabeceras.map((cab, i) => (
                  <tr key={i}>
                    <td><strong>{cab}</strong></td>
                    <td><div className={estilos.muestra}>{tabla.filas.slice(0, 3).map((f) => f[i]).filter(Boolean).join(" · ") || <span className="suave">vacía</span>}</div></td>
                    <td>
                      <select aria-label={`Campo para la columna ${cab}`} value={mapeo[i] ?? ""} onChange={(e) => asignar(i, (e.target.value || null) as Campo | null)} style={{ width: "auto", minWidth: 180 }}>
                        <option value="">No importar</option>
                        {CAMPOS.map((c) => <option key={c.campo} value={c.campo}>{c.etiqueta}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={estilos.opciones}>
            <div className="campo">
              <label htmlFor="sede-defecto">Sede por defecto</label>
              <select id="sede-defecto" value={sedeDefecto} onChange={(e) => setSedeDefecto(e.target.value)}>
                <option value="">{mapeo.includes("sede") ? "Solo la del archivo" : "Elige una sede…"}</option>
                {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
              <span className="ayuda">Para las filas sin sede propia.</span>
            </div>
            <div className="pila-s">
              <label className={estilos.marca}><input type="checkbox" checked={nombreDeCorreo} onChange={(e) => setNombreDeCorreo(e.target.checked)} /><span><strong>Deducir el nombre del correo</strong> cuando la fila no lo trae (juan.perez@… → Juan Perez).</span></label>
              <label className={estilos.marca}><input type="checkbox" checked={crearEquipos} onChange={(e) => setCrearEquipos(e.target.checked)} /><span><strong>Crear los equipos que no existan</strong> (solo con el módulo de cuadrantes).</span></label>
              <label className={estilos.marca}><input type="checkbox" checked={crearSedes} onChange={(e) => setCrearSedes(e.target.checked)} /><span><strong>Crear las sedes que no existan</strong> con zona horaria Europa/Madrid.</span></label>
            </div>
          </div>
          {problemas.map((p) => <Aviso key={p} tipo="aviso">{p}</Aviso>)}
          {sinSede && !problemas.length ? <Aviso tipo="aviso">Elige una sede por defecto o asigna la columna de sede.</Aviso> : null}
          <div className="fila-envuelta">
            <button className="btn" onClick={() => { setPaso("archivo"); setTabla(null); }}>Cambiar archivo</button>
            <div className="espacio" />
            <button className="btn btn-primario" data-testid="a-revision" disabled={ocupado || problemas.length > 0 || sinSede} onClick={() => void irARevision()}>{ocupado ? "Comprobando…" : "Revisar filas"}</button>
          </div>
        </section>
      ) : null}

      {paso === "revision" && tabla ? (
        <section className="pila" aria-labelledby="t-revision">
          <h2 id="t-revision">Revisa antes de importar</h2>
          <div className={estilos.cifras} data-testid="cifras-revision">
            <div className={estilos.cifra}><span>Filas del archivo</span><strong>{resumen.total}</strong></div>
            <div className={estilos.cifra} data-tipo="ok"><span>Se importarán</span><strong data-testid="n-validas">{resumen.validas}</strong></div>
            <div className={estilos.cifra} data-tipo="aviso"><span>Duplicadas</span><strong data-testid="n-duplicadas">{resumen.duplicadas}</strong></div>
            <div className={estilos.cifra} data-tipo="error"><span>Rechazadas</span><strong data-testid="n-rechazadas">{resumen.rechazadas}</strong></div>
          </div>
          {Object.keys(resumen.porMotivo).length > 0 ? (
            <ul className="suave" style={{ margin: 0, paddingLeft: 18 }}>
              {Object.entries(resumen.porMotivo).map(([m, n]) => <li key={m}>{n} · {motivoTexto(m)}</li>)}
            </ul>
          ) : null}
          <div className={estilos.pestanas} role="tablist" aria-label="Vista previa">
            {(["problemas", "validas", "todas"] as const).map((v) => (
              <button key={v} role="tab" aria-selected={vista === v} className={`btn btn-s${vista === v ? " btn-primario" : ""}`} onClick={() => setVista(v)}>
                {v === "problemas" ? "Con problemas o avisos" : v === "validas" ? "Válidas" : "Todas"}
              </button>
            ))}
            <div className="espacio" />
            {resumen.rechazadas + resumen.duplicadas > 0 ? (
              <>
                <button className="btn btn-s" data-testid="descargar-csv" onClick={() => descargar(nombreInforme(archivo!.nombre), informeCsv(tabla, resultados), "text/csv;charset=utf-8")}>Descargar rechazadas (CSV)</button>
                <button className="btn btn-s" onClick={() => void informeExcel(tabla, resultados).then((x) => descargar(nombreInforme(archivo!.nombre).replace(/\.csv$/, ".xlsx"), x as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))}>Descargar (Excel)</button>
              </>
            ) : null}
          </div>
          <div className={estilos.envoltorio}>
            <table className="tabla" data-testid="tabla-previa">
              <thead><tr><th>Fila</th><th>Nombre</th><th>Correo</th><th>Teléfonos</th><th>Puesto</th><th>Estado</th></tr></thead>
              <tbody>
                {filasVista.length === 0 ? <tr><td colSpan={6} className="suave">Nada que mostrar en esta vista.</td></tr> : filasVista.map((r) => (
                  <tr key={r.fila}>
                    <td>{r.fila}</td>
                    <td>{`${r.datos.nombre} ${r.datos.apellido}`.trim() || <span className="suave">—</span>}</td>
                    <td>{r.datos.correo ?? <span className="suave">—</span>}</td>
                    <td>{r.datos.telefonos.join(", ") || <span className="suave">—</span>}</td>
                    <td>{r.datos.puesto ?? <span className="suave">—</span>}</td>
                    <td>
                      {r.estado === "valida" ? <span className={`insignia${r.avisos.length ? " aviso" : ""}`}>{r.avisos.length ? "Con aviso" : "Válida"}</span> : r.estado === "duplicada" ? <span className="insignia aviso">Duplicada</span> : <span className="insignia error">Rechazada</span>}
                      <div className={estilos.celdaMotivo}>{[...r.motivos.map(motivoTexto), ...r.avisos.map(avisoTexto)].join(" ")}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {vista !== "validas" && resultados.length > 100 ? <p className="suave pequeno">Se muestran las primeras 100 filas de la vista; el informe descargable las trae todas.</p> : null}
          <div className="fila-envuelta">
            <button className="btn" onClick={() => setPaso("columnas")}>Volver a las columnas</button>
            <div className="espacio" />
            <button className="btn btn-primario" data-testid="confirmar-importacion" disabled={ocupado || !hayQueImportar} onClick={() => void confirmar()}>
              {ocupado ? "Importando…" : `Importar ${resumen.validas} ${resumen.validas === 1 ? "persona" : "personas"}`}
            </button>
          </div>
          <p className="ayuda">Todo se importa en una sola operación: si algo falla, no se guarda nada. Queda registrado en la auditoría de la empresa.</p>
        </section>
      ) : null}

      {paso === "resultado" && resultado && tabla ? (
        <section className="pila" aria-labelledby="t-resultado">
          <h2 id="t-resultado">Importación terminada</h2>
          <Aviso tipo="ok" rol="status">{resultado.repetida ? "Esta importación ya se había hecho; se muestra su resultado." : `Se crearon ${resultado.creadas} fichas.`}</Aviso>
          <div className={estilos.cifras} data-testid="cifras-resultado">
            <div className={estilos.cifra} data-tipo="ok"><span>Creadas</span><strong data-testid="r-creadas">{resultado.creadas}</strong></div>
            <div className={estilos.cifra} data-tipo="aviso"><span>Duplicadas</span><strong>{resultado.duplicadas + resumen.duplicadas}</strong></div>
            <div className={estilos.cifra} data-tipo="error"><span>Rechazadas</span><strong>{resultado.rechazadas + resumen.rechazadas}</strong></div>
            <div className={estilos.cifra}><span>Con aviso</span><strong>{resultado.con_avisos}</strong></div>
          </div>
          <div className="fila-envuelta">
            <button className="btn" onClick={() => descargar(nombreInforme(archivo!.nombre), informeCsv(tabla, finales, true), "text/csv;charset=utf-8")}>Descargar informe de filas no importadas y avisos</button>
            <div className="espacio" />
            <Link className="btn" href="/consola/altas/invitaciones" data-testid="ir-a-invitaciones">Generar invitaciones</Link>
            <Link className="btn btn-primario" href="/consola/personas">Ver personas</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
