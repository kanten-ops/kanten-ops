// Línea de órdenes de la herramienta de provisión de etiquetas NTAG 424 DNA. Todo lo que toca el mundo exterior (entorno, salida, lectores,
// reloj) se inyecta en `deps`, de modo que las pruebas recorren el programa completo sin hardware ni procesos hijos.
//
// Órdenes:
//   detectar     lista los lectores y dice qué etiqueta hay apoyada (UID y tipo de circuito), sin modificarla.
//   provisionar  graba las claves de la etiqueta y el mensaje dinámico, y verifica el resultado leyendo la etiqueta.
//   verificar    lee la etiqueta como un teléfono y comprueba su mensaje con el verificador del servidor, sin modificarla.
//   ayuda        muestra este resumen.
//
// Dos modos. El local (por defecto) deriva las claves en este ordenador con la clave maestra del cliente (OPS_SDM_MAESTRA). El remoto (--remoto) no
// tiene ninguna clave maestra: inicia sesión como instalador autorizado de la empresa, pide al servidor por cada etiqueta, con su UID, una concesión
// y las cinco claves derivadas, y es el servidor quien registra la etiqueta, limita el ritmo, audita y la activa al verificar su mensaje.
import { parseArgs } from "node:util";
import { ClienteRemoto } from "./cliente-remoto.mjs";
import { pedirPorTerminal } from "./entrada.mjs";
import { ErrorEtiquetaRetirada, ErrorLector, ErrorProvision, ErrorUso, SALIDA } from "./errores.mjs";
import { FuenteMaestra, VARIABLE_MAESTRA } from "./fuente-claves.mjs";
import { FuenteRemota } from "./fuente-remota.mjs";
import { elegirLector } from "./lector.mjs";
import { abrirSistemaPcsc } from "./lector-pcsc.mjs";
import { BASE_DE_ENSAYO, sdmDeUrl, urlDeNdef } from "./ndef.mjs";
import { Ntag424 } from "./ntag424.mjs";
import { provisionar } from "./provision.mjs";
import { anotar } from "./registro.mjs";
import { crearSistemaSimulado, ESCENARIOS, MAESTRA_DE_ENSAYO } from "./simulacion.mjs";
import { hex } from "../../../supabase/functions/_shared/sdm.ts";

export const VERSION_HERRAMIENTA = "ops-provision/1";
const REGISTRO_POR_DEFECTO = "registro-provision.jsonl";
const INTENTOS_POR_ETIQUETA = 3;

const OPCIONES = {
  base: { type: "string" },
  ref: { type: "string" },
  epoca: { type: "string" },
  "epoca-anterior": { type: "string" },
  lector: { type: "string" },
  espera: { type: "string" },
  registro: { type: "string" },
  operario: { type: "string" },
  lote: { type: "string" },
  cuantas: { type: "string" },
  simulado: { type: "boolean" },
  simular: { type: "string" },
  reconfigurar: { type: "boolean" },
  remoto: { type: "boolean" },
  servidor: { type: "string" },
  "clave-api": { type: "string" },
  correo: { type: "string" },
  tipo: { type: "string" },
  sede: { type: "string" },
  zona: { type: "string" },
  trabajador: { type: "string" },
  nombre: { type: "string" },
  sustituye: { type: "string" },
  reserva: { type: "boolean" },
  reprovisionar: { type: "boolean" },
  json: { type: "boolean" },
  ayuda: { type: "boolean", short: "h" },
};

