"use client";

// Documentos por persona (portal del empleado) y plantillas creadas desde contratos subidos. La empresa
// sube nóminas en bloque (se emparejan con cada persona por su código de empleado), publica un documento
// con firma en orden entre varias personas, convierte un contrato en plantilla con marcadores y genera un
// contrato por persona. OpskrOn no envía correo: los avisos quedan en la cola de la empresa.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { IcoDescarga, IcoMas } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { documentos, nomina, plantillas } from "@/nomina/api-nomina";
import { definicionJustificante, definicionTexto } from "@/nomina/documento-pdf";
import { emparejarArchivo } from "@/nomina/emparejar";
import { descargar, sha256Hex } from "@/nomina/exportar";
import { extraerTexto, marcadoresDe, MARCADORES_PROPIOS } from "@/nomina/extraer-texto";
import { base64ABytes, bytesABase64, generarPdf } from "@/nomina/pdf-base";
import { ESTADO_DOC, fechaCorta, TIPO_DOC } from "@/nomina/textos";
import type { DocumentoNuevo, EstadoDocumento, FilaDocumento, FilaFirmante, Plantilla, TipoDocumento } from "@/nomina/tipos";
import ConfigFirmantes, { firmantesDe, type EstadoFirma } from "./ConfigFirmantes";
import FirmaDocumentos from "./FirmaDocumentos";

const MAX_PDF = 4 * 1024 * 1024;

async function bytesDe(f: File): Promise<Uint8Array> { return new Uint8Array(await f.arrayBuffer()); }
function esPdf(b: Uint8Array): boolean { return b.length > 100 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d; }

export default function PaginaDocumentos() {
  const { perfil } = useSesionLista();
  const { puedeGestionar } = useDatosConsola();
  const [pestana, setPestana] = useState<"documentos" | "plantillas">("documentos");
  if (!perfil.modulos.includes("documentos_empleado")) return <ModuloNoContratado nombre="El portal del empleado y la firma de documentos" rol={perfil.rol} />;
  if (!puedeGestionar) return <Aviso tipo="info">Los documentos de las personas los gestionan el administrador (con segundo factor) y los supervisores.</Aviso>;
  return (
    <>
      <div className="cabecera-pagina"><h1>Documentos</h1></div>
      <p className="suave">Nóminas y documentos por persona, con acuse de lectura y, si lo pides, firma manuscrita de una o varias personas en el orden que elijas. Cada firma queda sellada en el libro inalterable.</p>
      <div className="fila-envuelta" role="tablist" aria-label="Apartados">
        <button role="tab" aria-selected={pestana === "documentos"} className={`btn btn-s${pestana === "documentos" ? " btn-primario" : ""}`} onClick={() => setPestana("documentos")}>Documentos</button>
        <button role="tab" aria-selected={pestana === "plantillas"} className={`btn btn-s${pestana === "plantillas" ? " btn-primario" : ""}`} onClick={() => setPestana("plantillas")}>Plantillas</button>
      </div>
      {pestana === "documentos" ? <Documentos /> : <Plantillas />}
    </>
  );
}

// -------------------------------------------------------------------------------------------------
// Documentos
// -------------------------------------------------------------------------------------------------

