"use client";

// Estado de la app del trabajador: sus turnos publicados, su cola de fichajes sin red, el estado
// «dentro o fuera» y la posición del momento de fichar. Todo lo que se escribe pasa primero por la
// cola cifrada del teléfono y se envía cuando hay red, de modo que fichar nunca falla por falta de
// conexión (CLAUDE.md, sección 8).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { abrirColaFichaje, type ColaFichaje } from "../cola/cola-sesion";
import type { Contadores } from "../cola/cola-eventos";
import type { Recibo } from "../cola/recibo";
import { llamar } from "./api";
import { useAhora, useCargaDiferida, useConRed } from "./efectos";
import { evaluarGeocerca, type Posicion, type ResultadoGeocerca } from "./geocerca";
import { configFichaje } from "../fichaje/api-fichaje";
import { evaluarLocal } from "../fichaje/geometria";
import { gradoLocal, rutaFirma, rutaFoto } from "../fichaje/evidencia";
import type { ConfigFichaje, MetodoFichaje } from "../fichaje/tipos";
import type { EvidenciaLocal } from "../cola/cola-sesion";
import { useSesionLista } from "./sesion";
import { configuracionSupabase } from "./supabase";
import type { MiTurno, SedePerfil, Tramo, TrabajadorPerfil } from "./tipos";

export interface ResultadoFichaje {
  recibo: Recibo;
  geocerca: ResultadoGeocerca | null;
}

/** Cómo se ficha: método, pruebas ya obtenidas del servidor (QR, llave) y foto ya capturada. */
export interface OpcionesFichaje {
  metodo?: MetodoFichaje;
  eventId?: string;
  qrCanje?: string;
  passkeyPrueba?: { id: string; verificacionUsuario: boolean };
  foto?: { base64: string; sha256: string; bytes: number } | null;
  firma?: { base64: string; sha256: string; bytes: number } | null;
}

interface ValorApp {
  /** Métodos admitidos, foto y geocerca de la sede, guardados en el móvil para funcionar sin red. */
  config: ConfigFichaje | null;
  nuevoEventId: () => string | null;
  ficha: TrabajadorPerfil | null;
  sede: SedePerfil | null;
  turnos: MiTurno[] | null;
  errorTurnos: string | null;
  dentro: boolean;
  /** Turno al que se ligó la última entrada de este teléfono, para ligar la salida al mismo. */
  turnoActivo: string | null;
  conRed: boolean;
  contadores: Contadores | null;
  recibos: Recibo[];
  colaLista: boolean;
  /** Hora actual en milisegundos (se refresca cada 30 s). */
  ahora: number;
  recargar: () => Promise<void>;
  sincronizar: (forzar?: boolean) => Promise<void>;
  fichar: (tipo: "entrada" | "salida", turnoRef: string | null, opciones?: OpcionesFichaje) => Promise<ResultadoFichaje>;
  /** Posición actual comparada con la sede (solo si la sede la usa). */
  medirUbicacion: () => Promise<{ geocerca: ResultadoGeocerca; posicion: Posicion | null }>;
}

const Contexto = createContext<ValorApp | null>(null);

function obtenerPosicion(tiempoMs = 8000): Promise<Posicion | null> {
  return new Promise((resolver) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolver(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ latitud: p.coords.latitude, longitud: p.coords.longitude, precisionM: Math.round(p.coords.accuracy) }),
      () => resolver(null),
      { enableHighAccuracy: true, timeout: tiempoMs, maximumAge: 30_000 },
    );
  });
}

