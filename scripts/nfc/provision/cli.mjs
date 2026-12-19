// Línea de órdenes de la herramienta de provisión de etiquetas NTAG 424 DNA. Todo lo que toca el mundo exterior (entorno, salida, lectores,
// reloj) se inyecta en `deps`, de modo que las pruebas recorren el programa completo sin hardware ni procesos hijos.
//
// Órdenes:
//   detectar     lista los lectores y dice qué etiqueta hay apoyada (UID y tipo de circuito), sin modificarla.
//   provisionar  graba las claves de la etiqueta y el mensaje dinámico, y verifica el resultado leyendo la etiqueta.
//   verificar    lee la etiqueta como un teléfono y comprueba su mensaje con el verificador del servidor, sin modificarla.
//   ayuda        muestra este resumen.
import { parseArgs } from "node:util";
import { ErrorEtiquetaRetirada, ErrorLector, ErrorProvision, ErrorUso, SALIDA } from "./errores.mjs";
import { FuenteMaestra, VARIABLE_MAESTRA } from "./fuente-claves.mjs";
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
Opciones comunes:
  --lector <texto>         Parte del nombre del lector, si hay varios.
  --espera <s>             Segundos de espera a que apoyes la etiqueta (por defecto 60).
  --json                   Escribe el resultado de cada etiqueta como una línea JSON en la salida estándar.
  --simulado               Usa un lector y etiquetas simuladas: practica sin hardware. No toca ninguna etiqueta real.
  --simular <escenario>    Con --simulado, un fallo preparado: ${Object.keys(ESCENARIOS).join(", ")}.

Códigos de salida: 0 correcto; 1 uso o entorno; 2 etiqueta (otras claves o no es NTAG 424 DNA); 3 lector; 4 etiqueta retirada o ausente;
5 la etiqueta contestó algo inesperado o la verificación falló.
`;

/** Entrada principal. Devuelve el código de salida. */
export async function main(argv, deps = {}) {
  const d = {
    entorno: process.env,
    salida: (t) => process.stdout.write(t),
    errores: (t) => process.stderr.write(t),
    abrirPcsc: abrirSistemaPcsc,
    ahora: () => new Date(),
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
    espera: entero(v.espera, "espera", { min: 1, max: 600, porDefecto: 60 }),
    epoca: entero(v.epoca, "epoca", { min: 1, max: 255, porDefecto: 1 }),
  };
  ctx.info = (t) => (ctx.json ? d.errores(`${t}\n`) : d.salida(`${t}\n`));
  if (orden === "detectar") {
    if (ctx.simulado) ctx.fuente = obtenerFuente(ctx); // solo la simulación la necesita, para preparar etiquetas ya provisionadas
    return detectar(ctx);
  }
  ctx.fuente = obtenerFuente(ctx);
  return orden === "provisionar" ? provisionarOrden(ctx) : verificarOrden(ctx);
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
  const { d, v, simulado } = ctx;
  const cuantas = entero(v.cuantas, "cuantas", { min: 1, max: 200, porDefecto: 1 });
  const epocaAnterior = v["epoca-anterior"] === undefined ? null : entero(v["epoca-anterior"], "epoca-anterior", { min: 1, max: 255, porDefecto: null });
  if (!simulado && v.base === undefined) {
    throw new ErrorUso("base_obligatoria", `Con etiquetas reales hay que indicar la dirección que se graba con --base https://… (la de ensayo es ${BASE_DE_ENSAYO}, que no abre ninguna página). Indícala aunque sea la de ensayo.`);
  }
  if (v.ref !== undefined && cuantas > 1) throw new ErrorUso("ref_con_varias", "--ref identifica una sola placa: no se combina con --cuantas mayor que 1.");
  const base = v.base ?? BASE_DE_ENSAYO;
  if (/^https:\/\/[^/]*\.invalid(\/|$)/i.test(base)) {
    ctx.info("AVISO: la dirección termina en .invalid: es de ensayo y la etiqueta no abrirá ninguna página real.");
  }
  const registro = v.registro ?? REGISTRO_POR_DEFECTO;
  const comun = { orden: "provisionar", lote: v.lote, operario: v.operario, simulado: simulado || undefined, epoca: ctx.epoca, epoca_anterior: epocaAnterior ?? undefined };

  return conLector(ctx, async (lector) => {
    ctx.info(`Lector: ${lector.nombre}`);
    let hechas = 0;
    for (let n = 1; n <= cuantas; n++) {
      ctx.info(cuantas > 1 ? `\nEtiqueta ${n} de ${cuantas}. Apóyala en el lector (espero hasta ${ctx.espera} s).` : `Apoya la etiqueta en el lector (espero hasta ${ctx.espera} s).`);
      let uidVisto = null;
      const pasos = [];
      try {
        const r = await provisionarConReintentos(ctx, lector, {
          fuente: ctx.fuente,
          base,
          ref: v.ref ?? null,
          epoca: ctx.epoca,
          epocaAnterior,
          reconfigurar: v.reconfigurar === true,
          alPaso: (p) => {
            pasos.push(p.paso);
            if (p.datos?.uid) uidVisto = p.datos.uid;
            ctx.info(`  - ${p.texto}`);
          },
        });
        hechas++;
        anotar(registro, { ...comun, resultado: r.estado, uid: r.uid, version_clave: r.version_clave, contador_verificacion: r.contador_verificacion, url_plantilla: r.url_plantilla, lector: lector.nombre, pasos }, { ahora: d.ahora });
        const frase = r.estado === "ya_provisionada" ? "YA ESTABA PROVISIONADA con estas claves y su configuración es correcta; no se tocó." : "PROVISIONADA y verificada.";
        ctx.info(`RESULTADO: ${frase} UID ${r.uid.toUpperCase()}, época ${r.epoca}, lectura de verificación con contador ${r.contador_verificacion}.`);
        if (ctx.json) d.salida(`${JSON.stringify({ resultado: r.estado, uid: r.uid, epoca: r.epoca, version_clave: r.version_clave, contador_verificacion: r.contador_verificacion, url_plantilla: r.url_plantilla })}\n`);
      } catch (e) {
        if (e instanceof ErrorProvision) {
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
