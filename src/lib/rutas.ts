import type { Rol } from "./tipos.ts";

/** Pantalla de inicio de cada rol: el operario usa la app móvil; el resto, la consola. */
export function destinoPorRol(rol: Rol | null | undefined): string {
  switch (rol) {
    case "operario":
      return "/app";
    case "supervisor":
    case "dispatcher":
    case "admin_tenant":
      return "/consola/planificacion";
    default:
      return "/acceso";
  }
}

/** La consola es de quien gestiona; la app, de quien ficha. Un supervisor con ficha de trabajador usa las dos. */
export function puedeEntrar(zona: "consola" | "app", rol: Rol | null | undefined, tieneFicha: boolean): boolean {
  if (!rol || rol === "superadmin") return false;
  if (zona === "consola") return rol !== "operario";
  return rol === "operario" || tieneFicha;
}

/** El administrador del cliente debe tener segundo factor para administrar (RLS y funciones lo exigen). */
export const exigeSegundoFactor = (rol: Rol | null | undefined): boolean => rol === "admin_tenant";