export function ProveedorApp({ children }: { children: ReactNode }) {
  const { perfil, cliente } = useSesionLista();
  const ficha = perfil.trabajadores[0] ?? null;
  const sede = perfil.sedes.find((s) => s.id === ficha?.sede_id) ?? null;
  const [turnos, setTurnos] = useState<MiTurno[] | null>(null);
  const [errorTurnos, setErrorTurnos] = useState<string | null>(null);
  const [tramos, setTramos] = useState<Tramo[]>([]);
  const [cola, setCola] = useState<ColaFichaje | null>(null);
  const [config, setConfig] = useState<ConfigFichaje | null>(() => {
    try { const g = typeof localStorage === "undefined" ? null : localStorage.getItem(`kanten-config-fichaje-${perfil.usuario}`); return g ? (JSON.parse(g) as ConfigFichaje) : null; } catch { return null; }
  });
  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [recibos, setRecibos] = useState<Recibo[]>([]);
  const conRed = useConRed();
  const conRedInicial = conRed;
  const ahora = useAhora();
  const [turnoActivo, setTurnoActivo] = useState<string | null>(null);
  const fichando = useRef(false);
  const sincronizando = useRef(false);

  // La configuración de métodos se guarda en el móvil: sin red se ficha con la última conocida.
  useEffect(() => {
    if (!ficha) return;
    const clave = `kanten-config-fichaje-${perfil.usuario}`;
    let vivo = true;
    configFichaje(cliente).then((c) => { if (!vivo) return; setConfig(c); try { localStorage.setItem(clave, JSON.stringify(c)); } catch { /* sin almacenamiento */ } }).catch(() => {});
    return () => { vivo = false; };
  }, [cliente, ficha, perfil.usuario, conRedInicial]);

  const recargar = useCallback(async () => {
    if (!ficha) return;
    try {
      const ahora = Date.now();
      const [t, j] = await Promise.all([
        llamar<MiTurno[]>(cliente, "mis_turnos", { p_desde: new Date(ahora - 3 * 86_400_000).toISOString(), p_hasta: new Date(ahora + 45 * 86_400_000).toISOString() }),
        llamar<Tramo[]>(cliente, "mi_jornada", { p_worker_ref: ficha.worker_ref, p_desde: new Date(ahora - 36 * 3_600_000).toISOString(), p_hasta: new Date(ahora + 3_600_000).toISOString() }),
      ]);
      setTurnos(t);
      setTramos(j);
      setErrorTurnos(null);
    } catch (e) {
      setErrorTurnos((e as Error).message);
    }
  }, [cliente, ficha]);

  const refrescarCola = useCallback(async (c: ColaFichaje) => {
    setContadores(await c.cola.contadores());
    setRecibos(await c.cola.recibos(20));
  }, []);

  // La cola se abre una vez por cuenta y navegador.
  useEffect(() => {
    const cfg = configuracionSupabase();
    if (!cfg || !ficha) return;
    let vivo = true;
    let quitar = () => {};
    abrirColaFichaje({
      usuario: perfil.usuario,
      urlBase: cfg.url,
      claveApi: cfg.claveAnonima,
      token: async () => (await cliente.auth.getSession()).data.session?.access_token ?? null,
    }).then((c) => {
      if (!vivo) return;
      setCola(c);
      quitar = c.cola.suscribir(() => void refrescarCola(c));
      void refrescarCola(c);
    }).catch(() => {});
    return () => { vivo = false; quitar(); };
  }, [cliente, ficha, perfil.usuario, refrescarCola]);

  const sincronizar = useCallback(async (forzar = false) => {
    if (!cola || fichando.current || sincronizando.current) return;
    sincronizando.current = true;
    try {
      const r = await cola.cola.sincronizar({ forzar });
      await refrescarCola(cola);
      if (r.enviados + r.duplicados > 0) await recargar();
    } catch {
      // Sin red o sesión caducada: queda pendiente y se reintenta.
    } finally {
      sincronizando.current = false;
    }
  }, [cola, recargar, refrescarCola]);

  useCargaDiferida(recargar);
  // Al volver la red se envía lo pendiente y se refresca la planificación.
  useEffect(() => {
    const arriba = () => { void sincronizar(true); void recargar(); };
    window.addEventListener("online", arriba);
    return () => window.removeEventListener("online", arriba);
  }, [sincronizar, recargar]);
  useCargaDiferida(useCallback(() => sincronizar(true), [sincronizar]));
  useEffect(() => {
    if (!cola) return;
    const reloj = window.setInterval(() => void sincronizar(false), 10_000);
    return () => window.clearInterval(reloj);
  }, [cola, sincronizar]);

  const medirUbicacion = useCallback(async () => {
    if (!sede || sede.geocerca_modo === "off" || sede.latitud === null || sede.longitud === null) return { geocerca: "desconocida" as const, posicion: null };
    const posicion = await obtenerPosicion();
    // Solo avisa antes de fichar con la geocerca guardada en el móvil; el servidor decide con la posición del instante.
    const geo = config?.geocerca ?? null;
    const geocerca = geo && geo.tipo
      ? evaluarLocal(geo, posicion && { lat: posicion.latitud, lon: posicion.longitud, precisionM: posicion.precisionM }, config?.precision_max_m).resultado
      : evaluarGeocerca(posicion, { latitud: sede.latitud, longitud: sede.longitud, radioM: sede.radio_geocerca_m });
    return { geocerca, posicion };
  }, [sede, config]);

  const nuevoEventId = useCallback(() => cola?.nuevoEventId() ?? null, [cola]);

  const fichar = useCallback(async (tipo: "entrada" | "salida", turnoRef: string | null, opciones: OpcionesFichaje = {}): Promise<ResultadoFichaje> => {
    if (!cola || !ficha) throw new Error("La cola de fichajes todavía no está lista.");
    fichando.current = true;
    try {
      const usa = sede?.geocerca_modo !== undefined && sede.geocerca_modo !== "off";
      const { geocerca, posicion } = usa ? await medirUbicacion() : { geocerca: null, posicion: null };
      if (sede?.geocerca_modo === "exigir" && geocerca !== "dentro") {
        throw new Error(geocerca === "fuera" ? "Estás fuera de la zona de la sede: no puedes fichar desde aquí." : "No se pudo confirmar tu ubicación: acércate a la sede o activa la ubicación para fichar.");
      }
      const metodo = opciones.metodo ?? "sesion_app";
      const eventId = opciones.eventId ?? cola.nuevoEventId();
      const evidencia: EvidenciaLocal = {};
      // La posición viaja solo en esta evidencia, cifrada en el móvil, y el servidor la usa y la descarta.
      if (posicion) evidencia.posicion = { lat: posicion.latitud, lon: posicion.longitud, precision_m: posicion.precisionM };
      if (opciones.qrCanje) evidencia.qr_canje = opciones.qrCanje;
      if (opciones.passkeyPrueba) evidencia.passkey_prueba = opciones.passkeyPrueba.id;
      if (opciones.foto && sede) evidencia.foto = { ...opciones.foto, ruta: rutaFoto(perfil.tenant.id, sede.id, eventId) };
      if (opciones.firma && sede) evidencia.firma = { ...opciones.firma, ruta: rutaFirma(perfil.tenant.id, sede.id, eventId) };
      const nivel = gradoLocal(metodo, opciones.passkeyPrueba?.verificacionUsuario ?? false, metodo !== "passkey" && !!opciones.passkeyPrueba, geocerca === "dentro");
      const recibo = await cola.fichar({
        worker_ref: ficha.worker_ref,
        event_type: tipo,
        declared_metodo: metodo,
        declared_g_level: nivel,
      }, turnoRef, evidencia, eventId);
      setTurnoActivo(tipo === "entrada" ? turnoRef : null);
      return { recibo, geocerca };
    } finally {
      fichando.current = false;
      void sincronizar(true);
    }
  }, [cola, ficha, sede, perfil.tenant.id, medirUbicacion, sincronizar]);

  // Dentro o fuera: lo último que hizo en este teléfono (confirmado o no), y si no hay nada reciente, lo que dice el servidor.
  const dentro = useMemo(() => {
    const reciente = recibos.find((r) => r.estado !== "rechazado" && ahora - r.guardado_en < 20 * 3_600_000);
    if (reciente) return reciente.event_type === "entrada";
    return tramos.some((t) => t.estado === "abierta" && t.fin === null);
  }, [recibos, tramos, ahora]);

  const valor = useMemo<ValorApp>(() => ({
    config, nuevoEventId, ficha, sede, turnos, errorTurnos, dentro, turnoActivo, conRed, ahora, contadores, recibos, colaLista: cola !== null, recargar, sincronizar, fichar, medirUbicacion,
  }), [config, nuevoEventId, ficha, sede, turnos, errorTurnos, dentro, turnoActivo, conRed, ahora, contadores, recibos, cola, recargar, sincronizar, fichar, medirUbicacion]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp(): ValorApp {
  const v = useContext(Contexto);
  if (!v) throw new Error("useApp fuera de ProveedorApp");
  return v;
}
