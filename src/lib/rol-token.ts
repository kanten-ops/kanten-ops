// Rol que dice el token de acceso (reclamo kanten_rol). Solo sirve para decidir a qué pantalla ir y qué
// función pedir: quien manda es el servidor, que lo vuelve a comprobar en cada llamada.
import type { Rol } from "./tipos.ts";

const ROLES: readonly string[] = ["operario", "supervisor", "dispatcher", "admin_tenant", "superadmin"];

export function rolDelToken(token: string | null | undefined): Rol | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 3 || !partes[1]) return null;
  try {
    const b64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = typeof atob === "function" ? atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "=")) : Buffer.from(b64, "base64").toString("utf8");
    const rol = (JSON.parse(json) as { kanten_rol?: unknown }).kanten_rol;
    return typeof rol === "string" && ROLES.includes(rol) ? (rol as Rol) : null;
  } catch {
    return null;
  }
}
