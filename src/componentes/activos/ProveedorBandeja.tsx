"use client";

// Bandeja sin red del trabajador: operaciones de almacén y de visitas guardadas cifradas en el teléfono y
// enviadas en orden cuando hay red. También guarda una copia cifrada de lo leído (inventario de la sede y
// ruta del día) para consultarlo sin conexión. Comparte almacén, clave y bloqueo con la cola de fichajes.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bandeja, type Clasificador, type OperacionApartada } from "@/activos/bandeja";
import { crearAlmacenIndexedDb } from "@/plataforma/almacen-indexeddb";
import { crearBloqueoNavegador } from "@/plataforma/bloqueo";
import { crearClaveWebCrypto } from "@/plataforma/clave-webcrypto";
import { aErrorApi, llamar } from "@/lib/api";
import { llamarFuncion } from "@/rondas/api";
import { useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { prepararArgumentosDe } from "@/activos/almacen";
import { contextoAlmacen } from "./useAlmacen";

interface Valor {
  conRed: boolean;
  lista: boolean;
  pendientes: number;
  apartadas: OperacionApartada[];
  enviando: boolean;
  ultimoError: string | null;
  /** Guarda la operación en el teléfono y la envía enseguida si hay red. Nunca falla por falta de red. */
  encolar: (o: { ambito: string; fn: string; args: Record<string, unknown>; etiqueta: string }) => Promise<void>;
  sincronizar: () => Promise<void>;
  reintentar: (id: string) => Promise<void>;
  descartar: (id: string) => Promise<void>;
  guardarCache: (clave: string, valor: unknown) => Promise<void>;
  leerCache: <T>(clave: string) => Promise<{ guardado: number; valor: T } | null>;
  /** Cambia cada vez que termina un envío, para que las pantallas recarguen. */
  version: number;
}
const Contexto = createContext<Valor | null>(null);

const clasificar: Clasificador = (e) => {
  const x = aErrorApi(e);
  if (x.sinRed) return { sinRed: true, mensaje: x.message };
  if (x.codigo === "PGRST301" || x.codigo === "PGRST303" || /jwt|sesión/i.test(x.message) && x.codigo?.startsWith("PGRST")) return { sesion: true, mensaje: x.message };
  return { mensaje: x.message };
};

export function ProveedorBandeja({ children }: { children: ReactNode }) {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const [bandeja, setBandeja] = useState<Bandeja | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [apartadas, setApartadas] = useState<OperacionApartada[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [ultimoError, setUltimoError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const sincronizando = useRef(false);

  useEffect(() => {
    let vivo = true;
    const b = Bandeja.abrir({
      almacen: crearAlmacenIndexedDb({ nombre: `kanten-bandeja-${perfil.usuario}` }),
      clave: crearClaveWebCrypto(),
      bloqueo: crearBloqueoNavegador(),
      nombre: perfil.usuario,
    });
    const refrescar = async () => {
      const c = await b.contar();
      if (!vivo) return;
      setPendientes(c.pendientes);
      setApartadas(c.apartadas > 0 ? await b.apartadas() : []);
    };
    const quitar = b.suscribir(() => void refrescar());
    void refrescar().then(() => vivo && setBandeja(b));
    return () => { vivo = false; quitar(); };
  }, [perfil.usuario]);

  const repetir = useRef(false);
  const sincronizar = useCallback(async () => {
    if (!bandeja) return;
    // Si ya hay un envío en marcha, se anota que hay que volver a pasar al terminar: no se descarta el aviso (antes lo que se
    // encolaba durante un envío esperaba hasta 15 s).
    if (sincronizando.current) { repetir.current = true; return; }
    sincronizando.current = true;
    setEnviando(true);
    try {
      do {
        repetir.current = false;
        const almacen = contextoAlmacen(cliente, perfil.tenant.id);
        // «edge:nombre» es una función de borde (la lectura de placas NFC de las rondas); el resto, una función del esquema api.
        const r = await bandeja.sincronizar(async (fn, args) => (fn.startsWith("edge:") ? llamarFuncion(cliente, fn.slice(5), args) : llamar(cliente, fn, await prepararArgumentosDe(almacen, fn, args))), clasificar);
        setUltimoError(r.detenidoPor);
        if (r.enviadas + r.apartadas > 0) setVersion((v) => v + 1);
        if (r.detenidoPor) break;
      } while (repetir.current);
    } finally {
      sincronizando.current = false;
      setEnviando(false);
    }
  }, [bandeja, cliente, perfil.tenant.id]);

  const encolar = useCallback<Valor["encolar"]>(async (o) => {
    if (!bandeja) throw new Error("La bandeja de envío todavía no está lista.");
    await bandeja.encolar(o);
    void sincronizar();
  }, [bandeja, sincronizar]);

  // Al volver la red, al abrir y cada 15 s si queda algo pendiente.
  useEffect(() => { if (conRed) void sincronizar(); }, [conRed, bandeja, sincronizar]);
  useEffect(() => {
    if (!bandeja) return;
    const t = window.setInterval(() => void sincronizar(), 15_000);
    return () => window.clearInterval(t);
  }, [bandeja, sincronizar]);

  const valor = useMemo<Valor>(() => ({
    conRed, lista: bandeja !== null, pendientes, apartadas, enviando, ultimoError, encolar, sincronizar, version,
    reintentar: async (id) => { await bandeja?.reintentar(id); void sincronizar(); },
    descartar: async (id) => { await bandeja?.descartar(id); },
    guardarCache: async (k, v) => { try { await bandeja?.guardarCache(k, v); } catch { /* sin almacén: se trabaja sin copia */ } },
    leerCache: async <T,>(k: string) => (bandeja ? bandeja.leerCache<T>(k) : null),
  }), [conRed, bandeja, pendientes, apartadas, enviando, ultimoError, encolar, sincronizar, version]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useBandeja(): Valor {
  const v = useContext(Contexto);
  if (!v) throw new Error("useBandeja fuera de ProveedorBandeja");
  return v;
}

/** Igual que useBandeja, pero devuelve null fuera de la app del trabajador (la consola llama directamente). */
export function useBandejaOpcional(): Valor | null {
  return useContext(Contexto);
}