function Documentos() {
  const { cliente, perfil } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [lista, setLista] = useState<FilaDocumento[] | null>(null);
  const [estado, setEstado] = useState<"" | EstadoDocumento>("");
  const [tipo, setTipo] = useState<"" | TipoDocumento>("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [dialogo, setDialogo] = useState<"nominas" | "uno" | null>(null);
  const [detalle, setDetalle] = useState<FilaDocumento | null>(null);
  const [anulando, setAnulando] = useState<FilaDocumento | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [turnoMio, setTurnoMio] = useState<string[]>([]);
  const [firmando, setFirmando] = useState<FilaDocumento | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [d, f] = await Promise.all([documentos.lista(cliente), documentos.firmantes(cliente)]);
      setLista(d); setTurnoMio(f.filter((x) => x.soy_yo && x.turno).map((x) => x.documento_id)); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const filas = useMemo(() => (lista ?? []).filter((d) => (!estado || d.estado === estado) && (!tipo || d.tipo === tipo)), [lista, estado, tipo]);
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const nombreDe = (d: FilaDocumento) => d.nombre ?? trabajadores.find((t) => t.worker_ref === d.worker_ref)?.nombre ?? `Ficha ${d.worker_ref.slice(0, 6)}`;

  async function accion(id: string, que: () => Promise<string>) {
    setOcupada(id);
    try { setOk(await que()); setError(""); await cargar(); } catch (e) { setError((e as Error).message); setOk(""); }
    setOcupada(null);
  }

  return (
    <>
      <div className="fila-envuelta">
        <button className="btn btn-primario" disabled={!esAdmin && perfil.rol !== "supervisor"} onClick={() => setDialogo("nominas")}><IcoMas width={16} height={16} /> Subir nóminas en bloque</button>
        <button className="btn" onClick={() => setDialogo("uno")}><IcoMas width={16} height={16} /> Publicar un documento</button>
        <div className="espacio" />
        <select aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)} style={{ width: "auto" }}><option value="">Todos los estados</option>{(Object.keys(ESTADO_DOC) as EstadoDocumento[]).map((k) => <option key={k} value={k}>{ESTADO_DOC[k].texto}</option>)}</select>
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} style={{ width: "auto" }}><option value="">Todos los tipos</option>{(Object.keys(TIPO_DOC) as TipoDocumento[]).map((k) => <option key={k} value={k}>{TIPO_DOC[k]}</option>)}</select>
      </div>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">No hay documentos con este filtro.</div> : (
        <div style={{ overflowX: "auto" }}>
          <table className="tabla" data-testid="tabla-documentos">
            <thead><tr><th>Persona</th><th>Documento</th><th>Estado</th><th>Firmas</th><th>Lectura</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>{filas.map((d) => {
              const e = ESTADO_DOC[d.estado];
              return (
                <tr key={d.id}>
                  <td><strong>{nombreDe(d)}</strong></td>
                  <td>{d.titulo}<div className="ayuda">{TIPO_DOC[d.tipo]}{d.periodo_desde ? ` · ${fechaCorta(d.periodo_desde)} a ${fechaCorta(d.periodo_hasta ?? d.periodo_desde)}` : ""} · {Math.max(1, Math.round(d.tamano / 1024))} KB</div></td>
                  <td><span className={`insignia ${e.clase}`}>{e.texto}</span>{d.estado === "rechazado" || d.estado === "anulado" ? <div className="ayuda">{d.motivo}</div> : null}</td>
                  <td>{d.requiere_firma ? `${d.n_firmados} de ${d.n_firmantes}` : <span className="ayuda">—</span>}</td>
                  <td>{d.visto_en ? <span className="ayuda">Vista {new Date(d.visto_en).toLocaleString("es-ES")}</span> : <span className="ayuda">Sin abrir</span>}</td>
                  <td><div className="fila-envuelta">
                    {esAdmin || d.tipo !== "nomina" ? <button className="btn btn-s" disabled={ocupada === d.id} onClick={() => void accion(d.id, async () => {
                      const c = await documentos.obtener(cliente, d.id);
                      descargar({ nombre: c.archivo_nombre, bytes: base64ABytes(c.pdf_base64), mime: "application/pdf", filas: 0 });
                      return "PDF descargado.";
                    })}><IcoDescarga width={14} height={14} /> PDF</button> : null}
                    {turnoMio.includes(d.id) && d.estado === "pendiente_firma" ? <button className="btn btn-s btn-primario" onClick={() => setFirmando(d)}>Firmar por la empresa</button> : null}
                    {d.requiere_firma ? <button className="btn btn-s" onClick={() => setDetalle(d)}>Firmantes</button> : null}
                    {d.estado === "firmado" ? <button className="btn btn-s" disabled={ocupada === d.id} onClick={() => void accion(d.id, async () => {
                      const c = await documentos.obtener(cliente, d.id);
                      const bytes = await generarPdf(definicionJustificante(c));
                      await documentos.registrarJustificante(cliente, d.id, await sha256Hex(bytes));
                      descargar({ nombre: `justificante_${d.titulo.replace(/[^A-Za-z0-9_-]+/g, "_")}.pdf`, bytes, mime: "application/pdf", filas: 0 });
                      return "Justificante de firmas generado y descargado.";
                    })}>Justificante</button> : null}
                    {d.estado === "firmado" ? <button className="btn btn-s" disabled={ocupada === d.id} onClick={() => void accion(d.id, async () => {
                      const v = await documentos.verificar(cliente, d.id);
                      if (!v.ok) throw new Error("La verificación falló: el archivo, las firmas, el orden o los sellos no coinciden.");
                      return `Verificado: archivo, ${v.firmas} firma${v.firmas === 1 ? "" : "s"}, orden y sellos del libro coinciden.`;
                    })}>Verificar</button> : null}
                    {esAdmin && (d.estado === "publicado" || d.estado === "pendiente_firma") ? <button className="btn btn-s btn-peligro" onClick={() => setAnulando(d)}>Anular</button> : null}
                  </div></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      {dialogo === "nominas" ? <DialogoNominas onCerrar={() => setDialogo(null)} onHecho={async (m) => { setDialogo(null); setOk(m); await cargar(); }} /> : null}
      {dialogo === "uno" ? <DialogoUno onCerrar={() => setDialogo(null)} onHecho={async (m) => { setDialogo(null); setOk(m); await cargar(); }} /> : null}
      {firmando ? <FirmaDocumentos ids={[firmando.id]} titulos={[firmando.titulo]} onCerrar={() => setFirmando(null)} onHecho={async (m) => { setFirmando(null); setOk(m); await cargar(); }} /> : null}
      {detalle ? <DialogoFirmantes d={detalle} nombre={nombreDe(detalle)} onCerrar={() => setDetalle(null)} /> : null}
      {anulando ? <DialogoAnular d={anulando} onCerrar={() => setAnulando(null)} onHecho={async () => { setAnulando(null); setOk("Documento anulado."); await cargar(); }} /> : null}
    </>
  );
}

function DialogoAnular({ d, onCerrar, onHecho }: { d: FilaDocumento; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function anular(e: FormEvent) {
    e.preventDefault();
    try { await documentos.anular(cliente, d.id, motivo.trim()); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Anular documento" onCerrar={onCerrar}>
      <form className="pila" onSubmit={anular}>
        <p>«{d.titulo}». La persona deja de verlo y ya no se puede firmar. Un documento firmado no se anula.</p>
        <div className="campo"><label htmlFor="da-m">Motivo (mínimo 5 caracteres)</label><input id="da-m" required minLength={5} maxLength={400} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-peligro">Anular</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoFirmantes({ d, nombre, onCerrar }: { d: FilaDocumento; nombre: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState<FilaFirmante[] | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => { try { setF(await documentos.firmantes(cliente, d.id)); } catch (e) { setError((e as Error).message); } }, [cliente, d.id]);
  useCargaDiferida(cargar);
  return (
    <Dialogo titulo={`Firmas de «${d.titulo}»`} ancho onCerrar={onCerrar}>
      <div className="pila">
        <p className="suave" style={{ margin: 0 }}>Documento de {nombre}. Firman en orden de menor a mayor número; los que comparten número firman a la vez.</p>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {f === null ? <p role="status" className="suave">Cargando…</p> : (
          <table className="tabla" data-testid="tabla-firmantes"><thead><tr><th>Orden</th><th>Firmante</th><th>Estado</th><th>Seguimiento</th></tr></thead>
            <tbody>{f.map((x) => (
              <tr key={x.id}>
                <td>{x.orden}</td>
                <td>{x.nombre ?? "—"}<div className="ayuda">{x.rol === "trabajador" ? "Persona" : "Empresa"}</div></td>
                <td>{x.estado === "firmado" ? <span className="insignia">Firmado</span> : x.estado === "rechazado" ? <span className="insignia error">Rechazado</span> : x.turno ? <span className="insignia aviso">Le toca</span> : <span className="insignia neutra">Espera su turno</span>}</td>
                <td className="ayuda">{x.firmado_en ? `${new Date(x.firmado_en).toLocaleString("es-ES")}${x.auditoria_seq ? ` · apunte n.º ${x.auditoria_seq}` : ""}` : x.turno_avisado_en ? `Avisado ${new Date(x.turno_avisado_en).toLocaleString("es-ES")} · ${x.recordatorios} recordatorio${x.recordatorios === 1 ? "" : "s"}` : "Sin avisar"}{x.motivo ? ` · ${x.motivo}` : ""}</td>
              </tr>
            ))}</tbody></table>
        )}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </Dialogo>
  );
}

// ---- Nóminas en bloque -------------------------------------------------------------------------

interface Subida { archivo: File; bytes: Uint8Array | null; worker: string; aviso: string }

function DialogoNominas({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [fichas, setFichas] = useState<{ worker_ref: string; codigo: string | null }[] | null>(null);
  const [subidas, setSubidas] = useState<Subida[]>([]);
  const [titulo, setTitulo] = useState(() => `Nómina de ${new Date(Date.now() - 20 * 86_400_000).toLocaleDateString("es-ES", { month: "long", year: "numeric" })}`);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [error, setError] = useState("");
  const [progreso, setProgreso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try { setFichas((await nomina.fichas(cliente)).map((f) => ({ worker_ref: f.worker_ref, codigo: f.codigo_empleado }))); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function elegir(files: FileList | null) {
    if (!files || !fichas) return;
    const nuevas: Subida[] = [];
    for (const archivo of [...files].slice(0, 300)) {
      const bytes = await bytesDe(archivo);
      let aviso = "";
      if (!esPdf(bytes)) aviso = "No es un PDF";
      else if (bytes.length > MAX_PDF) aviso = "Pasa de 4 MB";
      const m = emparejarArchivo(archivo.name, fichas);
      nuevas.push({ archivo, bytes: aviso ? null : bytes, worker: m && "worker_ref" in m ? m.worker_ref : "", aviso: aviso || (m && "ambiguo" in m ? "El nombre coincide con varias personas" : m ? "" : "No se encontró el código de empleado") });
    }
    setSubidas(nuevas);
  }

  const listos = subidas.filter((s) => s.bytes && s.worker);
  const nombreDe = (w: string) => trabajadores.find((t) => t.worker_ref === w)?.nombre ?? `Ficha ${w.slice(0, 6)}`;

  async function publicar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      let creados = 0; let omitidos = 0;
      for (let i = 0; i < listos.length; i += 6) {
        const lote = listos.slice(i, i + 6);
        setProgreso(`Subiendo ${Math.min(i + 6, listos.length)} de ${listos.length}…`);
        const items: DocumentoNuevo[] = await Promise.all(lote.map(async (s) => ({
          worker_ref: s.worker, tipo: "nomina" as const, titulo: titulo.trim(), archivo_nombre: s.archivo.name, pdf_base64: bytesABase64(s.bytes!),
          sha256: await sha256Hex(s.bytes!), periodo_desde: desde || null, periodo_hasta: hasta || null,
        })));
        const r = await documentos.publicar(cliente, items);
        creados += r.creados.length; omitidos += r.omitidos.length;
      }
      await onHecho(`${creados} nómina${creados === 1 ? "" : "s"} publicada${creados === 1 ? "" : "s"}${omitidos ? `; ${omitidos} omitida${omitidos === 1 ? "" : "s"} por estar ya publicada${omitidos === 1 ? "" : "s"}` : ""}. Cada persona la ve en su app.`);
    } catch (x) { setError((x as Error).message); setOcupado(false); setProgreso(""); }
  }

  return (
    <Dialogo titulo="Subir nóminas en bloque" ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={publicar} data-testid="form-nominas">
        <p className="suave" style={{ margin: 0 }}>Elige los PDF. Cada archivo se empareja con su persona por el código de empleado que lleve en el nombre (por ejemplo «E-100_2026-11.pdf»); los que no se emparejan se eligen a mano. Las nóminas solo las ve la propia persona y la administración.</p>
        <div className="campo"><label htmlFor="nb-f">Archivos PDF (hasta 4 MB cada uno)</label><input id="nb-f" type="file" accept="application/pdf" multiple disabled={!fichas} onChange={(e) => void elegir(e.target.files)} /></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="nb-t">Título</label><input id="nb-t" required maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></div>
          <div className="fila"><div className="campo"><label htmlFor="nb-d">Periodo desde</label><input id="nb-d" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
            <div className="campo"><label htmlFor="nb-h">hasta</label><input id="nb-h" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div></div>
        </div>
        {subidas.length > 0 ? (
          <div style={{ maxHeight: 240, overflow: "auto", border: "1.5px solid var(--linea)", borderRadius: 10 }}>
            <table className="tabla" style={{ border: 0 }} data-testid="tabla-emparejadas"><tbody>{subidas.map((s, i) => (
              <tr key={s.archivo.name + i}>
                <td>{s.archivo.name}<div className="ayuda">{Math.max(1, Math.round(s.archivo.size / 1024))} KB{s.aviso ? ` · ${s.aviso}` : ""}</div></td>
                <td><select aria-label={`Persona de ${s.archivo.name}`} value={s.worker} disabled={!s.bytes} onChange={(e) => setSubidas(subidas.map((x, k) => (k === i ? { ...x, worker: e.target.value } : x)))}>
                  <option value="">— elegir —</option>{trabajadores.filter((t) => t.estado !== "baja").map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</option>)}</select></td>
              </tr>
            ))}</tbody></table>
          </div>
        ) : null}
        {listos.length > 0 ? <p className="ayuda" style={{ margin: 0 }}>{listos.length} listo{listos.length === 1 ? "" : "s"} para publicar{subidas.length - listos.length > 0 ? `; ${subidas.length - listos.length} sin persona o con problema se dejan fuera` : ""}. Primera: {nombreDe(listos[0]!.worker)}.</p> : null}
        {progreso ? <p role="status" className="suave">{progreso}</p> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || listos.length === 0}>Publicar {listos.length || ""}</button></div>
      </form>
    </Dialogo>
  );
}

// ---- Un documento ------------------------------------------------------------------------------

function DialogoUno({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente, perfil } = useSesionLista();
  const { trabajadores } = useDatosConsola();
  const [worker, setWorker] = useState("");
  const [tipo, setTipo] = useState<TipoDocumento>("contrato");
  const [titulo, setTitulo] = useState("");
  const [archivo, setArchivo] = useState<{ nombre: string; bytes: Uint8Array } | null>(null);
  const [firma, setFirma] = useState<EstadoFirma>({ modo: "persona", nombreEmpresa: "", correoEmpresa: "" });
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function elegir(f: File | undefined) {
    if (!f) return;
    const b = await bytesDe(f);
    if (!esPdf(b)) { setError("El archivo no es un PDF."); return; }
    if (b.length > MAX_PDF) { setError("El PDF pasa de 4 MB."); return; }
    setError(""); setArchivo({ nombre: f.name, bytes: b });
    if (!titulo) setTitulo(f.name.replace(/\.pdf$/i, ""));
  }

  async function publicar(e: FormEvent) {
    e.preventDefault();
    if (!archivo) return;
    setOcupado(true);
    try {
      const firmantes = firmantesDe(firma.modo, perfil.usuario, firma.nombreEmpresa, firma.correoEmpresa);
      const r = await documentos.publicar(cliente, [{
        worker_ref: worker, tipo, titulo: titulo.trim(), archivo_nombre: archivo.nombre, pdf_base64: bytesABase64(archivo.bytes), sha256: await sha256Hex(archivo.bytes),
        requiere_firma: firmantes.length > 0, firmantes, correo: correo.trim() || null,
      }]);
      await onHecho(r.creados.length ? "Documento publicado." : "Ese archivo ya estaba publicado para esa persona.");
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }

  return (
    <Dialogo titulo="Publicar un documento" ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={publicar} data-testid="form-documento">
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="du-p">Persona</label><select id="du-p" required value={worker} onChange={(e) => setWorker(e.target.value)}><option value="">— elegir —</option>{trabajadores.filter((t) => t.estado !== "baja").map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`}</option>)}</select></div>
          <div className="campo"><label htmlFor="du-t">Tipo</label><select id="du-t" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>{(Object.keys(TIPO_DOC) as TipoDocumento[]).map((k) => <option key={k} value={k}>{TIPO_DOC[k]}</option>)}</select></div>
        </div>
        <div className="campo"><label htmlFor="du-f">Archivo PDF (hasta 4 MB)</label><input id="du-f" type="file" accept="application/pdf" required onChange={(e) => void elegir(e.target.files?.[0])} /></div>
        <div className="campo"><label htmlFor="du-ti">Título</label><input id="du-ti" required maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></div>
        <ConfigFirmantes prefijo="du" valor={firma} onCambio={setFirma} />
        <div className="campo"><label htmlFor="du-c">Correo de aviso a la persona (opcional)</label><input id="du-c" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          <span className="ayuda">Campo abierto: el aviso queda en la cola de tu empresa, no se envía. Sin correo, la persona lo ve en su app.</span></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || !archivo}>Publicar</button></div>
      </form>
    </Dialogo>
  );
}

// -------------------------------------------------------------------------------------------------
// Plantillas
// -------------------------------------------------------------------------------------------------

function Plantillas() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<Plantilla[] | null>(null);
  const [edit, setEdit] = useState<{ nombre: string; tipo: Plantilla["tipo"]; texto: string; origen: string | null; sha256: string | null; avisos: string[] } | null>(null);
  const [usar, setUsar] = useState<Plantilla | null>(null);
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const cargar = useCallback(async () => { try { setLista(await plantillas.lista(cliente)); setError(""); } catch (e) { setError((e as Error).message); } }, [cliente]);
  useCargaDiferida(cargar);

  async function subir(f: File | undefined) {
    if (!f) return;
    try {
      const bytes = await bytesDe(f);
      const r = await extraerTexto(f.name, bytes);
      setEdit({ nombre: f.name.replace(/\.[A-Za-z0-9]+$/, ""), tipo: "contrato", texto: r.texto, origen: f.name, sha256: await sha256Hex(bytes), avisos: r.avisos });
      setError("");
    } catch (e) { setError((e as Error).message); }
  }

  const vigentes = (lista ?? []).filter((p) => p.vigente);
  const anteriores = (lista ?? []).filter((p) => !p.vigente);
  return (
    <>
      {esAdmin ? (
        <div className="fila-envuelta">
          <div className="campo"><label htmlFor="pl-f">Crear una plantilla desde un contrato (.docx, .odt, .pdf con texto o .txt)</label><input id="pl-f" type="file" accept=".docx,.odt,.pdf,.txt,.md" onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ""; }} /></div>
          <button className="btn" onClick={() => setEdit({ nombre: "", tipo: "contrato", texto: "", origen: null, sha256: null, avisos: [] })}><IcoMas width={16} height={16} /> Escribir una plantilla</button>
        </div>
      ) : <Aviso tipo="info">Solo el administrador con segundo factor crea plantillas; puedes aplicarlas.</Aviso>}
      <p className="suave">La plantilla es el texto del contrato con marcadores entre llaves dobles, por ejemplo <code>{"{{nombre}}"}</code> o <code>{"{{codigo_empleado}}"}</code>. Al aplicarla a varias personas se rellena cada una y se genera su PDF. Del archivo subido solo se extrae el texto: revísalo antes de guardar.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : vigentes.length === 0 ? <div className="vacio">Todavía no hay plantillas.</div> : (
        <table className="tabla" data-testid="tabla-plantillas"><thead><tr><th>Plantilla</th><th>Versión</th><th>Marcadores</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
          <tbody>{vigentes.map((p) => (
            <tr key={p.id}><td><strong>{p.nombre}</strong><div className="ayuda">{p.tipo}{p.origen_archivo ? ` · de ${p.origen_archivo}` : ""}</div></td>
              <td>{p.version}</td><td className="ayuda">{p.marcadores.length ? p.marcadores.map((m) => `{{${m}}}`).join(" ") : "Sin marcadores"}</td>
              <td><div className="fila-envuelta">
                <button className="btn btn-s btn-primario" onClick={() => setUsar(p)}>Aplicar a personas</button>
                {esAdmin ? <button className="btn btn-s" onClick={() => setEdit({ nombre: p.nombre, tipo: p.tipo, texto: p.texto, origen: p.origen_archivo, sha256: p.origen_sha256, avisos: [] })}>Editar (nueva versión)</button> : null}
                {esAdmin ? <button className="btn btn-s btn-peligro" onClick={() => void plantillas.retirar(cliente, p.id).then(cargar).catch((e: Error) => setError(e.message))}>Retirar</button> : null}
              </div></td></tr>
          ))}</tbody></table>
      )}
      {anteriores.length > 0 ? <p className="ayuda"><button className="btn btn-s" onClick={() => setVer(!ver)}>{ver ? "Ocultar" : "Ver"} {anteriores.length} versión{anteriores.length === 1 ? "" : "es"} anterior{anteriores.length === 1 ? "" : "es"}</button></p> : null}
      {ver ? <ul className="ayuda">{anteriores.map((p) => <li key={p.id}>{p.nombre} · versión {p.version} · {new Date(p.creada_en).toLocaleDateString("es-ES")} <button className="btn btn-s" onClick={() => setUsar(p)}>Aplicar esta</button></li>)}</ul> : null}
      {edit ? <DialogoPlantilla inicial={edit} onCerrar={() => setEdit(null)} onGuardada={async (m) => { setEdit(null); setOk(m); await cargar(); }} /> : null}
      {usar ? <DialogoAplicar p={usar} onCerrar={() => setUsar(null)} onHecho={async (m) => { setUsar(null); setOk(m); }} /> : null}
    </>
  );
}

function DialogoPlantilla({ inicial, onCerrar, onGuardada }: { inicial: { nombre: string; tipo: Plantilla["tipo"]; texto: string; origen: string | null; sha256: string | null; avisos: string[] }; onCerrar: () => void; onGuardada: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [nombre, setNombre] = useState(inicial.nombre);
  const [tipo, setTipo] = useState(inicial.tipo);
  const [texto, setTexto] = useState(inicial.texto);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const marcadores = marcadoresDe(texto);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const r = await plantillas.guardar(cliente, { nombre: nombre.trim(), tipo, texto, origen: inicial.origen, sha256: inicial.sha256 });
      await onGuardada(`Plantilla «${nombre.trim()}» guardada (versión ${r.version}, ${r.marcadores.length} marcador${r.marcadores.length === 1 ? "" : "es"}).`);
    } catch (x) { setError((x as Error).message); setOcupado(false); }
  }
  return (
    <Dialogo titulo="Plantilla de documento" ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar} data-testid="form-plantilla">
        {inicial.avisos.map((a) => <Aviso key={a} tipo="info">{a}</Aviso>)}
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pt-n">Nombre</label><input id="pt-n" required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pt-t">Tipo</label><select id="pt-t" value={tipo} onChange={(e) => setTipo(e.target.value as Plantilla["tipo"])}><option value="contrato">Contrato</option><option value="anexo">Anexo</option><option value="certificado">Certificado</option><option value="comunicado">Comunicado</option><option value="otro">Otro</option></select></div>
        </div>
        <div className="fila-envuelta"><span className="etiqueta">Insertar marcador:</span>{MARCADORES_PROPIOS.map((m) => (
          <button key={m.clave} type="button" className="btn btn-s" title={m.texto} onClick={() => setTexto(`${texto}${texto.endsWith(" ") || texto === "" ? "" : " "}{{${m.clave}}}`)}>{`{{${m.clave}}}`}</button>
        ))}</div>
        <div className="campo"><label htmlFor="pt-x">Texto del documento</label><textarea id="pt-x" required rows={14} maxLength={200000} value={texto} onChange={(e) => setTexto(e.target.value)} style={{ fontFamily: "inherit" }} />
          <span className="ayuda">Marcadores en el texto: {marcadores.length ? marcadores.map((m) => `{{${m}}}`).join(" ") : "ninguno"}. Los que no sean los de la lista (por ejemplo {"{{salario}}"}) se piden al aplicar la plantilla.</span></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || texto.trim() === ""}>Guardar plantilla</button></div>
      </form>
    </Dialogo>
  );
}

const PROPIOS = new Set(MARCADORES_PROPIOS.map((m) => m.clave));

function DialogoAplicar({ p, onCerrar, onHecho }: { p: Plantilla; onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente, perfil } = useSesionLista();
  const { trabajadores, sedes } = useDatosConsola();
  const [sede, setSede] = useState("");
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [firma, setFirma] = useState<EstadoFirma>({ modo: "persona_empresa", nombreEmpresa: "", correoEmpresa: "" });
  const [error, setError] = useState("");
  const [progreso, setProgreso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const propios = p.marcadores.filter((m) => !PROPIOS.has(m));
  const activos = trabajadores.filter((t) => t.estado !== "baja" && (!sede || t.sede_id === sede));

  async function aplicar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const firmantes = firmantesDe(firma.modo, perfil.usuario, firma.nombreEmpresa, firma.correoEmpresa);
      let creados = 0; let omitidos = 0;
      for (let i = 0; i < elegidos.length; i += 5) {
        const lote = elegidos.slice(i, i + 5);
        setProgreso(`Generando ${Math.min(i + 5, elegidos.length)} de ${elegidos.length}…`);
        const rel = await plantillas.aplicar(cliente, p.id, lote, extra);
        const items: DocumentoNuevo[] = [];
        for (const r of rel) {
          if (r.sin_resolver.length > 0) throw new Error(`Falta el valor de ${r.sin_resolver.map((m) => `{{${m}}}`).join(", ")} para ${trabajadores.find((t) => t.worker_ref === r.worker_ref)?.nombre ?? "una persona"}. Revisa su ficha o rellénalo más arriba.`);
          const bytes = await generarPdf(definicionTexto({ titulo: p.nombre, empresa: perfil.tenant.nombre, texto: r.texto }));
          items.push({
            worker_ref: r.worker_ref, tipo: p.tipo === "contrato" || p.tipo === "anexo" || p.tipo === "certificado" || p.tipo === "comunicado" ? p.tipo : "otro",
            titulo: p.nombre, archivo_nombre: `${p.nombre.replace(/[^A-Za-z0-9_-]+/g, "_")}_${r.worker_ref.slice(0, 8)}.pdf`, pdf_base64: bytesABase64(bytes), sha256: await sha256Hex(bytes),
            requiere_firma: firmantes.length > 0, firmantes, plantilla_id: p.id,
          });
        }
        const res = await documentos.publicar(cliente, items);
        creados += res.creados.length; omitidos += res.omitidos.length;
      }
      await onHecho(`${creados} documento${creados === 1 ? "" : "s"} generado${creados === 1 ? "" : "s"} y publicado${creados === 1 ? "" : "s"} desde «${p.nombre}» (versión ${p.version})${omitidos ? `; ${omitidos} ya existía${omitidos === 1 ? "" : "n"}` : ""}.`);
    } catch (x) { setError((x as Error).message); setOcupado(false); setProgreso(""); }
  }

  return (
    <Dialogo titulo={`Aplicar «${p.nombre}» (versión ${p.version})`} ancho onCerrar={onCerrar}>
      <form className="pila" onSubmit={aplicar} data-testid="form-aplicar">
        {propios.length > 0 ? (
          <div className="cuadricula-2">{propios.map((m) => (
            <div key={m} className="campo"><label htmlFor={`ap-${m}`}>Valor de {`{{${m}}}`}</label><input id={`ap-${m}`} required maxLength={200} value={extra[m] ?? ""} onChange={(e) => setExtra({ ...extra, [m]: e.target.value })} /></div>
          ))}</div>
        ) : null}
        {sedes.length > 1 ? <div className="campo"><label htmlFor="ap-s">Sede</label><select id="ap-s" value={sede} onChange={(e) => { setSede(e.target.value); setElegidos([]); }}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div> : null}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta">Personas ({elegidos.length} de {activos.length})</legend>
          <div className="fila"><button type="button" className="btn btn-s" onClick={() => setElegidos(elegidos.length === activos.length ? [] : activos.map((t) => t.worker_ref))}>{elegidos.length === activos.length ? "Quitar todas" : "Elegir todas"}</button></div>
          <div style={{ maxHeight: 180, overflow: "auto", border: "1.5px solid var(--linea)", borderRadius: 10 }}>
            <table className="tabla" style={{ border: 0 }}><tbody>{activos.map((t) => {
              const n = t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`;
              return <tr key={t.worker_ref}><td style={{ width: 28 }}><input type="checkbox" aria-label={`Incluir a ${n}`} checked={elegidos.includes(t.worker_ref)} onChange={(e) => setElegidos(e.target.checked ? [...elegidos, t.worker_ref] : elegidos.filter((x) => x !== t.worker_ref))} /></td><td>{n}</td></tr>;
            })}</tbody></table>
          </div>
        </fieldset>
        <ConfigFirmantes prefijo="ap" valor={firma} onCambio={setFirma} />
        {progreso ? <p role="status" className="suave">{progreso}</p> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" disabled={ocupado || elegidos.length === 0}>Generar y publicar {elegidos.length || ""}</button></div>
      </form>
    </Dialogo>
  );
}
