"use client";

// Estado de la app del trabajador: sus turnos publicados, su cola de fichajes sin red, el estado
// «dentro o fuera» y la posición del momento de fichar. Todo lo que se escribe pasa primero por la
// cola cifrada del teléfono y se envía cuando hay red, de modo que fichar nunca falla por falta de
// conexión (CLAUDE.md, sección 8).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { abrirColaFichaje, type ColaFichaje } from "../cola/cola-sesion";
import { CONFIG_APP_POR_DEFECTO, estadoJornada, type EstadoJornada, type TipoEvento } from "../pausas/estado";
import { misIncidenciasAbiertas, miEstadoPausas } from "../pausas/api";
import type { ConfigApp, EstadoServidor, IncidenciaFila, MotivoPausa } from "../pausas/tipos";
import type { Contadores } from "../cola/cola-eventos";
import type { Recibo } from "../cola/recibo";
import { abrirSinRed, type SinRed } from "../sinred/almacenes";
import { TIPOS } from "../sinred/instantanea";
import type { ArgsAceptarOferta, ArgsOfrecerTurno, ArgsPorTipo, ArgsSolicitarAusencia, Mutacion, TipoMutacion } from "../sinred/mutaciones";
import type { Intercambio, TurnoJson } from "../planificacion/tipos";
import { leer, llamar } from "./api";
import { useAhora, useCargaDiferida, useConRed } from "./efectos";
import { evaluarGeocerca, type Posicion, type ResultadoGeocerca } from "./geocerca";
import { configFichaje } from "../fichaje/api-fichaje";
import { evaluarLocal } from "../fichaje/geometria";
import { gradoLocal, rutaFirma, rutaFoto } from "../fichaje/evidencia";
import type { ConfigFichaje, MetodoFichaje } from "../fichaje/tipos";
import type { EvidenciaLocal } from "../cola/cola-sesion";
import { useSesionLista } from "./sesion";
import { configuracionSupabase } from "./supabase";
import { posicionPuntual } from "../plataforma/ubicacion";
import type { Ausencia, MiTurno, SedePerfil, Tramo, TrabajadorPerfil } from "./tipos";

export interface SaldoAusencia { categoria: string; saldo: number }

export interface ResultadoFichaje {
  recibo: Recibo;
  geocerca: ResultadoGeocerca | null;
}

/** Cómo se ficha: método, pruebas ya obtenidas del servidor (QR, llave) y foto ya capturada. */
export interface OpcionesFichaje {
  metodo?: MetodoFichaje;
  eventId?: string;
  qrCanje?: string;
  /** Mensaje de la placa NFC leída («PICCData:MAC»): va dentro del evento y lo verifica el servidor al sincronizar. */
  sdm?: string;
  passkeyPrueba?: { id: string; verificacionUsuario: boolean };
  foto?: { base64: string; sha256: string; bytes: number } | null;
  firma?: { base64: string; sha256: string; bytes: number } | null;
  /** Solo en una pausa: el motivo que eligió la persona. */
  pausa?: { motivo: MotivoPausa };
}

