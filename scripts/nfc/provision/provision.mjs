// Provisión de una etiqueta NTAG 424 DNA: de las claves de fábrica a las cinco claves propias de la etiqueta y al mensaje dinámico (SDM) de
// OpskrOn, con verificación posterior leyendo la etiqueta como lo haría un teléfono. Es la contrapartida con lector real de provision.ts
// (supabase/functions/_shared), que se ejercita con una placa abstracta.
//
// Orden de las operaciones, pensado para que un corte en cualquier punto se pueda reanudar volviendo a apoyar la etiqueta:
//   1. Seleccionar la aplicación NDEF y leer la versión (tipo de circuito y UID).
//   2. Autenticarse con la clave 0 de partida (de fábrica, o la de la época anterior si se reprovisiona). Si no abre, probar la clave 0 nueva:
//      si abre, la etiqueta ya está provisionada con estas claves y solo se verifica. Si tampoco, se detiene sin más intentos.
//   3. Cambiar las claves 4, 3, 2 y 1. Antes de cada una se lee su versión: la que ya lleva la versión nueva se salta (un corte anterior).
//   4. Escribir el fichero NDEF con la URL y configurar SDM (ChangeFileSettings), que pone el contador de lecturas a cero.
//   5. Cambiar la clave 0 la última, porque con ella cambia la sesión: es la marca de «provisión terminada».
//   6. Verificar: autenticarse con la clave 0 nueva, comprobar ajustes, versiones y UID, y leer el fichero NDEF sin autenticar para comprobar el
//      mensaje con el verificador del servidor.
import { ajustesNdefSdm, diferenciasDeAjustes, FICHERO_NDEF } from "./ajustes.mjs";
import { ErrorEtiqueta, ErrorProtocolo, ErrorUso } from "./errores.mjs";
import { CLAVES_DE_FABRICA, versionDeEpoca } from "./fuente-claves.mjs";
import { construirNdef, sdmDeUrl, urlDeNdef } from "./ndef.mjs";
import { Ntag424 } from "./ntag424.mjs";
import { hex, iguales } from "../../../supabase/functions/_shared/sdm.ts";

/**
 * @param {object} p
 * @param {{ transmitir(apdu: Uint8Array): Promise<Uint8Array> }} p.tarjeta
 * @param {{ claves(uid: Uint8Array, epoca: number): Promise<Uint8Array[]>, verificar(sdm: string, epoca: number): Promise<any> }} p.fuente
 * @param {string} [p.base] dirección base de la URL (https://…)
 * @param {string | null} [p.ref] identificador de la placa que va en la ruta de la URL
 * @param {number} p.epoca época de las claves nuevas (1 a 255)
 * @param {number | null} [p.epocaAnterior] época con la que está provisionada la etiqueta si se reprovisiona; null si es de fábrica
 * @param {boolean} [p.reconfigurar] si la etiqueta ya está provisionada con estas claves pero con otra configuración, la rehace
 * @param {(paso: { paso: string, texto: string, datos?: Record<string, unknown> }) => void} [p.alPaso]
 * @param {(etiqueta: { uid: string }) => Promise<{ base: string, ref: string | null, epoca: number, epocaAnterior: number | null }>} [p.preparar]
 *   Modo remoto: en lugar de recibir la dirección y las épocas, las pide al servidor cuando ya se sabe el UID de la etiqueta. Con `preparar`, `base`,
 *   `ref`, `epoca` y `epocaAnterior` no se pasan.
 */