export const AYUDA = `Herramienta de provisión de etiquetas NTAG 424 DNA de OpskrOn.

Uso:
  node aprovisionar.mjs detectar    [--lector <parte del nombre>] [--espera <s>]
  node aprovisionar.mjs provisionar --base <https://…> [--ref <id>] [--epoca <1-255>] [opciones]
  node aprovisionar.mjs verificar   [--epoca <1-255>] [--lector …] [--espera <s>]
  node aprovisionar.mjs ayuda

La clave maestra del cliente se lee de la variable de entorno ${VARIABLE_MAESTRA} (32 cifras hexadecimales). No se admite por línea de órdenes
y nunca se muestra.

Modo remoto (--remoto): sin clave maestra en este ordenador. Inicias sesión como instalador autorizado de la empresa y el servidor entrega, por
etiqueta, las claves de esa etiqueta y la dirección que se graba. La contraseña y el código del segundo factor se piden por la terminal.
  node aprovisionar.mjs provisionar --remoto --servidor <https://…> --clave-api <clave pública> --correo <correo> \
        --tipo placa --sede <id de la sede> [--zona <id>] [--nombre <texto>] [--cuantas <n>] [--reserva] [--reprovisionar]
  node aprovisionar.mjs provisionar --remoto … --tipo tarjeta --trabajador <id de la persona> [--sustituye <id de la etiqueta>]
  node aprovisionar.mjs verificar   --remoto --servidor … --clave-api … --correo …
  Las opciones --servidor, --clave-api y --correo pueden ir en OPS_SERVIDOR_URL, OPS_CLAVE_API y OPS_INSTALADOR_CORREO (no son secretos).
  --base, --ref, --epoca y --epoca-anterior no se usan: la dirección y la época las decide el servidor.

Opciones de provisionar:
  --base <url>             Dirección https de las placas, sin barra final ni parámetros. Obligatoria con etiquetas reales.
  --ref <id>               Identificador de la placa que va en la ruta de la URL (opcional; solo con una etiqueta).
  --epoca <n>              Época de las claves nuevas, de 1 a 255 (por defecto 1).
  --epoca-anterior <n>     Época con la que ya estaba provisionada la etiqueta, si la reprovisionas. Sin ella se supone de fábrica.
  --cuantas <n>            Provisiona n etiquetas seguidas, esperando a que apoyes cada una (por defecto 1).
  --reconfigurar           Si la etiqueta ya tiene estas claves pero otra configuración, la rehace (pone el contador a cero).
  --registro <archivo>     Archivo donde se anota el resultado de cada etiqueta, sin claves (por defecto ${REGISTRO_POR_DEFECTO}).
  --operario <texto>       Quién instala, para el registro.
  --lote <texto>           Lote de etiquetas, para el registro.
Opciones del modo remoto:
  --remoto                 Usa el servidor en lugar de la clave maestra local.
  --servidor <url>         Dirección https de tu proyecto de OpskrOn.
  --clave-api <clave>      Clave pública (anon) del proyecto. No es secreta, pero el servidor la pide.
  --correo <correo>        Tu cuenta de instalador. La contraseña se pide por la terminal.
  --tipo <placa|tarjeta>   Qué es la etiqueta: placa de una sede o tarjeta de una persona.
  --sede <id>              Con una placa: la sede donde se instala.
  --zona <id>              Con una placa: la zona de la sede (opcional).
  --trabajador <id>        Con una tarjeta: la persona de la empresa a la que pertenece (su identificador de trabajador).
  --nombre <texto>         Nombre de la etiqueta en la consola (con varias, se numeran).
  --sustituye <id>         Con una etiqueta nueva: la etiqueta de la misma sede o persona a la que reemplaza, que queda revocada.
  --reserva                La etiqueta queda «en reserva» (repuesto) en lugar de activa.
  --reprovisionar          Vuelve a preparar una etiqueta ya activa (época siguiente): sus lecturas anteriores dejan de valer.
Opciones comunes:
  --lector <texto>         Parte del nombre del lector, si hay varios.
  --espera <s>             Segundos de espera a que apoyes la etiqueta (por defecto 60).
  --json                   Escribe el resultado de cada etiqueta como una línea JSON en la salida estándar.
  --simulado               Usa un lector y etiquetas simuladas: practica sin hardware. No toca ninguna etiqueta real.
  --simular <escenario>    Con --simulado, un fallo preparado: ${Object.keys(ESCENARIOS).join(", ")}.

Códigos de salida: 0 correcto; 1 uso o entorno; 2 etiqueta (otras claves o no es NTAG 424 DNA); 3 lector; 4 etiqueta retirada o ausente;
5 la etiqueta contestó algo inesperado o la verificación falló; 6 el servidor no atendió la orden (sin conexión, sesión o permiso, o un límite de ritmo).
`;

/** Entrada principal. Devuelve el código de salida. */
export async function main(argv, deps = {}) {
  const d = {
    entorno: process.env,
    salida: (t) => process.stdout.write(t),
    errores: (t) => process.stderr.write(t),
    abrirPcsc: abrirSistemaPcsc,
    ahora: () => new Date(),
    fetch: globalThis.fetch,
    pedir: pedirPorTerminal,
    ...deps,
  };
  try {
    return await ejecutar(argv, d);
  } catch (e) {
    if (e instanceof ErrorProvision) {
      d.errores(`ERROR (${e.codigo}): ${e.message}\n`);
      return e.salida;
    }
    d.errores(`ERROR inesperado: ${e?.message ?? e}\nSi se repite, avisa al equipo con el texto de arriba y la orden que ejecutaste.\n`);
    return SALIDA.PROTOCOLO;
  }
}

