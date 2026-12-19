"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IcoToque } from "@/componentes/Iconos";
import { useNfcDisponible } from "@/componentes/fichaje/useNfc";
import Aviso from "@/componentes/ui/Aviso";
import AvisosPausas from "@/componentes/pausas/AvisosPausas";
import ControlPausa, { type AccionPausa } from "@/componentes/pausas/ControlPausa";
import CamaraFoto from "@/componentes/fichaje/CamaraFoto";
import FirmaPad, { type FirmaCapturada } from "@/componentes/fichaje/FirmaPad";
import EscanerQr from "@/componentes/fichaje/EscanerQr";
import { canjearQr, misPasskeys } from "@/fichaje/api-fichaje";
import type { FotoCapturada } from "@/fichaje/captura";
import { fotoRequerida } from "@/fichaje/evidencia";
import { escucharNfc } from "@/rondas/nfc";
import { registrarPasskey, soportaPasskey, usarPasskey } from "@/fichaje/passkey";
import { TEXTO_METODO, TEXTO_MOTIVO, type MetodoFichaje } from "@/fichaje/tipos";
import { esEventoDePausa, type TipoEvento } from "@/pausas/estado";
import { TEXTO_MOTIVO_PAUSA, rotuloEvento } from "@/pausas/textos";
import type { MotivoPausa } from "@/pausas/tipos";
import { useSesionLista } from "@/lib/sesion";
import { textoRecibo, type Recibo } from "@/cola/recibo";
import { useApp, type OpcionesFichaje, type ResultadoFichaje } from "@/lib/app-trabajador";
import type { ResultadoGeocerca } from "@/lib/geocerca";
import { fechaLocal, horaLocal } from "@/lib/tiempo";
import { TEXTO_CRUCE } from "@/lib/textos-app";

const SIN_TURNO = "sin-turno";

/** Lo que se va a registrar con el siguiente toque: entrada o salida (el botón grande) o pausa y reanudación. */
interface Accion { tipo: TipoEvento; motivo?: MotivoPausa }

