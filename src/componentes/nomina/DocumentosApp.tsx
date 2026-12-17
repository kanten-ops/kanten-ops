"use client";

// Portal del empleado en la app: mis nóminas y documentos, con acuse de lectura automático al abrir, firma
// manuscrita cuando me toca (en el orden que fijó la empresa), firma de varios con una sola firma, rechazo
// con motivo, descarga del PDF y verificación del sello.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { documentos } from "@/nomina/api-nomina";
import { definicionJustificante } from "@/nomina/documento-pdf";
import { descargar, sha256Hex } from "@/nomina/exportar";
import { base64ABytes, generarPdf } from "@/nomina/pdf-base";
import { ESTADO_DOC, fechaCorta, TIPO_DOC } from "@/nomina/textos";
import type { DocumentoCompleto, FilaDocumento, FilaFirmante, VerificacionDocumento } from "@/nomina/tipos";
import FirmaDocumentos from "./FirmaDocumentos";

export default function DocumentosApp() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<FilaDocumento[] | null>(null);
  const [firmantes, setFirmantes] = useState<FilaFirmante[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [firmando, setFirmando] = useState<string[] | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [d, f] = await Promise.all([documentos.lista(cliente), documentos.firmantes(cliente)]);
      setLista(d); setFirmantes(f); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  // Mi fila de firmante en cada documento: la de la persona (si soy operario) o la mía como firmante de empresa.
  const mia = useMemo(() => {
    const m = new Map<string, FilaFirmante>();
    for (const f of firmantes) if (f.soy_yo || (perfil.rol === "operario" && f.rol === "trabajador")) m.set(f.documento_id, f);
    return m;
  }, [firmantes, perfil.rol]);

  if (!perfil.modulos.includes("documentos_empleado")) return <ModuloNoContratado nombre="El portal del empleado" rol={perfil.rol} />;
  if (abierto) return <DetalleDocumento id={abierto} onVolver={async () => { setAbierto(null); await cargar(); }} onMensaje={setOk} />;

  const todos = lista ?? [];
  const tocan = todos.filter((d) => d.estado === "pendiente_firma" && mia.get(d.id)?.turno);
  const esperan = todos.filter((d) => d.estado === "pendiente_firma" && mia.get(d.id)?.estado === "pendiente" && !mia.get(d.id)?.turno);
  const resto = todos.filter((d) => !tocan.includes(d) && !esperan.includes(d));
  const alternar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  return (
    <>
      <h1>Mis documentos</h1>
      <p className="suave">Tus nóminas y documentos. Al abrir uno queda anotado que lo has visto. Los que piden firma se firman con el dedo y quedan sellados en el libro inalterable de tu empresa.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2>Te toca firmar ({tocan.length})</h2>
          {tocan.length === 0 ? <div className="vacio">No tienes documentos pendientes de tu firma.</div> : (
            <>
              <ul className="lista-recibos" data-testid="lista-por-firmar">{tocan.map((d) => <Tarjeta key={d.id} d={d} marcada={marcados.includes(d.id)} alMarcar={() => alternar(d.id)} alAbrir={() => setAbierto(d.id)} />)}</ul>
              {tocan.length > 1 ? (
                <div className="fila-envuelta">
                  <button className="btn" onClick={() => setMarcados(marcados.length === tocan.length ? [] : tocan.map((d) => d.id))}>{marcados.length === tocan.length ? "Quitar la selección" : "Seleccionar todos"}</button>
                  <button className="btn btn-primario" disabled={marcados.length === 0} onClick={() => setFirmando(marcados)}>Firmar {marcados.length || ""} con una firma</button>
                </div>
              ) : null}
            </>
          )}
          {esperan.length > 0 ? (
            <>
              <h2>Esperan a otras firmas ({esperan.length})</h2>
              <ul className="lista-recibos">{esperan.map((d) => <Tarjeta key={d.id} d={d} alAbrir={() => setAbierto(d.id)} nota="Todavía no es tu turno: firma antes otra persona." />)}</ul>
            </>
          ) : null}
          <h2>Nóminas y otros documentos</h2>
          {resto.length === 0 ? <div className="vacio">Todavía no hay más.</div> : <ul className="lista-recibos">{resto.map((d) => <Tarjeta key={d.id} d={d} alAbrir={() => setAbierto(d.id)} />)}</ul>}
        </>
      )}
      {firmando ? <FirmaDocumentos ids={firmando} titulos={todos.filter((d) => firmando.includes(d.id)).map((d) => d.titulo)} onCerrar={() => setFirmando(null)} onHecho={async (m) => { setFirmando(null); setMarcados([]); setOk(m); await cargar(); }} /> : null}
    </>
  );
}

