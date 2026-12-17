"use client";
/* eslint-disable @next/next/no-img-element -- fotos locales (data URL) que next/image no puede optimizar */

// Ejecución de una ronda en el móvil, con o sin red. Cada lectura, salto, incidencia y cierre se aplica al estado local, se guarda
// cifrado en el teléfono y se encola en la bandeja; el servidor lo recibe en orden cuando hay red (todo lleva su identificador, de
// modo que reintentar no duplica). La geocerca la decide el servidor al recibir la lectura: aquí solo se toma la posición, una vez.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import FirmaTactil, { type ManejadorFirma } from "@/componentes/activos/FirmaTactil";
import { useBandeja } from "@/componentes/activos/ProveedorBandeja";
import { estilos } from "@/componentes/activos/comun";
import { llamar } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { comprimirFoto } from "@/activos/imagen";
import { hora } from "@/activos/formato";
import { uuidV4 } from "@/cola/identificadores";
import { obtenerPosicion } from "@/visitas/posicion";
import { escucharNfc, soportaWebNfc } from "@/rondas/nfc";
import { leerCodigoPunto } from "@/rondas/qr";
import { avance, conLectura, conSalto, desdeServidor, fueraDeOrden, obligatoriosSinLeer, pendientes, puntosResueltos, siguiente, textoPlazo, type RondaLocal } from "@/rondas/local";
import { CLASE_ESTADO, ROTULO_ESTADO, ROTULO_INCIDENCIA, ROTULO_MARCA, ROTULO_METODO, ROTULO_URGENCIA, AYUDA_METODO, motivoTexto } from "@/rondas/textos";
import type { MetodoPunto, PuntoRonda, RondaAgenda, TipoIncidencia, Urgencia } from "@/rondas/tipos";
import { situacionDe } from "./AppRondas";
import EscanerPunto from "./EscanerPunto";

const CLAVE = (id: string) => `ronda-${id}`;
interface Detectada { metodo: MetodoPunto; texto: string | null; punto: string | null }

function dispositivoVinculado(): string | null {
  try { const v = localStorage.getItem("kanten.dispositivo"); return v && /^[0-9a-f-]{36}$/.test(v) ? v : null; } catch { return null; }
}

