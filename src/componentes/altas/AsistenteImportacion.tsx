"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { comprobarExistentes, empresasDestino, importarReparto, sha256Hex, type Actor, type EmpresaDestino, type ResultadoImportacion, type ResultadoReparto } from "@/altas/cliente-altas";
import { informeCsv, informeExcel, nombreInforme } from "@/altas/informe";
import { ErrorLectura, leerTabla, type TablaLeida } from "@/altas/lector";
import { CAMPOS, problemasDeMapeo, proponerMapeo, type Campo, type Mapeo } from "@/altas/mapeo";
import { asignarDestinos, aRegla, borradorInicial, contarPorDestino, problemasDeRegla, type BorradorReparto } from "@/altas/reparto";
import { avisoTexto, motivoTexto } from "@/altas/textos";
import { resumir, validarFilas, type Existentes, type ResultadoFila } from "@/altas/validar";
import { useDatosConsola } from "@/lib/datos-consola";
import PasoReparto, { nombreDeDestino } from "./PasoReparto";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import estilos from "./altas.module.css";

type Paso = "archivo" | "columnas" | "reparto" | "revision" | "resultado";
const PASOS_BASE: { id: Paso; texto: string }[] = [
  { id: "archivo", texto: "Archivo" }, { id: "columnas", texto: "Columnas" }, { id: "reparto", texto: "Reparto" }, { id: "revision", texto: "Revisión" }, { id: "resultado", texto: "Resultado" },
];

function textoAtomicidad(empresas: readonly EmpresaDestino[], repartir: boolean): string {
  return repartir && empresas.length > 1
    ? "Cada empresa se importa en su propia operación: si una falla, no se guarda nada de ella, y puedes reintentarla sin duplicar las demás."
    : "Todo se importa en una sola operación: si algo falla, no se guarda nada.";
}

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

export interface PropsAsistente {
  /** Quién importa: el administrador de su empresa, o la plataforma en nombre de las empresas que elija. */
  actor: Actor;
  /** Destinos posibles. Para el administrador, su propia empresa (id vacío) con sus sedes. */
  empresas: EmpresaDestino[];
  permitido: boolean;
  alTerminar?: () => Promise<void> | void;
  /** Enlaces del final (generar invitaciones, ver personas): solo tienen sentido dentro de una empresa. */
  enlaces?: boolean;
}

/** Importación del administrador: sus sedes salen de los datos de la consola. */
export default function AsistenteImportacion() {
  const { sedes, esAdmin, recargar } = useDatosConsola();
  const empresas = useMemo<EmpresaDestino[]>(() => [{ id: "", nombre: "Mi empresa", sedes: sedes.map((s) => ({ id: s.id, nombre: s.nombre })) }], [sedes]);
  return <AsistenteBase actor="admin" empresas={empresas} permitido={esAdmin} alTerminar={recargar} enlaces />;
}

/** Importación de la plataforma: elige empresa y sede de cada fila o grupo de filas. */
export function AsistentePlataforma() {
  const { cliente } = useSesionLista();
  const [empresas, setEmpresas] = useState<EmpresaDestino[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    empresasDestino(cliente, "plataforma").then((e) => vivo && setEmpresas(e)).catch((x: Error) => vivo && setError(x.message));
    return () => { vivo = false; };
  }, [cliente]);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!empresas) return <p role="status" className="suave">Cargando empresas…</p>;
  return <AsistenteBase actor="plataforma" empresas={empresas} permitido />;
}

