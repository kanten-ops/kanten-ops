/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Puerto de base de datos de las funciones de cobro. Cada operación es UNA llamada a una función
// del esquema cobro (migración 20261219000100), de modo que cada una es una transacción. La
// conexión usa el rol kanten_cobro, que solo puede ejecutar esas funciones. Los parámetros viajan
// como texto, número o JSON: no hay arrays nativos, para que sirva igual con postgres.js, pg o psql.
import type { EventoAplicable } from './eventos.ts';

export type Consulta = (texto: string, parametros: (string | number | null)[]) => Promise<Record<string, any>[]>;

export interface ContextoAdmin {
  tenant_id: string;
  nombre: string;
  cliente: string | null;
  suscripcion_estado: string | null;
}

export interface DbCobro {
  contexto(usuario: string): Promise<ContextoAdmin | null>;
  asegurarCliente(tenant: string, customer: string): Promise<string>;
  registrarSesion(tenant: string, usuario: string, sesion: string, plan: string, centros: number, modulos: string[], total: number): Promise<void>;
  estado(usuario: string): Promise<Record<string, any> | null>;
  aplicarEvento(e: EventoAplicable): Promise<Record<string, any>>;
}

export function crearDbCobro(q: Consulta): DbCobro {
  const una = async (texto: string, p: (string | number | null)[]) => (await q(texto, p))[0]?.r ?? null;
  return {
    contexto: (u) => una('select cobro.borde_contexto($1::uuid) r', [u]),
    asegurarCliente: async (t, c) => (await una('select cobro.borde_asegurar_cliente($1::uuid, $2) r', [t, c])) as string,
    registrarSesion: async (t, u, s, plan, centros, modulos, total) => {
      await q(
        `select cobro.borde_registrar_sesion($1::uuid, $2::uuid, $3, $4, $5::int,
           coalesce((select array_agg(m) from jsonb_array_elements_text($6::jsonb) m), '{}'::text[]), $7::int)::text r`,
        [t, u, s, plan, centros, JSON.stringify(modulos), total],
      );
    },
    estado: (u) => una('select cobro.borde_estado($1::uuid) r', [u]),
    aplicarEvento: async (e) => (await una('select cobro.aplicar_evento($1::jsonb) r', [JSON.stringify(e)])) as Record<string, any>,
  };
}
