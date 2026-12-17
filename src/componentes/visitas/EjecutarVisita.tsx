"use client";
/* eslint-disable @next/next/no-img-element -- fotos locales (blob/data URL) que next/image no puede optimizar */

// Ejecución de una visita en el móvil, con o sin red. Todo lo que hace la persona se aplica al estado local,
// se guarda cifrado en el teléfono y se encola en la bandeja; la API lo recibe en orden cuando hay red
// (idempotente: cada foto, incidencia y cierre lleva su propio identificador).
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import FirmaTactil, { type ManejadorFirma } from "@/componentes/activos/FirmaTactil";
import { useBandeja } from "@/componentes/activos/ProveedorBandeja";
import { estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { comprimirFoto } from "@/activos/imagen";
import { hora } from "@/activos/formato";
import { uuidV4 } from "@/cola/identificadores";
import { AJUSTE_POR_DEFECTO, type AjusteEmpresa, type MiVisita } from "@/activos/tipos";
import { medirContraInmueble } from "@/visitas/posicion";
import { registrarPasskey, soportaPasskey, usarPasskey } from "@/fichaje/passkey";
import { agregarFoto, agregarIncidencia, descartarFoto, desdeServidor, fueraDeRango, llegar, marcarTarea, ponerMedicion, requisitos, type FotoLocal, type VisitaLocal } from "@/visitas/local";

const CLAVE = (id: string) => `visita-${id}`;
type Momento = "antes" | "despues";

function Ejecutar() {
  const id = useSearchParams().get("id") ?? "";
  const { cliente } = useSesionLista();
  const bandeja = useBandeja();
  const [v, setV] = useState<VisitaLocal | null>(null);
  const [ajuste, setAjuste] = useState<AjusteEmpresa>(AJUSTE_POR_DEFECTO);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [incidencia, setIncidencia] = useState({ texto: "", urgente: false, foto: null as string | null });
  const [notaCliente, setNotaCliente] = useState("");
  const [firmante, setFirmante] = useState("");
  const [hayFirma, setHayFirma] = useState(false);
  const firma = useRef<ManejadorFirma>(null);
  const [fotoGrande, setFotoGrande] = useState<string | null>(null);
  const [llaves, setLlaves] = useState<number | null>(null);
  const [conLlave, setConLlave] = useState(false);
  const { lista, leerCache, guardarCache, pendientes, encolar, version } = bandeja;

  const persistir = useCallback((n: VisitaLocal) => { setV(n); void guardarCache(CLAVE(n.id), n); }, [guardarCache]);

  // Carga: primero lo guardado en el teléfono (lo que se hizo sin red); si no hay operaciones pendientes de esta visita, lo del servidor.
  const cargar = useCallback(async () => {
    if (!lista || !id) return;
    const local = (await leerCache<VisitaLocal>(CLAVE(id)))?.valor ?? null;
    const lis = await leerCache<AjusteEmpresa>("ajuste");
    if (lis) setAjuste(lis.valor);
    try {
      const hoy = new Date().toISOString().slice(0, 10);
      const hasta = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
      const desde = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
      const [lista_, aj] = await Promise.all([
        cliente.rpc("act_mis_visitas", { p_desde: desde, p_hasta: hasta }),
        leer<AjusteEmpresa>(cliente.from("act_ajuste").select("*")),
      ]);
      void hoy;
      if (aj[0]) { setAjuste(aj[0]); void guardarCache("ajuste", aj[0]); }
      const srv = ((lista_.data ?? []) as MiVisita[]).find((x) => x.id === id);
      const hayPendientes = pendientes > 0 && local !== null && (local.cierrePendiente || local.fotosLocales.length > 0 || local.estado !== "programada");
      if (srv && !hayPendientes) { persistir(desdeServidor(srv, local)); setError(null); return; }
    } catch { /* sin red: se sigue con lo guardado */ }
    if (local) setV(local); else setError("No tengo esta visita en el móvil. Ábrela una vez con conexión.");
  }, [lista, id, leerCache, cliente, guardarCache, pendientes, persistir]);
  useCargaDiferida(cargar);
  useEffect(() => { if (version > 0) { const t = setTimeout(() => void cargar(), 300); return () => clearTimeout(t); } }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const req = useMemo(() => (v ? requisitos(v, { exigirFotos: ajuste.exigir_fotos_visita, hayFirma }) : null), [v, ajuste, hayFirma]);
  const ops = useMemo(() => (v ? (fn: string, args: Record<string, unknown>, etiqueta: string) => encolar({ ambito: v.id, fn, args, etiqueta }) : null), [v, encolar]);

  // Llaves del teléfono dadas de alta (solo se pregunta con red): si hay alguna, la llegada se firma con ella.
  useCargaDiferida(useCallback(async () => {
    if (!soportaPasskey()) return;
    try {
      const mis = await llamar<{ revocada_en: string | null }[]>(cliente, "mis_passkeys");
      setLlaves(mis.filter((k) => !k.revocada_en).length);
    } catch { /* sin red o sin el módulo de fichaje: no se ofrece */ }
  }, [cliente]));

  async function activarLlave() {
    setOcupado("llave"); setError(null);
    try {
      const { data } = await cliente.auth.getSession();
      if (!data.session) throw new Error("La sesión ha caducado.");
      await registrarPasskey(data.session.access_token, "Mi teléfono");
      setLlaves((n) => (n ?? 0) + 1);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(null); }
  }

  async function pulsarLlegada() {
    if (!v || !ops) return;
    setOcupado("llegada"); setError(null);
    try {
      const m = await medirContraInmueble(v.inmueble);
      const ahora = new Date().toISOString();
      // La llave del teléfono necesita red (el reto lo da el servidor). Sin red, o sin llave, la llegada queda «declarada».
      let prueba: string | null = null;
      if (bandeja.conRed && soportaPasskey() && (llaves ?? 0) > 0) {
        try {
          const { data } = await cliente.auth.getSession();
          if (data.session) prueba = (await usarPasskey(data.session.access_token)).prueba_id;
        } catch (e) { if (ajuste.llegada_exige_llave) throw new Error(`Esta empresa exige la llave del teléfono para registrar la llegada. ${(e as Error).message}`); }
      }
      if (!prueba && ajuste.llegada_exige_llave) throw new Error("Esta empresa exige la llave del teléfono para registrar la llegada: actívala con conexión y vuelve a intentarlo.");
      setConLlave(prueba !== null);
      persistir(llegar(v, ahora, m.geocerca));
      // La posición viaja solo en esta llamada: el servidor decide dentro o fuera y la descarta (solo la guarda si la empresa lo activó).
      await ops("act_visita_llegar", { p_visita: v.id, p_declarada: ahora, p_geocerca: m.geocerca, p_precision: m.posicion?.precisionM ?? null,
        p_lat: m.posicion?.latitud ?? null, p_lon: m.posicion?.longitud ?? null, p_prueba: prueba }, `Llegada a ${v.inmueble.nombre}`);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(null); }
  }
  async function ponerFoto(momento: Momento, file: File | undefined) {
    if (!v || !ops || !file) return;
    setOcupado(`foto-${momento}`); setError(null);
    try {
      const [c, m] = await Promise.all([comprimirFoto(file), medirContraInmueble(v.inmueble)]);
      const f: FotoLocal = { id: uuidV4(), momento, hora: new Date().toISOString(), b64: c.b64, descartada: false };
      persistir(agregarFoto(v, f));
      await ops("act_visita_foto", { p_id: f.id, p_visita: v.id, p_momento: momento, p_foto: { b64: c.b64 }, p_tomada: f.hora, p_geocerca: m.geocerca,
        p_lat: ajuste.guardar_posicion ? m.posicion?.latitud ?? null : null, p_lon: ajuste.guardar_posicion ? m.posicion?.longitud ?? null : null, p_leyenda: null }, `Foto de ${momento === "antes" ? "antes" : "después"}`);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(null); }
  }
  async function quitarFoto(f: FotoLocal) {
    if (!v || !ops) return;
    persistir(descartarFoto(v, f.id));
    await ops("act_visita_descartar_foto", { p_foto: f.id }, "Foto descartada");
  }
  async function tarea(tid: string, hecha: boolean) {
    if (!v || !ops) return;
    const ahora = new Date().toISOString();
    persistir(marcarTarea(v, tid, hecha, ahora));
    await ops("act_visita_tarea", { p_visita: v.id, p_tarea: tid, p_hecha: hecha, p_en: ahora }, "Tarea");
  }
  async function medicion(clave: string, texto: string) {
    if (!v || !ops) return;
    const n = texto.trim() === "" ? null : Number(texto.replace(",", "."));
    if (n !== null && !Number.isFinite(n)) return;
    persistir(ponerMedicion(v, clave, n));
    await ops("act_visita_medicion", { p_visita: v.id, p_clave: clave, p_valor: n }, `Lectura ${clave}`);
  }
  async function elegirFotoIncidencia(file: File | undefined) {
    if (!file) return;
    setIncidencia((x) => ({ ...x, foto: null }));
    setIncidencia((x) => ({ ...x }));
    const c = await comprimirFoto(file);
    setIncidencia((x) => ({ ...x, foto: c.b64 }));
  }
  async function enviarIncidencia() {
    if (!v || !ops || !incidencia.texto.trim()) return;
    const i = { id: uuidV4(), descripcion: incidencia.texto.trim(), urgente: incidencia.urgente };
    persistir(agregarIncidencia(v, i));
    await ops("act_visita_incidencia", { p_id: i.id, p_visita: v.id, p_descripcion: i.descripcion, p_urgente: i.urgente, p_foto: incidencia.foto ? { b64: incidencia.foto } : null }, `Incidencia${i.urgente ? " urgente" : ""}`);
    setIncidencia({ texto: "", urgente: false, foto: null });
  }
  async function cerrar() {
    if (!v || !ops || !req?.puedeCerrar) return;
    setOcupado("cierre"); setError(null);
    try {
      const f = firma.current?.exportar() ?? null;
      persistir({ ...v, estado: "cerrada", cierrePendiente: true, cerrada_en: new Date().toISOString() });
      await ops("act_visita_cerrar", { p_visita: v.id, p_nota: v.nota || null, p_nota_cliente: notaCliente || null, p_firma: f ? { png: f.png } : null, p_firmante: firmante || null, p_salida: new Date().toISOString() }, `Cierre de ${v.inmueble.nombre}`);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(null); }
  }

  if (error && !v) return <Aviso tipo="aviso">{error} <Link href="/app/visitas">Volver a mis visitas</Link></Aviso>;
  if (!v || !req) return <p role="status" className="suave">Cargando…</p>;
  const zona = v.inmueble.latitud !== null && v.inmueble.longitud !== null ? `https://www.google.com/maps/search/?api=1&query=${v.inmueble.latitud},${v.inmueble.longitud}` : v.inmueble.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.inmueble.direccion)}` : null;
  const cerrada = v.estado === "cerrada";
  const enCurso = v.estado === "en_curso";
  const fotosDe = (m: Momento) => v.fotosLocales.filter((f) => f.momento === m && !f.descartada);
  const total = v.tareas.length;

  return (
    <div className="pila" data-testid="ejecutar-visita">
      <div className="cabecera-pagina"><Link className="btn btn-s" href="/app/visitas">← Mi ruta</Link></div>
      <header>
        <h1 style={{ margin: 0 }}>{v.inmueble.nombre}</h1>
        <div className="suave">{v.cliente} · {v.servicio}{v.hora ? ` · ${v.hora.slice(0, 5)}` : ""}</div>
        {v.inmueble.direccion ? <div>{v.inmueble.direccion}</div> : null}
        {zona ? <a href={zona} target="_blank" rel="noreferrer">Cómo llegar</a> : null}
        {v.inmueble.notas ? <Aviso tipo="info">{v.inmueble.notas}</Aviso> : null}
      </header>
      {!bandeja.conRed ? <Aviso tipo="aviso">Sin conexión: puedes completar toda la visita. Se enviará sola al volver la red.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}

      {v.estado === "programada" && bandeja.conRed && soportaPasskey() && llaves === 0 ? (
        <div className="tarjeta pila-s" data-testid="activar-llave">
          <span className="suave">Refuerza la llegada con la huella o el rostro de este teléfono. La huella no sale del móvil: el informe solo anota que la llave la firmó.</span>
          <button className="btn" onClick={() => void activarLlave()} disabled={ocupado === "llave"} data-testid="boton-activar-llave">{ocupado === "llave" ? "Activando…" : "Activar la llave de este teléfono"}</button>
        </div>
      ) : null}
      {v.estado === "programada" ? (
        <button className="boton-fichar" onClick={() => void pulsarLlegada()} disabled={ocupado === "llegada"} data-testid="boton-llegada">
          {ocupado === "llegada" ? "Comprobando ubicación…" : "Llegué"}<small>Se anota la hora y si estás en el inmueble</small>
        </button>
      ) : (
        <div className="alerta ok" role="status"><div>Llegada a las {hora(v.llegada)} · {v.geocerca === "dentro" ? "en el inmueble" : v.geocerca === "fuera" ? "fuera de la zona del inmueble" : "ubicación no comprobada"}{v.geocerca === "fuera" ? ". Queda anotado en el informe." : ""}{conLlave ? " · firmada con la llave del teléfono" : ""}</div></div>
      )}

      {enCurso || cerrada ? (
        <>
          <Seccion titulo="Fotos de antes" detalle={`${req.fotosAntes} de ${v.fotos_antes_min} necesarias`}>
            <Fotos fotos={fotosDe("antes")} onQuitar={enCurso ? quitarFoto : undefined} onAbrir={setFotoGrande} />
            {enCurso ? <BotonFoto id="foto-antes" texto="Hacer foto de antes" ocupado={ocupado === "foto-antes"} onFoto={(f) => void ponerFoto("antes", f)} /> : null}
          </Seccion>

          <Seccion titulo="Tareas del servicio" detalle={`${req.tareasHechas} de ${total}`}>
            <div className={estilos.barra} aria-hidden="true"><i style={{ width: `${total ? (req.tareasHechas / total) * 100 : 0}%` }} /></div>
            {v.tareas.map((t) => (
              <label key={t.id} className={estilos.paso} data-hecha={t.hecha ? "1" : "0"}>
                <input type="checkbox" checked={t.hecha} disabled={!enCurso} onChange={(e) => void tarea(t.id, e.target.checked)} />
                <span>{t.texto}</span>
              </label>
            ))}
          </Seccion>

          {v.mediciones_def.length > 0 ? (
            <Seccion titulo="Lecturas y mediciones" detalle="">
              {v.mediciones_def.map((d) => {
                const val = v.mediciones[d.clave];
                return (
                  <div className="campo" key={d.clave}>
                    <label htmlFor={`m-${d.clave}`}>{d.etiqueta}{d.unidad ? ` (${d.unidad})` : ""}{d.obligatoria ? " *" : ""}{d.min !== null || d.max !== null ? ` · rango ${d.min ?? "—"} a ${d.max ?? "—"}` : ""}</label>
                    <input id={`m-${d.clave}`} inputMode="decimal" defaultValue={val ?? ""} disabled={!enCurso} onBlur={(e) => void medicion(d.clave, e.target.value)} />
                    {val !== undefined && fueraDeRango(val, d.min, d.max) ? <span className="insignia aviso">Fuera de rango</span> : null}
                  </div>
                );
              })}
            </Seccion>
          ) : null}

          <Seccion titulo="Fotos de después" detalle={`${req.fotosDespues} de ${v.fotos_despues_min} necesarias`}>
            <Fotos fotos={fotosDe("despues")} onQuitar={enCurso ? quitarFoto : undefined} onAbrir={setFotoGrande} />
            {enCurso ? <BotonFoto id="foto-despues" texto="Hacer foto de después" ocupado={ocupado === "foto-despues"} onFoto={(f) => void ponerFoto("despues", f)} /> : null}
          </Seccion>

          <Seccion titulo="Incidencias" detalle={`${v.incidencias.length}`}>
            {v.incidencias.map((i) => <div key={i.id} className={estilos.item} data-alerta={i.urgente ? "1" : "0"}><span>{i.urgente ? <strong>URGENTE · </strong> : null}{i.descripcion}</span></div>)}
            {enCurso ? (
              <div className="pila-s">
                <div className="campo"><label htmlFor="inc-texto">¿Algo que reportar? (avería, daño, acceso…)</label><textarea id="inc-texto" rows={2} value={incidencia.texto} onChange={(e) => setIncidencia((x) => ({ ...x, texto: e.target.value }))} /></div>
                <label className="fila"><input type="checkbox" checked={incidencia.urgente} onChange={(e) => setIncidencia((x) => ({ ...x, urgente: e.target.checked }))} /> Urgente</label>
                <div className="campo"><label htmlFor="inc-foto">Foto (opcional)</label><input id="inc-foto" type="file" accept="image/*" capture="environment" onChange={(e) => void elegirFotoIncidencia(e.target.files?.[0])} /></div>
                <button className="btn" onClick={() => void enviarIncidencia()} disabled={!incidencia.texto.trim()}>Añadir incidencia</button>
              </div>
            ) : null}
          </Seccion>

          {enCurso ? (
            <Seccion titulo="Cierre" detalle="">
              <div className="campo"><label htmlFor="nota">Nota del técnico (opcional)</label><textarea id="nota" rows={2} value={v.nota} onChange={(e) => persistir({ ...v, nota: e.target.value })} /></div>
              <div className="campo"><label htmlFor="nota-cliente">Comentario del cliente (opcional)</label><textarea id="nota-cliente" rows={2} value={notaCliente} onChange={(e) => setNotaCliente(e.target.value)} /></div>
              <div className="campo"><label htmlFor="firmante">Nombre del cliente que firma</label><input id="firmante" value={firmante} onChange={(e) => setFirmante(e.target.value)} /></div>
              <FirmaTactil ref={firma} etiqueta={`Firma del cliente${v.firma_cliente_obligatoria ? " (obligatoria)" : " (opcional)"}`} alCambiar={setHayFirma} />
              {req.faltanFotos ? <Aviso tipo="aviso">Faltan fotos: {Math.max(0, v.fotos_antes_min - req.fotosAntes)} de antes y {Math.max(0, v.fotos_despues_min - req.fotosDespues)} de después.</Aviso> : null}
              {req.faltanLecturas.length ? <Aviso tipo="aviso">Faltan lecturas: {req.faltanLecturas.join(", ")}.</Aviso> : null}
              {req.faltaFirma ? <Aviso tipo="aviso">Este servicio exige la firma del cliente.</Aviso> : null}
              <button className="btn btn-primario" style={{ minHeight: 52 }} onClick={() => void cerrar()} disabled={!req.puedeCerrar || ocupado === "cierre"} data-testid="boton-cerrar">Cerrar visita y generar informe</button>
            </Seccion>
          ) : null}
        </>
      ) : null}

      {cerrada ? (
        <div className="alerta ok" role="status" data-testid="visita-cerrada">
          <div>
            Visita cerrada. {v.cierrePendiente || !v.token ? (bandeja.conRed ? "Enviando y generando el informe…" : "El informe se generará cuando vuelva la red.") : <>Informe listo: <a href={`/v/?t=${v.token}`} target="_blank" rel="noreferrer" data-testid="enlace-informe">abrir informe</a>.</>}
          </div>
        </div>
      ) : null}
      {fotoGrande ? <button className="modal-fondo" onClick={() => setFotoGrande(null)} aria-label="Cerrar foto" style={{ border: 0 }}><img src={fotoGrande} alt="Foto de la visita" style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 12 }} /></button> : null}
    </div>
  );
}

function Seccion({ titulo, detalle, children }: { titulo: string; detalle: string; children: React.ReactNode }) {
  return (
    <section className="tarjeta pila-s">
      <div className="fila" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0, fontSize: 17 }}>{titulo}</h2><span className="suave">{detalle}</span></div>
      {children}
    </section>
  );
}
function Fotos({ fotos, onQuitar, onAbrir }: { fotos: FotoLocal[]; onQuitar?: (f: FotoLocal) => void; onAbrir: (url: string) => void }) {
  if (fotos.length === 0) return <p className="suave">Todavía no hay fotos.</p>;
  return (
    <div className={estilos.rejillaFotos}>
      {fotos.map((f) => (
        <div key={f.id} className="pila-s" style={{ alignItems: "flex-start" }}>
          <button type="button" style={{ border: 0, padding: 0, background: "none" }} onClick={() => onAbrir(`data:image/jpeg;base64,${f.b64}`)} aria-label="Ver foto"><img src={`data:image/jpeg;base64,${f.b64}`} alt={`Foto de ${f.momento === "antes" ? "antes" : "después"}`} className={estilos.fotoMini} style={{ width: "100%", height: 90 }} /></button>
          {onQuitar ? <button type="button" className="btn btn-s" onClick={() => onQuitar(f)}>Descartar</button> : null}
        </div>
      ))}
    </div>
  );
}
function BotonFoto({ id, texto, ocupado, onFoto }: { id: string; texto: string; ocupado: boolean; onFoto: (f: File | undefined) => void }) {
  return (
    <div className="campo">
      <label htmlFor={id} className="btn btn-primario" style={{ cursor: "pointer", justifyContent: "center" }}>{ocupado ? "Procesando foto…" : texto}</label>
      <input id={id} type="file" accept="image/*" capture="environment" className="solo-lector" onChange={(e) => { onFoto(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

export default function EjecutarVisita() {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Ejecutar /></Suspense>;
}