function Tarjeta({ d, marcada, alMarcar, alAbrir, nota }: { d: FilaDocumento; marcada?: boolean; alMarcar?: () => void; alAbrir: () => void; nota?: string }) {
  const e = ESTADO_DOC[d.estado];
  return (
    <li className="tarjeta" style={{ padding: 12 }} data-testid="tarjeta-documento">
      <div className="fila-envuelta">
        {alMarcar ? <input type="checkbox" aria-label={`Seleccionar ${d.titulo}`} checked={marcada} onChange={alMarcar} /> : null}
        <strong>{d.titulo}</strong><div className="espacio" /><span className={`insignia ${e.clase}`}>{e.texto}</span>
      </div>
      <p className="suave" style={{ margin: "4px 0" }}>{TIPO_DOC[d.tipo]}{d.periodo_desde ? ` · ${fechaCorta(d.periodo_desde)} a ${fechaCorta(d.periodo_hasta ?? d.periodo_desde)}` : ` · ${fechaCorta(d.publicado_en)}`}{d.requiere_firma ? ` · firmas ${d.n_firmados} de ${d.n_firmantes}` : ""}</p>
      {nota ? <p className="ayuda" style={{ margin: "0 0 6px" }}>{nota}</p> : null}
      <button className="btn btn-s" onClick={alAbrir}>{d.estado === "pendiente_firma" ? "Abrir" : "Ver"}</button>
    </li>
  );
}

