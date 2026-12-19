// Llamadas de la consola del superadministrador. Las funciones que ya existen se llaman tal cual; las que faltan en el servidor
// (sesiones de soporte, resumen de soporte y auditoría de plataforma) devuelven «ausente» y la pantalla lo explica en vez de fallar.
import { aErrorApi, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { DatosAlta, EmpresaBasica, EmpresaGratis, FilaAuditoria, ResumenSoporte, SesionSoporte } from "./tipos.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export const funcionAusente = (e: unknown): boolean => { const x = aErrorApi(e); return x.codigo === "PGRST202" || x.codigo === "42883"; };
export type Resultado<T> = { ok: true; datos: T } | { ok: false; ausente: true } ;

/** Llama a una función que quizá no exista todavía. Cualquier otro error se propaga. */
async function opcional<T>(f: () => Promise<T>): Promise<Resultado<T>> {
  try { return { ok: true, datos: await f() }; } catch (e) { if (funcionAusente(e)) return { ok: false, ausente: true }; throw e; }
}

export const superadminApi = {
  empresas: (c: C) => rpc<EmpresaBasica[]>(c, "plataforma_empresas"),
  gratis: async (c: C) => (await rpc<{ empresas: EmpresaGratis[] }>(c, "plataforma_gratis_panel")).empresas,
  alta: (c: C, d: DatosAlta) => rpc<{ estado: string; tenant_id: string; admin: string; tos_version: string; modulos: string[]; identificador_fiscal: string }>(c, "plataforma_alta_empresa", {
    p_nombre: d.nombre.trim(), p_admin: d.admin.trim(), p_version_tos: d.versionTos.trim(), p_referencia: d.referencia.trim(),
    p_identificador_fiscal: d.identificadorFiscal.trim(), p_modulos: d.modulos, p_pais: d.pais,
  }),
  sesionesSoporte: (c: C) => opcional(() => rpc<SesionSoporte[]>(c, "soporte_sesiones")),
  resumenSoporte: (c: C, sesion: string) => opcional(() => rpc<ResumenSoporte>(c, "soporte_resumen", { p_sesion: sesion })),
  auditoria: (c: C, o: { tenant: string | null; desde: string; hasta: string; limite?: number }) =>
    opcional(() => rpc<FilaAuditoria[]>(c, "plataforma_auditoria", { p_tenant: o.tenant, p_desde: o.desde, p_hasta: o.hasta, p_limite: o.limite ?? 200 })),
};