export async function provisionar({ tarjeta, fuente, base, ref = null, epoca, epocaAnterior = null, reconfigurar = false, alPaso = () => {}, generarAleatorio, preparar }) {
  let vNueva;
  let vVieja;
  let plantilla;
  const resolver = (p) => {
    ({ base, ref, epoca, epocaAnterior } = { ref: null, epocaAnterior: null, ...p });
    vNueva = versionDeEpoca(epoca);
    vVieja = epocaAnterior === null ? 0 : versionDeEpoca(epocaAnterior);
    if (epocaAnterior !== null && epocaAnterior === epoca) throw new ErrorUso("epoca_repetida", "La época anterior y la nueva son la misma: para reprovisionar hay que subir la época.");
    plantilla = construirNdef({ base, ref });
  };
  if (!preparar) resolver({ base, ref, epoca, epocaAnterior });
  const pasos = [];
  const paso = (id, texto, datos) => {
    pasos.push({ paso: id, texto });
    alPaso({ paso: id, texto, datos });
  };
  const nt = new Ntag424(tarjeta, generarAleatorio ? { generarAleatorio } : {});

  // 1. Reconocer la etiqueta ----------------------------------------------------------------------------------------------------------
  let version;
  try {
    await nt.seleccionarAplicacion();
    version = await nt.obtenerVersion();
  } catch (e) {
    if (e instanceof ErrorProtocolo && e.detalle?.sw !== undefined) {
      throw new ErrorEtiqueta("no_es_ntag424", `La etiqueta apoyada no es una NTAG 424 DNA: no tiene la aplicación NDEF de este circuito (${e.message}). Comprueba que usas una etiqueta del lote correcto.`, { causa: e });
    }
    throw e;
  }
  if (version.hw.tipo !== 0x04) throw new ErrorEtiqueta("no_es_ntag424", `El circuito de la etiqueta no es de la familia NTAG (tipo ${version.hw.tipo}). Comprueba que usas una NTAG 424 DNA.`);
  const uid = version.uid;
  paso("reconocer", `NTAG 424 DNA reconocida, UID ${hex(uid).toUpperCase()}.`, { uid: hex(uid) });
  if (preparar) resolver(await preparar({ uid: hex(uid) }));

  const nuevas = await fuente.claves(uid, epoca);
  const anteriores = epocaAnterior === null ? CLAVES_DE_FABRICA : await fuente.claves(uid, epocaAnterior);

  // 2. Autenticación con la clave 0: ¿de partida o ya nueva? ------------------------------------------------------------------------
  let yaProvisionada = false;
  if (await nt.autenticar(0, anteriores[0])) {
    paso("autenticar", epocaAnterior === null ? "Autenticada con la clave de fábrica." : `Autenticada con la clave de la época ${epocaAnterior}.`);
  } else {
    await nt.seleccionarAplicacion(); // tras un rechazo se empieza de nuevo
    if (!(await nt.autenticar(0, nuevas[0]))) {
      throw new ErrorEtiqueta(
        "claves_desconocidas",
        `La etiqueta ya está provisionada con otras claves: no se abre ni con ${epocaAnterior === null ? "la clave de fábrica" : `las claves de la época ${epocaAnterior}`} ni con las de la época ${epoca} de esta clave maestra. ` +
          "Puede pertenecer a otro cliente, tener otra época (indícala con --epoca-anterior) o estar bloqueada. La herramienta no prueba más claves para no agotar los intentos de la etiqueta.",
        { detalle: { intentos: 2 } },
      );
    }
    yaProvisionada = true;
    paso("autenticar", `La etiqueta ya está provisionada con las claves de la época ${epoca}.`);
  }

  // UID autenticado frente al de GetVersion: protege de un lector que mezcle etiquetas.
  const uidSeguro = await nt.obtenerUidTarjeta();
  if (!iguales(uidSeguro, uid)) throw new ErrorProtocolo("uid_distinto", "El UID de la etiqueta cambió durante la operación: había más de una etiqueta cerca del lector. Aparta las demás y repite.");

  let reconfigurada = false;
  if (!yaProvisionada) {
    // 3. Claves 4, 3, 2 y 1 --------------------------------------------------------------------------------------------------------
    for (const n of [4, 3, 2, 1]) {
      const v = await nt.versionDeClave(n);
      if (v === vNueva) {
        paso(`clave_${n}`, `Clave ${n}: ya tenía la versión nueva (un intento anterior se cortó); se deja.`);
        continue;
      }
      if (v !== vVieja) {
        throw new ErrorEtiqueta("version_de_clave_inesperada", `La clave ${n} de la etiqueta lleva la versión ${v} y se esperaba la ${vVieja} (de partida) o la ${vNueva} (nueva). No se toca nada más: revisa la época indicada.`);
      }
      await nt.cambiarClave(n, nuevas[n], anteriores[n], vNueva);
      paso(`clave_${n}`, `Clave ${n} cambiada.`);
    }
    // 4. Fichero NDEF y SDM ---------------------------------------------------------------------------------------------------------
    await configurarNdef(nt, plantilla);
    paso("configurar", `Fichero NDEF escrito y mensaje dinámico activado (${plantilla.urlPlantilla}).`);
    // 5. Clave 0 la última ----------------------------------------------------------------------------------------------------------
    await nt.cambiarClave(0, nuevas[0], null, vNueva);
    paso("clave_0", "Clave 0 cambiada: la provisión de claves terminó.");
  }

  // 6. Verificación -----------------------------------------------------------------------------------------------------------------
  let v = await verificar({ nt, fuente, uid, epoca, vNueva, plantilla, nuevas, autenticada: yaProvisionada, paso });
  if (yaProvisionada && v.diferencias.length > 0 && reconfigurar) {
    paso("reconfigurar", "La etiqueta ya estaba provisionada con otra configuración: se rehace con --reconfigurar (el contador de lecturas vuelve a cero).");
    await nt.seleccionarAplicacion();
    if (!(await nt.autenticar(0, nuevas[0]))) throw new ErrorProtocolo("no_abre_con_clave_nueva", "La etiqueta dejó de abrirse con la clave 0 nueva al reconfigurarla.");
    await configurarNdef(nt, plantilla);
    reconfigurada = true;
    v = await verificar({ nt, fuente, uid, epoca, vNueva, plantilla, nuevas, autenticada: false, paso });
  }
  if (v.diferencias.length > 0) {
    const lista = v.diferencias.map((d) => `  - ${d}`).join("\n");
    throw new ErrorProtocolo(
      yaProvisionada ? "ya_provisionada_con_diferencias" : "verificacion_fallida",
      `${yaProvisionada ? "La etiqueta ya estaba provisionada con estas claves, pero su configuración no es la esperada" : "La etiqueta se provisionó pero la verificación posterior encontró diferencias"}:\n${lista}\n` +
        (yaProvisionada ? "Para rehacer su configuración ejecuta de nuevo con --reconfigurar (solo si la etiqueta aún no está en servicio: el contador de lecturas vuelve a cero)." : "Vuelve a ejecutar el mismo comando: la herramienta reanuda y rehace lo que falte."),
      { detalle: { diferencias: v.diferencias } },
    );
  }
  return {
    estado: yaProvisionada && !reconfigurada ? "ya_provisionada" : "provisionada",
    uid: hex(uid),
    epoca,
    version_clave: vNueva,
    contador_verificacion: v.contador,
    url_plantilla: plantilla.urlPlantilla,
    chip: { hw: version.hw, sw: version.sw },
    pasos,
  };
}

