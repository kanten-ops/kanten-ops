// Cliente del servidor de OpskrOn para la provisión remota de etiquetas (modo --remoto). Hace dos cosas: inicia la sesión de quien instala, con su
// correo, su contraseña y el código de su segundo factor, contra Supabase Auth, y llama a las rutas /provision/* de la función de borde
// «fichaje-nfc». No sabe nada de etiquetas ni de claves: transporta peticiones y respuestas.
//
// Reglas que cumple:
//   * Solo TLS. La dirección del servidor es https, salvo la propia máquina (localhost, 127.0.0.1 o ::1) para desarrollo.
//   * La contraseña y el código se piden por terminal (nunca por línea de órdenes ni por entorno) y no se guardan: se usan para iniciar la sesión
//     y se descartan. Los tokens viven solo en la memoria del proceso y el objeto no los deja imprimir.
//   * Ningún error, mensaje ni registro lleva el cuerpo de una respuesta: las claves de las etiquetas solo existen en las respuestas de
//     /provision/claves, que este módulo entrega a quien las pidió y no conserva.
//   * La contraseña y los tokens no se imprimen nunca; los mensajes de error son los de este archivo.
import { ErrorServidor, ErrorUso } from "./errores.mjs";

const LOCAL = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i;
const TIEMPO_ESPERA_MS = 20_000;

/** Motivos que devuelve el servidor, con la explicación para quien instala. */
const MENSAJES = {
  sin_sesion: "El servidor no reconoce la sesión. Vuelve a iniciar sesión.",
  sin_rol_vigente: "Tu cuenta no pertenece a ninguna empresa que pueda provisionar etiquetas.",
  pide_segundo_factor: "La sesión no tiene el segundo factor. Vuelve a iniciar sesión e introduce el código de tu aplicación autenticadora.",
  segundo_factor_antiguo: "Tu segundo factor tiene más de 4 horas. Cierra la herramienta, vuelve a ejecutarla e introduce un código nuevo.",
  sin_permiso: "Tu cuenta no está habilitada como instaladora de esta empresa, o su habilitación venció o se revocó. Pide al administrador que te habilite.",
  modulo_no_contratado: "La empresa no tiene contratado el módulo de placas NFC. Pídelo a OpskrOn.",
  gracia_vencida: "El periodo de gracia de la empresa venció y no admite etiquetas nuevas hasta que el administrador confirme el acta de aceptación de la instalación.",
  uid_no_valido: "El UID de la etiqueta no es válido (una NTAG 424 DNA tiene 14 cifras hexadecimales).",
  tipo_no_valido: "El tipo de etiqueta no es válido: es placa o tarjeta.",
  estado_final_no_valido: "El estado final no es válido: es activa o reserva.",
  sede_no_valida: "La sede no existe en la empresa. Comprueba el identificador de --sede en la consola.",
  zona_no_valida: "La zona no pertenece a esa sede. Comprueba el identificador de --zona en la consola.",
  trabajador_desconocido: "La persona no existe en la empresa. Comprueba el identificador de --trabajador en la consola.",
  trabajador_de_baja: "La persona está dada de baja: no se le puede dar una tarjeta.",
  una_placa_no_tiene_titular: "Una placa es de la sede, no de una persona: quita --trabajador.",
  ya_tiene_tarjeta: "Esa persona ya tiene una tarjeta viva. Para darle otra, sustituye la que tiene con --sustituye.",
  uid_no_registrable: "Esa etiqueta no se puede registrar: ya está en uso.",
  etiqueta_ya_registrada: "Esa etiqueta ya está registrada y activa. Si de verdad hay que volver a prepararla (dañada, otra ubicación), añade --reprovisionar: las lecturas anteriores de esa etiqueta dejarán de valer.",
  etiqueta_revocada: "Esa etiqueta está revocada o retirada y no se vuelve a usar. Apártala.",
  destino_no_coincide: "La etiqueta ya está registrada con otro tipo, sede, zona o persona de los que indicas. Revisa las opciones o déjalas sin indicar para conservar lo registrado.",
  sustitucion_solo_en_alta_nueva: "--sustituye solo vale con una etiqueta nueva; este UID ya está registrado.",
  sustitucion_no_valida: "La sustitución no es válida: la etiqueta a sustituir debe ser del mismo tipo y de la misma sede o persona.",
  etiqueta_a_sustituir_desconocida: "La etiqueta que quieres sustituir no existe en la empresa.",
  nombre_demasiado_largo: "El nombre de la etiqueta tiene como mucho 80 caracteres.",
  epoca_agotada: "Esta etiqueta ya pasó por 255 provisiones: no admite más. Apártala.",
  concesion_desconocida: "El servidor no reconoce esta concesión. Repite la orden con la misma etiqueta.",
  concesion_cerrada: "La concesión de esta etiqueta ya se cerró. Repite la orden con la misma etiqueta.",
  concesion_caducada: "La concesión caducó (dura 10 minutos). Repite la orden con la misma etiqueta: se reanuda donde se quedó.",
  uid_no_coincide: "El UID de la etiqueta que hay en el lector no es el de la concesión. Aparta las demás etiquetas y repite.",
  etapa_ya_entregada: "El servidor ya entregó las claves de esta etapa y solo lo hace una vez. Repite la orden con la misma etiqueta para obtener una concesión nueva.",
  etiqueta_no_provisionable: "La etiqueta ya no está en provisión en el servidor (alguien la revocó o la reprovisionó). Revisa su estado en la consola.",
  faltan_las_claves_nuevas: "El servidor no ha entregado todavía las claves nuevas de esta concesión.",
  demasiadas_verificaciones: "Se superó el número de comprobaciones de esta concesión. Repite la orden con la misma etiqueta.",
  la_placa_no_verifica_con_las_claves_nuevas: "El servidor no valida el mensaje de la etiqueta con las claves nuevas: la provisión no quedó completa. Repite la orden con la misma etiqueta.",
  contador_ya_visto: "El servidor ya vio esa lectura de la etiqueta. Repite la orden con la misma etiqueta.",
  exceso_de_ritmo: "Se superó el ritmo permitido de provisiones. Espera unos minutos y repite.",
  exceso_de_ritmo_etiqueta: "Esa etiqueta ya agotó las concesiones de hoy. Apártala o repite mañana.",
  demasiadas_concesiones_abiertas: "Tienes tres concesiones abiertas a la vez. Termina o espera a que caduquen (10 minutos) antes de empezar otra etiqueta.",
  demasiados_intentos_sin_cerrar: "Hay demasiadas etiquetas empezadas y sin terminar en la última hora. Espera una hora o avisa a OpskrOn.",
  peticion_demasiado_grande: "La petición es demasiado grande.",
  tls_requerido: "El servidor exige una conexión segura (https).",
  servicio_no_disponible: "El servicio no está disponible ahora mismo. Repite en un momento.",
  datos_no_validos: "El servidor no acepta los datos enviados.",
};

