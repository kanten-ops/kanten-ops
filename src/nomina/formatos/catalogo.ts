// Catálogo de destinos de la exportación de variables de nómina, con lo que se leyó de cada programa y con qué marca.
//
// Marcas (CLAUDE.md, sección 9): V leído en la fuente del fabricante, R fuente secundaria o extracto de un buscador, NV sin verificar.
// Cada destino lleva dos marcas porque son dos preguntas distintas:
//   - marca_mecanismo: ¿cómo entra la información en el programa (archivo de importación, plantilla Excel, API)?
//   - marca_diseno: ¿se conoce el diseño exacto del archivo (columnas, orden, ancho, separador, codificación)?
// Lectura del 19-12-2026: ningún fabricante de programa de nómina español publica el diseño de su archivo de importación de variables.
// Por eso solo los formatos propios de OpskrOn tienen diseño V, y los de programas concretos arrancan de lo que sí se sabe y se
// cierran con un archivo de ejemplo de la gestoría (src/nomina/formatos/muestra.ts). Nada de aquí se presenta como «compatible» hasta
// que una gestoría confirme que su programa acepta el archivo (pendiente interno en docs/PENDIENTES_INTERNOS_CON_ALERTAS.md).
import type { ColumnaPlantilla, Concepto, OrigenPerfil, PerfilExport } from "../tipos.ts";

export type Marca = "V" | "R" | "NV";
export type TipoDestino = "archivo_propio" | "archivo_programa" | "api_programa";

export interface FuenteLeida { titulo: string; url: string; leido_el: string; lo_leido: string }

export interface DestinoNomina {
  id: string;
  nombre: string;
  origen: OrigenPerfil;
  tipo: TipoDestino;
  marca_mecanismo: Marca;
  marca_diseno: Marca;
  /** Qué se sabe del programa, en una o dos frases, sin adjetivos de calidad. */
  resumen: string;
  fuentes: FuenteLeida[];
  /** Qué hay que pedirle a la gestoría para cerrar el formato. */
  pedir_a_la_gestoria: string;
  /** Si hay un archivo que generar, el perfil de partida; null si el destino se integra por API y no por archivo. */
  perfil: Omit<PerfilExport, "id"> | null;
}

const D = "2026-12-19";

/** Variables habituales, con título claro y sin código: la gestoría pone los suyos en el asistente. */
export const CONCEPTOS_BASE: Concepto[] = [
  { campo: "trabajadas", titulo: "Horas trabajadas", codigo: "", formato: "horas_decimal" },
  { campo: "ordinarias", titulo: "Horas ordinarias", codigo: "", formato: "horas_decimal" },
  { campo: "extra", titulo: "Horas extra", codigo: "", formato: "horas_decimal" },
  { campo: "extra_pagar", titulo: "Horas extra a pagar", codigo: "", formato: "horas_decimal" },
  { campo: "extra_recuperar", titulo: "Horas extra a recuperar", codigo: "", formato: "horas_decimal" },
  { campo: "nocturnas", titulo: "Horas nocturnas", codigo: "", formato: "horas_decimal" },
  { campo: "festivas", titulo: "Horas festivas", codigo: "", formato: "horas_decimal" },
  { campo: "dias_trabajados", titulo: "Días trabajados", codigo: "", formato: "numero" },
  { campo: "retraso_min", titulo: "Retraso (min)", codigo: "", formato: "minutos" },
  { campo: "descuento_retraso_min", titulo: "Descuento por retraso (min)", codigo: "", formato: "minutos" },
  { campo: "ausencia:vacaciones", titulo: "Vacaciones (días)", codigo: "", formato: "numero" },
  { campo: "ausencia:permiso_retribuido", titulo: "Permiso retribuido (días)", codigo: "", formato: "numero" },
  { campo: "ausencia:asuntos_propios", titulo: "Asuntos propios (días)", codigo: "", formato: "numero" },
  { campo: "ausencia:ausencia_justificada", titulo: "Ausencia justificada (días)", codigo: "", formato: "numero" },
  { campo: "ausencia:baja", titulo: "Baja (días)", codigo: "", formato: "numero" },
];

const FIJAS_BASE = [
  { campo: "codigo_empleado", titulo: "Código empleado" }, { campo: "nombre", titulo: "Nombre" },
  { campo: "centro_coste", titulo: "Centro de coste" }, { campo: "sede", titulo: "Sede" },
];

const TITULOS_LARGO = { concepto: "Código concepto", descripcion: "Concepto", cantidad: "Cantidad" };