export default function Fichaje() {
  const { sede, config, nuevoEventId, turnos, dentro, pausas, turnoActivo, recibos, contadores, colaLista, conRed, ahora, fichar, medirUbicacion } = useApp();
  const { cliente } = useSesionLista();
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const hoy = fechaLocal(new Date().toISOString(), tz);
  const deHoy = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) === hoy), [turnos, tz, hoy]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<ResultadoGeocerca | "midiendo" | null>(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ultimo, setUltimo] = useState<ResultadoFichaje | null>(null);
  // La placa NFC se ofrece solo si este teléfono o navegador puede leerla (Chrome en Android o la app nativa).
  const nfcOk = useNfcDisponible();
  const metodos = useMemo(() => (config?.metodos ?? ["sesion_app"]).filter((m): m is MetodoFichaje => ["sesion_app", "qr_dinamico", "passkey", ...(nfcOk ? ["nfc_sdm"] : [])].includes(m)), [config, nfcOk]);
  const [metodoElegido, setMetodoElegido] = useState<MetodoFichaje | null>(null);
  const metodo: MetodoFichaje = metodoElegido && metodos.includes(metodoElegido) ? metodoElegido : (metodos[0] ?? "sesion_app");
  const [escaneando, setEscaneando] = useState(false);
  const [leyendoNfc, setLeyendoNfc] = useState(false);
  const pararNfc = useRef<(() => void) | null>(null);
  useEffect(() => () => { pararNfc.current?.(); }, []);
  const [pendiente, setPendiente] = useState<{ opciones: OpcionesFichaje; eventId: string; paso: "foto" | "firma"; foto?: FotoCapturada | "omitir" | null } | null>(null);
  const [llaves, setLlaves] = useState<number | null>(null);
  const [reforzar, setReforzar] = useState(false);
  const [nota, setNota] = useState("");
  const accionRef = useRef<Accion>({ tipo: "entrada" });
  const accionPorDefecto = (): Accion => ({ tipo: dentro ? "salida" : "entrada" });
  const usaUbicacion = sede !== null && sede.geocerca_modo !== "off" && sede.latitud !== null;

  // Turno de partida: al salir, el de la entrada; al entrar, el que está en marcha o el más cercano.
  const sugerido = useMemo(() => {
    if (deHoy.length === 0) return SIN_TURNO;
    if (dentro) {
      const abierto = turnoActivo ?? deHoy.find((t) => t.entrada && !t.salida)?.turno_ref;
      if (abierto) return abierto;
    }
    const cerca = [...deHoy].sort((a, b) => Math.abs(Date.parse(a.inicio) - ahora) - Math.abs(Date.parse(b.inicio) - ahora))[0];
    return cerca?.turno_ref ?? SIN_TURNO;
  }, [deHoy, dentro, turnoActivo, ahora]);
  const seleccion = elegido ?? sugerido;

  useEffect(() => {
    if (!usaUbicacion) return;
    let vivo = true;
    medirUbicacion().then((r) => vivo && setUbicacion(r.geocerca));
    return () => { vivo = false; };
  }, [usaUbicacion, medirUbicacion]);

  useEffect(() => {
    if (!config?.metodos.includes("passkey") || !conRed) return;
    let vivo = true;
    misPasskeys(cliente).then((l) => vivo && setLlaves(l.filter((x) => !x.revocada_en).length)).catch(() => {});
    return () => { vivo = false; };
  }, [config, cliente, conRed]);

  const tokenSesion = async () => (await cliente.auth.getSession()).data.session?.access_token ?? "";

  // Último paso común: si toca foto y firma, se piden antes de guardar el fichaje; si no, se ficha ya.
  async function finalizar(opciones: OpcionesFichaje, foto?: FotoCapturada | "omitir" | null, firma?: FirmaCapturada | "omitir" | null) {
    const eventId = opciones.eventId ?? nuevoEventId();
    if (!eventId) throw new Error("La cola de fichajes todavía no está lista.");
    const acc = accionRef.current;
    // La pausa lleva el mismo método, la misma geocerca y el mismo grado que el fichaje, pero ni foto ni firma: ya van en la entrada y la salida.
    const esPausa = esEventoDePausa(acc.tipo);
    if (!esPausa && foto !== "omitir" && !foto && config && config.foto_pct > 0 && (await fotoRequerida(eventId, config.foto_pct))) {
      setPendiente({ opciones: { ...opciones, eventId }, eventId, paso: "foto" });
      return;
    }
    if (!esPausa && firma !== "omitir" && !firma && config?.firma) {
      setPendiente({ opciones: { ...opciones, eventId }, eventId, paso: "firma", foto });
      return;
    }
    setPendiente(null);
    setUltimo(await fichar(acc.tipo, esPausa || seleccion === SIN_TURNO ? null : seleccion, {
      ...opciones, eventId, pausa: acc.motivo ? { motivo: acc.motivo } : undefined,
      foto: foto && foto !== "omitir" ? { base64: foto.base64, sha256: foto.sha256, bytes: foto.bytes } : null,
      firma: firma && firma !== "omitir" ? { base64: firma.base64, sha256: firma.sha256, bytes: firma.bytes } : null,
    }));
  }

  async function conLlaveDeRefuerzo(base: OpcionesFichaje): Promise<OpcionesFichaje> {
    if (!reforzar || base.passkeyPrueba) return base;
    const p = await usarPasskey(await tokenSesion());
    return { ...base, passkeyPrueba: { id: p.prueba_id, verificacionUsuario: p.verificacion_usuario } };
  }

  async function pulsar(extra?: OpcionesFichaje, accion?: Accion) {
    accionRef.current = accion ?? accionPorDefecto();
    setEnviando(true);
    setError("");
    setNota("");
    try {
      await finalizar(await conLlaveDeRefuerzo(extra ?? { metodo: "sesion_app" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function alLeerQr(texto: string) {
    setEscaneando(false);
    setEnviando(true);
    setError("");
    try {
      if (!conRed) throw new Error("El QR de la sede se comprueba en el servidor: necesitas conexión un momento para escanearlo.");
      const c = await canjearQr(cliente, texto);
      if (c.estado !== "canjeado") throw new Error(TEXTO_MOTIVO[c.motivo ?? ""] ?? "El código no es válido.");
      await finalizar(await conLlaveDeRefuerzo({ metodo: "qr_dinamico", qrCanje: c.canje_id }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  // Placa NFC de la sede: se acerca el móvil, se guarda el mensaje dentro del evento y el servidor lo verifica al sincronizar (también si ahora no hay red).
  async function empezarLecturaNfc(accion?: Accion) {
    accionRef.current = accion ?? accionPorDefecto();
    setError("");
    setNota("");
    pararNfc.current?.();
    setLeyendoNfc(true);
    try {
      pararNfc.current = await escucharNfc(
        (sdm) => { pararNfc.current?.(); pararNfc.current = null; setLeyendoNfc(false); void alLeerPlaca(sdm); },
        (m) => setError(m),
      );
    } catch (e) {
      setLeyendoNfc(false);
      setError((e as Error).message);
    }
  }

  function cancelarLecturaNfc() {
    pararNfc.current?.();
    pararNfc.current = null;
    setLeyendoNfc(false);
  }

  async function alLeerPlaca(sdm: string) {
    setEnviando(true);
    setError("");
    try {
      await finalizar(await conLlaveDeRefuerzo({ metodo: "nfc_sdm", sdm }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function conLlave(accion?: Accion) {
    accionRef.current = accion ?? accionPorDefecto();
    setEnviando(true);
    setError("");
    try {
      if (!conRed) throw new Error("La llave del teléfono se comprueba en el servidor: necesitas conexión un momento.");
      const p = await usarPasskey(await tokenSesion());
      await finalizar({ metodo: "passkey", passkeyPrueba: { id: p.prueba_id, verificacionUsuario: p.verificacion_usuario } });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function altaLlave() {
    setEnviando(true);
    setError("");
    try {
      await registrarPasskey(await tokenSesion(), "Mi teléfono");
      setLlaves((n) => (n ?? 0) + 1);
      setNota("Llave dada de alta. La huella o el rostro de tu teléfono la desbloquean y no salen de él.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  // Pausa y reanudación usan el método de fichaje que la persona tiene elegido.
  function alPausar(a: AccionPausa) {
    const accion: Accion = { tipo: a.tipo, motivo: a.motivo };
    if (metodo === "qr_dinamico") { accionRef.current = accion; setError(""); setEscaneando(true); }
    else if (metodo === "nfc_sdm") void empezarLecturaNfc(accion);
    else if (metodo === "passkey") void conLlave(accion);
    else void pulsar(undefined, accion);
  }

  const bloqueada = sede?.geocerca_modo === "exigir" && ubicacion !== "dentro";
  const delDia = recibos.filter((r) => fechaLocal(new Date(r.guardado_en).toISOString(), tz) === hoy);

  return (
    <>
      <h1>Fichaje</h1>
      {!conRed ? <Aviso tipo="info">Sin conexión. Guardado en el móvil, se enviará al volver la conexión. Fichar funciona igual sin red.</Aviso> : null}

      <section className="tarjeta pila" aria-labelledby="h-turno">
        <h2 id="h-turno">{dentro ? "¿Con qué turno sales?" : "¿Quieres fichar?"}</h2>
        <div role="radiogroup" aria-labelledby="h-turno" className="pila-s">
          {deHoy.map((t) => (
            <label key={t.turno_ref} className="fila" style={{ padding: "8px 10px", border: `1.5px solid ${seleccion === t.turno_ref ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: seleccion === t.turno_ref ? "var(--acento-suave)" : "#fff" }}>
              <input type="radio" name="turno" checked={seleccion === t.turno_ref} onChange={() => setElegido(t.turno_ref)} disabled={dentro && turnoActivo !== null && turnoActivo !== t.turno_ref} />
              <span><strong>{horaLocal(t.inicio, tz)} – {horaLocal(t.fin, tz)}</strong> · {t.puesto ?? "Sin puesto"} <span className={`insignia ${TEXTO_CRUCE[t.cruce].tono}`}>{TEXTO_CRUCE[t.cruce].texto}</span></span>
            </label>
          ))}
          <label className="fila" style={{ padding: "8px 10px", border: `1.5px solid ${seleccion === SIN_TURNO ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: seleccion === SIN_TURNO ? "var(--acento-suave)" : "#fff" }}>
            <input type="radio" name="turno" checked={seleccion === SIN_TURNO} onChange={() => setElegido(SIN_TURNO)} />
            <span><strong>Fichar sin turno</strong><br /><span className="pequeno suave">El fichaje se guarda, pero no se compara con ningún turno.</span></span>
          </label>
        </div>
        {usaUbicacion ? (
          <p className="pequeno" data-testid="estado-ubicacion" role="status">
            {ubicacion === null || ubicacion === "midiendo" ? "Comprobando tu ubicación…" : ubicacion === "dentro" ? "Estás en la zona de la sede." : ubicacion === "fuera" ? "Estás fuera de la zona de la sede." : "No se pudo confirmar tu ubicación."}
            {" "}<span className="suave">La posición solo se usa en el instante de fichar y no se envía: solo se declara dentro, fuera o desconocida.</span>
          </p>
        ) : null}
      </section>

      {metodos.length > 1 ? (
        <section className="tarjeta pila-s" aria-labelledby="h-metodo">
          <h2 id="h-metodo">¿Cómo fichas?</h2>
          <div role="radiogroup" aria-labelledby="h-metodo" className="fila-envuelta">
            {metodos.map((m) => (
              <label key={m} className="fila" style={{ padding: "8px 12px", border: `1.5px solid ${metodo === m ? "var(--acento)" : "var(--linea)"}`, borderRadius: 10, background: metodo === m ? "var(--acento-suave)" : "#fff" }}>
                <input type="radio" name="metodo" checked={metodo === m} onChange={() => { setMetodoElegido(m); setEscaneando(false); cancelarLecturaNfc(); }} data-testid={`metodo-${m}`} />
                {TEXTO_METODO[m]}
              </label>
            ))}
          </div>
          {llaves !== null && llaves > 0 && metodo !== "passkey" && config?.metodos.includes("passkey") ? (
            <label className="fila"><input type="checkbox" checked={reforzar} onChange={(e) => setReforzar(e.target.checked)} data-testid="reforzar-llave" /> Reforzar con la llave del teléfono</label>
          ) : null}
        </section>
      ) : null}

      {escaneando ? (
        <section className="tarjeta pila" aria-label="Escanear el QR de la sede">
          <h2>Apunta al QR de la tableta de la sede</h2>
          <EscanerQr onLeido={(x) => void alLeerQr(x)} onError={(m) => { setEscaneando(false); setError(m); }} />
          <button className="btn" onClick={() => setEscaneando(false)}>Cancelar</button>
        </section>
      ) : leyendoNfc ? (
        <section className="tarjeta pila" aria-label="Leer la placa NFC de la sede" data-testid="esperando-nfc">
          <h2>Acerca el móvil a la placa de la sede</h2>
          <p className="suave">Apoya la parte de arriba del teléfono sobre la placa y espera a que vibre. No hace falta conexión: la lectura se guarda y el servidor la comprueba al enviarla.</p>
          <button className="btn" onClick={cancelarLecturaNfc} data-testid="cancelar-nfc">Cancelar</button>
        </section>
      ) : pendiente && pendiente.paso === "foto" ? (
        <>
          <CamaraFoto titulo="Foto del fichaje" onCancelar={() => { setPendiente(null); setEnviando(false); }} onError={setError}
            onFoto={(f) => { setEnviando(true); finalizar(pendiente.opciones, f).catch((e) => setError((e as Error).message)).finally(() => setEnviando(false)); }} />
          {config && !config.foto_exigir ? <button className="btn" data-testid="sin-foto" onClick={() => { setEnviando(true); const o = pendiente.opciones; finalizar(o, "omitir").catch((e) => setError((e as Error).message)).finally(() => setEnviando(false)); }}>Fichar sin foto</button> : null}
        </>
      ) : pendiente ? (
        <FirmaPad titulo="Firma del fichaje" onCancelar={() => { setPendiente(null); setEnviando(false); }}
          onFirma={(f) => { setEnviando(true); finalizar(pendiente.opciones, pendiente.foto, f).catch((e) => setError((e as Error).message)).finally(() => setEnviando(false)); }}
          onOmitir={config && !config.firma_exigir ? () => { setEnviando(true); finalizar(pendiente.opciones, pendiente.foto, "omitir").catch((e) => setError((e as Error).message)).finally(() => setEnviando(false)); } : undefined} />
      ) : metodo === "qr_dinamico" ? (
        <button className={`boton-fichar${dentro ? " salida" : ""}`} onClick={() => { accionRef.current = accionPorDefecto(); setEscaneando(true); }} disabled={enviando || !colaLista || bloqueada} data-testid="boton-escanear">
          <IcoToque />
          {dentro ? "Escanear QR para fichar salida" : "Escanear QR para fichar entrada"}
          <small>Se comprueba en el servidor con conexión un momento.</small>
        </button>
      ) : metodo === "nfc_sdm" ? (
        <button className={`boton-fichar${dentro ? " salida" : ""}`} onClick={() => void empezarLecturaNfc()} disabled={enviando || !colaLista || bloqueada} data-testid="boton-nfc">
          <IcoToque />
          {dentro ? "Acercar el móvil a la placa para fichar salida" : "Acercar el móvil a la placa para fichar entrada"}
          <small>Funciona sin red: el servidor comprueba la placa al enviarla.</small>
        </button>
      ) : metodo === "passkey" ? (
        (llaves ?? 0) > 0 ? (
          <button className={`boton-fichar${dentro ? " salida" : ""}`} onClick={() => void conLlave()} disabled={enviando || !colaLista || bloqueada} data-testid="boton-llave">
            <IcoToque />
            {dentro ? "Fichar salida con la llave" : "Fichar entrada con la llave"}
            <small>Te pedirá la huella o el rostro de este teléfono.</small>
          </button>
        ) : (
          <section className="tarjeta pila">
            <h2>Aún no tienes llave en este teléfono</h2>
            <p className="suave">La llave usa la huella o el rostro de tu teléfono. OpskrOn no recibe ese dato: solo una firma que prueba que eres tú.</p>
            <button className="btn btn-primario" onClick={() => void altaLlave()} disabled={enviando || !soportaPasskey()} data-testid="alta-llave">Dar de alta mi llave</button>
          </section>
        )
      ) : (
        <button className={`boton-fichar${dentro ? " salida" : ""}`} onClick={() => void pulsar()} disabled={enviando || !colaLista || bloqueada} data-testid="boton-fichar">
          <IcoToque />
          {dentro ? "Fichar salida" : "Fichar entrada"}
          <small>{enviando ? "Guardando…" : "Un toque. Se guarda en el móvil."}</small>
        </button>
      )}
      {pausas.activo && pausas.estado.enPausa && !pendiente && !escaneando && !leyendoNfc ? <Aviso tipo="info">Estás en pausa. Si fichas la salida ahora, la pausa se cierra con ella.</Aviso> : null}
      {nota ? <Aviso tipo="info">{nota}</Aviso> : null}
      {bloqueada ? <Aviso tipo="aviso">Esta sede exige estar dentro de su zona para fichar.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      {pausas.activo && !pendiente && !escaneando ? (
        <ControlPausa estado={pausas.estado} config={pausas.config} ahora={ahora} tz={tz} ocupado={enviando || !colaLista || bloqueada} onAccion={alPausar} />
      ) : null}
      {pausas.activo ? <AvisosPausas avisos={pausas.avisos} tz={tz} conRed={conRed} alCambiar={pausas.recargarAvisos} /> : null}

      {ultimo ? (
        <div className="alerta ok" role="status" data-testid="recibo-ultimo">
          <div>
            <strong>{rotuloEvento(ultimo.recibo.event_type)} registrada</strong><br />
            <span data-testid="recibo-texto">{recibos.find((r) => r.event_id === ultimo.recibo.event_id) ? textoRecibo(recibos.find((r) => r.event_id === ultimo.recibo.event_id)!) : textoRecibo(ultimo.recibo)}</span>
            <br /><span className="pequeno">Código <strong>{ultimo.recibo.codigo}</strong>{ultimo.geocerca ? ` · ubicación: ${ultimo.geocerca}` : ""}</span>
            {["rechazado", "retenido"].includes(recibos.find((r) => r.event_id === ultimo.recibo.event_id)?.estado ?? "") ? (
              <><br /><strong data-testid="motivo-rechazo">{TEXTO_MOTIVO[recibos.find((r) => r.event_id === ultimo.recibo.event_id)?.motivo ?? ""] ?? TEXTO_MOTIVO_PAUSA[recibos.find((r) => r.event_id === ultimo.recibo.event_id)?.motivo ?? ""] ?? recibos.find((r) => r.event_id === ultimo.recibo.event_id)?.motivo}</strong></>
            ) : null}
          </div>
        </div>
      ) : null}

      <section className="pila" aria-labelledby="h-hoy-marcas">
        <h2 id="h-hoy-marcas">Fichajes de hoy en este móvil</h2>
        {delDia.length === 0 ? <p className="suave">Todavía no has fichado hoy desde este móvil.</p> : (
          <ul className="lista-recibos" data-testid="lista-recibos">
            {delDia.map((r) => <FilaRecibo key={r.event_id} r={r} tz={tz} />)}
          </ul>
        )}
        {(contadores?.rechazados ?? 0) > 0 ? <Aviso tipo="aviso">{contadores?.rechazados} fichaje(s) no los aceptó el servidor. Habla con tu supervisor.</Aviso> : null}
      </section>
    </>
  );
}

function FilaRecibo({ r, tz }: { r: Recibo; tz: string }) {
  return (
    <li className="tarjeta" style={{ padding: 12 }}>
      <strong>{rotuloEvento(r.event_type)} · {horaLocal(new Date(r.guardado_en).toISOString(), tz)}</strong>
      <br /><span className="pequeno suave">{textoRecibo(r, undefined, tz)} · código {r.codigo}</span>
    </li>
  );
}