function Ejecutar() {
  const id = useSearchParams().get("id") ?? "";
  const { cliente } = useSesionLista();
  const bandeja = useBandeja();
  const ahora = useAhora();
  const [r, setR] = useState<RondaLocal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modo, setModo] = useState<null | "qr" | "nfc" | "manual" | "incidencia" | "saltar" | "cierre">(null);
  const [detectada, setDetectada] = useState<Detectada | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fotoGrande, setFotoGrande] = useState<string | null>(null);
  const { lista, leerCache, guardarCache, pendientes: enCola, encolar, version } = bandeja;

  const persistir = useCallback((n: RondaLocal) => { setR(n); void guardarCache(CLAVE(n.id), n); }, [guardarCache]);

  const cargar = useCallback(async () => {
    if (!lista || !id) return;
    const local = (await leerCache<RondaLocal>(CLAVE(id)))?.valor ?? null;
    try {
      const lista_ = await llamar<RondaAgenda[]>(cliente, "ron_mis_rondas", { p_desde: new Date(Date.now() - 48 * 3600_000).toISOString(), p_hasta: new Date(Date.now() + 72 * 3600_000).toISOString() });
      const srv = lista_.find((x) => x.id === id);
      if (srv) { persistir(desdeServidor(srv, local)); setError(null); return; }
    } catch { /* sin red: se sigue con lo guardado */ }
    if (local) { setR(local); return; }
    // Sin copia propia de la ronda: la agenda guardada en el móvil también la trae.
    const ag = (await leerCache<RondaAgenda[]>("rondas-agenda"))?.valor.find((x) => x.id === id);
    if (ag) setR(desdeServidor(ag, null)); else setError("No tengo esta ronda en el móvil. Ábrela una vez con conexión.");
  }, [lista, id, leerCache, cliente, persistir]);
  useCargaDiferida(cargar);
  useEffect(() => { if (version > 0) { const t = setTimeout(() => void cargar(), 300); return () => clearTimeout(t); } }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const ops = useMemo(() => (r ? (fn: string, args: Record<string, unknown>, etiqueta: string) => encolar({ ambito: r.id, fn, args, etiqueta }) : null), [r, encolar]);

  // Escucha de la placa NFC mientras el modo «nfc» está abierto.
  useEffect(() => {
    if (modo !== "nfc") return;
    let parar: (() => void) | null = null;
    let vivo = true;
    escucharNfc((sdm) => { if (vivo) { setDetectada({ metodo: "nfc_sdm", texto: sdm, punto: null }); setModo(null); } }, (m) => { if (vivo) setError(m); })
      .then((p) => { if (vivo) parar = p; else p(); })
      .catch((e: Error) => { if (vivo) { setError(e.message); setModo(null); } });
    return () => { vivo = false; parar?.(); };
  }, [modo]);

  if (error && !r) return <Aviso tipo="aviso">{error} <Link href="/app/rondas">Volver a mis rondas</Link></Aviso>;
  if (!r) return <p role="status" className="suave">Cargando…</p>;
  const av = avance(r);
  const sit = situacionDe(r, ahora);
  const abierta = (r.estado === "programada" || r.estado === "en_curso") && !r.cierrePendiente;
  const sig = siguiente(r);
  const rechazadas = r.lecturas.filter((l) => !l.valida && l.motivo !== "punto_ya_leido");
  const sinPunto = r.locales.filter((l) => !l.punto).length;

  async function empezar() {
    if (!r || !ops) return;
    persistir({ ...r, estado: "en_curso" });
    await ops("ron_iniciar", { p_ronda: r.id, p_declarada: new Date().toISOString() }, `Inicio de ${r.nombre}`);
  }
  function alQr(texto: string) {
    if (!r) return;
    const c = leerCodigoPunto(texto);
    const p = c ? r.puntos.find((x) => x.codigo === c.codigo) : null;
    setModo(null);
    if (!c) return setError("Ese QR no es de un punto de ronda.");
    if (!p) return setError(`El punto ${c.codigo} no es de esta ronda.`);
    setError(null);
    setDetectada({ metodo: c.metodo, texto: c.completo, punto: p.punto });
  }
  async function registrar(d: Detectada, datos: { punto: PuntoRonda; nota: string; respuestas: { id: string; hecha: boolean }[]; foto: string | null; firma: string | null }) {
    if (!r || !ops) return;
    const idL = uuidV4();
    const decl = new Date().toISOString();
    const pos = await obtenerPosicion(8000, 5_000);
    persistir(conLectura(r, { id: idL, punto: datos.punto.punto, metodo: d.metodo, leida_en: decl, pendiente: true }));
    setDetectada(null); setModo(null);
    const comun = { nota: datos.nota || null, respuestas: datos.respuestas, foto: datos.foto ? { b64: datos.foto } : null, firma: datos.firma ? { png: datos.firma } : null };
    if (d.metodo === "nfc_sdm") {
      await ops("edge:ronda-lectura", { id: idL, ronda: r.id, punto: datos.punto.punto, sdm: d.texto, declarada: decl, lat: pos?.latitud ?? null, lon: pos?.longitud ?? null,
        precision: pos?.precisionM ?? null, dispositivo: dispositivoVinculado(), ...comun }, `Placa de ${datos.punto.nombre}`);
    } else {
      await ops("ron_leer_punto", { p_id: idL, p_ronda: r.id, p_punto: datos.punto.punto, p_metodo: d.metodo, p_lectura: d.texto, p_declarada: decl, p_lat: pos?.latitud ?? null,
        p_lon: pos?.longitud ?? null, p_precision: pos?.precisionM ?? null, p_nota: comun.nota, p_respuestas: comun.respuestas, p_foto: comun.foto, p_firma: comun.firma,
        p_dispositivo: dispositivoVinculado() }, `Lectura de ${datos.punto.nombre}`);
    }
  }
  async function saltar(p: PuntoRonda, motivo: string) {
    if (!r || !ops) return;
    const idS = uuidV4();
    persistir(conSalto(r, { id: idS, punto: p.punto, motivo }));
    setModo(null);
    await ops("ron_saltar", { p_id: idS, p_ronda: r.id, p_punto: p.punto, p_motivo: motivo, p_foto: null, p_declarada: new Date().toISOString() }, `Salto de ${p.nombre}`);
  }
  async function incidencia(d: { tipo: TipoIncidencia; urgencia: Urgencia; texto: string; foto: string | null; punto: string | null }) {
    if (!r || !ops) return;
    await ops("ron_incidencia", { p_id: uuidV4(), p_sede: r.sede_id, p_ronda: r.id, p_punto: d.punto, p_tipo: d.tipo, p_urgencia: d.urgencia, p_descripcion: d.texto,
      p_foto: d.foto ? { b64: d.foto } : null, p_declarada: new Date().toISOString() }, `Incidencia ${ROTULO_URGENCIA[d.urgencia].toLowerCase()}`);
    setModo(null);
    setAviso(`Incidencia ${ROTULO_URGENCIA[d.urgencia].toLowerCase()} guardada${bandeja.conRed ? " y enviada al supervisor y al dispatcher." : ": se enviará al supervisor y al dispatcher cuando vuelva la red."}`);
  }
  async function cerrar() {
    if (!r || !ops) return;
    persistir({ ...r, cierrePendiente: true });
    setModo(null);
    await ops("ron_cerrar", { p_ronda: r.id, p_declarada: new Date().toISOString() }, `Cierre de ${r.nombre}`);
  }

  return (
    <div className="pila" data-testid="ejecutar-ronda">
      <div className="cabecera-pagina"><Link className="btn btn-s" href="/app/rondas">← Mis rondas</Link></div>
      <header>
        <h1 style={{ margin: 0 }}>{r.nombre}</h1>
        <div className="suave">{hora(r.inicio_previsto)} a {hora(r.fin_previsto)} · <span className={`insignia ${CLASE_ESTADO(sit)}`} data-testid="estado-ronda">{ROTULO_ESTADO[sit]}</span></div>
        {abierta ? <div className="suave" style={{ fontSize: 13 }}>{textoPlazo(ahora, r.inicio_previsto, r.fin_previsto, r.estado)}{r.orden_estricto ? " · en el orden de la lista" : " · en el orden que quieras"}</div> : null}
      </header>
      {!bandeja.conRed ? <Aviso tipo="aviso">Sin conexión: puedes hacer toda la ronda. Se enviará sola al volver la red{enCola > 0 ? ` (${enCola} pendiente${enCola === 1 ? "" : "s"})` : ""}.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      <div className={estilos.barra} aria-hidden="true"><i style={{ width: `${av.total ? (av.hechos / av.total) * 100 : 0}%` }} /></div>
      <p className="suave" data-testid="avance-ronda">{av.hechos} de {av.total} puntos{sinPunto > 0 ? ` · ${sinPunto} lectura${sinPunto === 1 ? "" : "s"} de placa por confirmar` : ""}</p>

      {r.estado === "programada" ? <button className="boton-fichar" onClick={() => void empezar()} data-testid="boton-empezar-ronda">Empezar ronda<small>Se anota la hora de inicio</small></button> : null}

      <section className="pila-s" aria-label="Puntos de la ronda">
        <ol className="lista-recibos" style={{ listStyle: "none" }} data-testid="lista-puntos">
          {[...r.puntos].sort((a, b) => a.orden - b.orden).map((p) => {
            const l = r.lecturas.find((x) => x.valida && x.punto === p.punto);
            const loc = r.locales.find((x) => x.punto === p.punto);
            const salto = r.saltos.find((x) => x.punto === p.punto) ?? r.saltosLocales.find((x) => x.punto === p.punto);
            const estado = l ? "leido" : loc ? "enviando" : salto ? "saltado" : sig?.punto === p.punto ? "siguiente" : "pendiente";
            return (
              <li key={p.punto} className={estilos.item} data-alerta={estado === "siguiente" ? "1" : "0"} data-testid="punto-ronda" data-estado={estado}>
                <div>
                  <strong>{p.orden}. {p.nombre}</strong>{p.obligatorio ? "" : <span className="suave"> · opcional</span>}
                  <div className="suave" style={{ fontSize: 12 }}>{ROTULO_METODO[p.metodo]}{p.critico ? " · punto crítico" : ""}</div>
                  {estado === "siguiente" && p.instrucciones ? <div style={{ fontSize: 13 }}>{p.instrucciones}</div> : null}
                  {l && l.marcas.length > 0 ? <div style={{ fontSize: 12, color: "var(--aviso, #B45309)" }}>{l.marcas.map((m) => ROTULO_MARCA[m] ?? m).join(" · ")}</div> : null}
                  {salto ? <div className="suave" style={{ fontSize: 12 }}>Saltado: {salto.motivo}</div> : null}
                </div>
                <span className={`insignia ${estado === "leido" ? "" : estado === "siguiente" ? "info" : "neutra"}`}>{estado === "leido" ? `${hora(l!.leida_en)} · garantía ${l!.grado}` : estado === "enviando" ? "Enviando" : estado === "saltado" ? "Saltado" : estado === "siguiente" ? "Toca ahora" : "Pendiente"}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {rechazadas.length > 0 ? (
        <section className="pila-s" data-testid="lecturas-rechazadas">
          <h2 style={{ margin: 0, fontSize: 16 }}>Lecturas no aceptadas</h2>
          {rechazadas.slice(-4).map((l) => <Aviso key={l.id} tipo="aviso">{hora(l.leida_en)} · {ROTULO_METODO[l.metodo]}: {motivoTexto(l.motivo)}. El supervisor ya lo sabe; vuelve a leer el punto si procede.</Aviso>)}
        </section>
      ) : null}

      {abierta ? (
        <section className="tarjeta pila-s" aria-label="Leer un punto">
          <h2 style={{ margin: 0, fontSize: 17 }}>Leer un punto</h2>
          {sig ? <p className="suave" style={{ margin: 0 }}>Siguiente: <strong>{sig.nombre}</strong>. {AYUDA_METODO[sig.metodo]}</p> : <p className="suave" style={{ margin: 0 }}>No quedan puntos por leer.</p>}
          <div className="fila-envuelta">
            <button className="btn btn-primario" onClick={() => { setError(null); setModo("nfc"); }} disabled={!soportaWebNfc()} data-testid="boton-nfc" title={soportaWebNfc() ? "" : "Este navegador no lee placas NFC"}>Acercar a la placa NFC</button>
            <button className="btn btn-primario" onClick={() => { setError(null); setModo("qr"); }} data-testid="boton-qr">Escanear QR</button>
            <button className="btn" onClick={() => { setError(null); setModo("manual"); }} data-testid="boton-manual">Manual con foto</button>
          </div>
          {!soportaWebNfc() ? <p className="suave" style={{ margin: 0, fontSize: 12 }}>Este navegador no lee placas NFC (solo Chrome en Android). Usa el QR o la lectura manual.</p> : null}
          {modo === "nfc" ? <div className="alerta info" role="status" data-testid="esperando-nfc"><div>Acerca el móvil a la placa del punto…<br /><button className="btn btn-s" onClick={() => setModo(null)}>Cancelar</button></div></div> : null}
          {modo === "qr" ? <EscanerPunto alLeer={alQr} alCancelar={() => setModo(null)} /> : null}
          <div className="fila-envuelta">
            <button className="btn btn-s" onClick={() => setModo("saltar")} disabled={pendientes(r).length === 0} data-testid="boton-saltar">Saltar un punto</button>
            <button className="btn btn-s" onClick={() => setModo("incidencia")} data-testid="boton-incidencia">Avisar de una incidencia</button>
            <button className="btn btn-s" onClick={() => setModo("cierre")} data-testid="boton-terminar">Terminar la ronda</button>
          </div>
        </section>
      ) : (
        <>
          <div className="alerta ok" role="status" data-testid="ronda-cerrada"><div>{r.cierrePendiente ? "Ronda cerrada. Se enviará al volver la red." : `Ronda ${ROTULO_ESTADO[r.estado].toLowerCase()}${r.cerrada_en ? ` a las ${hora(r.cerrada_en)}` : ""}.`}</div></div>
          <button className="btn btn-s" onClick={() => setModo("incidencia")}>Avisar de una incidencia</button>
        </>
      )}

      {modo === "manual" ? <SelectorManual r={r} onElegir={(p) => { setModo(null); setDetectada({ metodo: "manual_foto", texto: null, punto: p.punto }); }} onCancelar={() => setModo(null)} /> : null}
      {detectada ? <ConfirmarLectura r={r} d={detectada} onCancelar={() => setDetectada(null)} onRegistrar={registrar} /> : null}
      {modo === "saltar" ? <FormSaltar r={r} onSaltar={saltar} onCancelar={() => setModo(null)} /> : null}
      {modo === "incidencia" ? <FormIncidencia r={r} onEnviar={incidencia} onCancelar={() => setModo(null)} /> : null}
      {modo === "cierre" ? <Cierre r={r} onCerrar={cerrar} onCancelar={() => setModo(null)} /> : null}
      {fotoGrande ? <button className="modal-fondo" onClick={() => setFotoGrande(null)} aria-label="Cerrar foto" style={{ border: 0 }}><img src={fotoGrande} alt="Foto" style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 12 }} /></button> : null}
    </div>
  );
}

function Hoja({ titulo, children, onCancelar }: { titulo: string; children: React.ReactNode; onCancelar: () => void }) {
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="modal pila" style={{ maxHeight: "92vh", overflow: "auto" }}>
        <div className="fila" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>{titulo}</h2><button className="btn btn-s" onClick={onCancelar} aria-label="Cerrar">Cerrar</button></div>
        {children}
      </div>
    </div>
  );
}

function SelectorManual({ r, onElegir, onCancelar }: { r: RondaLocal; onElegir: (p: PuntoRonda) => void; onCancelar: () => void }) {
  const lista = pendientes(r);
  return (
    <Hoja titulo="Lectura manual con foto" onCancelar={onCancelar}>
      <p className="suave" style={{ margin: 0 }}>Haz una foto del punto con tu posición activada. El servidor comprueba que estás dentro de su zona.</p>
      {lista.length === 0 ? <p>No quedan puntos por leer.</p> : lista.map((p) => <button key={p.punto} className="btn" onClick={() => onElegir(p)} data-testid="elegir-punto">{p.orden}. {p.nombre}</button>)}
    </Hoja>
  );
}

function ConfirmarLectura({ r, d, onCancelar, onRegistrar }: { r: RondaLocal; d: Detectada; onCancelar: () => void;
  onRegistrar: (d: Detectada, datos: { punto: PuntoRonda; nota: string; respuestas: { id: string; hecha: boolean }[]; foto: string | null; firma: string | null }) => Promise<void> }) {
  const lista = pendientes(r);
  const [puntoId, setPuntoId] = useState(d.punto ?? lista[0]?.punto ?? "");
  const punto = r.puntos.find((p) => p.punto === puntoId) ?? null;
  const [nota, setNota] = useState("");
  const [hechas, setHechas] = useState<Record<string, boolean>>({});
  const [foto, setFoto] = useState<string | null>(null);
  const [conFirma, setConFirma] = useState(false);
  const [hayFirma, setHayFirma] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const firma = useRef<ManejadorFirma>(null);
  const exigeFoto = d.metodo === "manual_foto" || punto?.foto_requerida === true;
  const exigeFirma = punto?.firma_requerida === true;
  const oblig = (punto?.tareas ?? []).filter((t) => t.obligatoria);
  const falta = [exigeFoto && !foto ? "la foto" : null, exigeFirma && !hayFirma ? "la firma" : null, punto?.nota_requerida && !nota.trim() ? "la nota" : null, oblig.some((t) => !hechas[t.id]) ? "las comprobaciones obligatorias" : null].filter(Boolean);
  const sale = punto !== null && fueraDeOrden(r, punto.punto);

  async function enviar() {
    if (!punto) return;
    setOcupado(true);
    try {
      const f = exigeFirma || conFirma ? firma.current?.exportar() ?? null : null;
      await onRegistrar(d, { punto, nota: nota.trim(), respuestas: punto.tareas.map((t) => ({ id: t.id, hecha: hechas[t.id] === true })), foto, firma: f?.png ?? null });
    } catch (e) { setErr((e as Error).message); setOcupado(false); }
  }
  return (
    <Hoja titulo={d.metodo === "nfc_sdm" ? "Placa leída" : d.metodo === "manual_foto" ? "Lectura manual" : "QR leído"} onCancelar={onCancelar}>
      {d.metodo === "nfc_sdm" ? (
        <div className="campo"><label htmlFor="punto-nfc">¿Qué punto es?</label>
          <select id="punto-nfc" value={puntoId} onChange={(e) => setPuntoId(e.target.value)} data-testid="punto-nfc">{lista.map((p) => <option key={p.punto} value={p.punto}>{p.orden}. {p.nombre}</option>)}</select>
          <span className="suave" style={{ fontSize: 12 }}>La placa se verifica en el servidor. Si no es la de ese punto, se rechaza.</span></div>
      ) : <p style={{ margin: 0 }}><strong>{punto?.nombre}</strong> · {ROTULO_METODO[d.metodo]}</p>}
      {sale ? <Aviso tipo="aviso">Este punto no es el siguiente de la ronda. Se registrará, pero quedará anotado fuera de orden y el supervisor recibirá un aviso.</Aviso> : null}
      {err ? <Aviso tipo="error">{err}</Aviso> : null}
      {(punto?.tareas ?? []).map((t) => (
        <label key={t.id} className={estilos.paso}><input type="checkbox" checked={hechas[t.id] === true} onChange={(e) => setHechas((x) => ({ ...x, [t.id]: e.target.checked }))} data-testid="tarea-punto" /><span>{t.texto}{t.obligatoria ? " *" : ""}</span></label>
      ))}
      <div className="campo"><label htmlFor="nota-punto">Nota{punto?.nota_requerida ? " *" : " (opcional)"}</label><textarea id="nota-punto" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} /></div>
      <div className="campo"><label htmlFor="foto-punto" className="btn" style={{ cursor: "pointer", justifyContent: "center" }}>{foto ? "Cambiar la foto" : exigeFoto ? "Hacer foto (obligatoria)" : "Hacer foto (opcional)"}</label>
        <input id="foto-punto" type="file" accept="image/*" capture="environment" className="solo-lector" data-testid="foto-punto" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setFoto((await comprimirFoto(f)).b64); }} />
        {foto ? <img src={`data:image/jpeg;base64,${foto}`} alt="Foto del punto" className={estilos.fotoMini} style={{ width: 120, height: 90 }} /> : null}</div>
      {!exigeFirma ? <label className="fila"><input type="checkbox" checked={conFirma} onChange={(e) => setConFirma(e.target.checked)} /> Añadir firma</label> : null}
      {exigeFirma || conFirma ? <FirmaTactil ref={firma} etiqueta={`Firma${exigeFirma ? " (obligatoria)" : ""}`} alCambiar={setHayFirma} /> : null}
      {falta.length > 0 ? <Aviso tipo="aviso">Falta {falta.join(", ")}.</Aviso> : null}
      <button className="btn btn-primario" style={{ minHeight: 52 }} onClick={() => void enviar()} disabled={ocupado || falta.length > 0 || !punto} data-testid="registrar-lectura">{ocupado ? "Comprobando ubicación…" : "Registrar lectura"}</button>
    </Hoja>
  );
}