function perfil(p: Partial<Omit<PerfilExport, "id">> & Pick<PerfilExport, "nombre" | "plantilla_origen" | "filas">): Omit<PerfilExport, "id"> {
  return {
    formato: "ambos", separador: ";", decimal_sep: ",", codificacion: "utf-8-bom", con_cabecera: true, columnas_fijas: FIJAS_BASE, conceptos: CONCEPTOS_BASE,
    titulos_largo: TITULOS_LARGO, verificado: false, notas: null, activo: true, fecha_formato: "iso", fin_linea: "crlf", comillas: "cuando_necesario", ...p,
  };
}

/** Tres datos por línea, los que Factorial documenta para el archivo de variables de a3nom: código de empleado, código de concepto e importe. */
const COLUMNAS_TRES_CAMPOS: ColumnaPlantilla[] = [
  { tipo: "fija", campo: "codigo_empleado", titulo: "Código de empleado" },
  { tipo: "largo", campo: "codigo", titulo: "Código de concepto" },
  { tipo: "largo", campo: "cantidad", titulo: "Cantidad" },
];

const PEDIR_EJEMPLO = "Pide a la gestoría un archivo de ejemplo exportado por su propio programa (con dos o tres personas) y súbelo en el asistente: OpskrOn lee separador, decimales, fechas y columnas y prepara el perfil. Pídele también los códigos de concepto de su empresa.";

