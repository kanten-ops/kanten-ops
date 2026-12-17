"use client";

// Hojas de horas del trabajador en la app: lista con estado, revisión de cada hoja, firma manuscrita
// con el dedo (signature_pad), firma de varias hojas con una sola firma, rechazo con motivo, PDF y
// verificación del sello. Lo que se firma es el contenido guardado en la base, no lo que muestra la
// pantalla.
import { useCallback, useRef, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { hojas } from "@/nomina/api-nomina";
import { descargarPdfHoja } from "@/nomina/pdf-descarga";
import { ESTADO_HOJA, fechaCorta, horasMin } from "@/nomina/textos";
import type { FilaHoja, HojaCompleta, VerificacionHoja } from "@/nomina/tipos";
import LienzoFirma, { type ControlFirma } from "./LienzoFirma";

const DECLARACION = "Confirmo que las horas reflejadas en esta hoja son correctas.";
const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

export default function HojasApp() {
  const { cliente, perfil } = useSesionLista();
  const [lista, setLista] = useState<FilaHoja[] | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [masiva, setMasiva] = useState(false);

  const cargar = useCallback(async () => {
    try { setLista(await hojas.lista(cliente)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  if (!perfil.modulos.includes("firma_hojas")) return <ModuloNoContratado nombre="La firma de hojas de horas" rol={perfil.rol} />;
  if (abierta) return <DetalleHoja id={abierta} onVolver={async () => { setAbierta(null); await cargar(); }} onMensaje={setOk} />;

  const pendientes = (lista ?? []).filter((h) => h.estado === "enviada" || h.estado === "vista");
  const resto = (lista ?? []).filter((h) => !(h.estado === "enviada" || h.estado === "vista"));
  const alternar = (id: string) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  return (
    <>
      <h1>Hojas de horas</h1>
      <p className="suave">Revisa tus horas y firma. Cada hoja firmada queda sellada en el libro inalterable de tu empresa y ya no se puede cambiar.</p>
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {lista === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2>Pendientes de firma ({pendientes.length})</h2>
          {pendientes.length === 0 ? <div className="vacio">No tienes hojas pendientes.</div> : (
            <>
              <ul className="lista-recibos" data-testid="lista-pendientes">
                {pendientes.map((h) => <TarjetaHoja key={h.id} h={h} marcada={marcadas.includes(h.id)} alMarcar={() => alternar(h.id)} alAbrir={() => setAbierta(h.id)} />)}
              </ul>
              {pendientes.length > 1 ? (
                <div className="fila-envuelta">
                  <button className="btn" onClick={() => setMarcadas(marcadas.length === pendientes.length ? [] : pendientes.map((h) => h.id))}>{marcadas.length === pendientes.length ? "Quitar la selección" : "Seleccionar todas"}</button>
                  <button className="btn btn-primario" disabled={marcadas.length === 0} onClick={() => setMasiva(true)}>Firmar {marcadas.length > 0 ? marcadas.length : ""} con una firma</button>
                </div>
              ) : null}
            </>
          )}
          <h2>Anteriores</h2>
          {resto.length === 0 ? <div className="vacio">Todavía no hay más.</div> : (
            <ul className="lista-recibos">{resto.map((h) => <TarjetaHoja key={h.id} h={h} alAbrir={() => setAbierta(h.id)} />)}</ul>
          )}
        </>
      )}
      {masiva ? <FirmaMasiva ids={marcadas} onCerrar={() => setMasiva(false)} onHecho={async (m) => { setMasiva(false); setMarcadas([]); setOk(m); await cargar(); }} /> : null}
    </>
  );
}

function TarjetaHoja({ h, marcada, alMarcar, alAbrir }: { h: FilaHoja; marcada?: boolean; alMarcar?: () => void; alAbrir: () => void }) {
  const e = ESTADO_HOJA[h.estado];
  const pendiente = h.estado === "enviada" || h.estado === "vista";
  return (
    <li className="tarjeta" style={{ padding: 12 }} data-testid="tarjeta-hoja">
      <div className="fila-envuelta">
        {alMarcar ? <input type="checkbox" aria-label={`Seleccionar la hoja del ${fechaCorta(h.desde)}`} checked={marcada} onChange={alMarcar} /> : null}
        <strong>{fechaCorta(h.desde)} a {fechaCorta(h.hasta)}</strong>
        <div className="espacio" />
        <span className={`insignia ${e.clase}`}>{e.texto}</span>
      </div>
      <p className="suave" style={{ margin: "4px 0" }}>
        {h.modo_jornada === "horas" ? `${horasMin(h.minutos ?? 0)} en el periodo` : `${h.dias_trabajados ?? 0} días trabajados`} · {h.periodicidad === "semana" ? "semana" : h.periodicidad === "mes" ? "mes" : "periodo"}
      </p>
      {pendiente && h.recordatorios_enviados > 0 ? <p className="ayuda" style={{ margin: "0 0 6px" }}>Recordatorio {h.recordatorios_enviados}: esta hoja sigue pendiente.</p> : null}
      {h.estado === "firmada" && h.firmada_en ? <p className="ayuda" style={{ margin: "0 0 6px" }}>Firmada el {new Date(h.firmada_en).toLocaleString("es-ES")}.</p> : null}
      {h.estado === "rechazada" && h.motivo ? <p className="ayuda" style={{ margin: "0 0 6px" }}>Tu motivo: {h.motivo}</p> : null}
      <button className={`btn btn-s${pendiente ? " btn-primario" : ""}`} onClick={alAbrir}>{pendiente ? "Revisar y firmar" : "Ver"}</button>
    </li>
  );
}

function FirmaMasiva({ ids, onCerrar, onHecho }: { ids: string[]; onCerrar: () => void; onHecho: (m: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const control = useRef<ControlFirma>(null);
  const [vacio, setVacio] = useState(true);
  const [conforme, setConforme] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function firmar() {
    if (!control.current || control.current.vacio()) return;
    setOcupado(true);
    try {
      const r = await hojas.firmar(cliente, ids, control.current.png());
      const n = r.filter((x) => x.estado === "firmada").length;
      await onHecho(`${n} hoja${n === 1 ? "" : "s"} firmada${n === 1 ? "" : "s"}${n < r.length ? ` y ${r.length - n} omitida${r.length - n === 1 ? "" : "s"}` : ""}. Cada una tiene su sello en el libro.`);
    } catch (e) { setError((e as Error).message); setOcupado(false); }
  }
  return (
    <div className="modal-fondo" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label="Firmar varias hojas" style={{ maxWidth: 440 }}>
        <h2>Firmar {ids.length} hojas</h2>
        <p className="suave">Una misma firma para todas las hojas seleccionadas. Cada hoja recibe su propio sello de fecha y hora.</p>
        <label className="fila"><input type="checkbox" checked={conforme} onChange={(e) => setConforme(e.target.checked)} /> He revisado las horas de todas y son correctas.</label>
        <LienzoFirma control={control} onCambio={setVacio} />
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button className="btn" onClick={() => control.current?.limpiar()}>Borrar</button>
          <button className="btn" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={vacio || !conforme || ocupado} onClick={() => void firmar()}>Firmar</button>
        </div>
      </div>
    </div>
  );
}

function DetalleHoja({ id, onVolver, onMensaje }: { id: string; onVolver: () => Promise<void>; onMensaje: (m: string) => void }) {
  const { cliente } = useSesionLista();
  const [h, setH] = useState<HojaCompleta | null>(null);
  const [error, setError] = useState("");
  const [vacio, setVacio] = useState(true);
  const [conforme, setConforme] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [ver, setVer] = useState<VerificacionHoja | null>(null);
  const control = useRef<ControlFirma>(null);

  const cargar = useCallback(async () => {
    try { setH(await hojas.obtener(cliente, id)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente, id]);
  useCargaDiferida(cargar);

  async function firmar() {
    if (!control.current || control.current.vacio()) return;
    setOcupado(true);
    try {
      const r = await hojas.firmar(cliente, [id], control.current.png(), DECLARACION);
      if (r[0]?.estado !== "firmada") throw new Error(`No se pudo firmar: ${r[0]?.motivo ?? "la hoja ya no está pendiente"}`);
      onMensaje("Hoja firmada. Queda sellada en el libro de tu empresa.");
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }
  async function rechazar() {
    setOcupado(true);
    try { await hojas.rechazar(cliente, id, motivo.trim()); onMensaje("Hoja rechazada. Tu empresa verá tu motivo."); await onVolver(); }
    catch (e) { setError((e as Error).message); setOcupado(false); }
  }
  async function pdf() {
    if (!h) return;
    setOcupado(true);
    try { await descargarPdfHoja(cliente, id, h); } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  if (!h) return <>{error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>}<button className="btn" onClick={() => void onVolver()}>Volver</button></>;
  const c = h.contenido;
  const pendiente = h.estado === "enviada" || h.estado === "vista";
  const e = ESTADO_HOJA[h.estado];
  return (
    <>
      <div className="fila"><button className="btn btn-s" onClick={() => void onVolver()}>Volver</button><div className="espacio" /><span className={`insignia ${e.clase}`}>{e.texto}</span></div>
      <h1>Hoja del {fechaCorta(c.periodo.desde)} al {fechaCorta(c.periodo.hasta)}</h1>
      <p className="suave">{c.empresa} · {c.sede ?? "—"} · {c.modo_jornada === "horas" ? "Jornada por horas" : "Jornada por días"}</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <table className="tabla" data-testid="tabla-dias-hoja">
        <thead><tr><th>Día</th>{c.modo_jornada === "horas" ? <><th>Entrada</th><th>Salida</th><th>Total</th></> : <th>Jornada</th>}</tr></thead>
        <tbody>{c.dias.map((d) => (
          <tr key={d.fecha}>
            <td><strong>{DIAS[d.dia_semana]} {d.fecha.slice(8)}</strong>{d.festivo ? <div className="ayuda">Festivo</div> : null}{d.ausencia ? <div className="ayuda">{d.ausencia.replace(/_/g, " ")}</div> : null}</td>
            {c.modo_jornada === "horas" ? <><td>{d.entrada ?? "—"}</td><td>{d.salida ?? "—"}</td><td>{d.minutos > 0 ? horasMin(d.minutos) : "—"}</td></> : <td>{d.presente ? "Trabajado" : "—"}</td>}
          </tr>
        ))}</tbody>
      </table>
      <p><strong>{c.modo_jornada === "horas" ? `Total: ${horasMin(c.totales.minutos)}` : `Total: ${c.totales.dias_trabajados} días trabajados`}</strong>{c.modo_jornada === "horas" && c.totales.extra_min > 0 ? ` (${horasMin(c.totales.extra_min)} por encima de la jornada)` : ""}</p>
      <p className="ayuda">Huella del contenido: <code>{h.hash_contenido.slice(0, 20)}…</code></p>

      {pendiente && !rechazando ? (
        <div className="tarjeta pila">
          <h2 style={{ margin: 0 }}>Tu firma</h2>
          <label className="fila"><input type="checkbox" checked={conforme} onChange={(ev) => setConforme(ev.target.checked)} /> {DECLARACION}</label>
          <LienzoFirma control={control} onCambio={setVacio} />
          <div className="fila-envuelta">
            <button className="btn" onClick={() => control.current?.limpiar()}>Borrar firma</button>
            <div className="espacio" />
            <button className="btn btn-primario" disabled={vacio || !conforme || ocupado} onClick={() => void firmar()}>Firmar la hoja</button>
          </div>
          <button className="btn btn-s btn-peligro" style={{ alignSelf: "flex-start" }} onClick={() => setRechazando(true)}>Hay un error: no la firmo</button>
        </div>
      ) : null}
      {pendiente && rechazando ? (
        <div className="tarjeta pila">
          <div className="campo"><label htmlFor="rz-m">¿Qué no es correcto?</label><textarea id="rz-m" rows={3} maxLength={400} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} /></div>
          <div className="fila"><button className="btn" onClick={() => setRechazando(false)}>Volver a la firma</button><button className="btn btn-peligro" disabled={motivo.trim().length < 5 || ocupado} onClick={() => void rechazar()}>Rechazar la hoja</button></div>
        </div>
      ) : null}

      {h.estado === "firmada" && h.firma ? (
        <div className="tarjeta pila" data-testid="bloque-firmado">
          <h2 style={{ margin: 0 }}>Firmada</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Tu firma manuscrita" src={`data:image/png;base64,${h.firma.png_base64}`} style={{ maxWidth: 220, border: "1px solid var(--linea)", borderRadius: 8, background: "#fff" }} />
          <p className="ayuda" style={{ margin: 0 }}>Firmada el {new Date(h.firma.firmada_en).toLocaleString("es-ES")}. Sello del libro: apunte n.º {h.firma.sello.auditoria_seq}.</p>
          <div className="fila-envuelta">
            <button className="btn btn-s" disabled={ocupado} onClick={async () => { try { setVer(await hojas.verificar(cliente, id)); } catch (x) { setError((x as Error).message); } }}>Verificar el sello</button>
          </div>
          {ver ? <Aviso tipo={ver.ok ? "ok" : "error"}>{ver.ok ? "La hoja es auténtica: su contenido, tu firma y el sello del libro coinciden." : "Algo no coincide: avisa a tu empresa."}</Aviso> : null}
        </div>
      ) : null}
      {h.estado === "rechazada" ? <Aviso tipo="aviso">Rechazaste esta hoja: {h.motivo}</Aviso> : null}
      {h.recordatorios.filter((r) => r.estado === "encolado").length > 0 && pendiente ? <Aviso tipo="info">Tu empresa te ha recordado esta firma {h.recordatorios.filter((r) => r.estado === "encolado").length} vez/veces.</Aviso> : null}
      <div className="fila"><button className="btn" disabled={ocupado} onClick={() => void pdf()}>Descargar PDF</button></div>
    </>
  );
}
