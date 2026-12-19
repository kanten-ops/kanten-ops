import type { Rol } from "./tipos.ts";

/** Pantalla de inicio de cada rol: el operario usa la app móvil; el resto, la consola. */
export function destinoPorRol(rol: Rol | null | undefined): string {
  switch (rol) {
    case "operario":
      return "/app";
    case "dispatcher":
      return "/consola/coordinacion";
    case "supervisor":
    case "admin_tenant":
      return "/consola/planificacion";
    case "superadmin":
      return "/plataforma/empresas";
    case "admin_grupo":
      return "/grupo";
    default:
      return "/acceso";
  }
}

/** La consola es de quien gestiona; la app, de quien ficha. Un supervisor con ficha de trabajador usa las dos. */
export function puedeEntrar(zona: "consola" | "app" | "plataforma" | "grupo", rol: Rol | null | undefined, tieneFicha: boolean): boolean {
  if (zona === "plataforma") return rol === "superadmin";
  if (!rol || rol === "superadmin") return false;
  // La cuenta que solo administra un grupo no tiene empresa: ve su zona y nada más.
  if (rol === "admin_grupo") return zona === "grupo";
  // El grupo es de una cuenta de empresa; que administre uno lo decide la base (api.grupo_*), no esta lista.
  if (zona === "grupo") return true;
  if (zona === "consola") return rol !== "operario";
  return rol === "operario" || tieneFicha;
}

/** El administrador del cliente y el de la plataforma deben tener segundo factor para administrar (RLS y funciones lo exigen). */
export const exigeSegundoFactor = (rol: Rol | null | undefined): boolean => rol === "admin_tenant" || rol === "superadmin" || rol === "admin_grupo";