export const mensajeDeMotivo = (motivo) => MENSAJES[motivo] ?? `El servidor rechazó la operación (${motivo}).`;

/** Valida la dirección del servidor: https, salvo la propia máquina. Devuelve la dirección sin barra final. */
export function direccionDelServidor(texto) {
  let u;
  try {
    u = new URL(texto);
  } catch {
    throw new ErrorUso("servidor_no_valido", "La dirección del servidor no es válida. Es la de tu proyecto, por ejemplo https://xxxx.supabase.co.");
  }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && LOCAL.test(u.hostname))) {
    throw new ErrorUso("servidor_sin_tls", "El servidor debe ser https: las claves de las etiquetas no viajan sin cifrar. (Solo se admite http en la propia máquina, para desarrollo.)");
  }
  if (u.username || u.password || u.search || u.hash || (u.pathname !== "/" && u.pathname !== "")) {
    throw new ErrorUso("servidor_no_valido", "La dirección del servidor no lleva usuario, ruta ni parámetros: solo el origen, por ejemplo https://xxxx.supabase.co.");
  }
  return u.origin;
}

const cinco = (v) => Array.isArray(v) && v.length === 5 && v.every((x) => typeof x === "string" && /^[0-9a-f]{32}$/.test(x));

export class ClienteRemoto {
  #url;
  #claveApi;
  #fetch;
  #acceso = null;
  #refresco = null;
  #caduca = 0;
  #ahora;

