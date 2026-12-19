// Textos de la información sobre el uso de los datos que ven la PWA y las apps: la capa corta del acceso y del alta, la pantalla «Cómo se
// usan tus datos» de la persona trabajadora, la capa completa y los textos de los derechos. Van en un solo archivo para que la PWA y la
// app muestren exactamente lo mismo y para que una prueba pueda vigilar lo que prometen.
//
// Reglas de estos textos:
//  1. Dicen solo lo que el producto hace. Cada afirmación sobre el producto tiene su origen en el código o en los documentos de
//     docs/plantillas_rgpd (la posición se usa y se descarta en el servidor, la foto se borra al vencer el plazo del cliente, la cola
//     sin red va cifrada en el móvil, ninguna decisión sobre una persona es automática).
//  2. La empresa cliente es la responsable del tratamiento de los datos de sus personas trabajadoras y OpskrOn es su encargada.
//     OpskrOn es responsable de los datos de la cuenta de acceso, de la facturación y de la seguridad del servicio.
//  3. La base jurídica del tratamiento de los datos de trabajo es del cliente. Nada aquí pide un consentimiento: la pantalla de la persona
//     trabajadora registra que leyó la información, y lo dice.
//  4. Español, voz activa, sin guiones parentéticos.

/**
 * Versión del texto que ve la persona trabajadora. Si cambia algo de lo que se promete, se sube: quien ya había confirmado la lectura
 * vuelve a ver la pantalla. Formato aaaa-mm-dd.n para ordenarlas.
 */
export const VERSION_INFORMACION = "2026-12-19.1";

/** Dirección del sitio, fijada al compilar. Sin ella, los enlaces del sitio salen relativos y la PWA no los resuelve: en producción se define. */
const SITIO = (process.env.NEXT_PUBLIC_OPS_SITIO_URL ?? "").replace(/\/+$/, "");

export const ENLACES = {
  /** Capa completa dentro de la propia app: funciona también sin red. */
  capaCompleta: "/privacidad",
  /** Política de privacidad del sitio. */
  politica: `${SITIO}/es/legal/privacidad`,
  terminos: `${SITIO}/es/legal/terminos`,
  /** Contrato de encargo del tratamiento (modelo en docs/plantillas_rgpd/03). La página del sitio debe publicarse antes de abrir el alta. */
  encargo: `${SITIO}/es/legal/encargo`,
  /** Información de la persona trabajadora y sus derechos, dentro de la app. */
  misDatos: "/app/datos",
  misDerechos: "/app/cuenta/derechos",
  derechosConsola: "/consola/privacidad",
} as const;

// ---------------------------------------------------------------------------------------------------------------------
// Capa corta: acceso, alta de empresa y alta con código de invitación

export const CAPA_CORTA = {
  acceso: {
    titulo: "Tus datos en OpskrOn",
    lineas: [
      "Si trabajas para una empresa, esa empresa es la responsable de los datos de tu trabajo: jornada, fichajes, turnos y ausencias. OpskrOn los trata por su cuenta y solo según sus instrucciones.",
      "OpskrOn es la responsable de los datos de tu cuenta de acceso, de la facturación y de la seguridad del servicio.",
    ],
  },
  alta: {
    titulo: "Quién es responsable de qué",
    lineas: [
      "Al crear la empresa, tú y tu empresa pasáis a ser responsables del tratamiento de los datos de las personas que trabajen contigo. OpskrOn actúa como encargada: los trata por tu cuenta y según tus instrucciones, con el contrato de encargo que aceptarás en el último paso.",
      "OpskrOn es la responsable de los datos de tu cuenta, de la facturación y de la seguridad del servicio.",
    ],
  },
  invitacion: {
    titulo: "Tus datos en esta empresa",
    lineas: [
      "Tu empresa es la responsable de los datos de tu trabajo y OpskrOn los trata por su cuenta. Al entrar por primera vez verás, antes de fichar, cómo se usan tus datos.",
      "OpskrOn es la responsable de los datos de tu cuenta de acceso y de la seguridad del servicio.",
    ],
  },
  enlaceCapaCompleta: "Cómo se usan tus datos",
  enlacePolitica: "Política de privacidad",
} as const;

// ---------------------------------------------------------------------------------------------------------------------
// Aceptación en el alta de una empresa