function DetalleDocumento({ id, onVolver, onMensaje }: { id: string; onVolver: () => Promise<void>; onMensaje: (m: string) => void }) {
  const { cliente } = useSesionLista();
  const [d, setD] = useState<DocumentoCompleto | null>(null);
  const [error, setError] = useState("");
  const [firmando, setFirmando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [ver, setVer] = useState<VerificacionDocumento | null>(null);
  const [aviso, setAviso] = useState("");

  const cargar = useCallback(async () => { try { setD(await documentos.obtener(cliente, id)); setError(""); } catch (e) { setError((e as Error).message); } }, [cliente, id]);
  useCargaDiferida(cargar);

  async function rechazar() {
    setOcupado(true);
    try { await documentos.rechazar(cliente, id, motivo.trim()); onMensaje("Documento rechazado. Tu empresa verá tu motivo."); await onVolver(); }
    catch (e) { setError((e as Error).message); setOcupado(false); }
  }
  async function justificante() {
    if (!d) return;
    setOcupado(true);
    try {
      const bytes = await generarPdf(definicionJustificante(d));
      await documentos.registrarJustificante(cliente, d.id, await sha256Hex(bytes));
      descargar({ nombre: `justificante_${d.titulo.replace(/[^A-Za-z0-9_-]+/g, "_")}.pdf`, bytes, mime: "application/pdf", filas: 0 });
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  if (!d) return <>{error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>}<button className="btn" onClick={() => void onVolver()}>Volver</button></>;
  const e = ESTADO_DOC[d.estado];
  const miTurno = d.estado === "pendiente_firma" && d.firmantes.some((f) => f.soy_yo && f.turno);
  const yaFirme = d.firmantes.some((f) => f.soy_yo && f.estado === "firmado");
  return (
    <>
      <div className="fila"><button className="btn btn-s" onClick={() => void onVolver()}>Volver</button><div className="espacio" /><span className={`insignia ${e.clase}`}>{e.texto}</span></div>
      <h1>{d.titulo}</h1>
      <p className="suave">{d.empresa} · {TIPO_DOC[d.tipo]} · publicado el {fechaCorta(d.publicado_en)}</p>
      {aviso ? <Aviso tipo="ok">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="fila-envuelta">
        <button className="btn btn-primario" onClick={() => descargar({ nombre: d.archivo_nombre, bytes: base64ABytes(d.pdf_base64), mime: "application/pdf", filas: 0 })}>Descargar el PDF</button>
        {d.estado === "firmado" ? <button className="btn" disabled={ocupado} onClick={() => void justificante()}>Justificante de firmas</button> : null}
      </div>
      <p className="ayuda">Huella SHA-256 del archivo: <code>{d.huella.slice(0, 24)}…</code>{d.visto_en ? ` · visto el ${new Date(d.visto_en).toLocaleString("es-ES")}` : ""}</p>

      {d.requiere_firma ? (
        <div className="tarjeta pila" data-testid="bloque-firmantes">
          <h2 style={{ margin: 0 }}>Firmas</h2>
          <p className="ayuda" style={{ margin: 0 }}>Firman en orden; los que comparten número firman a la vez.</p>
          <ol style={{ margin: 0, paddingLeft: 20 }}>{d.firmantes.map((f) => (
            <li key={f.id}>{f.nombre ?? "—"}{f.soy_yo ? " (tú)" : ""}: {f.estado === "firmado" ? `firmado el ${new Date(f.firmado_en!).toLocaleString("es-ES")} (apunte n.º ${f.sello?.auditoria_seq})` : f.estado === "rechazado" ? `rechazó: ${f.motivo}` : f.turno ? "le toca" : "espera su turno"}</li>
          ))}</ol>
        </div>
      ) : null}
      {miTurno && !rechazando ? (
        <div className="fila-envuelta">
          <button className="btn btn-primario" onClick={() => setFirmando(true)}>Firmar el documento</button>
          <button className="btn btn-s btn-peligro" onClick={() => setRechazando(true)}>Hay un error: no lo firmo</button>
        </div>
      ) : null}
      {d.estado === "pendiente_firma" && !miTurno && !yaFirme && d.firmantes.some((f) => f.soy_yo) ? <Aviso tipo="info">Todavía no es tu turno: firma antes otra persona. Te avisaremos en la app cuando te toque.</Aviso> : null}
      {miTurno && rechazando ? (
        <div className="tarjeta pila">
          <div className="campo"><label htmlFor="dr-m">¿Qué no es correcto?</label><textarea id="dr-m" rows={3} maxLength={400} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} /></div>
          <div className="fila"><button className="btn" onClick={() => setRechazando(false)}>Volver</button><button className="btn btn-peligro" disabled={motivo.trim().length < 5 || ocupado} onClick={() => void rechazar()}>Rechazar el documento</button></div>
        </div>
      ) : null}
      {d.estado === "firmado" ? (
        <div className="tarjeta pila" data-testid="bloque-firmado">
          <h2 style={{ margin: 0 }}>Firmado por todas las partes</h2>
          <button className="btn btn-s" style={{ alignSelf: "flex-start" }} disabled={ocupado} onClick={async () => { try { setVer(await documentos.verificar(cliente, id)); } catch (x) { setError((x as Error).message); } }}>Verificar las firmas</button>
          {ver ? <Aviso tipo={ver.ok ? "ok" : "error"}>{ver.ok ? "El documento es auténtico: el archivo, las firmas, su orden y los sellos del libro coinciden." : "Algo no coincide: avisa a tu empresa."}</Aviso> : null}
        </div>
      ) : null}
      {d.estado === "rechazado" ? <Aviso tipo="aviso">Documento rechazado: {d.motivo}</Aviso> : null}
      {firmando ? <FirmaDocumentos ids={[d.id]} titulos={[d.titulo]} onCerrar={() => setFirmando(false)} onHecho={async (m) => { setFirmando(false); setAviso(m); onMensaje(m); await cargar(); }} /> : null}
    </>
  );
}