/** Escribe el fichero NDEF con la URL y activa SDM. Hay que estar autenticado con la clave 0. */
async function configurarNdef(nt, plantilla) {
  await nt.escribirDatos(FICHERO_NDEF, 0, plantilla.bytes);
  await nt.cambiarAjustesFichero(FICHERO_NDEF, ajustesNdefSdm(plantilla));
}

/**
 * Comprueba la etiqueta ya provisionada. Con sesión de la clave 0 nueva (o abriéndola): ajustes del fichero, versión de las cinco claves y UID.
 * Después, sin autenticar, lee el fichero NDEF como un teléfono y verifica el mensaje con el verificador del servidor.
 */
async function verificar({ nt, fuente, uid, epoca, vNueva, plantilla, nuevas, autenticada, paso }) {
  const diferencias = [];
  if (!autenticada) {
    await nt.seleccionarAplicacion();
    if (!(await nt.autenticar(0, nuevas[0]))) throw new ErrorProtocolo("no_abre_con_clave_nueva", "La etiqueta no se abre con la clave 0 nueva: la provisión no quedó completa. Vuelve a ejecutar el mismo comando.");
  }
  const ajustes = await nt.leerAjustesFichero(FICHERO_NDEF);
  diferencias.push(...diferenciasDeAjustes(ajustes, plantilla));
  for (const n of [0, 1, 2, 3, 4]) {
    const v = await nt.versionDeClave(n);
    if (v !== vNueva) diferencias.push(`la clave ${n} lleva la versión ${v} y debería llevar la ${vNueva}`);
  }
  if (!iguales(await nt.obtenerUidTarjeta(), uid)) diferencias.push("el UID autenticado no coincide con el UID leído al principio");
  paso("comprobar_ajustes", diferencias.length === 0 ? "Ajustes, versiones de clave y UID comprobados con la clave 0 nueva." : "La comprobación de ajustes encontró diferencias.");

  // Lectura sin autenticar, como un teléfono: seleccionar de nuevo cierra la sesión.
  await nt.seleccionarAplicacion();
  const url = urlDeNdef(await nt.leerFicheroNdef());
  let contador = null;
  if (url === null) {
    diferencias.push("el fichero NDEF no contiene un único registro URI legible");
  } else {
    const esperado = plantilla.urlPlantilla.slice(0, plantilla.urlPlantilla.indexOf("?e="));
    if (!url.startsWith(`${esperado}?e=`)) diferencias.push("la URL leída no empieza por la dirección configurada");
    const sdm = sdmDeUrl(url);
    if (sdm === null) {
      diferencias.push("la lectura de la etiqueta no trae el mensaje dinámico (parámetros e y m con PICCData y MAC)");
    } else {
      const r = await fuente.verificar(sdm, epoca);
      if (!r.valido) diferencias.push(`el servidor no valida el mensaje de la etiqueta (${r.motivo})`);
      else if (!iguales(r.uid, uid)) diferencias.push("el mensaje de la etiqueta es de otro UID");
      else if (r.contador < 1) diferencias.push("el contador de lecturas de la etiqueta no avanza");
      else contador = r.contador;
    }
  }
  paso("verificar_lectura", contador === null ? "La lectura de verificación no validó." : `Lectura de verificación válida para el servidor (contador ${contador}).`);
  return { diferencias, contador, url };
}