export const ALTA_ACEPTACIONES = {
  aclaracion: "Quien gestiona a las personas de su equipo es mi empresa. Las dos aceptaciones se anotan por separado, con su versión y la fecha, y no se pueden borrar.",
  resumenEncargoTitulo: "Qué dice el contrato de encargo",
  resumenEncargo: [
    "OpskrOn trata los datos solo para prestar el servicio y siguiendo tus instrucciones documentadas.",
    "Las personas de OpskrOn que acceden a los datos están sujetas a confidencialidad.",
    "OpskrOn aplica medidas técnicas y organizativas de seguridad, entre ellas el aislamiento entre empresas, el cifrado y el registro inmutable.",
    "OpskrOn solo usa otros proveedores con tu autorización general y te avisa de los cambios para que puedas oponerte.",
    "OpskrOn te ayuda a atender los derechos de las personas y a notificar una brecha de seguridad sin dilación indebida.",
    "Al terminar el servicio, tú decides si se devuelven o se borran los datos, salvo que una ley obligue a conservarlos.",
    "Puedes pedir la información necesaria para comprobar que OpskrOn cumple.",
  ],
  resumenEncargoNota: "Es un resumen. Vale el contrato completo, que puedes leer y guardar antes de aceptar.",
  enlaceEncargo: "Contrato de encargo completo",
} as const;

// ---------------------------------------------------------------------------------------------------------------------
// Pantalla de la persona trabajadora: «Cómo se usan tus datos»

export interface Punto { id: string; titulo: string; texto: string }

/** Lo que de verdad hace el producto, en lenguaje llano. {empresa} se sustituye por el nombre de la empresa de la persona. */
export const PUNTOS_TRABAJADOR: readonly Punto[] = [
  {
    id: "quien",
    titulo: "Quién decide sobre tus datos",
    texto: "{empresa} es la responsable de los datos de tu trabajo y decide para qué se usan. OpskrOn los trata por cuenta de {empresa}, con un contrato de encargo y solo según sus instrucciones.",
  },
  {
    id: "datos",
    titulo: "Qué datos se guardan",
    texto: "Tu nombre y tu centro, la hora de cada entrada y salida, las pausas, cómo fichaste, los avisos del sistema y las correcciones que haga una persona de tu empresa, con su motivo.",
  },
  {
    id: "posicion",
    titulo: "Tu posición",
    texto: "Si tu empresa activa la comprobación del lugar, la aplicación pide tu posición solo en el instante de fichar. No hay seguimiento continuo: fuera del fichaje no se pide tu ubicación. El servidor usa la posición para ver si estás en la zona del centro y no la conserva. Se guarda el resultado (dentro, fuera o sin confirmar), la distancia al centro y la precisión.",
  },
  {
    id: "foto",
    titulo: "La foto, solo si tu empresa la activa",
    texto: "La foto es una función opcional: tu empresa decide si la activa, en todos los fichajes o solo en algunos. Si la activa, te lo dirá. No se usa reconocimiento facial. La foto se borra al cumplirse el plazo que fije tu empresa, entre 7 y 365 días.",
  },
  {
    id: "sinred",
    titulo: "Sin conexión",
    texto: "Si no hay red, tu fichaje se guarda cifrado en tu móvil y se envía cuando vuelve la conexión.",
  },
  {
    id: "no",
    titulo: "Lo que no hacemos",
    texto: "No te seguimos por el mapa. No tomamos decisiones automáticas sobre tu salario, tus turnos ni tu continuidad en la empresa, y no te puntuamos con inteligencia artificial. Los avisos del sistema los revisa una persona de tu empresa.",
  },
  {
    id: "derechos",
    titulo: "Tus derechos y a quién dirigirte",
    texto: "Puedes pedir acceso, rectificación, supresión, limitación, oposición y portabilidad. Como {empresa} es la responsable, a ella se dirige tu petición: puedes enviarla desde Cuenta, en Mis derechos, y le llega a quien administra tu empresa. Debe responderte en un mes como máximo. Algunos datos, como el registro de jornada, no se pueden borrar mientras la ley obligue a conservarlos, y te lo explicará. Si no estás de acuerdo, puedes reclamar ante la autoridad de protección de datos de tu país; en España, la Agencia Española de Protección de Datos.",
  },
  {
    id: "base",
    titulo: "Esto no es un consentimiento",
    texto: "Al pulsar «He leído esto» solo dejamos constancia de que has visto esta información. No es un consentimiento, no cambia tus derechos y no te obliga a nada. La base legal de cada tratamiento la fija y te la comunica tu empresa; el registro de jornada, por ejemplo, es una obligación legal de la empresa en España.",
  },
] as const;

