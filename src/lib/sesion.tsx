"use client";

// Sesión de la persona: Supabase Auth con sesión persistente (localStorage), el perfil que devuelve
// api.mi_perfil (cliente, rol del claim confirmado en la base, sedes, fichas y módulos) y el nivel
// de garantía (aal). El rol sale siempre del servidor, nunca de lo que el navegador diga.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { aErrorApi, llamar } from "./api.ts";
import { useCargaDiferida } from "./efectos.ts";
import { exigeSegundoFactor } from "./rutas.ts";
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

const Contexto = createContext<ValorSesion>({ estado: { fase: "cargando" }, cliente: null, cerrarSesion: async () => {}, recargar: async () => {} });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const cliente = useMemo(() => (configuracionSupabase() ? clienteSupabase() : null), []);
  const [estado, setEstado] = useState<FaseSesion>(() => (configuracionSupabase() ? { fase: "cargando" } : { fase: "sin_configurar" }));
  const cargando = useRef(false);

  const cargar = useCallback(async () => {
    if (!cliente || cargando.current) return;
    cargando.current = true;
    try {
      const { data } = await cliente.auth.getSession();
      if (!data.session) {
        setEstado({ fase: "sin_sesion" });
        return;
      }
      const perfil = await llamar<Perfil>(cliente, "mi_perfil");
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
    if (cliente) await cliente.auth.signOut();
    await olvidarContenidoPropio();
    setEstado({ fase: "sin_sesion" });
  }, [cliente]);

  const valor = useMemo(() => ({ estado, cliente, cerrarSesion, recargar: cargar }), [estado, cliente, cerrarSesion, cargar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSesion = () => useContext(Contexto);

/** Perfil y cliente de una pantalla que solo se pinta con sesión lista. */
export function useSesionLista() {
  const { estado, cliente, cerrarSesion } = useSesion();
  if (estado.fase !== "lista" || !cliente) throw new Error("useSesionLista fuera de una sesión lista");
  return { perfil: estado.perfil, cliente, cerrarSesion };
}
