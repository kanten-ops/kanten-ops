/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Puerto de base de datos de las funciones de cobro. Cada operación es UNA llamada a una función
// del esquema cobro (migración 20261219000100), de modo que cada una es una transacción. La
// conexión usa el rol kanten_cobro, que solo puede ejecutar esas funciones. Los parámetros viajan
// como texto, número o JSON: no hay arrays nativos, para que sirva igual con postgres.js, pg o psql.
import type { EventoAplicable } from './eventos.ts';

export type Consulta = (texto: string, parametros: (string | number | null)[]) => Promise<Record<string, any>[]>;

export interface SuscripcionContexto {
  referencia: string;
  origen: 'suscripcion' | 'prepago';
  estado: string;
  plan: string;
  modalidad: string;
  trabajadores: number | null;
  complementos: string[];
  asientos_item_id: string | null;
  permanencia_hasta: string | null;
  periodo_fin: string | null;
  cancelar_al_final: boolean;
}

export interface ContextoAdmin {
  tenant_id: string;
  nombre: string;
  pais: string | null;
  cliente: string | null;
  suscripcion_estado: string | null;
  mercado: string;
  /** Plan de la empresa (nulo solo en datos anteriores a la migración de planes). */
  plan: string | null;
  modalidad: string | null;
  /** Trabajadores activos y centros, contados en la base de datos. */
  trabajadores_activos: number;
  centros: number;
  tope_trabajadores: number | null;
  max_centros: number | null;
  suscripcion: SuscripcionContexto | null;
}

export interface DatosSesion {
  tenant: string;
  usuario: string;
  sesion: string;
  plan: string;
  modalidad: string;
  trabajadores: number;
  instalacion: string | null;
  complementos: string[];
  modo: 'subscription' | 'payment';
  totalRecurrente: number;
  totalUnico: number;
  mercado: string;
}

export interface DbCobro {
  contexto(usuario: string): Promise<ContextoAdmin | null>;
  contextoTenant(tenant: string): Promise<ContextoAdmin | null>;
  asegurarCliente(tenant: string, customer: string): Promise<string>;
  registrarSesion(d: DatosSesion): Promise<void>;
  estado(usuario: string): Promise<Record<string, any> | null>;
  aplicarEvento(e: EventoAplicable): Promise<Record<string, any>>;
  /** Empresas con asientos pendientes de sincronizar con Stripe. */
  pendientes(limite: number): Promise<string[]>;
  asientosHechos(tenant: string, ok: boolean, error?: string): Promise<void>;
}

export function crearDbCobro(q: Consulta): DbCobro {
  const una = async (texto: string, p: (string | number | null)[]) => (await q(texto, p))[0]?.r ?? null;
  return {
    contexto: (u) => una('select cobro.borde_contexto($1::uuid) r', [u]),
    contextoTenant: (t) => una('select cobro.borde_contexto_tenant($1::uuid) r', [t]),
    asegurarCliente: async (t, c) => (await una('select cobro.borde_asegurar_cliente($1::uuid, $2) r', [t, c])) as string,
    registrarSesion: async (d) => {
      await q(
        `select cobro.borde_registrar_sesion($1::uuid, $2::uuid, $3, $4, $5, $6::int, $7,
           coalesce((select array_agg(m) from jsonb_array_elements_text(($8::text)::jsonb) m), '{}'::text[]), $9, $10::int, $11::int, $12)::text r`,
        [d.tenant, d.usuario, d.sesion, d.plan, d.modalidad, d.trabajadores, d.instalacion ?? '', JSON.stringify(d.complementos), d.modo,
          d.totalRecurrente, d.totalUnico, d.mercado],
      );
    },
    estado: (u) => una('select cobro.borde_estado($1::uuid) r', [u]),
    aplicarEvento: async (e) => (await una('select cobro.aplicar_evento(($1::text)::jsonb) r', [JSON.stringify(e)])) as Record<string, any>,
    pendientes: async (n) => ((await una('select cobro.borde_pendientes($1::int) r', [n])) as string[] | null) ?? [],
    asientosHechos: async (t, ok, error) => {
      await q('select cobro.borde_asientos_hechos($1::uuid, $2::boolean, $3)::text r', [t, ok ? 'true' : 'false', error ?? null]);
    },
  };
}
