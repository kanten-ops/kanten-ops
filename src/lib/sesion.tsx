"use client";

// Sesión de la persona: Supabase Auth con sesión persistente (localStorage), el perfil que devuelve
// api.mi_perfil (cliente, rol del claim confirmado en la base, sedes, fichas y módulos) y el nivel
// de garantía (aal). El rol sale siempre del servidor, nunca de lo que el navegador diga.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { aErrorApi, llamar, registrarNivelInsuficiente, registrarReautenticador } from "./api.ts";
import { miAcceso } from "../acceso/api-acceso.ts";
import { comprobarAcceso, type PasoAcceso } from "../acceso/flujo.ts";
import type { MiAcceso } from "../acceso/tipos.ts";
import AvisoDispositivoNuevo from "../componentes/acceso/AvisoDispositivoNuevo.tsx";
import DialogoReautenticar from "../componentes/acceso/DialogoReautenticar.tsx";
import { useCargaDiferida } from "./efectos.ts";
import { exigeSegundoFactor } from "./rutas.ts";
import { rolDelToken } from "./rol-token.ts";
import { debeProbarPerfilDeGrupo, pedirPerfilDeGrupo } from "../grupo/perfil.ts";
import { guardarPerfil, leerPerfilCacheado, olvidarPerfil } from "../sinred/perfil-cache.ts";
import { clienteSupabase, configuracionSupabase, type ClienteOps } from "./supabase.ts";
import type { Perfil } from "./tipos.ts";

export type FaseSesion =
  | { fase: "cargando" }
  | { fase: "sin_configurar" }
  | { fase: "sin_sesion" }
  /**
   * Falta un paso de acceso: el segundo factor del rol, el segundo factor que pide la política de la empresa, o el
   * dispositivo (nuevo, a la espera de aprobación, o revocado). `paso` dice cuál. Sin tenant ni rol en el token, `perfil` es null.
   */
  | { fase: "segundo_factor"; perfil: Perfil | null; tieneFactor: boolean; paso: PasoAcceso; acceso: MiAcceso | null; solicitud?: { id: string; caduca_en: string; codigo: string | null }; mensaje?: string }
  | { fase: "lista"; perfil: Perfil }
  | { fase: "error"; mensaje: string };

