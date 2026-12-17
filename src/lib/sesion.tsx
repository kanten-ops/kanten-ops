"use client";

// Sesión de la persona: Supabase Auth con sesión persistente (localStorage), el perfil que devuelve
// api.mi_perfil (cliente, rol del claim confirmado en la base, sedes, fichas y módulos) y el nivel
// de garantía (aal). El rol sale siempre del servidor, nunca de lo que el navegador diga.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { aErrorApi, llamar } from "./api.ts";
import { useCargaDiferida } from "./efectos.ts";
import { exigeSegundoFactor } from "./rutas.ts";
import { rolDelToken } from "./rol-token.ts";
import { guardarPerfil, leerPerfilCacheado, olvidarPerfil } from "../sinred/perfil-cache.ts";
import { clienteSupabase, configuracionSupabase, type ClienteKanten } from "./supabase.ts";
import type { Perfil } from "./tipos.ts";

export type FaseSesion =
  | { fase: "cargando" }
  | { fase: "sin_configurar" }
  | { fase: "sin_sesion" }
  /** Hay sesión de contraseña y el rol exige segundo factor: falta verificarlo o darlo de alta. */
  | { fase: "segundo_factor"; perfil: Perfil; tieneFactor: boolean }
  | { fase: "lista"; perfil: Perfil }
  | { fase: "error"; mensaje: string };

interface ValorSesion {
  estado: FaseSesion;
  /** Verdadero si el perfil sale de la copia local porque no hay red: se refresca solo al volver. */
  perfilCacheado: boolean;
  cliente: ClienteKanten | null;
  cerrarSesion: () => Promise<void>;
  recargar: () => Promise<void>;
}

/** Borra del dispositivo el contenido propio de la empresa (base de conocimiento). La biblioteca de plataforma se conserva. */
async function olvidarContenidoPropio(): Promise<void> {
  try {
    const { crearContexto } = await import("@/componentes/conocimiento/servicio-cliente");
    await crearContexto(null, null).biblioteca.olvidarPropios();
  } catch (e) {
    console.error("olvidarContenidoPropio falló", e);
  }
}


/** Perfil del superadministrador. Sin segundo factor la base lo rechaza: entonces se devuelve uno mínimo para pedírselo. */
async function perfilDePlataforma(cliente: ClienteKanten, usuario: string): Promise<Perfil> {
  const base = { usuario, rol: "superadmin" as const, tenant: { id: "", nombre: "Plataforma" }, sedes: [], trabajadores: [], modulos: [] };
  try {
    const p = await llamar<{ usuario: string }>(cliente, "plataforma_perfil");
    return { ...base, usuario: p.usuario, mfa: true };
  } catch (e) {
    if (aErrorApi(e).codigo === "42501") return { ...base, mfa: false };
    throw e;
  }
}