export const PANTALLA_TRABAJADOR = {
  titulo: "Cómo se usan tus datos",
  introPuerta: "Antes de empezar, lee esto. Son dos minutos y puedes volver a verlo cuando quieras en Cuenta.",
  introConsulta: "Esto es lo que hace la aplicación con tus datos. Puedes volver a verlo cuando quieras.",
  confirmar: "He leído esto",
  confirmando: "Guardando…",
  confirmada: "Confirmaste la lectura el {fecha}.",
  sinConexion: "Sin conexión no podemos anotar que lo has leído. Puedes seguir fichando con normalidad; te lo volveremos a mostrar cuando haya red.",
  errorConfirmar: "No se pudo anotar la lectura. Inténtalo de nuevo.",
  salir: "Cerrar sesión",
  capaCompleta: "Ver el texto completo",
  politica: "Política de privacidad",
  misDerechos: "Mis derechos",
} as const;

/** Sustituye {empresa} (y cualquier otro marcador) en un texto. Con nombre vacío usa una fórmula neutra. */
export function rellenar(texto: string, datos: Record<string, string>): string {
  return texto.replace(/\{(\w+)\}/g, (_, k: string) => (datos[k] && datos[k]!.trim() !== "" ? datos[k]! : k === "empresa" ? "Tu empresa" : ""));
}

// ---------------------------------------------------------------------------------------------------------------------
// Capa completa (página pública /privacidad)

export interface Seccion { id: string; titulo: string; parrafos: readonly string[]; lista?: readonly string[] }

export const CAPA_COMPLETA = {
  titulo: "Cómo se usan tus datos",
  subtitulo: "Capa completa de información sobre protección de datos de OpskrOn",
  version: `Versión ${VERSION_INFORMACION}`,
  aviso: "Este texto describe lo que hace la aplicación. Tu empresa, que es la responsable, puede completarlo con sus propios datos de contacto y sus plazos.",
} as const;