function FormSaltar({ r, onSaltar, onCancelar }: { r: RondaLocal; onSaltar: (p: PuntoRonda, motivo: string) => Promise<void>; onCancelar: () => void }) {
  const lista = pendientes(r);
  const [p, setP] = useState(lista[0]?.punto ?? "");
  const [motivo, setMotivo] = useState("");
  return (
    <Hoja titulo="Saltar un punto" onCancelar={onCancelar}>
      <div className="campo"><label htmlFor="salto-punto">Punto</label><select id="salto-punto" value={p} onChange={(e) => setP(e.target.value)}>{lista.map((x) => <option key={x.punto} value={x.punto}>{x.orden}. {x.nombre}</option>)}</select></div>
      <div className="campo"><label htmlFor="salto-motivo">Motivo (obligatorio)</label><textarea id="salto-motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} data-testid="salto-motivo" /></div>
      <p className="suave" style={{ margin: 0 }}>El supervisor lo verá como punto saltado con motivo. Un punto obligatorio saltado deja la ronda incompleta.</p>
      <button className="btn btn-primario" disabled={!motivo.trim() || !p} onClick={() => { const x = r.puntos.find((q) => q.punto === p); if (x) void onSaltar(x, motivo.trim()); }} data-testid="confirmar-salto">Saltar el punto</button>
    </Hoja>
  );
}