const Contexto = createContext<ValorSesion>({ estado: { fase: "cargando" }, perfilCacheado: false, cliente: null, cerrarSesion: async () => {}, recargar: async () => {} });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const cliente = useMemo(() => (configuracionSupabase() ? clienteSupabase() : null), []);
  const [estado, setEstado] = useState<FaseSesion>(() => (configuracionSupabase() ? { fase: "cargando" } : { fase: "sin_configurar" }));
  const [perfilCacheado, setPerfilCacheado] = useState(false);
  const cargando = useRef(false);

  const cargar = useCallback(async () => {
    if (!cliente || cargando.current) return;
    cargando.current = true;
    // Sin red (o con el servidor sin responder), una persona con sesión previa sigue entrando con la
    // copia local de su perfil: ver la planificación y fichar no dependen de la red.
    const desdeCopia = async (): Promise<boolean> => {
      try {
        const c = await leerPerfilCacheado(cliente);
        if (!c) return false;
        setPerfilCacheado(true);
        setEstado({ fase: "lista", perfil: c.perfil });
        return true;
      } catch {
        return false;
      }
    };
    const sinRed = () => typeof navigator !== "undefined" && !navigator.onLine;
    try {
      // Con el token caducado, getSession intenta renovarlo con reintentos de varios minutos: sin red
      // no se espera a eso. Se entra directo con la copia local y la renovación sigue sola al volver.
      if (sinRed() && (await desdeCopia())) return;
      const sesionOTiempo = await Promise.race([
        cliente.auth.getSession(),
        new Promise<null>((r) => setTimeout(() => r(null), 8000)),
      ]);
      if (sesionOTiempo === null && (await desdeCopia())) return;
      const { data, error: errorSesion } = sesionOTiempo ?? { data: { session: null }, error: null };
      if (!data.session) {
        const retryable = errorSesion && (errorSesion.name === "AuthRetryableFetchError" || /fetch|network/i.test(errorSesion.message));
        if ((sinRed() || retryable) && (await desdeCopia())) return;
        setPerfilCacheado(false);
        setEstado({ fase: "sin_sesion" });
        return;
      }
      let perfil: Perfil;
      try {
        perfil = await llamar<Perfil>(cliente, "mi_perfil");
      } catch (e) {
        const err = aErrorApi(e);
        if ((err.sinRed || sinRed()) && (await desdeCopia())) return;
        // El superadministrador de plataforma no pertenece a ninguna empresa: su perfil sale de otra función.
        if (err.codigo === "42501" && rolDelToken(data.session.access_token) === "superadmin") perfil = await perfilDePlataforma(cliente, data.session.user.id);
        else throw e;
      }
      setPerfilCacheado(false);
      void guardarPerfil(cliente, perfil).catch(() => {});
      if (exigeSegundoFactor(perfil.rol)) {
        const { data: aal } = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.currentLevel !== "aal2") {
          setEstado({ fase: "segundo_factor", perfil, tieneFactor: aal?.nextLevel === "aal2" });
          return;
        }
      }
      setEstado({ fase: "lista", perfil });
    } catch (e) {
      const err = aErrorApi(e);
      // Sin red al arrancar no se puede pedir el perfil: se avisa, la cola de eventos sigue funcionando.
      setEstado({ fase: "error", mensaje: err.message });
    } finally {
      cargando.current = false;
    }
  }, [cliente]);

  useCargaDiferida(cargar);
  // Al volver la red, el perfil de la copia local se sustituye por el del servidor.
  useEffect(() => {
    if (!perfilCacheado) return;
    const arriba = () => setTimeout(() => void cargar(), 0);
    window.addEventListener("online", arriba);
    return () => window.removeEventListener("online", arriba);
  }, [perfilCacheado, cargar]);
  useEffect(() => {
    if (!cliente) return;
    const { data } = cliente.auth.onAuthStateChange((evento) => {
      // No se llama a Supabase dentro de la función de aviso (bloquearía su propio candado).
      if (evento === "SIGNED_OUT") setTimeout(() => { void olvidarContenidoPropio().finally(() => setEstado({ fase: "sin_sesion" })); }, 0);
      else if (evento === "SIGNED_IN" || evento === "MFA_CHALLENGE_VERIFIED") setTimeout(() => void cargar(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [cliente, cargar]);

  const cerrarSesion = useCallback(async () => {
    if (cliente) {
      await olvidarPerfil(cliente).catch(() => {});
      await cliente.auth.signOut();
    }
    await olvidarContenidoPropio();
    setPerfilCacheado(false);
    setEstado({ fase: "sin_sesion" });
  }, [cliente]);

  const valor = useMemo(() => ({ estado, perfilCacheado, cliente, cerrarSesion, recargar: cargar }), [estado, perfilCacheado, cliente, cerrarSesion, cargar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSesion = () => useContext(Contexto);

/** Perfil y cliente de una pantalla que solo se pinta con sesión lista. */
export function useSesionLista() {
  const { estado, cliente, cerrarSesion } = useSesion();
  if (estado.fase !== "lista" || !cliente) throw new Error("useSesionLista fuera de una sesión lista");
  return { perfil: estado.perfil, cliente, cerrarSesion };
}