export function AsistenteBase({ actor, empresas, permitido, alTerminar, enlaces = false }: PropsAsistente) {
  const { cliente } = useSesionLista();
  const sedes = useMemo(() => (empresas.length === 1 && empresas[0]!.id === "" ? empresas[0]!.sedes : []), [empresas]);
  const esPlataforma = actor === "plataforma";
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
  const [porEmpresa, setPorEmpresa] = useState<ResultadoReparto[]>([]);
  const [repartir, setRepartir] = useState(esPlataforma);
  const [borrador, setBorrador] = useState<BorradorReparto>(borradorInicial);
  const clave = useRef(uuidV4());
  const entrada = useRef<HTMLInputElement>(null);

  const sedeDefectoNombre = sedes.find((s) => s.id === sedeDefecto)?.nombre ?? null;
  const regla = useMemo(() => aRegla(borrador), [borrador]);
  const problemasReparto = useMemo(() => (repartir && tabla ? problemasDeRegla(regla, tabla.filas.length) : []), [repartir, tabla, regla]);
  const destinos = useMemo(() => (repartir && tabla ? asignarDestinos(tabla, regla) : undefined), [repartir, tabla, regla]);
  const cuentas = useMemo(() => contarPorDestino(destinos ?? []), [destinos]);
  const opcionesValidacion = useMemo(
    () => ({ nombreDesdeCorreo: nombreDeCorreo, sedeDefecto: sedeDefectoNombre, sedesConocidas: sedes.map((s) => s.nombre), crearSedes: crearSedes && !repartir, ...(destinos ? { destinos } : {}) }),
    [nombreDeCorreo, sedeDefectoNombre, sedes, crearSedes, repartir, destinos],
  );
  const resultados = useMemo<ResultadoFila[]>(
    () => (tabla ? validarFilas(tabla, mapeo, opcionesValidacion, existentes) : []),
    [tabla, mapeo, opcionesValidacion, existentes],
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
      const previa = validarFilas(tabla!, mapeo, opcionesValidacion);
      setExistentes(await comprobarExistentes(cliente, previa, actor));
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
      const partes = await importarReparto(cliente, {
        clave: clave.current, archivo: archivo.nombre, sha256: archivo.sha256, resultados, actor,
        opciones: { sede_defecto: repartir ? null : sedeDefecto || null, crear_sedes: crearSedes && !repartir, crear_equipos: crearEquipos },
      });
      setPorEmpresa(partes);
      const ok = partes.filter((x) => x.resultado).map((x) => x.resultado!);
      const fallos = partes.filter((x) => x.error);
      setResultado({
        importacion: ok.map((x) => x.importacion).join(","), total: ok.reduce((a, x) => a + x.total, 0), creadas: ok.reduce((a, x) => a + x.creadas, 0),
        rechazadas: ok.reduce((a, x) => a + x.rechazadas, 0), duplicadas: ok.reduce((a, x) => a + x.duplicadas, 0), con_avisos: ok.reduce((a, x) => a + x.con_avisos, 0),
        repetida: ok.length > 0 && ok.every((x) => x.repetida), filas: ok.flatMap((x) => x.filas),
      });
      if (fallos.length > 0) setError(`${fallos.length === 1 ? "Una empresa no se pudo importar" : `${fallos.length} empresas no se pudieron importar`}; las demás ya están hechas. Puedes pulsar «Reintentar» para completar solo lo que falta.`);
      setPaso("resultado");
      await alTerminar?.();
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
  const sinSede = !repartir && !sedeDefecto && !mapeo.includes("sede");
  const filasVista = resultados.filter((r) => (vista === "todas" ? true : vista === "validas" ? r.estado === "valida" : r.estado !== "valida" || r.avisos.length > 0)).slice(0, 100);

  const PASOS = repartir ? PASOS_BASE : PASOS_BASE.filter((p) => p.id !== "reparto");
  if (!permitido) return <Aviso tipo="info">La importación solo está disponible para el administrador con segundo factor.</Aviso>;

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
            {esPlataforma ? null : <div className="campo">
              <label htmlFor="sede-defecto">Sede por defecto</label>
              <select id="sede-defecto" value={sedeDefecto} onChange={(e) => setSedeDefecto(e.target.value)}>
                <option value="">{mapeo.includes("sede") ? "Solo la del archivo" : "Elige una sede…"}</option>
                {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
              <span className="ayuda">Para las filas sin sede propia.</span>
            </div>}
            <div className="pila-s">
              <label className={estilos.marca}><input type="checkbox" checked={nombreDeCorreo} onChange={(e) => setNombreDeCorreo(e.target.checked)} /><span><strong>Deducir el nombre del correo</strong> cuando la fila no lo trae (juan.perez@… → Juan Perez).</span></label>
              <label className={estilos.marca}><input type="checkbox" checked={crearEquipos} onChange={(e) => setCrearEquipos(e.target.checked)} /><span><strong>Crear los equipos que no existan</strong> (solo con el módulo de cuadrantes).</span></label>
              {esPlataforma ? null : <label className={estilos.marca}><input type="checkbox" checked={crearSedes} onChange={(e) => setCrearSedes(e.target.checked)} /><span><strong>Crear las sedes que no existan</strong> con zona horaria Europa/Madrid.</span></label>}
              {esPlataforma ? null : <label className={estilos.marca}><input type="checkbox" checked={repartir} onChange={(e) => setRepartir(e.target.checked)} data-testid="activar-reparto" /><span><strong>Repartir las filas entre sedes</strong> según una columna, por tramos o a partes iguales.</span></label>}
            </div>
          </div>
          {problemas.map((p) => <Aviso key={p} tipo="aviso">{p}</Aviso>)}
          {sinSede && !problemas.length ? <Aviso tipo="aviso">Elige una sede por defecto o asigna la columna de sede.</Aviso> : null}
          <div className="fila-envuelta">
            <button className="btn" onClick={() => { setPaso("archivo"); setTabla(null); }}>Cambiar archivo</button>
            <div className="espacio" />
            {repartir ? (
              <button className="btn btn-primario" data-testid="a-reparto" disabled={problemas.length > 0} onClick={() => setPaso("reparto")}>Siguiente: reparto</button>
            ) : (
              <button className="btn btn-primario" data-testid="a-revision" disabled={ocupado || problemas.length > 0 || sinSede} onClick={() => void irARevision()}>{ocupado ? "Comprobando…" : "Revisar filas"}</button>
            )}
          </div>
        </section>
      ) : null}

      {paso === "reparto" && tabla ? (
        <section className="pila" aria-labelledby="t-reparto">
          <h2 id="t-reparto">{esPlataforma ? "¿A qué empresa y sede va cada fila?" : "¿A qué sede va cada fila?"}</h2>
          <PasoReparto tabla={tabla} empresas={empresas} borrador={borrador} onCambio={setBorrador} problemas={problemasReparto} cuentas={cuentas} />
          <div className="fila-envuelta">
            <button className="btn" onClick={() => setPaso("columnas")}>Volver a las columnas</button>
            <div className="espacio" />
            <button className="btn btn-primario" data-testid="a-revision-reparto" disabled={ocupado || problemasReparto.length > 0 || cuentas.porDestino.size === 0} onClick={() => void irARevision()}>{ocupado ? "Comprobando…" : "Revisar filas"}</button>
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
            {repartir ? <div className={estilos.cifra}><span>Sin destino</span><strong data-testid="n-omitidas">{resumen.omitidas}</strong></div> : null}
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
              <thead><tr><th>Fila</th><th>Nombre</th><th>Correo</th><th>Teléfonos</th><th>Puesto</th>{repartir ? <th>Destino</th> : null}<th>Estado</th></tr></thead>
              <tbody>
                {filasVista.length === 0 ? <tr><td colSpan={repartir ? 7 : 6} className="suave">Nada que mostrar en esta vista.</td></tr> : filasVista.map((r) => (
                  <tr key={r.fila}>
                    <td>{r.fila}</td>
                    <td>{`${r.datos.nombre} ${r.datos.apellido}`.trim() || <span className="suave">—</span>}</td>
                    <td>{r.datos.correo ?? <span className="suave">—</span>}</td>
                    <td>{r.datos.telefonos.join(", ") || <span className="suave">—</span>}</td>
                    <td>{r.datos.puesto ?? <span className="suave">—</span>}</td>
                    {repartir ? <td>{r.datos.destino ? nombreDeDestino(empresas, `${r.datos.destino.empresa}/${r.datos.destino.sede}`) : <span className="suave">—</span>}</td> : null}
                    <td>
                      {r.estado === "valida" ? <span className={`insignia${r.avisos.length ? " aviso" : ""}`}>{r.avisos.length ? "Con aviso" : "Válida"}</span> : r.estado === "duplicada" ? <span className="insignia aviso">Duplicada</span> : r.estado === "omitida" ? <span className="insignia neutra">Sin destino</span> : <span className="insignia error">Rechazada</span>}
                      <div className={estilos.celdaMotivo}>{[...r.motivos.map(motivoTexto), ...r.avisos.map(avisoTexto)].join(" ")}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {vista !== "validas" && resultados.length > 100 ? <p className="suave pequeno">Se muestran las primeras 100 filas de la vista; el informe descargable las trae todas.</p> : null}
          <div className="fila-envuelta">
            <button className="btn" onClick={() => setPaso(repartir ? "reparto" : "columnas")}>{repartir ? "Volver al reparto" : "Volver a las columnas"}</button>
            <div className="espacio" />
            <button className="btn btn-primario" data-testid="confirmar-importacion" disabled={ocupado || !hayQueImportar} onClick={() => void confirmar()}>
              {ocupado ? "Importando…" : `Importar ${resumen.validas} ${resumen.validas === 1 ? "persona" : "personas"}`}
            </button>
          </div>
          <p className="ayuda">{textoAtomicidad(empresas, repartir)} Queda registrado en la auditoría de cada empresa.</p>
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
          {porEmpresa.length > 1 || porEmpresa.some((x) => x.error) ? (
            <div className={estilos.envoltorio}>
              <table className="tabla" data-testid="tabla-por-empresa">
                <thead><tr><th>Empresa</th><th>Creadas</th><th>Duplicadas</th><th>Rechazadas</th><th>Estado</th></tr></thead>
                <tbody>
                  {porEmpresa.map((x) => (
                    <tr key={x.empresa}>
                      <td>{empresas.find((e) => e.id === x.empresa)?.nombre ?? x.empresa}</td>
                      <td>{x.resultado?.creadas ?? "—"}</td><td>{x.resultado?.duplicadas ?? "—"}</td><td>{x.resultado?.rechazadas ?? "—"}</td>
                      <td>{x.error ? <span className="insignia error" title={x.error}>No se importó</span> : <span className="insignia">Hecha</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="fila-envuelta">
            <button className="btn" onClick={() => descargar(nombreInforme(archivo!.nombre), informeCsv(tabla, finales, true), "text/csv;charset=utf-8")}>Descargar informe de filas no importadas y avisos</button>
            {porEmpresa.some((x) => x.error) ? <button className="btn btn-primario" data-testid="reintentar-importacion" disabled={ocupado} onClick={() => void confirmar()}>{ocupado ? "Importando…" : "Reintentar"}</button> : null}
            <div className="espacio" />
            {enlaces ? <Link className="btn" href="/consola/altas/invitaciones" data-testid="ir-a-invitaciones">Generar invitaciones</Link> : null}
            {enlaces ? <Link className="btn btn-primario" href="/consola/personas">Ver personas</Link> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
