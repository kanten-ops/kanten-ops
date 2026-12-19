// La función de borde «fichaje-nfc» para el servidor simulado del entorno local: la MISMA lógica que despliega Supabase
// (supabase/functions/_shared/fichaje_nfc.ts y provision_remota.ts), con la base real llamada como el rol ops_borde y las claves de envoltura y la
// dirección de las etiquetas fijadas solo dentro de la transacción, como hace supabase/functions/fichaje-nfc/index.ts bajo Deno. NO es Supabase y
// no se ejecuta bajo Deno. Solo para pruebas con datos sintéticos: la clave de envoltura es ficticia y no protege nada.
//
// Rutas: /fichar, /registrar y /provision/{solicitar,claves,verificar,cerrar,anular,comprobar}.
import { spawn } from "node:child_process";
import { MAX_BYTES_CUERPO, fichar, registrar, reclamosUtiles, respuestaDeError } from "../../supabase/functions/_shared/fichaje_nfc.ts";
import { atenderProvision, MAX_BYTES_PROVISION } from "../../supabase/functions/_shared/provision_remota.ts";

const KEK_FICTICIA = "00".repeat(32);
export const URL_BASE_LOCAL = "https://placa.opskron.example/n";

const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

/**
 * @param {{ db: string, pgPuerto: string, psql: string, host?: string, usuarioDelToken: (req: { headers: Record<string, string> }) => { usuario?: unknown, claims: Record<string, unknown> } | null,
 *           urlBase?: string, cabeceras: Record<string, string> }} o
 */
export function crearFuncionNfc({ db, pgPuerto, psql, host = "localhost", usuarioDelToken, urlBase = URL_BASE_LOCAL, cabeceras }) {
  const ejecutar = (texto) =>
    new Promise((resolve, reject) => {
      const p = spawn(psql, ["-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-h", host, "-p", pgPuerto, "-U", "postgres", "-d", db, "-f", "-"]);
      let out = "";
      let err = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (err += d));
      p.on("close", (c) => (c === 0 ? resolve(out) : reject(Object.assign(new Error("fallo de la base"), { code: /ERROR:\s+([0-9A-Z]{5}):/.exec(err)?.[1] }))));
      p.stdin.end(texto);
    });
  // Cada llamada va en su transacción, con el rol del servicio de confianza y la clave de envoltura solo dentro de ella.
  const comoBorde = async (consulta) => {
    const salida = await ejecutar(`begin;\nset local role ops_borde;\nselect set_config('ops.kek_sdm', ${lit(KEK_FICTICIA)}, true) is null;\nselect set_config('ops.nfc_url_base', ${lit(urlBase)}, true) is null;\nselect 'R:' || (${consulta})::text;\ncommit;`);
    const fila = salida.split("\n").find((x) => x.startsWith("R:"));
    return JSON.parse(fila.slice(2));
  };
  const usuario = async (token) => {
    const s = token ? usuarioDelToken({ headers: { authorization: `Bearer ${token}` } }) : null;
    return s?.claims?.sub ? { id: s.claims.sub, claims: reclamosUtiles(s.claims) } : null;
  };
  const sesion = (u) => `${lit(u.id)}::uuid, ${lit(JSON.stringify(u.claims))}::jsonb`;
  const dep = {
    usuario,
    ficharNfc: (u, p) => comoBorde(`select fich.borde_fichar_nfc(${sesion(u)}, ${lit(p.contenido)}, ${lit(p.turno_ref)}::uuid, ${lit(JSON.stringify(p.evidencia))}::jsonb)`),
    registrarEtiqueta: (u, p) => comoBorde(`select fich.borde_registrar_etiqueta(${sesion(u)}, decode(${lit(p.uid)}, 'hex'), ${lit(p.tipo)}, ${lit(p.nombre)}, ${lit(p.sede_id)}::uuid, ${lit(p.zona_id)}::uuid, ${lit(p.worker_ref)}::uuid, ${lit(p.sustituye)}::uuid)`),
  };
  const provision = {
    usuario,
    solicitar: (u, p) => comoBorde(`select dispositivos.borde_provision_solicitar(${sesion(u)}, decode(${lit(p.uid)}, 'hex'), ${lit(p.tipo)}, ${lit(p.nombre)}, ${lit(p.sede_id)}::uuid, ${lit(p.zona_id)}::uuid, ${lit(p.worker_ref)}::uuid, ${lit(p.sustituye)}::uuid, ${lit(p.estado_final)}, ${p.reprovisionar ? "true" : "false"})`),
    claves: (u, p) => comoBorde(`select dispositivos.borde_provision_claves_etapa(${sesion(u)}, ${lit(p.concesion)}::uuid, decode(${lit(p.uid)}, 'hex'), ${lit(p.etapa)})`),
    verificar: (u, p) => comoBorde(`select dispositivos.borde_provision_verificar(${sesion(u)}, ${lit(p.concesion)}::uuid, decode(${lit(p.uid)}, 'hex'), ${lit(p.sdm)})`),
    cerrar: (u, p) => comoBorde(`select dispositivos.borde_provision_cerrar(${sesion(u)}, ${lit(p.concesion)}::uuid, decode(${lit(p.uid)}, 'hex'), ${lit(p.sdm)})`),
    anular: (u, p) => comoBorde(`select dispositivos.borde_provision_anular(${sesion(u)}, ${lit(p.concesion)}::uuid, ${lit(p.motivo)})`),
    comprobar: (u, p) => comoBorde(`select dispositivos.borde_provision_comprobar(${sesion(u)}, ${lit(p.sdm)})`),
  };
  const json = (res, status, cuerpo, extra = {}) => {
    res.writeHead(status, { ...cabeceras, "content-type": "application/json", ...extra });
    res.end(JSON.stringify(cuerpo));
  };
  const leer = async (req) => {
    const trozos = [];
    for await (const t of req) trozos.push(t);
    return Buffer.concat(trozos);
  };

  /** Atiende una petición ya dirigida a esta función; `ruta` va sin el prefijo («/provision/claves»). */
  return async function atender(req, res, ruta) {
    if (req.method !== "POST") return json(res, 405, { estado: "rechazado", motivo: "metodo_no_admitido" });
    const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "") || null;
    const bytes = await leer(req);
    const esProvision = ruta.startsWith("/provision/");
    if (bytes.length > (esProvision ? MAX_BYTES_PROVISION : MAX_BYTES_CUERPO)) return json(res, 413, { estado: "rechazado", motivo: "peticion_demasiado_grande" });
    let cuerpo;
    try {
      cuerpo = JSON.parse(bytes.toString() || "{}");
    } catch {
      return json(res, 400, { estado: "rechazado", motivo: "peticion_mal_formada" });
    }
    if (esProvision) {
      // La pasarela de Supabase pone siempre x-forwarded-proto y la función rechaza una petición que no lo trae (B-9): el simulador hace de pasarela.
      const r = await atenderProvision(provision, ruta, token, cuerpo, req.headers["x-forwarded-proto"] ?? "https");
      return json(res, r.status, r.cuerpo, r.cabeceras);
    }
    try {
      const r = ruta === "/fichar" ? await fichar(dep, token, cuerpo) : ruta === "/registrar" ? await registrar(dep, token, cuerpo) : { status: 404, cuerpo: { estado: "rechazado", motivo: "ruta_desconocida" } };
      return json(res, r.status, r.cuerpo);
    } catch (e) {
      const r = respuestaDeError(e);
      return json(res, r.status, r.cuerpo);
    }
  };
}