function FormIncidencia({ r, onEnviar, onCancelar }: { r: RondaLocal; onEnviar: (d: { tipo: TipoIncidencia; urgencia: Urgencia; texto: string; foto: string | null; punto: string | null }) => Promise<void>; onCancelar: () => void }) {
  const [tipo, setTipo] = useState<TipoIncidencia>("anomalia");
  const [urgencia, setUrgencia] = useState<Urgencia>("media");
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [punto, setPunto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  return (
    <Hoja titulo="Incidencia" onCancelar={onCancelar}>
      <p className="suave" style={{ margin: 0 }}>Avisa al supervisor y al dispatcher. Con foto, mejor.</p>
      <div className="campo"><label htmlFor="inc-tipo">Qué ha pasado</label><select id="inc-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoIncidencia)}>{Object.entries(ROTULO_INCIDENCIA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      <div className="campo"><label htmlFor="inc-urg">Urgencia</label><select id="inc-urg" value={urgencia} onChange={(e) => setUrgencia(e.target.value as Urgencia)} data-testid="inc-urgencia">{Object.entries(ROTULO_URGENCIA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      <div className="campo"><label htmlFor="inc-punto">Dónde</label><select id="inc-punto" value={punto} onChange={(e) => setPunto(e.target.value)}><option value="">En general</option>{r.puntos.map((p) => <option key={p.punto} value={p.punto}>{p.nombre}</option>)}</select></div>
      <div className="campo"><label htmlFor="inc-texto">Descripción</label><textarea id="inc-texto" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="inc-texto" /></div>
      <div className="campo"><label htmlFor="inc-foto" className="btn" style={{ cursor: "pointer", justifyContent: "center" }}>{foto ? "Cambiar la foto" : "Hacer foto"}</label>
        <input id="inc-foto" type="file" accept="image/*" capture="environment" className="solo-lector" data-testid="inc-foto" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setFoto((await comprimirFoto(f)).b64); }} />
        {foto ? <img src={`data:image/jpeg;base64,${foto}`} alt="Foto de la incidencia" className={estilos.fotoMini} style={{ width: 120, height: 90 }} /> : null}</div>
      <button className="btn btn-primario" disabled={!texto.trim() || ocupado} onClick={() => { setOcupado(true); void onEnviar({ tipo, urgencia, texto: texto.trim(), foto, punto: punto || null }); }} data-testid="enviar-incidencia">Enviar incidencia</button>
    </Hoja>
  );
}

function Cierre({ r, onCerrar, onCancelar }: { r: RondaLocal; onCerrar: () => Promise<void>; onCancelar: () => void }) {
  const faltan = obligatoriosSinLeer(r);
  const resueltos = puntosResueltos(r).size;
  return (
    <Hoja titulo="Terminar la ronda" onCancelar={onCancelar}>
      <p style={{ margin: 0 }}>{resueltos} de {r.puntos.length} puntos resueltos.</p>
      {faltan.length > 0 ? <Aviso tipo="aviso">Faltan puntos obligatorios sin leer: {faltan.map((p) => p.nombre).join(", ")}. Si terminas ahora, la ronda queda incompleta y el supervisor recibe un aviso.</Aviso> : <Aviso tipo="ok">Están todos los obligatorios.</Aviso>}
      <button className="btn btn-primario" onClick={() => void onCerrar()} data-testid="confirmar-cierre">Terminar la ronda</button>
    </Hoja>
  );
}

export default function EjecutarRonda() {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Ejecutar /></Suspense>;
}