  /**
   * @param {{ servidor: string, claveApi: string, fetch?: typeof fetch, ahora?: () => number }} o
   * `claveApi` es la clave pública (anon) del proyecto: no es un secreto, pero el servidor la exige.
   */
  constructor({ servidor, claveApi, fetch: f = globalThis.fetch, ahora = () => Date.now() }) {
    this.#url = direccionDelServidor(servidor);
    if (typeof claveApi !== "string" || claveApi.trim() === "") throw new ErrorUso("clave_api_ausente", "Falta la clave pública de la API del proyecto (--clave-api, o la variable OPS_CLAVE_API).");
    this.#claveApi = claveApi.trim();
    this.#fetch = f;
    this.#ahora = ahora;
  }

  get servidor() {
    return this.#url;
  }

  get conSesion() {
    return this.#acceso !== null;
  }

  async #http(ruta, { cuerpo, token = null, metodo = "POST" }) {
    let r;
    try {
      r = await this.#fetch(`${this.#url}${ruta}`, {
        method: metodo,
        headers: { "content-type": "application/json", apikey: this.#claveApi, authorization: `Bearer ${token ?? this.#claveApi}` },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        redirect: "error",
        signal: AbortSignal.timeout(TIEMPO_ESPERA_MS),
      });
    } catch (e) {
      throw new ErrorServidor("servidor_no_responde", `No se pudo hablar con el servidor (${this.#url}). Comprueba la conexión a internet y la dirección; la causa del sistema fue: ${e?.cause?.code ?? e?.name ?? "desconocida"}.`);
    }
    let datos = null;
    try {
      datos = await r.json();
    } catch {
      /* sin cuerpo legible */
    }
    return { status: r.status, datos, cabeceras: r.headers };
  }

  /** Inicia la sesión con correo y contraseña y, si la cuenta tiene un factor TOTP verificado, lo completa con el código que da `pedirCodigo`. */
  async iniciarSesion({ correo, contrasena, pedirCodigo }) {
    const a = await this.#http("/auth/v1/token?grant_type=password", { cuerpo: { email: correo, password: contrasena } });
    if (a.status !== 200 || typeof a.datos?.access_token !== "string") {
      if (a.status >= 500 || a.status === 0) throw new ErrorServidor("servidor_no_disponible", "El servidor de acceso no respondió. Repite en un momento.");
      throw new ErrorServidor("credenciales_no_validas", "El correo o la contraseña no son válidos.");
    }
    this.#guardar(a.datos);
    const factor = (a.datos.user?.factors ?? []).find((f) => f?.factor_type === "totp" && f?.status === "verified");
    if (!factor) {
      this.cerrarSesion();
      throw new ErrorServidor("sin_segundo_factor", "Tu cuenta no tiene configurado el segundo factor (aplicación autenticadora). Configúralo en la consola y repite: sin él, el servidor no entrega claves.");
    }
    const reto = await this.#http(`/auth/v1/factors/${encodeURIComponent(factor.id)}/challenge`, { cuerpo: {}, token: this.#acceso });
    if (reto.status !== 200 || typeof reto.datos?.id !== "string") {
      this.cerrarSesion();
      throw new ErrorServidor("segundo_factor_no_disponible", "El servidor no pudo preparar la comprobación del segundo factor. Repite en un momento.");
    }
    const codigo = String(await pedirCodigo()).replace(/\s+/g, "");
    if (!/^\d{6}$/.test(codigo)) {
      this.cerrarSesion();
      throw new ErrorServidor("codigo_no_valido", "El código del segundo factor son 6 cifras.");
    }
    const v = await this.#http(`/auth/v1/factors/${encodeURIComponent(factor.id)}/verify`, { cuerpo: { challenge_id: reto.datos.id, code: codigo }, token: this.#acceso });
    if (v.status !== 200 || typeof v.datos?.access_token !== "string") {
      this.cerrarSesion();
      throw new ErrorServidor("codigo_no_valido", "El código del segundo factor no es correcto o caducó. Vuelve a ejecutar la herramienta e introduce uno nuevo.");
    }
    this.#guardar(v.datos);
  }

  #guardar(d) {
    this.#acceso = d.access_token;
    this.#refresco = typeof d.refresh_token === "string" ? d.refresh_token : null;
    this.#caduca = typeof d.expires_at === "number" ? d.expires_at * 1000 : this.#ahora() + (Number(d.expires_in) || 3000) * 1000;
  }

  cerrarSesion() {
    this.#acceso = null;
    this.#refresco = null;
    this.#caduca = 0;
  }

  async #renovar() {
    if (!this.#refresco) throw new ErrorServidor("sesion_caducada", "La sesión caducó. Vuelve a ejecutar la herramienta.");
    const r = await this.#http("/auth/v1/token?grant_type=refresh_token", { cuerpo: { refresh_token: this.#refresco } });
    if (r.status !== 200 || typeof r.datos?.access_token !== "string") {
      this.cerrarSesion();
      throw new ErrorServidor("sesion_caducada", "La sesión caducó y no se pudo renovar. Vuelve a ejecutar la herramienta e inicia sesión de nuevo.");
    }
    this.#guardar(r.datos);
  }

  /**
   * Llama a una ruta /provision/*. Devuelve el cuerpo si el servidor aceptó. Si lo rechazó, lanza ErrorServidor con el motivo (en `codigo`) y su
   * explicación. Renueva la sesión una vez si el servidor dice que no la reconoce o está a punto de caducar.
   */
  async llamar(ruta, cuerpo) {
    if (!this.#acceso) throw new ErrorServidor("sin_sesion", "No hay una sesión iniciada.");
    if (this.#caduca - this.#ahora() < 60_000) await this.#renovar();
    let r = await this.#http(`/functions/v1/fichaje-nfc${ruta}`, { cuerpo, token: this.#acceso });
    if (r.status === 401 && this.#refresco) {
      await this.#renovar();
      r = await this.#http(`/functions/v1/fichaje-nfc${ruta}`, { cuerpo, token: this.#acceso });
    }
    const d = r.datos;
    if (r.status === 429) {
      const espera = Number(r.cabeceras?.get?.("retry-after")) || d?.espera_s || 300;
      throw new ErrorServidor(d?.motivo ?? "exceso_de_ritmo", `${mensajeDeMotivo(d?.motivo ?? "exceso_de_ritmo")} (el servidor pide esperar unos ${Math.ceil(espera / 60)} minutos)`, { detalle: { espera_s: espera } });
    }
    if (r.status === 401) throw new ErrorServidor("sin_sesion", mensajeDeMotivo("sin_sesion"));
    if (r.status >= 500 || d === null || typeof d !== "object") {
      throw new ErrorServidor("servidor_no_disponible", "El servidor no pudo atender la petición ahora mismo (no hay nada grabado en la etiqueta por este motivo). Repite en un momento.");
    }
    if (d.estado === "rechazado" || d.estado === "reintentar") throw new ErrorServidor(String(d.motivo ?? "rechazado"), mensajeDeMotivo(d.motivo));
    return d;
  }

  async solicitar(datos) {
    return this.llamar("/provision/solicitar", datos);
  }

  /** Devuelve las cinco claves como bytes. */
  async claves({ concesion, uid, etapa }) {
    const d = await this.llamar("/provision/claves", { concesion, uid, etapa });
    if (d.estado !== "entregadas" || d.etapa !== etapa || !cinco(d.claves)) throw new ErrorServidor("respuesta_no_valida", "El servidor contestó con un formato de claves que esta herramienta no entiende. Actualiza la herramienta.");
    return d.claves.map((x) => Uint8Array.from(Buffer.from(x, "hex")));
  }

  async verificar({ concesion, uid, sdm }) {
    return this.llamar("/provision/verificar", { concesion, uid, sdm });
  }

  async cerrar({ concesion, uid, sdm }) {
    return this.llamar("/provision/cerrar", { concesion, uid, sdm });
  }

  async anular({ concesion, motivo }) {
    return this.llamar("/provision/anular", { concesion, motivo });
  }

  async comprobar({ sdm }) {
    return this.llamar("/provision/comprobar", { sdm });
  }

  toJSON() {
    return { servidor: this.#url, sesion: this.#acceso ? "iniciada" : "no iniciada" };
  }

  toString() {
    return "ClienteRemoto";
  }

  [Symbol.for("nodejs.util.inspect.custom")]() {
    return `ClienteRemoto { servidor: ${this.#url} }`;
  }
}

