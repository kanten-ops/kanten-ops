"use client";

// Construye el servicio de conocimiento del navegador: almacén IndexedDB propio (nombre aparte de la
// cola de eventos), biblioteca incluida en la app y, si hay sesión, el cliente de Supabase.
// Nota de integración: cuando el cierre de sesión de lib/sesion llame a BibliotecaLocal.olvidarPropios,
// bastará con exponer `biblioteca` desde aquí; hoy lo llama la pantalla de cuenta de quien integre.
import { useMemo } from "react";
import { crearAlmacenIndexedDb } from "../../plataforma/almacen-indexeddb.ts";
import { BibliotecaLocal, descargarBibliotecaIncluida } from "../../conocimiento/almacen-local.ts";
import { apiConocimiento } from "../../conocimiento/api-supabase.ts";
import { ServicioConocimiento, type ApiConocimiento } from "../../conocimiento/servicio.ts";
import type { ClienteKanten } from "../../lib/supabase.ts";
import type { ProveedorAlmacen } from "../../plataforma/tipos.ts";

let almacenUnico: ProveedorAlmacen | null = null;
function almacen(): ProveedorAlmacen {
  almacenUnico ??= crearAlmacenIndexedDb({ nombre: "kanten-conocimiento" });
  return almacenUnico;
}

export interface ContextoConocimiento {
  servicio: ServicioConocimiento;
  biblioteca: BibliotecaLocal;
}

export function crearContexto(cliente: ClienteKanten | null, tenantId: string | null, api?: ApiConocimiento | null): ContextoConocimiento {
  const biblioteca = new BibliotecaLocal(almacen(), () => descargarBibliotecaIncluida());
  const servicio = new ServicioConocimiento(biblioteca, api !== undefined ? api : cliente ? apiConocimiento(cliente) : null, tenantId);
  return { servicio, biblioteca };
}

export function useContextoConocimiento(cliente: ClienteKanten | null, tenantId: string | null): ContextoConocimiento {
  return useMemo(() => crearContexto(cliente, tenantId), [cliente, tenantId]);
}
