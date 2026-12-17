// Archivo de contactos FICTICIO con las mismas 28 columnas que el exportador de contactos real
// (nombres, correos y teléfonos inventados, dominio .invalid). Sirve de fixture de las pruebas y de
// las capturas: el archivo real contiene personas reales y no entra al repositorio.
// Determinista: la misma semilla da el mismo archivo.
export const CABECERAS_CONTACTOS = [
  "Nombre", "Apellido", "Email 1", "Email 2", "Teléfono 1", "Teléfono 2", "Teléfono 3", "Fecha de nacimiento",
  "Dirección 1 - Calle", "Dirección 1 - Ciudad", "Dirección 1 - Estado/Región", "Dirección 1 - Código postal", "Dirección 1 - País",
  "Dirección 2 - Ciudad", "Dirección 2 - Estado/Región", "Dirección 2 - País", "Dirección 3 - Ciudad", "Dirección 3 - Estado/Región",
  "Dirección 3 - País", "Compañía", "Puesto", "Etiquetas", "Creado a las (UTC+0)", "Estado de suscriptor por email",
  "Estado de suscriptor por SMS", "Última actividad", "Fecha de la última actividad (UTC+0)", "Fuente",
] as const;

const NOMBRES = ["Lucía", "Mario", "Carmen", "Javier", "Elena", "Pablo", "Marta", "Diego", "Sara", "Hugo", "Irene", "Álvaro", "Noelia", "Óscar", "Paula", "Rubén", "Inés", "Tomás", "Alba", "Iván"];
const APELLIDOS = ["Ficticio Uno", "Ejemplo Dos", "De Prueba", "Inventada", "Simulado", "Sin Existir", "Muestra", "Imaginario", "Modelo", "Falso Tres"];
const PUESTOS = ["Manta", "Guayaquil", "Valencia", "Mendoza", "Limpieza", "Jardinería", "Mantenimiento", "Seguridad"];
const ETIQUETAS = ["Formulario de registro;Curso de ejemplo;contacts.csv", "Curso de ejemplo;contacts.csv", "Miembros de ejemplo;contacts.csv", "Formulario de donación;contacts.csv"];
const FUENTES = ["Envío de formulario", "Miembros del sitio", "Creación manual", "Importar contacto"];
const PAISES = ["Ecuador", "Venezuela", "España", "México", ""];

function azar(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generarContactosFicticios(filas = 160, semilla = 7): { cabeceras: string[]; filas: string[][] } {
  const r = azar(semilla);
  const el = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const salida: string[][] = [];
  for (let i = 0; i < filas; i++) {
    const f = new Array<string>(28).fill("");
    const conNombre = r() < 0.5;
    const nombre = el(NOMBRES);
    const apellido = el(APELLIDOS);
    if (conNombre) { f[0] = nombre; f[1] = r() < 0.9 ? apellido : ""; }
    f[2] = `contacto${String(i + 1).padStart(3, "0")}@prueba.invalid`;
    const t = r();
    if (t < 0.45) {
      const n = String(Math.floor(r() * 1000)).padStart(3, "0");
      f[4] = t < 0.15 ? `'+593 99 000 0${n}` : t < 0.3 ? `'+34 600-000-${n}` : `0990000${n}`;
    }
    if (r() < 0.05) f[5] = `'+58 412 000 ${String(Math.floor(r() * 10000)).padStart(4, "0")}`;
    if (r() < 0.02) f[3] = `alterno${i + 1}@prueba.invalid`;
    f[12] = el(PAISES);
    f[20] = r() < 0.35 ? el(PUESTOS) : "";
    f[21] = el(ETIQUETAS);
    f[22] = "2021-02-14 20:17";
    f[23] = "Suscrito";
    f[25] = "Formulario enviado";
    f[26] = "2021-02-14 20:17";
    f[27] = el(FUENTES);
    salida.push(f);
  }
  // Casos límite conocidos del archivo real: correo repetido, correo mal formado, correo en mayúsculas,
  // teléfono con texto, nombre con acentos y comillas dentro de una celda.
  for (const i of [3, 4, 10, 11, 21]) { salida[i]![0] = NOMBRES[i % NOMBRES.length]!; salida[i]![1] = APELLIDOS[i % APELLIDOS.length]!; }
  salida[10]![2] = salida[3]![2]!;
  salida[11]![2] = salida[4]![2]!.toUpperCase();
  salida[20]![2] = "correo-sin-arroba.prueba.invalid";
  salida[21]![4] = "llamar por la tarde";
  salida[22]![0] = "Zoë";
  salida[22]![1] = 'O\'Brien "El Ficticio"';
  return { cabeceras: [...CABECERAS_CONTACTOS], filas: salida };
}
