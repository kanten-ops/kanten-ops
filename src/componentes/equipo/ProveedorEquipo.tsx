"use client";

// Estado de equipo en la app del trabajador: cola sin red (la bandeja cifrada de siempre, con su propia base), insignias, lista de
// canales y suscripciones de Supabase Realtime (difusión privada desde la base: un tema por persona y uno por canal de chat; la
// presencia y el «está escribiendo» van por el tema del canal). La difusión solo avisa («hay algo nuevo»): el contenido se lee por la
// API, donde manda la RLS. Sin red todo se sigue haciendo y se envía al volver, una sola vez (cada envío lleva su identificador).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Bandeja, type OperacionApartada } from "@/activos/bandeja";
import { crearAlmacenIndexedDb } from "@/plataforma/almacen-indexeddb";
import { crearBloqueoNavegador } from "@/plataforma/bloqueo";
import { crearClaveWebCrypto } from "@/plataforma/clave-webcrypto";
import { aErrorApi, llamar } from "@/lib/api";
import { useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { equipoApi, type OpEquipo } from "@/equipo/api";
import { RESUMEN_VACIO, type Canal, type ResumenEquipo } from "@/equipo/tipos";

export interface EventoCanal { tipo: "msg" | "escribiendo"; canal: string; n?: number; id?: string; user?: string; nombre?: string }

interface Valor {
  activo: boolean;
  conRed: boolean;
  resumen: ResumenEquipo;
  canales: Canal[];
  /** Operaciones guardadas en el teléfono, todavía sin enviar. */
  ops: OpEquipo[];
  apartadas: OperacionApartada[];
  enviando: boolean;
  /** Sube cada vez que el servidor confirma algo o avisa de un cambio: las pantallas recargan. */
  version: number;
  encolar: (op: OpEquipo, etiqueta: string) => Promise<void>;
  sincronizar: () => Promise<void>;
  reintentar: (id: string) => Promise<void>;
  descartar: (id: string) => Promise<void>;
  recargar: () => Promise<void>;
  guardarCache: (clave: string, valor: unknown) => Promise<void>;
  leerCache: <T>(clave: string) => Promise<{ guardado: number; valor: T } | null>;
  escuchar: (canal: string, f: (e: EventoCanal) => void) => () => void;
  avisarEscribiendo: (canal: string, nombre: string) => void;
  presentes: (canal: string) => string[];
}
const Contexto = createContext<Valor | null>(null);

export function ProveedorEquipo({ children }: { children: ReactNode }) {
  const { perfil, cliente } = useSesionLista();
  const activo = perfil.modulos.includes("equipo");
  const conRed = useConRed();
  const [bandeja, setBandeja] = useState<Bandeja | null>(null);
  const [resumen, setResumen] = useState<ResumenEquipo>(RESUMEN_VACIO);
  const [canales, setCanales] = useState<Canal[]>([]);
  const [ops, setOps] = useState<OpEquipo[]>([]);
  const [apartadas, setApartadas] = useState<OperacionApartada[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [version, setVersion] = useState(0);
  const [presencia, setPresencia] = useState<Record<string, string[]>>({});
  const oyentes = useRef(new Map<string, Set<(e: EventoCanal) => void>>());
  const canalesRt = useRef(new Map<string, RealtimeChannel>());
  const sincronizando = useRef(false);
  const repetir = useRef(false);
  const usuario = perfil.usuario;

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    const b = Bandeja.abrir({ almacen: crearAlmacenIndexedDb({ nombre: `kanten-equipo-${usuario}` }), clave: crearClaveWebCrypto(), bloqueo: crearBloqueoNavegador(), nombre: `equipo-${usuario}` });
    const refrescar = async () => {
      const p = await b.pendientes();
      if (!vivo) return;
      setOps(p.map((x) => ({ fn: x.fn, args: x.args }) as OpEquipo));
      setApartadas(await b.apartadas());
    };
    const quitar = b.suscribir(() => void refrescar());
    void refrescar().then(() => vivo && setBandeja(b));
    return () => { vivo = false; quitar(); };
  }, [activo, usuario]);

  const recargar = useCallback(async () => {
    if (!activo) return;
    try {
      const [r, c] = await Promise.all([equipoApi.resumen(cliente), equipoApi.misCanales(cliente).catch(() => null)]);
      setResumen(r);
      if (c) setCanales(c);
      if (bandeja) { await bandeja.guardarCache("resumen", r).catch(() => {}); if (c) await bandeja.guardarCache("canales", c).catch(() => {}); }
    } catch {
      // sin red: se queda lo último que se supo
    }
  }, [activo, cliente, bandeja]);

  // Al abrir, lo último guardado en el teléfono; después, lo del servidor.
  useEffect(() => {
    if (!bandeja) return;
    let vivo = true;
    void (async () => {
      const r = await bandeja.leerCache<ResumenEquipo>("resumen");
      const c = await bandeja.leerCache<Canal[]>("canales");
      if (vivo && r) setResumen((x) => (x === RESUMEN_VACIO ? r.valor : x));
      if (vivo && c) setCanales((x) => (x.length === 0 ? c.valor : x));
      if (vivo) void recargar();
    })();
    return () => { vivo = false; };
  }, [bandeja, recargar]);

  const sincronizar = useCallback(async () => {
    if (!bandeja) return;
    if (sincronizando.current) { repetir.current = true; return; }
    sincronizando.current = true;
    setEnviando(true);
    try {
      do {
        repetir.current = false;
        const r = await bandeja.sincronizar(async (fn, args) => llamar(cliente, fn, args), (e) => {
          const x = aErrorApi(e);
          if (x.sinRed) return { sinRed: true, mensaje: x.message };
          if (x.codigo === "PGRST301" || x.codigo === "PGRST303") return { sesion: true, mensaje: x.message };
          return { mensaje: x.message };
        });
        if (r.enviadas + r.apartadas > 0) { setVersion((v) => v + 1); await recargar(); }
        if (r.detenidoPor) break;
      } while (repetir.current);
    } finally {
      sincronizando.current = false;
      setEnviando(false);
    }
  }, [bandeja, cliente, recargar]);

  const encolar = useCallback(async (op: OpEquipo, etiqueta: string) => {
    if (!bandeja) throw new Error("El almacenamiento del teléfono todavía no está listo.");
    await bandeja.encolar({ ambito: "equipo", fn: op.fn, args: op.args as Record<string, unknown>, etiqueta });
    void sincronizar();
  }, [bandeja, sincronizar]);

  // Al recuperar la red se vacía la bandeja y se refresca desde el servidor: sincronizar con un sistema externo.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (conRed && bandeja) { void sincronizar(); void recargar(); } }, [conRed, bandeja, sincronizar, recargar]);
  useEffect(() => {
    if (!bandeja || !activo) return;
    const t = window.setInterval(() => { void sincronizar(); }, 15_000);
    const r = window.setInterval(() => { if (navigator.onLine) void recargar(); }, 60_000);
    return () => { window.clearInterval(t); window.clearInterval(r); };
  }, [bandeja, activo, sincronizar, recargar]);

  // Realtime: el tema de la persona (tareas, avisos) y el de cada canal de chat en el que está.
  useEffect(() => {
    if (!activo || !conRed) return;
    let vivo = true;
    let tema: RealtimeChannel | null = null;
    void (async () => {
      try { await cliente.realtime.setAuth(); } catch { /* sin sesión todavía */ }
      if (!vivo) return;
      tema = cliente.channel(`equipo:usuario:${usuario}`, { config: { private: true } })
        .on("broadcast", { event: "aviso" }, () => { setVersion((v) => v + 1); void recargar(); })
        .subscribe();
    })();
    return () => { vivo = false; if (tema) void cliente.removeChannel(tema); };
  }, [activo, conRed, cliente, usuario, recargar]);

  const idsCanales = useMemo(() => canales.map((c) => c.id).sort().join(","), [canales]);
  useEffect(() => {
    if (!activo || !conRed || !idsCanales) return;
    let vivo = true;
    const mapa = canalesRt.current;
    void (async () => {
      try { await cliente.realtime.setAuth(); } catch { /* sin sesión todavía */ }
      if (!vivo) return;
      for (const id of idsCanales.split(",")) {
        if (mapa.has(id)) continue;
        const ch = cliente.channel(`equipo:canal:${id}`, { config: { private: true, presence: { key: usuario } } });
        ch.on("broadcast", { event: "msg" }, ({ payload }) => {
          for (const f of oyentes.current.get(id) ?? []) f({ tipo: "msg", canal: id, n: payload?.n, id: payload?.id });
          setVersion((v) => v + 1);
          void recargar();
        });
        ch.on("broadcast", { event: "escribiendo" }, ({ payload }) => {
          if (payload?.u === usuario) return;
          for (const f of oyentes.current.get(id) ?? []) f({ tipo: "escribiendo", canal: id, user: payload?.u, nombre: payload?.nombre });
        });
        ch.on("presence", { event: "sync" }, () => setPresencia((p) => ({ ...p, [id]: Object.keys(ch.presenceState()) })));
        ch.subscribe((estado) => { if (estado === "SUBSCRIBED") void ch.track({ u: usuario }); });
        mapa.set(id, ch);
      }
      for (const [id, ch] of [...mapa]) if (!idsCanales.split(",").includes(id)) { void cliente.removeChannel(ch); mapa.delete(id); }
    })();
    return () => { vivo = false; };
  }, [activo, conRed, idsCanales, cliente, usuario, recargar]);
  useEffect(() => () => { for (const ch of canalesRt.current.values()) void cliente.removeChannel(ch); canalesRt.current.clear(); }, [cliente]);

  const valor = useMemo<Valor>(() => ({
    activo, conRed, resumen, canales, ops, apartadas, enviando, version, encolar, sincronizar, recargar,
    reintentar: async (id) => { await bandeja?.reintentar(id); void sincronizar(); },
    descartar: async (id) => { await bandeja?.descartar(id); },
    guardarCache: async (k, v) => { try { await bandeja?.guardarCache(k, v); } catch { /* sin almacén */ } },
    leerCache: async <T,>(k: string) => (bandeja ? bandeja.leerCache<T>(k) : null),
    escuchar: (canal, f) => {
      const s = oyentes.current.get(canal) ?? new Set();
      s.add(f); oyentes.current.set(canal, s);
      return () => { s.delete(f); };
    },
    avisarEscribiendo: (canal, nombre) => { void canalesRt.current.get(canal)?.send({ type: "broadcast", event: "escribiendo", payload: { u: usuario, nombre } }); },
    presentes: (canal) => presencia[canal] ?? [],
  }), [activo, conRed, resumen, canales, ops, apartadas, enviando, version, encolar, sincronizar, recargar, bandeja, usuario, presencia]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEquipo(): Valor {
  const v = useContext(Contexto);
  if (!v) throw new Error("useEquipo fuera de ProveedorEquipo");
  return v;
}
export const useEquipoOpcional = (): Valor | null => useContext(Contexto);

/** Identificador nuevo para cada envío: es la clave de idempotencia del servidor. */
export const nuevoId = (): string => crypto.randomUUID();