interface ValorSesion {
  estado: FaseSesion;
  /** Verdadero si el perfil sale de la copia local porque no hay red: se refresca solo al volver. */
  perfilCacheado: boolean;
  /** Estado de acceso (nivel, factores, dispositivo, solicitud pendiente); null si la empresa no usa la vinculación. */
  acceso: MiAcceso | null;
  refrescarAcceso: () => Promise<void>;
  cliente: ClienteOps | null;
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
async function perfilDePlataforma(cliente: ClienteOps, usuario: string): Promise<Perfil> {
  const base = { usuario, rol: "superadmin" as const, tenant: { id: "", nombre: "Plataforma" }, sedes: [], trabajadores: [], modulos: [] };
  try {
    const p = await llamar<{ usuario: string }>(cliente, "plataforma_perfil");
    return { ...base, usuario: p.usuario, mfa: true };
  } catch (e) {
    if (aErrorApi(e).codigo === "42501") return { ...base, mfa: false };
    throw e;
  }
}

const Contexto = createContext<ValorSesion>({ estado: { fase: "cargando" }, perfilCacheado: false, acceso: null, refrescarAcceso: async () => {}, cliente: null, cerrarSesion: async () => {}, recargar: async () => {} });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const cliente = useMemo(() => (configuracionSupabase() ? clienteSupabase() : null), []);
  const [estado, setEstado] = useState<FaseSesion>(() => (configuracionSupabase() ? { fase: "cargando" } : { fase: "sin_configurar" }));
  const [perfilCacheado, setPerfilCacheado] = useState(false);
  const [acceso, setAcceso] = useState<MiAcceso | null>(null);
  const [reauth, setReauth] = useState<{ operacion: string; resolver: (ok: boolean) => void } | null>(null);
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
      // Acceso escalonado: dispositivo vinculado y segundo factor que la empresa exige a este perfil. Sin red no bloquea.
      if (!sinRed()) {
        try {
          const r = await comprobarAcceso(cliente, data.session.user.id);
          setAcceso(r.acceso && r.acceso.estado !== "sin_rol" && r.acceso.factores && r.acceso.modo !== "apagada" ? r.acceso : null);
          if (r.tipo === "incompleto") {
            setPerfilCacheado(false);
            setEstado({ fase: "segundo_factor", perfil: null, tieneFactor: !!r.acceso?.llave_registrada, paso: r.paso, acceso: r.acceso, solicitud: r.solicitud, mensaje: r.mensaje });
            return;
          }
        } catch (e) {
          // Un servidor sin las funciones de acceso (versión anterior) no bloquea el arranque.
          console.error("comprobarAcceso falló", aErrorApi(e).message);
        }
      }
      let perfil: Perfil;
      try {
        perfil = await llamar<Perfil>(cliente, "mi_perfil");
      } catch (e) {
        const err = aErrorApi(e);
        if ((err.sinRed || sinRed()) && (await desdeCopia())) return;
        // El superadministrador de plataforma y la cuenta que solo administra un grupo no pertenecen a ninguna empresa: su perfil sale de otra función.
        const rolToken = rolDelToken(data.session.access_token);
        if (err.codigo === "42501" && rolToken === "superadmin") perfil = await perfilDePlataforma(cliente, data.session.user.id);
        else if (debeProbarPerfilDeGrupo(err.codigo, rolToken)) {
          // Una cuenta que solo administra un grupo no tiene rol en ninguna empresa: mi_perfil la rechaza y su perfil sale de grupo_perfil.
          // Si tampoco administra un grupo, se conserva el error original de mi_perfil.
          const deGrupo = await pedirPerfilDeGrupo(cliente);
          if (!deGrupo) throw e;
          perfil = deGrupo;
        } else throw e;
      }
      setPerfilCacheado(false);
      void guardarPerfil(cliente, perfil).catch(() => {});
      // La llave del teléfono comprobada cuenta como segundo factor igual que el código (perfil.mfa lo dice la base).
      if (exigeSegundoFactor(perfil.rol) && !perfil.mfa) {
        const { data: aal } = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
        let a = null as MiAcceso | null;
        try { a = await miAcceso(cliente); } catch { /* sin funciones de acceso */ }
        setEstado({ fase: "segundo_factor", perfil, tieneFactor: aal?.nextLevel === "aal2", paso: "factor", acceso: a });
        return;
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

  const refrescarAcceso = useCallback(async () => {
    if (!cliente) return;
    try { const a = await miAcceso(cliente); setAcceso(a.modo === "apagada" || a.estado === "sin_rol" ? null : a); } catch { /* sin red */ }
  }, [cliente]);
  // Mientras hay sesión lista y la empresa usa la vinculación, se mira cada 20 s si otro móvil pide aprobación.
  useEffect(() => {
    if (estado.fase !== "lista" || !acceso) return;
    const id = window.setInterval(() => { if (document.visibilityState === "visible" && navigator.onLine) void refrescarAcceso(); }, 20000);
    return () => window.clearInterval(id);
  }, [estado.fase, acceso, refrescarAcceso]);
  // Operaciones sensibles (KA001) y pérdida de nivel (KA002): las llamadas de toda la aplicación pasan por aquí.
  useEffect(() => {
    registrarReautenticador((operacion) => new Promise<boolean>((resolver) => setReauth({ operacion, resolver })));
    registrarNivelInsuficiente(() => setTimeout(() => void cargar(), 0));
    return () => { registrarReautenticador(null); registrarNivelInsuficiente(null); };
  }, [cargar]);

  const valor = useMemo(() => ({ estado, perfilCacheado, acceso, refrescarAcceso, cliente, cerrarSesion, recargar: cargar }), [estado, perfilCacheado, acceso, refrescarAcceso, cliente, cerrarSesion, cargar]);
  return (
    <Contexto.Provider value={valor}>
      {children}
      {estado.fase === "lista" && acceso?.factores?.dispositivo && acceso.solicitud ? <AvisoDispositivoNuevo /> : null}
      {reauth && cliente ? <DialogoReautenticar cliente={cliente} operacion={reauth.operacion} llaveRegistrada={!!acceso?.llave_registrada} onFin={(ok) => { reauth.resolver(ok); setReauth(null); }} /> : null}
    </Contexto.Provider>
  );
}

export const useSesion = () => useContext(Contexto);

/** Perfil y cliente de una pantalla que solo se pinta con sesión lista. */
export function useSesionLista() {
  const { estado, cliente, cerrarSesion } = useSesion();
  if (estado.fase !== "lista" || !cliente) throw new Error("useSesionLista fuera de una sesión lista");
  return { perfil: estado.perfil, cliente, cerrarSesion };
}