/** Pausas de la jornada: módulo, reglas del centro, estado y avisos. Todo funciona sin red con lo guardado en el móvil. */
export interface PausasApp {
  activo: boolean;
  config: ConfigApp;
  estado: EstadoJornada;
  /** Incidencias abiertas de la propia persona (de la copia local si no hay red). */
  avisos: IncidenciaFila[];
  recargarAvisos: () => Promise<void>;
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
  /** Pausa y reanudación dentro de la jornada. */
  pausas: PausasApp;
  /** Turno al que se ligó la última entrada de este teléfono, para ligar la salida al mismo. */
  turnoActivo: string | null;
  conRed: boolean;
  contadores: Contadores | null;
  recibos: Recibo[];
  colaLista: boolean;
  /** Hora actual en milisegundos (se refresca cada 30 s). */
  ahora: number;
  /** Saldos de ausencias de la política de la empresa (de la copia local si no hay red). */
  saldos: SaldoAusencia[] | null;
  /** Solicitudes de ausencia que el servidor ya conoce (de la copia local si no hay red). */
  ausencias: Ausencia[] | null;
  /** Hora (ms) de la última lectura correcta del servidor, o null si nunca la hubo en este teléfono. */
  actualizadoEn: number | null;
  /** Verdadero si lo que se ve viene de la copia local y no se pudo confirmar con el servidor. */
  desdeCopia: boolean;
  /** Escrituras guardadas en el teléfono: pendientes, enviadas hace poco o rechazadas con su explicación. */
  mutaciones: Mutacion[];
  solicitarAusencia: (args: ArgsSolicitarAusencia) => Promise<Mutacion>;
  /** Ofertas y cambios de turno: se guardan en el teléfono y salen cuando hay red, igual que las ausencias. */
  ofrecerTurno: (args: ArgsOfrecerTurno) => Promise<Mutacion>;
  aceptarOferta: (args: ArgsAceptarOferta) => Promise<Mutacion>;
  /** Ofertas de turno que el servidor conoce (de la copia local si no hay red) y cuándo se leyeron. */
  intercambios: Intercambio[] | null;
  intercambiosActualizadoEn: number | null;
  /** Turnos de compañeros con los que se puede cambiar cada turno propio, guardados para verlos sin red. */
  candidatos: Record<string, TurnoJson[]>;
  cargarIntercambios: () => Promise<void>;
  descartarMutacion: (id: string) => Promise<void>;
  recargar: () => Promise<void>;
  sincronizar: (forzar?: boolean) => Promise<void>;
  fichar: (tipo: TipoEvento, turnoRef: string | null, opciones?: OpcionesFichaje) => Promise<ResultadoFichaje>;
  /** Posición actual comparada con la sede (solo si la sede la usa). */
  medirUbicacion: () => Promise<{ geocerca: ResultadoGeocerca; posicion: Posicion | null }>;
}

const Contexto = createContext<ValorApp | null>(null);

function obtenerPosicion(tiempoMs = 8000): Promise<Posicion | null> {
  // Solo en el instante de fichar. En la app nativa la lee el plugin de geolocalización; sin permiso devuelve null y se ficha sin posición.
  return posicionPuntual(tiempoMs, 30_000);
}

