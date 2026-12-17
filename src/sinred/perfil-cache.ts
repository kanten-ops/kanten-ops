// Copia local del perfil de la persona (cliente, rol, sedes, fichas y módulos) para abrir la app sin
// red tras una sesión previa. Va cifrada como el resto de instantáneas. Solo se guarda para roles
// que no exigen segundo factor: un administrador no entra a la consola con una copia local.
import type { ClienteKanten } from "../lib/supabase.ts";
import type { Perfil } from "../lib/tipos.ts";
import { abrirSinRed, ultimoUsuario, recordarUsuario } from "./almacenes.ts";
import { TIPOS } from "./instantanea.ts";

export async function guardarPerfil(cliente: ClienteKanten, perfil: Perfil): Promise<void> {
  if (perfil.rol === "admin_tenant" || perfil.rol === "superadmin" || perfil.trabajadores.length === 0) return;
  const s = await abrirSinRed(perfil.usuario, cliente);
  await s.instantaneas.guardar(TIPOS.perfil, perfil);
  recordarUsuario(perfil.usuario);
}

export async function leerPerfilCacheado(cliente: ClienteKanten): Promise<{ perfil: Perfil; actualizadoEn: number } | null> {
  const u = ultimoUsuario();
  if (!u) return null;
  const s = await abrirSinRed(u, cliente);
  const i = await s.instantaneas.leer<Perfil>(TIPOS.perfil);
  return i && i.datos.usuario === u ? { perfil: i.datos, actualizadoEn: i.actualizadoEn } : null;
}

/** Al cerrar sesión: no queda ningún dato de la persona en el teléfono (lo pendiente de enviar se conserva). */
export async function olvidarPerfil(cliente: ClienteKanten): Promise<void> {
  const u = ultimoUsuario();
  if (!u) return;
  const s = await abrirSinRed(u, cliente);
  await s.instantaneas.borrarTodo();
  recordarUsuario(null);
}
