// Doble en memoria del servidor de provisión remota, para las pruebas unitarias de la herramienta (--remoto) sin red ni base de datos. Imita lo que
// ve el cliente: el inicio de sesión de Supabase Auth con segundo factor TOTP y las seis rutas /provision/* de la función «fichaje-nfc», con la
// clave maestra del cliente EN ESTE OBJETO (nunca en la herramienta) y las mismas reglas que impone la base: concesión de diez minutos ligada a la
// cuenta, la sesión y el UID, claves una sola vez por etapa, época que decide el servidor, tres concesiones abiertas como máximo, verificación y
// cierre con el verificador compartido de supabase/functions/_shared/sdm.ts.
//
// Es un doble: lo que decide de verdad es la base (supabase/tests/database/30_provision_remota_nfc.test.sql) y lo prueba el recorrido contra el
// entorno local (scripts/e2e-nfc/recorrido-provision-remota.mjs). Aquí solo se comprueba la herramienta, que habla con él como con el real.
import { deHex, hex, kMeta, kPlaca, verificarMensaje } from "../../../supabase/functions/_shared/sdm.ts";
import { DESCRIPTOR_SDM } from "./ajustes.mjs";

const SEDE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PERSONA_A = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const IDS_DE_PRUEBA = Object.freeze({ sede: SEDE_A, persona: PERSONA_A });
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export class ServidorRemotoSimulado {
  /**
   * @param {{ maestra: Uint8Array, ahora?: () => number, base?: string, ajustes?: unknown, abiertasMax?: number }} o
   */
  constructor({ maestra, ahora = () => Date.now(), base = "https://placa.opskron.example/n", ajustes = DESCRIPTOR_SDM, abiertasMax = 3 }) {
    this.maestra = Uint8Array.from(maestra);
    this.ahora = ahora;
    this.base = base;
    this.ajustes = ajustes;
    this.abiertasMax = abiertasMax;
    this.usuarios = new Map(); // correo -> { id, contrasena, codigo, rol, habilitado }
    this.sesiones = new Map(); // token -> { correo, aal, creada }
    this.refrescos = new Map();
    this.etiquetas = new Map(); // uid -> { id, uid, tipo, sede, trabajador, epoca, estado, finalEstado, contadorMax }
    this.concesiones = new Map();
    this.lecturas = new Set(); // `${id}:${epoca}:${contador}`
    this.llamadas = []; // { ruta, estado, etapa?, estado_http }
    this.secuencia = 0;
    this.sesionValida = true;
    this.caidas = new Set(); // rutas que contestan 503
    this.fetch = this.fetch.bind(this);
  }

  usuario(correo, { contrasena = "Contraseña-de-prueba-1", codigo = "123456", rol = "instalador", habilitado = true } = {}) {
    this.usuarios.set(correo, { id: uuid(++this.secuencia), contrasena, codigo, rol, habilitado });
    return this;
  }

  /** Cuántas veces se entregó cada etapa de claves de cada concesión: la regla «una vez por etapa» vista desde fuera. */
  entregas() {
    const r = new Map();
    for (const l of this.llamadas) if (l.ruta === "/provision/claves" && l.estado === "entregadas") r.set(`${l.concesion}:${l.etapa}`, (r.get(`${l.concesion}:${l.etapa}`) ?? 0) + 1);
    return r;
  }

  // ---- HTTP -----------------------------------------------------------------------------------------------------------------------

  async fetch(url, init = {}) {
    const u = new URL(url);
    const cuerpo = init.body ? JSON.parse(init.body) : {};
    const cab = new Headers(init.headers ?? {});
    const token = (cab.get("authorization") ?? "").replace(/^Bearer /i, "");
    const json = (status, c, extra = {}) => new Response(JSON.stringify(c), { status, headers: { "content-type": "application/json", ...extra } });
    if (u.pathname === "/auth/v1/token") return this.#token(u, cuerpo, json);
    let m = /^\/auth\/v1\/factors\/([^/]+)\/(challenge|verify)$/.exec(u.pathname);
    if (m) return this.#factor(m[2], token, cuerpo, json);
    m = /^\/functions\/v1\/fichaje-nfc(\/provision\/[a-z]+)$/.exec(u.pathname);
    if (m) {
      if (this.caidas.has(m[1])) return json(503, { estado: "reintentar", motivo: "servicio_no_disponible" });
      const s = this.#sesion(token);
      if (!s || !this.sesionValida) return json(401, { estado: "rechazado", motivo: "sin_sesion" });
      const { status, cuerpo: c, extra } = await this.#provision(m[1], s, cuerpo);
      this.llamadas.push({ ruta: m[1], estado: c.estado, motivo: c.motivo, etapa: c.etapa ?? cuerpo.etapa, concesion: cuerpo.concesion ?? c.concesion_id, estado_http: status });
      return json(status, c, extra);
    }
    return json(404, { message: "no simulado" });
  }

  #sesion(token) {
    const s = this.sesiones.get(token);
    return s && this.ahora() - s.creada < 3_600_000 ? s : null;
  }

  #emitir(correo, aal) {
    const token = `acceso-${++this.secuencia}-${aal}`;
    const refresco = `refresco-${++this.secuencia}`;
    this.sesiones.set(token, { correo, aal, creada: this.ahora(), sesion: uuid(this.secuencia) });
    this.refrescos.set(refresco, { correo, aal });
    const u = this.usuarios.get(correo);
    return { access_token: token, refresh_token: refresco, expires_in: 3600, user: { id: u.id, email: correo, factors: [{ id: `factor-${u.id}`, factor_type: "totp", status: "verified" }] } };
  }

  #token(u, c, json) {
    if (u.searchParams.get("grant_type") === "refresh_token") {
      const r = this.refrescos.get(c.refresh_token);
      return r ? json(200, this.#emitir(r.correo, r.aal)) : json(400, { error_code: "refresh_token_not_found" });
    }
    const us = this.usuarios.get(String(c.email ?? ""));
    if (!us || us.contrasena !== c.password) return json(400, { error_code: "invalid_credentials", msg: "Invalid login credentials" });
    return json(200, this.#emitir(c.email, "aal1"));
  }

  #factor(que, token, c, json) {
    const s = this.sesiones.get(token);
    if (!s) return json(401, { msg: "invalid JWT" });
    const us = this.usuarios.get(s.correo);
    if (que === "challenge") return json(200, { id: `reto-${++this.secuencia}`, type: "totp" });
    if (String(c.code) !== us.codigo) return json(400, { error_code: "mfa_verification_failed" });
    return json(200, this.#emitir(s.correo, "aal2"));
  }

  // ---- reglas del servidor -------------------------------------------------------------------------------------------------------

  async #provision(ruta, s, c) {
    const us = this.usuarios.get(s.correo);
    const rechazo = (motivo, extra = {}) => ({ status: 200, cuerpo: { estado: "rechazado", motivo, ...extra } });
    const ritmo = (motivo) => ({ status: 429, cuerpo: { estado: "rechazado", motivo, espera_s: 300 }, extra: { "retry-after": "300" } });
    if (s.aal !== "aal2") return rechazo("pide_segundo_factor");
    if (us.rol !== "administrador" && !us.habilitado) return rechazo("sin_permiso");
    if (ruta === "/provision/solicitar") return this.#solicitar(s, us, c, rechazo, ritmo);
    if (ruta === "/provision/comprobar") return { status: 200, cuerpo: await this.#comprobar(c.sdm) };
    const k = this.concesiones.get(c.concesion);
    if (!k || k.cuenta !== us.id || k.sesion !== s.sesion) return rechazo("concesion_desconocida");
    if (ruta === "/provision/anular") {
      if (k.estado !== "emitida") return rechazo("concesion_cerrada");
      k.estado = "anulada";
      return { status: 200, cuerpo: { estado: "anulada", concesion_id: k.id } };
    }
    if (k.estado !== "emitida") return rechazo("concesion_cerrada");
    if (this.ahora() >= k.caduca) return rechazo("concesion_caducada");
    if (c.uid !== k.uid) return rechazo("uid_no_coincide");
    if (ruta === "/provision/claves") return this.#claves(k, c, rechazo);
    if (!k.entregadas.has("nuevas")) return rechazo("faltan_las_claves_nuevas");
    const e = this.etiquetas.get(k.uid);
    const v = await verificarMensaje(c.sdm, await kMeta(this.maestra), (uid) => kPlaca(this.maestra, uid, k.epoca, 2));
    const bien = v.valido && hex(v.uid) === k.uid && e.estado === "en_provision" && e.epoca === k.epoca;
    if (ruta === "/provision/verificar") {
      if (++k.verificaciones > 5) return rechazo("demasiadas_verificaciones");
      return { status: 200, cuerpo: bien ? { estado: "ok", valido: true, uid: k.uid, contador: v.contador, epoca: k.epoca } : { estado: "ok", valido: false, motivo: v.valido ? "otra_etiqueta" : v.motivo === "etiqueta" ? "mac_invalido" : v.motivo } };
    }
    if (!bien) return rechazo("la_placa_no_verifica_con_las_claves_nuevas");
    const clave = `${e.id}:${k.epoca}:${v.contador}`;
    if (this.lecturas.has(clave)) return rechazo("contador_ya_visto");
    this.lecturas.add(clave);
    e.estado = e.estadoFinal;
    e.contadorMax = v.contador;
    k.estado = "confirmada";
    return { status: 200, cuerpo: { estado: e.estado, placa_id: e.id, epoca: e.epoca, contador: v.contador } };
  }

  #solicitar(s, us, c, rechazo, ritmo) {
    if (!/^[0-9a-f]{14}$/.test(c.uid ?? "")) return rechazo("uid_no_valido");
    if (c.tipo !== "placa" && c.tipo !== "tarjeta") return rechazo("tipo_no_valido");
    const abiertas = [...this.concesiones.values()].filter((k) => k.cuenta === us.id && k.estado === "emitida" && this.ahora() < k.caduca && k.uid !== c.uid);
    if (abiertas.length >= this.abiertasMax) return ritmo("demasiadas_concesiones_abiertas");
    let e = this.etiquetas.get(c.uid);
    let reprov = false;
    if (!e) {
      if (c.tipo === "placa" && c.sede_id !== SEDE_A) return rechazo("sede_no_valida");
      if (c.tipo === "tarjeta" && c.worker_ref !== PERSONA_A) return rechazo("trabajador_desconocido");
      e = { id: uuid(1000 + this.etiquetas.size + 1), uid: c.uid, tipo: c.tipo, sede: c.sede_id ?? null, trabajador: c.worker_ref ?? null, epoca: 1, estado: "en_provision", estadoFinal: c.estado_final ?? "activa", contadorMax: null };
      this.etiquetas.set(c.uid, e);
    } else {
      if (e.estado === "revocada") return rechazo("etiqueta_revocada");
      if (e.tipo !== c.tipo) return rechazo("destino_no_coincide");
      if (e.estado !== "en_provision") {
        if (!c.reprovisionar) return rechazo("etiqueta_ya_registrada");
        if (e.epoca >= 255) return rechazo("epoca_agotada");
        e.epoca += 1;
        e.estado = "en_provision";
        e.contadorMax = null;
        reprov = true;
      }
      e.estadoFinal = c.estado_final ?? "activa";
    }
    for (const k of this.concesiones.values()) if (k.placa === e.id && k.estado === "emitida") k.estado = "anulada";
    const k = { id: uuid(5000 + ++this.secuencia), placa: e.id, uid: e.uid, cuenta: us.id, sesion: s.sesion, epoca: e.epoca, epocaAnterior: e.epoca > 1 ? e.epoca - 1 : null, estado: "emitida", caduca: this.ahora() + 600_000, entregadas: new Set(), verificaciones: 0 };
    this.concesiones.set(k.id, k);
    return {
      status: 200,
      cuerpo: {
        estado: "concedida", concesion_id: k.id, placa_id: e.id, uid: e.uid, tipo: e.tipo, epoca: k.epoca, epoca_anterior: k.epocaAnterior, reprovision: reprov, estado_final: e.estadoFinal,
        etapas: k.epocaAnterior === null ? ["nuevas"] : ["anteriores", "nuevas"], caduca_en_s: 600, url: { base: this.base, ref: e.id, de_ensayo: false }, ajustes_sdm: this.ajustes,
      },
    };
  }

  async #claves(k, c, rechazo) {
    if (c.etapa !== "anteriores" && c.etapa !== "nuevas") return rechazo("etapa_no_valida");
    if (c.etapa === "anteriores" && k.epocaAnterior === null) return rechazo("etapa_no_necesaria");
    if (k.entregadas.has(c.etapa)) return rechazo("etapa_ya_entregada");
    const e = this.etiquetas.get(k.uid);
    if (e.estado !== "en_provision" || e.epoca !== k.epoca) return rechazo("etiqueta_no_provisionable");
    k.entregadas.add(c.etapa);
    const epoca = c.etapa === "nuevas" ? k.epoca : k.epocaAnterior;
    const claves = await Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(this.maestra, deHex(k.uid), epoca, n))));
    return { status: 200, cuerpo: { estado: "entregadas", etapa: c.etapa, epoca, version_clave: epoca, claves } };
  }

  async #comprobar(sdm) {
    for (const e of this.etiquetas.values()) {
      const v = await verificarMensaje(sdm, await kMeta(this.maestra), (uid) => kPlaca(this.maestra, uid, e.epoca, 2));
      if (v.valido && hex(v.uid) === e.uid) {
        const resultado = e.estado === "activa" ? "valido" : `placa_${e.estado === "en_provision" ? "en_provision" : e.estado === "reserva" ? "en_reserva" : e.estado}`;
        return { estado: "ok", resultado, placa_id: e.id, uid: e.uid, contador: v.contador, epoca: e.epoca };
      }
    }
    return { estado: "ok", resultado: /^[0-9a-f]{32}:[0-9a-f]{16}$/.test(sdm) ? "mac_invalido" : "formato", placa_id: null, uid: null, contador: null, epoca: null };
  }
}