export const DESTINOS: DestinoNomina[] = [
  {
    id: "generico_empleado", nombre: "CSV o Excel genérico, una fila por persona", origen: "generico", tipo: "archivo_propio", marca_mecanismo: "V", marca_diseno: "V",
    resumen: "Formato propio de OpskrOn, que no depende de ningún programa: una fila por persona y una columna por variable. Lo abre cualquier hoja de cálculo.",
    fuentes: [], pedir_a_la_gestoria: "Nada: sirve cuando la gestoría trabaja desde una hoja de cálculo. Si necesita otras columnas, usa la plantilla de columnas.",
    perfil: perfil({ nombre: "Genérico por empleado", plantilla_origen: "generico", filas: "por_empleado", verificado: true,
      notas: "Una fila por empleado y una columna por variable. Formato propio de OpskrOn: no depende de ningún programa de nómina." }),
  },
  {
    id: "generico_concepto", nombre: "CSV o Excel genérico, una fila por persona y concepto", origen: "generico", tipo: "archivo_propio", marca_mecanismo: "V", marca_diseno: "V",
    resumen: "Formato propio de OpskrOn en formato largo: código de empleado, código de concepto y cantidad, una línea por cada concepto con valor.",
    fuentes: [], pedir_a_la_gestoria: "Los códigos de concepto de su programa, para rellenarlos en el asistente.",
    perfil: perfil({ nombre: "Genérico por concepto", plantilla_origen: "generico", filas: "por_concepto", verificado: true,
      notas: "Una fila por empleado y concepto, con el código de concepto y la cantidad. Rellena los códigos si la gestoría los pide." }),
  },
  {
    id: "plantilla_columnas", nombre: "CSV con las columnas de tu gestoría", origen: "plantilla_gestoria", tipo: "archivo_propio", marca_mecanismo: "V", marca_diseno: "V",
    resumen: "El perfil se construye a partir de un archivo de ejemplo de la gestoría o columna a columna: orden, títulos, valores fijos, separador, decimales, fechas, codificación y fin de línea a medida.",
    fuentes: [], pedir_a_la_gestoria: PEDIR_EJEMPLO,
    perfil: perfil({ nombre: "Plantilla de la gestoría", plantilla_origen: "plantilla_gestoria", filas: "por_empleado", verificado: false, formato: "csv",
      columnas: [
        { tipo: "fija", campo: "codigo_empleado", titulo: "Código" }, { tipo: "fija", campo: "periodo_desde", titulo: "Desde" }, { tipo: "fija", campo: "periodo_hasta", titulo: "Hasta" },
        { tipo: "concepto", campo: "trabajadas", titulo: "Horas", formato: "horas_decimal" }, { tipo: "concepto", campo: "extra", titulo: "Horas extra", formato: "horas_decimal" },
      ], conceptos: [], columnas_fijas: [], fecha_formato: "dd/mm/yyyy",
      notas: "Plantilla de columnas de ejemplo: cámbiala o sustitúyela con el asistente a partir de un archivo de ejemplo de la gestoría." }),
  },
  {
    id: "a3nom", nombre: "A3Nom (a3asesor | nom)", origen: "a3nom", tipo: "archivo_programa", marca_mecanismo: "R", marca_diseno: "NV",
    resumen: "El programa admite incidencias por Excel que exporta la propia aplicación, y Factorial documenta que genera para él un archivo ASCII con tres datos por línea: código de empleado de a3nom, código de compensación e importe. El diseño del archivo (orden, ancho, separador) no está publicado.",
    fuentes: [
      { titulo: "Integración con a3nom (centro de ayuda de Factorial)", url: "https://help.factorialhr.com/en_US/a3nom-integration", leido_el: D,
        lo_leido: "Fichero ASCII con el código de empleado de a3nom, el código de compensación y el importe; se carga en a3Asesor | nom con el enlace de entrada." },
      { titulo: "Incidencias Excel: exportar/importar (a3responde, Wolters Kluwer)", url: "https://a3responde.wolterskluwer.com/es/s/article/exportar-importar-incidencias-excel", leido_el: "2026-12-17",
        lo_leido: "Registrado en D-NOM-16 como leído el 17-12-2026; el 19-12-2026 la página no cargó su contenido y no se pudo releer." },
    ],
    pedir_a_la_gestoria: PEDIR_EJEMPLO + " En a3nom suele ser el Excel de incidencias que exporta la propia aplicación o su formato propio de entrada.",
    perfil: perfil({ nombre: "A3Nom", plantilla_origen: "a3nom", filas: "por_concepto", formato: "csv", separador: ";", decimal_sep: ",", codificacion: "utf-8", con_cabecera: false,
      columnas: COLUMNAS_TRES_CAMPOS, columnas_fijas: [], fin_linea: "crlf", decimales: 2,
      notas: "Sin verificar: solo los tres datos están documentados (por un tercero); el orden, el separador y si lleva cabecera hay que confirmarlos con un archivo de ejemplo de la gestoría." }),
  },
  {
    id: "a3innuva", nombre: "a3innuva Nómina", origen: "a3innuva", tipo: "archivo_programa", marca_mecanismo: "R", marca_diseno: "NV",
    resumen: "Wolters Kluwer anuncia formatos de Excel para la entrada masiva de conceptos variables y un curso de importación y exportación por Excel. No se encontró el diseño de las columnas.",
    fuentes: [
      { titulo: "Ficha de a3innuva Nómina (Wolters Kluwer)", url: "https://assets.contenthub.wolterskluwer.com/api/public/content/2411597-ficha-a3innuva-nomina-1efc68b928", leido_el: D,
        lo_leido: "Extracto de un buscador: formatos de Excel para la entrada masiva de conceptos variables. El documento no se pudo abrir completo." },
      { titulo: "Cómo generar un listado con los conceptos variables (a3innuva Nómina)", url: "https://taasupportportal.wolterskluwer.com/es/es-es/articulo/como-generar-un-3556710", leido_el: "2026-12-17",
        lo_leido: "Explica cómo exportar a Excel los conceptos variables ya informados; no describe un archivo de importación." },
    ],
    pedir_a_la_gestoria: PEDIR_EJEMPLO + " En a3innuva, el formato de «Entrada datos Excel» de Nómina.",
    perfil: perfil({ nombre: "a3innuva Nómina", plantilla_origen: "a3innuva", filas: "por_concepto", formato: "xlsx",
      columnas: COLUMNAS_TRES_CAMPOS, columnas_fijas: [],
      notas: "Sin verificar: el diseño de las columnas no está publicado. Se parte de código de empleado, código de concepto y cantidad." }),
  },
  {
    id: "sage_despachos", nombre: "Sage Despachos Connected", origen: "sage", tipo: "archivo_programa", marca_mecanismo: "V", marca_diseno: "NV",
    resumen: "El programa genera, con un asistente, la plantilla de Excel de cada empresa, año y mes (Procesos, Incidencias, Conceptos salariales masivos); se rellena y se vuelve a importar. El diseño lo fija la aplicación y no se publica.",
    fuentes: [{ titulo: "ERP ONLINE nómina: plantillas de conceptos (Sage Despachos Connected)", url: "https://es-kb.sage.com/portal/app/portlets/results/view2.jsp?k2dockey=230808101623143", leido_el: "2026-12-17",
      lo_leido: "Registrado en D-NOM-16: la plantilla se genera desde la aplicación y su diseño no está publicado." }],
    pedir_a_la_gestoria: "Que descargue la plantilla de Conceptos salariales masivos de su empresa y mes desde su programa y te la pase: súbela en el asistente y OpskrOn copia sus columnas.",
    perfil: perfil({ nombre: "Sage Nóminas", plantilla_origen: "sage", filas: "por_concepto", formato: "xlsx", columnas: COLUMNAS_TRES_CAMPOS, columnas_fijas: [],
      notas: "Sin verificar: la plantilla de Excel la genera cada programa. Se parte de código de empleado, código de concepto y cantidad." }),
  },
  {
    id: "nominasol", nombre: "NominaSOL (Software del Sol)", origen: "nominasol", tipo: "archivo_programa", marca_mecanismo: "R", marca_diseno: "NV",
    resumen: "El manual de NominaSOL 360 dice, según un extracto, que el programa importa datos de otras aplicaciones con archivos de Excel y ASCII (texto). No se encontró el diseño.",
    fuentes: [{ titulo: "NominaSOL 360, manual de instalación y puesta en marcha (Software del Sol)", url: "https://www.sdelsol.com/pub/programas/adjuntos/25/NOMINASOL_360_-_Manual_de_Instalacion_y_puesta_en_marcha.pdf", leido_el: D,
      lo_leido: "Extracto de un buscador: importación por Excel y ASCII. El PDF no se pudo leer como texto y no se contrastó." }],
    pedir_a_la_gestoria: PEDIR_EJEMPLO,
    perfil: perfil({ nombre: "NominaSOL", plantilla_origen: "nominasol", filas: "por_concepto", formato: "csv", columnas: COLUMNAS_TRES_CAMPOS, columnas_fijas: [], con_cabecera: false, codificacion: "utf-8",
      notas: "Sin verificar: se parte de código de empleado, código de concepto y cantidad." }),
  },
  {
    id: "holded", nombre: "Holded", origen: "holded", tipo: "api_programa", marca_mecanismo: "V", marca_diseno: "V",
    resumen: "Holded publica una API para crear fichajes de un empleado (POST /api/v2/employees/{employeeId}/times con inicio, fin y pausas en hora local sin desfase). No se encontró un archivo de importación de variables de nómina. OpskrOn genera los cuerpos de esas peticiones con los fichajes aprobados.",
    fuentes: [{ titulo: "Create a time entry for an employee (Holded, API v2)", url: "https://www.holded.com/en-us/developers/api-reference/employee-time-tracking/create-a-time-entry-for-an-employee", leido_el: D,
      lo_leido: "POST https://api.holded.com/api/v2/employees/{employeeId}/times, ámbito team:time-tracking.write, cuerpo con start_at, end_at y pauses[], fechas ISO 8601 sin desfase UTC; respuestas 201, 400, 401, 402, 403, 404, 422, 429." }],
    pedir_a_la_gestoria: "Una clave de API de Holded con el ámbito de escritura de control horario y la correspondencia entre el código de empleado de OpskrOn y el de Holded.",
    perfil: null,
  },
  {
    id: "factorial", nombre: "Factorial", origen: "factorial", tipo: "api_programa", marca_mecanismo: "R", marca_diseno: "NV",
    resumen: "Factorial exporta variables hacia a3nom, Silae y Zucchetti y publica una API de fichajes. OpskrOn no escribe en Factorial: Factorial o su gestoría pueden leer los fichajes aprobados, las ausencias y las horas con la API de lectura de OpskrOn.",
    fuentes: [{ titulo: "Exportar variables de nómina a los formatos de a3nom, Silae y Zucchetti (Factorial)", url: "https://help.factorialhr.com/en_US/export-payroll-variables-from-compensation-in-a3nom-silae-and-zucchetti-formats", leido_el: D,
      lo_leido: "Extracto de un buscador: exporta desde Compensación en los formatos de a3nom, Silae y Zucchetti; la página no se pudo abrir. La API de fichajes de Factorial se conoce solo por extractos (R)." }],
    pedir_a_la_gestoria: "Nada para archivos. Para integrar, quien administra Factorial usa la API de lectura de OpskrOn.",
    perfil: null,
  },
  {
    id: "sesame", nombre: "Sesame", origen: "sesame", tipo: "api_programa", marca_mecanismo: "V", marca_diseno: "NV",
    resumen: "Sesame publica una API (apidocs.sesametime.com) con informes de horas trabajadas por empleado y creación de fichajes (POST /schedule/v1/work-entries). No se leyó el cuerpo de la creación, así que OpskrOn no escribe en Sesame; sí puede leer de OpskrOn con la API de lectura.",
    fuentes: [{ titulo: "Worked hours by employee y Create work entry (API de Sesame)", url: "https://apidocs.sesametime.com/llms-full.txt", leido_el: D,
      lo_leido: "GET /schedule/v1/reports/worked-hours (from, to en Y-m-d; secondsWorked, secondsToWork, secondsBalance) y POST /schedule/v1/work-entries (campos workEntryType, workBreakId, workCheckTypeId, workEntryIn, workEntryOut, overwrite; esquema completo sin leer)." }],
    pedir_a_la_gestoria: "Nada para archivos. Para integrar, quien administra Sesame usa la API de lectura de OpskrOn.",
    perfil: null,
  },
];

export function destinoPorId(id: string): DestinoNomina | undefined { return DESTINOS.find((d) => d.id === id); }

/** Texto de la marca para mostrarlo sin jerga. */
export const TEXTO_MARCA: Record<Marca, string> = {
  V: "Leído en la documentación del fabricante",
  R: "Según una fuente secundaria o un extracto, sin contrastar con el fabricante",
  NV: "Sin verificar: hay que pedírselo a la gestoría",
};
