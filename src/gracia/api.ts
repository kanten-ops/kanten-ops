// Llamadas del periodo de gracia. Cada una es una sola llamada al esquema api: la empresa y el rol salen del token firmado y el servidor
// confirma el rol contra la tabla de roles. Nada se guarda en el navegador.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { ConfigGracia, FilaGraciaEmpresa, ResumenGracia } from "./tipos.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export const graciaApi = {
  /** Estado de la gracia de la propia empresa (solo el administrador). */
  estado: (c: C) => rpc<ResumenGracia>(c, "gracia_estado"),
  marcarInstalado: (c: C, modalidad: string, nota: string) =>
    rpc<ResumenGracia>(c, "gracia_marcar_instalado", { p_modalidad: modalidad, p_nota: nota.trim() === "" ? null : nota.trim() }),
  confirmarActa: (c: C, version: string) => rpc<ResumenGracia>(c, "gracia_confirmar_acta", { p_version: version }),
  leerAviso: (c: C, id: string) => rpc<boolean>(c, "gracia_aviso_leer", { p_aviso: id }),

  // Plataforma (superadministrador con segundo factor)
  empresas: (c: C) => rpc<FilaGraciaEmpresa[]>(c, "plataforma_gracia_empresas"),
  estadoEmpresa: (c: C, tenant: string) => rpc<ResumenGracia>(c, "plataforma_gracia_estado", { p_tenant: tenant }),
  marcarEmpresa: (c: C, tenant: string, modalidad: string, horas: number | null, nota: string) =>
    rpc<ResumenGracia>(c, "plataforma_gracia_marcar_instalado", { p_tenant: tenant, p_modalidad: modalidad, p_horas: horas, p_nota: nota.trim() === "" ? null : nota.trim() }),
  prorrogar: (c: C, tenant: string, horas: number, motivo: string) => rpc<ResumenGracia>(c, "plataforma_gracia_prorrogar", { p_tenant: tenant, p_horas: horas, p_motivo: motivo.trim() }),
  reabrir: (c: C, tenant: string, horas: number, motivo: string) => rpc<ResumenGracia>(c, "plataforma_gracia_reabrir", { p_tenant: tenant, p_horas: horas, p_motivo: motivo.trim() }),
  config: (c: C) => rpc<ConfigGracia>(c, "plataforma_gracia_modalidades"),
  guardarModalidad: (c: C, modalidad: string, horas: number, motivo: string) =>
    rpc<{ modalidad: string; horas_antes: number | null; horas_despues: number }>(c, "plataforma_gracia_modalidad_guardar", { p_modalidad: modalidad, p_horas: horas, p_motivo: motivo.trim() }),
  publicarActa: (c: C, version: string, titulo: string, texto: string) =>
    rpc<{ version: string; huella: string }>(c, "plataforma_gracia_acta_publicar", { p_version: version.trim(), p_titulo: titulo.trim(), p_texto: texto }),
};