export const SECCIONES: readonly Seccion[] = [
  {
    id: "responsables",
    titulo: "Quién es responsable de qué",
    parrafos: [
      "Hay dos clases de datos y cada una tiene su responsable.",
    ],
    lista: [
      "Datos de tu trabajo (jornada, fichajes, pausas, turnos, ausencias, partes y mensajes de equipo): la responsable es la empresa para la que trabajas. Ella decide para qué se tratan y con qué base legal. OpskrOn es su encargada del tratamiento y los trata solo por cuenta de la empresa y según sus instrucciones, con el contrato de encargo del artículo 28 del RGPD.",
      "Datos de tu cuenta de acceso, de la facturación y de la seguridad del servicio (correo, dispositivos vinculados, factores de acceso y registros de seguridad): la responsable es OpskrOn.",
    ],
  },
  {
    id: "datos",
    titulo: "Qué datos trata la aplicación",
    parrafos: [
      "Para el registro de jornada: tu identificador interno, tu nombre, tu centro de trabajo, la fecha y la hora de cada entrada y salida, las pausas, el método con el que fichaste, los avisos del sistema y las correcciones con su motivo y la persona que las aprobó.",
      "Según los módulos que active tu empresa: ausencias y solicitudes, turnos y cuadrantes, partes de trabajo, rondas, visitas, documentos y mensajes de equipo.",
      "Para tu cuenta: tu correo, los dispositivos vinculados, las llaves del teléfono y los registros de seguridad.",
    ],
  },
  {
    id: "posicion",
    titulo: "Posición y comprobación del lugar",
    parrafos: [
      "Si tu empresa activa la comprobación del lugar, la aplicación pide la posición del teléfono una sola vez, en el instante de fichar. No hay seguimiento continuo y fuera del fichaje no se pide tu ubicación.",
      "El servidor usa esa posición para comprobar si estás dentro de la zona del centro y no la conserva. Se guarda el resultado (dentro, fuera o sin confirmar), la distancia al centro y la precisión.",
      "Si el resultado no es «dentro», tu empresa ha elegido una de dos cosas: que el fichaje se guarde con un aviso que revisa una persona, o que no se admita y la aplicación te lo diga en el momento. Ninguna decisión sobre tu salario, tus turnos o tu continuidad se toma de forma automática.",
    ],
  },
  {
    id: "foto",
    titulo: "Foto de evidencia",
    parrafos: [
      "La foto es opcional para la empresa y, si la activa, para algunos fichajes o para todos, a su elección. Si la pide, te lo comunicará. No se usa reconocimiento facial.",
      "La foto se conserva el plazo que fije tu empresa, de 7 a 365 días, y después se borra.",
    ],
  },
  {
    id: "sinred",
    titulo: "Qué pasa sin conexión",
    parrafos: [
      "Los fichajes se guardan en una cola cifrada en tu teléfono y se envían al servidor cuando vuelve la conexión, con reintentos que no duplican nada. Los manuales y los datos de tu jornada de hoy se descargan al teléfono para poder trabajar sin red.",
      "Al cerrar la sesión se borran del teléfono los manuales de tu empresa y la copia guardada de tu perfil.",
    ],
  },
  {
    id: "no",
    titulo: "Lo que la aplicación no hace",
    parrafos: [],
    lista: [
      "No sigue tu ubicación de forma continua.",
      "No toma decisiones automáticas sobre tu salario, tus turnos ni tu continuidad en la empresa.",
      "No usa inteligencia artificial para evaluar ni puntuar a las personas.",
      "No identifica a nadie por la voz ni por la cara.",
      "No vende ni cede tus datos.",
    ],
  },
  {
    id: "plazos",
    titulo: "Cuánto tiempo se conservan",
    parrafos: [
      "Los plazos de los datos de trabajo los fija tu empresa. El registro de jornada se conserva cuatro años, como exige el artículo 34.9 del Estatuto de los Trabajadores en España. Al terminar el plazo, los datos se bloquean mientras puedan derivarse responsabilidades y después se destruyen.",
      "Los plazos de los datos de tu cuenta, de la facturación y de la seguridad los fija OpskrOn y figuran en su política de privacidad.",
    ],
  },
  {
    id: "destinatarios",
    titulo: "Quién puede ver tus datos",
    parrafos: [
      "Las personas de tu empresa que tengan permiso para ello, según su función. OpskrOn accede a los datos de una empresa solo para prestarle el servicio y, para dar soporte, solo con una sesión que abre y cierra la propia empresa y que queda registrada.",
      "OpskrOn usa proveedores de alojamiento y de pago que tratan datos por su cuenta. La lista vigente está en el anexo del contrato de encargo.",
    ],
  },
  {
    id: "derechos",
    titulo: "Tus derechos",
    parrafos: [
      "Puedes pedir el acceso, la rectificación, la supresión, la limitación del tratamiento, la oposición y la portabilidad de tus datos.",
      "Para los datos de tu trabajo, la petición va a tu empresa. Desde la aplicación puedes enviarla en Cuenta, Mis derechos: llega a quien administra tu empresa y queda registrada con su fecha. La empresa debe responder en un mes como máximo, que puede ampliar dos meses más si la solicitud es compleja y te lo comunica dentro del primer mes.",
      "Algunos datos no se pueden suprimir mientras exista una obligación legal de conservarlos, como el registro de jornada. En ese caso se te explica el motivo.",
      "Para los datos de tu cuenta, la facturación y la seguridad, la responsable es OpskrOn: usa el contacto de privacidad de la política de privacidad del sitio.",
      "Si no estás de acuerdo con la respuesta, puedes reclamar ante la autoridad de protección de datos de tu país. En España, la Agencia Española de Protección de Datos.",
    ],
  },
  {
    id: "base",
    titulo: "Base jurídica y consentimiento",
    parrafos: [
      "La aplicación no te pide consentimiento para tratar los datos de tu trabajo. La base jurídica de cada tratamiento la fija tu empresa, que te la comunica. El registro de jornada, por ejemplo, es una obligación legal del empresario en España.",
      "Cuando confirmas que has leído la información, solo se anota que la has visto, con la fecha y la versión del texto.",
    ],
  },
  {
    id: "dispositivo",
    titulo: "Lo que se guarda en tu dispositivo",
    parrafos: [
      "La aplicación guarda en el dispositivo la sesión y los datos cifrados que permiten trabajar sin red. Es un almacenamiento necesario para el servicio que has pedido al iniciar sesión. No se usan cookies de seguimiento ni de publicidad.",
    ],
  },
] as const;

// ---------------------------------------------------------------------------------------------------------------------
// Derechos

export const DERECHOS = [
  { id: "acceso", nombre: "Acceso", ayuda: "Saber qué datos tuyos trata tu empresa y recibir una copia." },
  { id: "rectificacion", nombre: "Rectificación", ayuda: "Corregir un dato que es inexacto o está incompleto." },
  { id: "supresion", nombre: "Supresión", ayuda: "Pedir que se borren tus datos cuando proceda." },
  { id: "limitacion", nombre: "Limitación", ayuda: "Pedir que tus datos se conserven sin usarse mientras se resuelve una duda." },
  { id: "oposicion", nombre: "Oposición", ayuda: "Oponerte a un tratamiento por motivos de tu situación personal." },
  { id: "portabilidad", nombre: "Portabilidad", ayuda: "Recibir tus datos en un formato que puedas llevar a otro lugar." },
] as const;
export type IdDerecho = (typeof DERECHOS)[number]["id"];