function leerOpciones(argv) {
  for (const a of argv) {
    if (/^--(contrase(n|ñ)a|password|passwd|clave-de-acceso|codigo|código|totp|token)(=|$)/i.test(a)) {
      throw new ErrorUso("secreto_por_linea", "La contraseña, el código del segundo factor y los tokens no se pasan por línea de órdenes: la herramienta los pide por la terminal.");
    }
    if (/^--(clave|maestra|master|key)(=|$)/i.test(a)) {
      throw new ErrorUso("maestra_por_linea", `La clave maestra no se pasa por línea de órdenes, para que no quede en el historial del terminal. Defínela con la variable de entorno ${VARIABLE_MAESTRA}.`);
    }
  }
  let r;
  try {
    r = parseArgs({ args: argv, options: OPCIONES, allowPositionals: true, strict: true });
  } catch (e) {
    throw new ErrorUso("argumentos_no_validos", `${traducirErrorDeArgumentos(e)}\nEjecuta «ayuda» para ver las opciones.`, { causa: e });
  }
  return r;
}

function traducirErrorDeArgumentos(e) {
  const m = String(e.message);
  const nombre = /'(--?[\w-]+)/.exec(m)?.[1];
  if (e.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION") return `Opción desconocida: ${nombre ?? m}.`;
  if (e.code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE") return `Falta el valor de la opción ${nombre ?? ""}.`;
  return `Argumentos no válidos: ${m}`;
}

function entero(valor, nombre, { min, max, porDefecto }) {
  if (valor === undefined) return porDefecto;
  if (!/^\d+$/.test(valor)) throw new ErrorUso("numero_no_valido", `El valor de --${nombre} debe ser un número entero entre ${min} y ${max}.`);
  const n = Number(valor);
  if (n < min || n > max) throw new ErrorUso("numero_fuera_de_rango", `El valor de --${nombre} debe estar entre ${min} y ${max}.`);
  return n;
}

async function ejecutar(argv, d) {
  const { values: v, positionals } = leerOpciones(argv);
  const orden = positionals[0] ?? (v.ayuda ? "ayuda" : null);
  if (v.ayuda || orden === "ayuda" || orden === null) {
    d.salida(AYUDA);
    return orden === null && !v.ayuda ? SALIDA.USO : SALIDA.OK;
  }
  if (positionals.length > 1) throw new ErrorUso("argumentos_sobrantes", `Sobra «${positionals[1]}». Cada orden va sola, con sus opciones precedidas por --.`);
  if (!["detectar", "provisionar", "verificar"].includes(orden)) throw new ErrorUso("orden_desconocida", `La orden «${orden}» no existe. Las órdenes son detectar, provisionar y verificar.`);
  if (v.simular && !v.simulado) throw new ErrorUso("simular_sin_simulado", "--simular solo se usa junto a --simulado.");
  if (v.simular && !(v.simular in ESCENARIOS)) throw new ErrorUso("escenario_desconocido", `Escenario desconocido «${v.simular}». Los hay: ${Object.keys(ESCENARIOS).join(", ")}.`);

  const ctx = {
    d,
    v,
    json: v.json === true,
    simulado: v.simulado === true,
    remoto: v.remoto === true,
    espera: entero(v.espera, "espera", { min: 1, max: 600, porDefecto: 60 }),
    epoca: entero(v.epoca, "epoca", { min: 1, max: 255, porDefecto: 1 }),
  };
  ctx.info = (t) => (ctx.json ? d.errores(`${t}\n`) : d.salida(`${t}\n`));
  validarModoRemoto(ctx, orden);
  if (orden === "detectar") {
    if (ctx.simulado) ctx.fuente = obtenerFuente(ctx); // solo la simulación la necesita, para preparar etiquetas ya provisionadas
    return detectar(ctx);
  }
  if (ctx.remoto) {
    ctx.destino = destinoRemoto(ctx, orden);
    try {
      await iniciarSesionRemota(ctx);
      return await (orden === "provisionar" ? provisionarOrden(ctx) : verificarOrden(ctx));
    } finally {
      ctx.fuente?.limpiar();
      ctx.cliente?.cerrarSesion();
    }
  }
  ctx.fuente = obtenerFuente(ctx);
  return orden === "provisionar" ? provisionarOrden(ctx) : verificarOrden(ctx);
}

// -----------------------------------------------------------------------------------------------------------------------------------
// modo remoto
// -----------------------------------------------------------------------------------------------------------------------------------

const OPCIONES_SOLO_REMOTO = ["servidor", "clave-api", "correo", "tipo", "sede", "zona", "trabajador", "nombre", "sustituye", "reserva", "reprovisionar"];
const OPCIONES_NO_REMOTO = ["base", "ref", "epoca", "epoca-anterior"];
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarModoRemoto(ctx, orden) {
  const { v } = ctx;
  if (!ctx.remoto) {
    for (const o of OPCIONES_SOLO_REMOTO) if (v[o] !== undefined) throw new ErrorUso("solo_con_remoto", `--${o} solo se usa junto a --remoto.`);
    return;
  }
  if (orden === "detectar") throw new ErrorUso("remoto_no_aplica", "«detectar» no habla con el servidor: quita --remoto.");
  if (v.simular === "ya-provisionada") throw new ErrorUso("escenario_no_disponible_en_remoto", "El escenario «ya-provisionada» necesita la clave maestra y no existe con --remoto.");
  for (const o of OPCIONES_NO_REMOTO) {
    if (v[o] !== undefined) throw new ErrorUso("opcion_no_admitida_en_remoto", `--${o} no se usa con --remoto: ${o === "base" || o === "ref" ? "la dirección que se graba la fija el servidor" : "la época de las claves la decide el servidor"}.`);
  }
  if (orden === "verificar") {
    for (const o of ["tipo", "sede", "zona", "trabajador", "nombre", "sustituye", "reserva", "reprovisionar"]) {
      if (v[o] !== undefined) throw new ErrorUso("opcion_no_admitida_en_verificar", `--${o} no se usa con «verificar».`);
    }
  }
}

/** Opciones de la etiqueta que se pide al servidor. Se validan aquí, antes de pedir la contraseña, para no hacer esperar por un error de tecleo. */
function destinoRemoto(ctx, orden) {
  const { v } = ctx;
  if (orden === "verificar") return null;
  if (v.tipo !== "placa" && v.tipo !== "tarjeta") throw new ErrorUso("tipo_ausente", "Con --remoto hay que indicar qué es la etiqueta: --tipo placa o --tipo tarjeta.");
  for (const o of ["sede", "zona", "trabajador", "sustituye"]) {
    if (v[o] !== undefined && !ID.test(v[o])) throw new ErrorUso("id_no_valido", `--${o} es un identificador (el que muestra la consola), por ejemplo 3f2a9c1e-5b7d-4c2a-9e41-0a1b2c3d4e5f.`);
  }
  if (v.tipo === "placa") {
    if (v.sede === undefined) throw new ErrorUso("sede_ausente", "Una placa pertenece a una sede: indica --sede <identificador de la sede>.");
    if (v.trabajador !== undefined) throw new ErrorUso("opciones_incompatibles", "Una placa no tiene titular: quita --trabajador, o usa --tipo tarjeta.");
  } else {
    if (v.trabajador === undefined) throw new ErrorUso("trabajador_ausente", "Una tarjeta pertenece a una persona: indica --trabajador <identificador de la persona>.");
    if (v.sede !== undefined || v.zona !== undefined) throw new ErrorUso("opciones_incompatibles", "Una tarjeta es de una persona, no de una sede: quita --sede y --zona, o usa --tipo placa.");
  }
  const cuantas = entero(v.cuantas, "cuantas", { min: 1, max: 200, porDefecto: 1 });
  if (cuantas > 1 && (v.tipo === "tarjeta" || v.sustituye !== undefined)) {
    throw new ErrorUso("varias_no_admitidas", "Con varias etiquetas seguidas solo se admiten placas nuevas de una misma sede: cada tarjeta es de una persona y cada sustitución de una etiqueta.");
  }
  if (v.nombre !== undefined && (v.nombre.trim() === "" || v.nombre.length > 70)) throw new ErrorUso("nombre_no_valido", "El nombre de la etiqueta tiene de 1 a 70 caracteres.");
  return { tipo: v.tipo, sede_id: v.sede, zona_id: v.zona, worker_ref: v.trabajador, sustituye: v.sustituye, nombre: v.nombre, estado_final: v.reserva ? "reserva" : "activa", reprovisionar: v.reprovisionar === true };
}

/** Datos de la etiqueta número n de las que se preparan seguidas: con varias, el nombre lleva su número. */
const destinoDeEtiqueta = (destino, n, total) => {
  const d = {};
  for (const [k, x] of Object.entries(destino)) if (x !== undefined) d[k] = x;
  if (d.nombre !== undefined && total > 1) d.nombre = `${d.nombre} ${n}`;
  return d;
};

async function iniciarSesionRemota(ctx) {
  const { d, v } = ctx;
  const servidor = v.servidor ?? d.entorno.OPS_SERVIDOR_URL;
  const claveApi = v["clave-api"] ?? d.entorno.OPS_CLAVE_API;
  const correo = (v.correo ?? d.entorno.OPS_INSTALADOR_CORREO ?? "").trim();
  if (!servidor) throw new ErrorUso("servidor_ausente", "Falta la dirección del servidor: --servidor https://… (o la variable OPS_SERVIDOR_URL).");
  if (!correo) throw new ErrorUso("correo_ausente", "Falta tu correo de instalador: --correo (o la variable OPS_INSTALADOR_CORREO).");
  const cliente = new ClienteRemoto({ servidor, claveApi, fetch: d.fetch, ahora: () => d.ahora().getTime() });
  ctx.cliente = cliente;
  ctx.fuente = new FuenteRemota(cliente, { ahora: () => d.ahora().getTime() });
  const contrasena = await d.pedir({ texto: `Contraseña de ${correo} (no se ve): `, secreto: true });
  await cliente.iniciarSesion({ correo, contrasena, pedirCodigo: () => d.pedir({ texto: "Código de 6 cifras de tu aplicación autenticadora: ", secreto: false }) });
  ctx.info(`Sesión iniciada en ${cliente.servidor} como ${correo}, con segundo factor.`);
}

function obtenerFuente(ctx) {
  const { d, simulado } = ctx;
  if (simulado && (d.entorno[VARIABLE_MAESTRA] ?? "").trim() === "") {
    ctx.info(`AVISO: modo simulado sin ${VARIABLE_MAESTRA}: se usa una clave maestra de ensayo pública. No sirve para etiquetas reales.`);
    return FuenteMaestra.desdeEntorno({ [VARIABLE_MAESTRA]: MAESTRA_DE_ENSAYO }, { permitirDeEnsayo: true });
  }
  return FuenteMaestra.desdeEntorno(d.entorno, { permitirDeEnsayo: simulado });
}

async function abrirSistema(ctx) {
  const { d, v, simulado } = ctx;
  if (simulado) {
    return crearSistemaSimulado({ cuantas: entero(v.cuantas, "cuantas", { min: 1, max: 200, porDefecto: 1 }), escenario: v.simular ?? null, fuente: ctx.fuente, epoca: ctx.epoca, base: v.base ?? BASE_DE_ENSAYO });
  }
  return d.abrirPcsc();
}

async function conLector(ctx, trabajo) {
  const sistema = await abrirSistema(ctx);
  try {
    const lector = elegirLector(await sistema.listar(), ctx.v.lector ?? null);
    return await trabajo(lector);
  } finally {
    await sistema.cerrar();
  }
}

const hexMayus = (b) => hex(b).toUpperCase();
const descripcionDelCircuito = (hw) => `circuito NXP tipo ${hw.tipo}, subtipo ${hw.subtipo}, versión ${hw.mayor}.${hw.menor}`;

// -----------------------------------------------------------------------------------------------------------------------------------
// detectar
// -----------------------------------------------------------------------------------------------------------------------------------

async function detectar(ctx) {
  const { d, v, simulado } = ctx;
  const sistema = await abrirSistema({ ...ctx, v: { ...v, cuantas: "1" } });
  try {
    const lectores = await sistema.listar();
    if (lectores.length === 0) throw elegirLectorVacio();
    ctx.info(`Lectores encontrados (${lectores.length}):`);
    for (const l of lectores) ctx.info(`  - ${l.nombre}`);
    const lector = elegirLector(lectores, v.lector ?? null);
    ctx.info(`Lector elegido: ${lector.nombre}`);
    if (simulado) await lector.esperarEtiqueta(1000);
    else await lector.esperarEtiqueta(entero(v.espera, "espera", { min: 1, max: 600, porDefecto: 3 }) * 1000);
    if (!(await lector.hayEtiqueta())) {
      ctx.info("No hay ninguna etiqueta apoyada en el lector.");
      return SALIDA.OK;
    }
    const tarjeta = await lector.conectar();
    try {
      const nt = new Ntag424(tarjeta);
      await nt.seleccionarAplicacion();
      const version = await nt.obtenerVersion();
      ctx.info(`Etiqueta detectada: UID ${hexMayus(version.uid)}, ${descripcionDelCircuito(version.hw)}.`);
      if (tarjeta.atr?.length) ctx.info(`ATR: ${hexMayus(tarjeta.atr)}.`);
      if (ctx.json) d.salida(`${JSON.stringify({ lector: lector.nombre, uid: hex(version.uid), chip: version.hw })}\n`);
    } finally {
      await tarjeta.desconectar();
    }
    return SALIDA.OK;
  } finally {
    await sistema.cerrar();
  }
}

function elegirLectorVacio() {
  try {
    elegirLector([], null);
  } catch (e) {
    return e;
  }
  return new ErrorLector("sin_lector", "No hay ningún lector conectado.");
}

// -----------------------------------------------------------------------------------------------------------------------------------
// provisionar
// -----------------------------------------------------------------------------------------------------------------------------------

async function provisionarOrden(ctx) {
  const { d, v, simulado, remoto } = ctx;
  const cuantas = entero(v.cuantas, "cuantas", { min: 1, max: 200, porDefecto: 1 });
  const epocaAnterior = remoto || v["epoca-anterior"] === undefined ? null : entero(v["epoca-anterior"], "epoca-anterior", { min: 1, max: 255, porDefecto: null });
  if (!remoto && !simulado && v.base === undefined) {
    throw new ErrorUso("base_obligatoria", `Con etiquetas reales hay que indicar la dirección que se graba con --base https://… (la de ensayo es ${BASE_DE_ENSAYO}, que no abre ninguna página). Indícala aunque sea la de ensayo.`);
  }
  if (v.ref !== undefined && cuantas > 1) throw new ErrorUso("ref_con_varias", "--ref identifica una sola placa: no se combina con --cuantas mayor que 1.");
  const base = v.base ?? BASE_DE_ENSAYO;
  if (!remoto && /^https:\/\/[^/]*\.invalid(\/|$)/i.test(base)) {
    ctx.info("AVISO: la dirección termina en .invalid: es de ensayo y la etiqueta no abrirá ninguna página real.");
  }
  const registro = v.registro ?? REGISTRO_POR_DEFECTO;
  const comun = remoto
    ? { orden: "provisionar", modo: "remoto", lote: v.lote, operario: v.operario, simulado: simulado || undefined }
    : { orden: "provisionar", lote: v.lote, operario: v.operario, simulado: simulado || undefined, epoca: ctx.epoca, epoca_anterior: epocaAnterior ?? undefined };

  return conLector(ctx, async (lector) => {
    ctx.info(`Lector: ${lector.nombre}`);
    let hechas = 0;
    for (let n = 1; n <= cuantas; n++) {
      ctx.info(cuantas > 1 ? `\nEtiqueta ${n} de ${cuantas}. Apóyala en el lector (espero hasta ${ctx.espera} s).` : `Apoya la etiqueta en el lector (espero hasta ${ctx.espera} s).`);
      let uidVisto = null;
      let anotado = false;
      const pasos = [];
      try {
        const alPaso = (p) => {
          pasos.push(p.paso);
          if (p.datos?.uid) uidVisto = p.datos.uid;
          ctx.info(`  - ${p.texto}`);
        };
        const parametros = remoto
          ? { fuente: ctx.fuente, preparar: (e) => ctx.fuente.iniciar(e.uid, destinoDeEtiqueta(ctx.destino, n, cuantas), { alAviso: ctx.info }), reconfigurar: v.reconfigurar === true, alPaso }
          : { fuente: ctx.fuente, base, ref: v.ref ?? null, epoca: ctx.epoca, epocaAnterior, reconfigurar: v.reconfigurar === true, alPaso };
        const r = await provisionarConReintentos(ctx, lector, parametros);
        let activada = null;
        if (remoto) {
          // La etiqueta está grabada y comprobada; solo el servidor la activa, y lo hace si el mensaje que acaba de emitir verifica con las claves nuevas.
          const concesion = ctx.fuente.concesion;
          try {
            activada = await ctx.fuente.cerrar();
          } catch (e) {
            if (e instanceof ErrorProvision) {
              e.message += "\nLa etiqueta quedó grabada pero el servidor no la activó: no ficha todavía. Repite la misma orden con la misma etiqueta y se reanuda.";
              anotar(registro, { ...comun, resultado: "error", codigo: e.codigo, mensaje: e.message, uid: r.uid, epoca: r.epoca, concesion, lector: lector.nombre, pasos }, { ahora: d.ahora });
              anotado = true;
            }
            throw e;
          }
        }
        hechas++;
        anotar(registro, { ...comun, ...(remoto ? { epoca: r.epoca, concesion: activada.concesion } : {}), resultado: r.estado, uid: r.uid, version_clave: r.version_clave, contador_verificacion: r.contador_verificacion, url_plantilla: r.url_plantilla, lector: lector.nombre, pasos }, { ahora: d.ahora });
        const frase = r.estado === "ya_provisionada" ? "YA ESTABA PROVISIONADA con estas claves y su configuración es correcta; no se tocó." : "PROVISIONADA y verificada.";
        ctx.info(`RESULTADO: ${frase} UID ${r.uid.toUpperCase()}, época ${r.epoca}, lectura de verificación con contador ${r.contador_verificacion}.`);
        if (remoto) ctx.info(`El servidor la ha activado (estado: ${activada.estado === "reserva" ? "en reserva" : "activa"}). Ya ficha${activada.estado === "reserva" ? " en cuanto se active desde la consola" : ""}.`);
        if (ctx.json) d.salida(`${JSON.stringify({ resultado: r.estado, uid: r.uid, epoca: r.epoca, version_clave: r.version_clave, contador_verificacion: r.contador_verificacion, url_plantilla: r.url_plantilla, ...(remoto ? { servidor: activada.estado, concesion: activada.concesion } : {}) })}\n`);
      } catch (e) {
        if (remoto) await ctx.fuente.anular(e instanceof ErrorEtiquetaRetirada ? "abandono" : "error_herramienta");
        if (e instanceof ErrorProvision && !anotado) {
          anotar(registro, { ...comun, resultado: "error", codigo: e.codigo, mensaje: e.message, uid: uidVisto ?? undefined, lector: lector.nombre, pasos }, { ahora: d.ahora });
        }
        if (n > 1 || hechas > 0) ctx.info(`Etiquetas provisionadas antes del error: ${hechas}.`);
        throw e;
      }
      if (n < cuantas) {
        ctx.info("Retira la etiqueta del lector.");
        await lector.esperarRetirada(ctx.espera * 1000);
      }
    }
    ctx.info(`\nRegistro anotado en ${registro} (sin claves).`);
    return SALIDA.OK;
  });
}

/** Espera la etiqueta, la provisiona y, si se aparta a mitad, la espera de nuevo y reanuda (hasta INTENTOS_POR_ETIQUETA veces). */
async function provisionarConReintentos(ctx, lector, parametros) {
  let ultimo;
  for (let intento = 1; intento <= INTENTOS_POR_ETIQUETA; intento++) {
    if (!(await lector.esperarEtiqueta(ctx.espera * 1000))) {
      throw ultimo ?? new ErrorEtiquetaRetirada("sin_etiqueta", `No se apoyó ninguna etiqueta en ${ctx.espera} segundos. Apóyala en el lector y ejecuta de nuevo.`);
    }
    const tarjeta = await lector.conectar();
    try {
      return await provisionar({ tarjeta, ...parametros });
    } catch (e) {
      if (!(e instanceof ErrorEtiquetaRetirada)) throw e;
      ultimo = e;
      if (intento < INTENTOS_POR_ETIQUETA) ctx.info(`  ! ${e.message} (intento ${intento} de ${INTENTOS_POR_ETIQUETA}; espero a que la apoyes de nuevo)`);
    } finally {
      await tarjeta.desconectar().catch(() => {});
    }
  }
  throw new ErrorEtiquetaRetirada("etiqueta_retirada_repetida", `La etiqueta se apartó del lector ${INTENTOS_POR_ETIQUETA} veces seguidas. Prueba con otro sitio del lector o con otra etiqueta: lo ya grabado se conserva y al repetir la orden continúa.`, { causa: ultimo });
}

// -----------------------------------------------------------------------------------------------------------------------------------
// verificar
// -----------------------------------------------------------------------------------------------------------------------------------

async function verificarOrden(ctx) {
  const { d, v, simulado } = ctx;
  const registro = v.registro ?? REGISTRO_POR_DEFECTO;
  return conLector(ctx, async (lector) => {
    ctx.info(`Lector: ${lector.nombre}\nApoya la etiqueta en el lector (espero hasta ${ctx.espera} s).`);
    if (!(await lector.esperarEtiqueta(ctx.espera * 1000))) throw new ErrorEtiquetaRetirada("sin_etiqueta", `No se apoyó ninguna etiqueta en ${ctx.espera} segundos.`);
    const tarjeta = await lector.conectar();
    try {
      const nt = new Ntag424(tarjeta);
      await nt.seleccionarAplicacion();
      const version = await nt.obtenerVersion();
      const url = urlDeNdef(await nt.leerFicheroNdef());
      const sdm = url === null ? null : sdmDeUrl(url);
      const comun = { orden: "verificar", epoca: ctx.epoca, uid: hex(version.uid), lector: lector.nombre, lote: v.lote, operario: v.operario, simulado: simulado || undefined };
      if (sdm === null) {
        anotar(registro, { ...comun, resultado: "sin_mensaje" }, { ahora: d.ahora });
        ctx.info("RESULTADO: la etiqueta no trae el mensaje dinámico de OpskrOn (está sin provisionar o no lleva SDM).");
        return SALIDA.PROTOCOLO;
      }
      if (ctx.remoto) return await verificarRemoto(ctx, { sdm, comun, registro, version, url });
      const r = await ctx.fuente.verificar(sdm, ctx.epoca);
      const ok = r.valido && hex(r.uid) === hex(version.uid);
      anotar(registro, { ...comun, resultado: ok ? "valida" : "no_valida", contador_verificacion: r.valido ? r.contador : undefined, codigo: r.valido ? undefined : r.motivo, url_plantilla: url.slice(0, url.indexOf("?")) }, { ahora: d.ahora });
      if (ok) {
        ctx.info(`RESULTADO: el mensaje de la etiqueta es válido para el servidor. UID ${hexMayus(r.uid)}, época ${ctx.epoca}, contador ${r.contador}.`);
        if (ctx.json) d.salida(`${JSON.stringify({ resultado: "valida", uid: hex(r.uid), contador: r.contador })}\n`);
        return SALIDA.OK;
      }
      ctx.info(`RESULTADO: el servidor NO valida el mensaje de la etiqueta (${r.valido ? "UID distinto" : r.motivo}). Comprueba la clave maestra y la época.`);
      return SALIDA.PROTOCOLO;
    } finally {
      await tarjeta.desconectar().catch(() => {});
    }
  });
}

/** «verificar» con --remoto: el servidor comprueba el mensaje que la etiqueta acaba de emitir, sin activarla ni consumir su contador. */
async function verificarRemoto(ctx, { sdm, comun, registro, version, url }) {
  const { d } = ctx;
  const r = await ctx.cliente.comprobar({ sdm });
  const autentica = ["valido", "placa_en_provision", "placa_en_reserva"].includes(r.resultado);
  const mismoUid = autentica && r.uid === hex(version.uid);
  const ok = autentica && mismoUid;
  const estados = { valido: "activa", placa_en_provision: "en provisión (todavía no activa)", placa_en_reserva: "en reserva", placa_revocada: "revocada", placa_retirada: "retirada", epoca_antigua: "de una época anterior", mac_invalido: "no verifica", formato: "mensaje mal formado" };
  anotar(registro, { ...comun, modo: "remoto", resultado: ok ? "valida" : "no_valida", epoca: r.epoca ?? undefined, contador_verificacion: ok ? r.contador : undefined, codigo: ok ? undefined : r.resultado, url_plantilla: url.slice(0, url.indexOf("?")) }, { ahora: d.ahora });
  if (ok) {
    ctx.info(`RESULTADO: el servidor reconoce la etiqueta: ${estados[r.resultado]}. UID ${r.uid.toUpperCase()}, época ${r.epoca}, contador ${r.contador}.`);
    if (ctx.json) d.salida(`${JSON.stringify({ resultado: "valida", estado_servidor: r.resultado, uid: r.uid, contador: r.contador, epoca: r.epoca })}\n`);
    return SALIDA.OK;
  }
  ctx.info(`RESULTADO: el servidor NO acepta el mensaje de la etiqueta (${estados[r.resultado] ?? r.resultado}${autentica && !mismoUid ? ", UID distinto" : ""}).`);
  return SALIDA.PROTOCOLO;
}