export function ProveedorApp({ children }: { children: ReactNode }) {
  const { perfil, cliente } = useSesionLista();
  const ficha = perfil.trabajadores[0] ?? null;
  const sede = perfil.sedes.find((s) => s.id === ficha?.sede_id) ?? null;
  const [turnos, setTurnos] = useState<MiTurno[] | null>(null);
  const [errorTurnos, setErrorTurnos] = useState<string | null>(null);
  const [tramos, setTramos] = useState<Tramo[]>([]);
  const [saldos, setSaldos] = useState<SaldoAusencia[] | null>(null);
  const [ausencias, setAusencias] = useState<Ausencia[] | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<number | null>(null);
  const [desdeCopia, setDesdeCopia] = useState(false);
  const [sinred, setSinred] = useState<SinRed | null>(null);
  const [intercambios, setIntercambios] = useState<Intercambio[] | null>(null);
  const [intercambiosActualizadoEn, setIntercambiosActualizadoEn] = useState<number | null>(null);
  const [candidatos, setCandidatos] = useState<Record<string, TurnoJson[]>>({});
  const intercambiosAbiertos = useRef(false);
  const [mutaciones, setMutaciones] = useState<Mutacion[]>([]);
  const leidoDeRed = useRef(false);
  const [cola, setCola] = useState<ColaFichaje | null>(null);
  const [config, setConfig] = useState<ConfigFichaje | null>(() => {
    try { const g = typeof localStorage === "undefined" ? null : localStorage.getItem(`ops-config-fichaje-${perfil.usuario}`); return g ? (JSON.parse(g) as ConfigFichaje) : null; } catch { return null; }
  });
  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [recibos, setRecibos] = useState<Recibo[]>([]);
  // Pausas: lo último que dijo el servidor se guarda en el móvil para funcionar sin red (como la configuración de fichaje).
  const activoPausas = perfil.modulos.includes("pausas");
  const claveP = `ops-pausas-${perfil.usuario}`;
  const leerLocal = <T,>(clave: string): T | null => { try { const g = typeof localStorage === "undefined" ? null : localStorage.getItem(clave); return g ? (JSON.parse(g) as T) : null; } catch { return null; } };
  const guardarLocal = (clave: string, valor: unknown) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ } };
  const [pausasCopia, setPausasCopia] = useState<{ estado: EstadoServidor | null; config: ConfigApp | null; en: number } | null>(() => leerLocal(claveP));
  const [avisosPausas, setAvisosPausas] = useState<IncidenciaFila[]>(() => leerLocal<IncidenciaFila[]>(`${claveP}-avisos`) ?? []);
  const [motivoLocal, setMotivoLocal] = useState<{ event_id: string; motivo: MotivoPausa } | null>(() => leerLocal(`${claveP}-motivo`));
  const conRed = useConRed();
  const conRedInicial = conRed;
  const ahora = useAhora();
  const [turnoActivo, setTurnoActivo] = useState<string | null>(null);
  const fichando = useRef(false);
  const sincronizando = useRef(false);

  // La configuración de métodos se guarda en el móvil: sin red se ficha con la última conocida.
  useEffect(() => {
    if (!ficha) return;
    const clave = `ops-config-fichaje-${perfil.usuario}`;
    let vivo = true;
    configFichaje(cliente).then((c) => { if (!vivo) return; setConfig(c); try { localStorage.setItem(clave, JSON.stringify(c)); } catch { /* sin almacenamiento */ } }).catch(() => {});
    return () => { vivo = false; };
  }, [cliente, ficha, perfil.usuario, conRedInicial]);

  const recargarPausas = useCallback(async () => {
    if (!activoPausas || !ficha) return;
    const [m, av] = await Promise.all([miEstadoPausas(cliente).catch(() => null), misIncidenciasAbiertas(cliente).catch(() => null)]);
    if (m && m.activo && !m.sin_ficha) {
      const copia = { estado: m.estado, config: m.config, en: Date.now() };
      setPausasCopia(copia);
      try { localStorage.setItem(claveP, JSON.stringify(copia)); } catch { /* sin almacenamiento */ }
    }
    if (av) {
      setAvisosPausas(av);
      try { localStorage.setItem(`${claveP}-avisos`, JSON.stringify(av)); } catch { /* sin almacenamiento */ }
    }
  }, [activoPausas, ficha, cliente, claveP]);

  const recargar = useCallback(async () => {
    if (!ficha) return;
    try {
      const ahora = Date.now();
      const [t, j, sal, aus] = await Promise.all([
        llamar<MiTurno[]>(cliente, "mis_turnos", { p_desde: new Date(ahora - 3 * 86_400_000).toISOString(), p_hasta: new Date(ahora + 45 * 86_400_000).toISOString() }),
        llamar<Tramo[]>(cliente, "mi_jornada", { p_worker_ref: ficha.worker_ref, p_desde: new Date(ahora - 36 * 3_600_000).toISOString(), p_hasta: new Date(ahora + 3_600_000).toISOString() }),
        // Saldos y solicitudes no impiden ver la planificación si una de las dos lecturas falla.
        llamar<SaldoAusencia[]>(cliente, "mis_saldos").catch(() => null),
        leer<Ausencia>(cliente.from("ausencias").select("*").eq("worker_ref", ficha.worker_ref).order("creada_en", { ascending: false })).catch(() => null),
      ]);
      leidoDeRed.current = true;
      setTurnos(t);
      setTramos(j);
      if (sal) setSaldos(sal);
      if (aus) setAusencias(aus);
      setErrorTurnos(null);
      setDesdeCopia(false);
      setActualizadoEn(Date.now());
      void recargarPausas();
      if (sinred) {
        await Promise.all([
          sinred.instantaneas.guardar(TIPOS.turnos, t),
          sinred.instantaneas.guardar(TIPOS.jornada, j),
          ...(sal ? [sinred.instantaneas.guardar(TIPOS.saldos, sal)] : []),
          ...(aus ? [sinred.instantaneas.guardar(TIPOS.ausencias, aus)] : []),
        ]).catch(() => {});
      }
    } catch (e) {
      setErrorTurnos((e as Error).message);
      setDesdeCopia(true);
    }
  }, [cliente, ficha, sinred, recargarPausas]);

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

  // Copia local: se abre al montar y, antes de que conteste la red, enseña lo último que se supo.
  useEffect(() => {
    let vivo = true;
    abrirSinRed(perfil.usuario, cliente).then(async (s) => {
      if (!vivo) return;
      setSinred(s);
      const [t, j, sal, aus, inter, cand] = await Promise.all([
        s.instantaneas.leer<MiTurno[]>(TIPOS.turnos), s.instantaneas.leer<Tramo[]>(TIPOS.jornada),
        s.instantaneas.leer<SaldoAusencia[]>(TIPOS.saldos), s.instantaneas.leer<Ausencia[]>(TIPOS.ausencias),
        s.instantaneas.leer<Intercambio[]>(TIPOS.intercambios), s.instantaneas.leer<Record<string, TurnoJson[]>>(TIPOS.candidatos),
      ]);
      if (!vivo) return;
      if (inter) { setIntercambios((x) => x ?? inter.datos); setIntercambiosActualizadoEn((x) => x ?? inter.actualizadoEn); }
      if (cand) setCandidatos((x) => (Object.keys(x).length > 0 ? x : cand.datos));
      if (leidoDeRed.current) return;
      if (t) { setTurnos(t.datos); setActualizadoEn(t.actualizadoEn); setDesdeCopia(true); }
      if (j) setTramos(j.datos);
      if (sal) setSaldos(sal.datos);
      if (aus) setAusencias(aus.datos);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [cliente, perfil.usuario]);

  const refrescarMutaciones = useCallback(async (s: SinRed) => setMutaciones(await s.mutaciones.listar()), []);
  useEffect(() => {
    if (!sinred) return;
    const quitar = sinred.mutaciones.suscribir(() => void refrescarMutaciones(sinred));
    const t = setTimeout(() => void refrescarMutaciones(sinred), 0);
    return () => { clearTimeout(t); quitar(); };
  }, [sinred, refrescarMutaciones]);

  const candidatosRef = useRef<Record<string, TurnoJson[]>>({});
  useEffect(() => { candidatosRef.current = candidatos; }, [candidatos]);
  // Ofertas de turno y turnos candidatos para cambiar. Sin red se queda lo último que se supo.
  const cargarIntercambios = useCallback(async () => {
    if (!ficha) return;
    intercambiosAbiertos.current = true;
    try {
      const lista = await llamar<Intercambio[]>(cliente, "mis_intercambios", {});
      setIntercambios(lista);
      setIntercambiosActualizadoEn(Date.now());
      void sinred?.instantaneas.guardar(TIPOS.intercambios, lista).catch(() => {});
      const futuros = (turnos ?? []).filter((t) => new Date(t.inicio).getTime() > Date.now() + 3_600_000).slice(0, 8);
      const pares = await Promise.all(futuros.map(async (t) => [t.turno_ref, await llamar<TurnoJson[]>(cliente, "turnos_para_intercambio", { p_turno_ref: t.turno_ref }).catch(() => null)] as const));
      const nuevo: Record<string, TurnoJson[]> = {};
      for (const [ref, c] of pares) if (c) nuevo[ref] = c;
      if (Object.keys(nuevo).length > 0) {
        setCandidatos((previo) => ({ ...previo, ...nuevo }));
        void sinred?.instantaneas.guardar(TIPOS.candidatos, { ...candidatosRef.current, ...nuevo }).catch(() => {});
      }
    } catch {
      // sin red: se queda la copia local
    }
  }, [cliente, ficha, sinred, turnos]);

  const sincronizarMutaciones = useCallback(async (forzar = false) => {
    if (!sinred) return;
    try {
      const r = await sinred.mutaciones.sincronizar({ forzar });
      await refrescarMutaciones(sinred);
      if (r.enviadas > 0) { await recargar(); if (intercambiosAbiertos.current) await cargarIntercambios(); }
    } catch {
      // se reintenta solo
    }
  }, [sinred, recargar, refrescarMutaciones, cargarIntercambios]);

  const encolarYEnviar = useCallback(async <T extends TipoMutacion>(tipo: T, args: ArgsPorTipo[T]): Promise<Mutacion> => {
    if (!sinred) throw new Error("El almacenamiento del teléfono todavía no está listo.");
    const m = await sinred.mutaciones.encolar(tipo, args);
    // Con red se envía ya y se devuelve el resultado; sin red queda guardada en el teléfono.
    if (navigator.onLine) {
      for (let i = 0; i < 2; i++) {
        await sincronizarMutaciones(true);
        const ahora = (await sinred.mutaciones.listar()).find((x) => x.id === m.id);
        if (ahora && ahora.estado !== "pendiente" && ahora.estado !== "enviando") return ahora;
      }
    }
    return (await sinred.mutaciones.listar()).find((x) => x.id === m.id) ?? m;
  }, [sinred, sincronizarMutaciones]);
  const solicitarAusencia = useCallback((args: ArgsSolicitarAusencia) => encolarYEnviar("solicitar_ausencia", args), [encolarYEnviar]);
  const ofrecerTurno = useCallback((args: ArgsOfrecerTurno) => encolarYEnviar("ofrecer_turno", args), [encolarYEnviar]);
  const aceptarOferta = useCallback((args: ArgsAceptarOferta) => encolarYEnviar("aceptar_oferta", args), [encolarYEnviar]);

  const descartarMutacion = useCallback(async (id: string) => {
    await sinred?.mutaciones.descartar(id);
  }, [sinred]);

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
    const arriba = () => { void sincronizar(true); void sincronizarMutaciones(true); void recargar(); };
    window.addEventListener("online", arriba);
    return () => window.removeEventListener("online", arriba);
  }, [sincronizar, sincronizarMutaciones, recargar]);
  useCargaDiferida(useCallback(() => sincronizarMutaciones(true), [sincronizarMutaciones]));
  useEffect(() => {
    if (!sinred) return;
    const reloj = window.setInterval(() => void sincronizarMutaciones(false), 10_000);
    return () => window.clearInterval(reloj);
  }, [sinred, sincronizarMutaciones]);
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

  const fichar = useCallback(async (tipo: TipoEvento, turnoRef: string | null, opciones: OpcionesFichaje = {}): Promise<ResultadoFichaje> => {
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
      // El motivo de una pausa viaja como detalle del servidor: el libro no admite texto libre.
      if (tipo === "pausa_inicio" && opciones.pausa) evidencia.pausa = { motivo: opciones.pausa.motivo };
      const nivel = gradoLocal(metodo, opciones.passkeyPrueba?.verificacionUsuario ?? false, metodo !== "passkey" && !!opciones.passkeyPrueba, geocerca === "dentro");
      const recibo = await cola.fichar({
        worker_ref: ficha.worker_ref,
        event_type: tipo,
        declared_metodo: metodo,
        declared_g_level: nivel,
        ...(opciones.sdm ? { sdm: opciones.sdm } : {}),
      }, tipo === "entrada" || tipo === "salida" ? turnoRef : null, evidencia, eventId);
      if (tipo === "entrada" || tipo === "salida") setTurnoActivo(tipo === "entrada" ? turnoRef : null);
      if (tipo === "pausa_inicio" && opciones.pausa) {
        const m = { event_id: recibo.event_id, motivo: opciones.pausa.motivo };
        setMotivoLocal(m);
        guardarLocal(`${claveP}-motivo`, m);
      }
      return { recibo, geocerca };
    } finally {
      fichando.current = false;
      void sincronizar(true);
    }
  }, [cola, ficha, sede, perfil.tenant.id, medirUbicacion, sincronizar, claveP]);

  // Dentro o fuera y en pausa o no: lo último que hizo en este teléfono (confirmado o no), y si no hay nada reciente, lo que dice el
  // servidor. Una pausa no es una salida: el estado de la jornada solo lo cambian entradas y salidas (src/pausas/estado.ts).
  const estadoServidor = pausasCopia && ahora - pausasCopia.en < 20 * 3_600_000 ? pausasCopia.estado : null;
  const estadoJ = useMemo(
    () => estadoJornada(recibos, ahora, estadoServidor, tramos.some((t) => t.estado === "abierta" && t.fin === null), motivoLocal),
    [recibos, ahora, estadoServidor, tramos, motivoLocal],
  );
  const dentro = estadoJ.dentro;
  const pausas = useMemo<PausasApp>(
    () => ({ activo: activoPausas, config: pausasCopia?.config ?? CONFIG_APP_POR_DEFECTO, estado: estadoJ, avisos: avisosPausas, recargarAvisos: recargarPausas }),
    [activoPausas, pausasCopia, estadoJ, avisosPausas, recargarPausas],
  );

  const valor = useMemo<ValorApp>(() => ({
    config, nuevoEventId, ficha, sede, turnos, errorTurnos, dentro, pausas, turnoActivo, conRed, ahora, contadores, recibos, colaLista: cola !== null, recargar, sincronizar, fichar, medirUbicacion,
    saldos, ausencias, actualizadoEn, desdeCopia, mutaciones, solicitarAusencia, ofrecerTurno, aceptarOferta, intercambios, intercambiosActualizadoEn, candidatos, cargarIntercambios, descartarMutacion,
  }), [config, nuevoEventId, ficha, sede, turnos, errorTurnos, dentro, pausas, turnoActivo, conRed, ahora, contadores, recibos, cola, recargar, sincronizar, fichar, medirUbicacion, saldos, ausencias, actualizadoEn, desdeCopia, mutaciones, solicitarAusencia, ofrecerTurno, aceptarOferta, intercambios, intercambiosActualizadoEn, candidatos, cargarIntercambios, descartarMutacion]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp(): ValorApp {
  const v = useContext(Contexto);
  if (!v) throw new Error("useApp fuera de ProveedorApp");
  return v;
}