export const ESTADO_SOLICITUD: Record<string, string> = {
  recibida: "Recibida",
  en_tramite: "En trámite",
  prorrogada: "Plazo ampliado",
  resuelta: "Resuelta",
  denegada: "Denegada con motivo",
};

export const TEXTOS_DERECHOS = {
  titulo: "Mis derechos",
  intro: "Tu petición llega a tu empresa, que es la responsable de los datos de tu trabajo. Queda registrada con su fecha y la empresa debe responderte en un mes como máximo.",
  elige: "¿Qué quieres pedir?",
  detalle: "Cuéntanos qué necesitas (opcional)",
  detalleAyuda: "No escribas datos que no hagan falta. Tu empresa puede pedirte más información para comprobar quién eres.",
  enviar: "Enviar a mi empresa",
  enviando: "Enviando…",
  enviada: "Tu empresa ha recibido la solicitud. Debe responderte antes del {fecha}.",
  sinConexion: "Necesitas conexión para enviar la solicitud: no la guardamos en el teléfono para enviarla después.",
  misSolicitudes: "Mis solicitudes",
  sinSolicitudes: "Todavía no has enviado ninguna solicitud.",
  respuesta: "Respuesta de tu empresa",
  fechaLimite: "Fecha límite de respuesta",
  cuentaOpskron: "Para los datos de tu cuenta de acceso, de la facturación o de la seguridad, la responsable es OpskrOn: usa el contacto de privacidad de su política de privacidad.",
  esAdmin: "Administras la empresa, así que las solicitudes de tus personas trabajadoras te llegan a ti. Las encuentras en Privacidad, en el menú de ajustes.",
  reclamar: "Si no estás de acuerdo con la respuesta, puedes reclamar ante la autoridad de protección de datos de tu país; en España, la Agencia Española de Protección de Datos.",
} as const;

export const TEXTOS_EMPRESA = {
  titulo: "Privacidad y derechos",
  intro: "Tu empresa es la responsable del tratamiento de los datos de sus personas trabajadoras y OpskrOn es su encargada. Aquí ves quién ha leído la información y atiendes las solicitudes de derechos.",
  lecturas: "Lectura de la información",
  lecturasAyuda: "Personas con cuenta que han confirmado haber leído esta versión de «Cómo se usan tus datos». No es un consentimiento: la base legal la fija tu empresa.",
  solicitudes: "Solicitudes de derechos",
  sinSolicitudes: "No hay solicitudes.",
  plazoAyuda: "El plazo es de un mes desde la recepción (artículo 12.3 del RGPD). Puedes ampliarlo dos meses más si la solicitud es compleja, y debes avisar a la persona dentro del primer mes.",
  notaEtiqueta: "Respuesta para la persona (la leerá)",
  notaAyuda: "Explica qué has hecho o por qué no puedes atenderla. Mínimo 5 caracteres.",
  documentos: "Modelos para tu empresa",
  documentosTexto: "El repositorio incluye los modelos de información a las personas trabajadoras, de registro de actividades, de contrato de encargo y de respuesta a los derechos. Son orientativos y conviene que los revise una persona profesional.",
  vencida: "Vencida",
  tuCuenta: "Tus datos como persona usuaria de OpskrOn",
  tuCuentaTexto: "Para los datos de tu cuenta de acceso, de la facturación y de la seguridad, la responsable es OpskrOn. Usa el contacto de privacidad de su política de privacidad.",
} as const;

/** Todo el texto que ve una persona, para las pruebas que vigilan lo que promete. */
export function todosLosTextos(): string[] {
  const t: string[] = [];
  const v = (x: unknown): void => {
    if (typeof x === "string") t.push(x);
    else if (Array.isArray(x)) x.forEach(v);
    else if (x && typeof x === "object") Object.values(x).forEach(v);
  };
  [CAPA_CORTA, ALTA_ACEPTACIONES, PUNTOS_TRABAJADOR, PANTALLA_TRABAJADOR, CAPA_COMPLETA, SECCIONES, DERECHOS, ESTADO_SOLICITUD, TEXTOS_DERECHOS, TEXTOS_EMPRESA].forEach(v);
  return t;
}
