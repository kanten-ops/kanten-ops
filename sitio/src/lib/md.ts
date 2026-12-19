// Lector mínimo de Markdown para las plantillas RGPD del sitio (src/datos/rgpd). Solo entiende lo que esas
// plantillas usan: títulos ## y ###, párrafos, listas con guion o numeradas, tablas, citas con «>», línea
// horizontal y, dentro del texto, negrita, cursiva, campos entre corchetes y marcas de fuente [V], [R], [NV].
// No ejecuta HTML ni enlaces: todo el texto se escribe como texto. Sin dependencias.

export type Bloque =
  | { t: "h"; n: number; texto: string }
  | { t: "p"; texto: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "tabla"; cabecera: string[]; filas: string[][] }
  | { t: "cita"; bloques: Bloque[] }
  | { t: "hr" };

export type Trozo = { t: "txt" | "b" | "i" | "campo" | "marca"; v: string };

const esTabla = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const celdas = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const esSeparador = (l: string) => esTabla(l) && celdas(l).every((c) => /^:?-{3,}:?$/.test(c));

export function parsearMd(md: string): Bloque[] {
  const lineas = md.replace(/\r\n/g, "\n").split("\n");
  const salida: Bloque[] = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i]!;
    if (l.trim() === "") {
      i++;
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) {
      salida.push({ t: "h", n: h[1]!.length, texto: h[2]!.trim() });
      i++;
      continue;
    }
    if (/^\s*(---|\*\*\*|___)\s*$/.test(l)) {
      salida.push({ t: "hr" });
      i++;
      continue;
    }
    if (/^\s*>/.test(l)) {
      const grupo: string[] = [];
      while (i < lineas.length && /^\s*>/.test(lineas[i]!)) {
        grupo.push(lineas[i]!.replace(/^\s*>\s?/, ""));
        i++;
      }
      salida.push({ t: "cita", bloques: parsearMd(grupo.join("\n")) });
      continue;
    }
    if (esTabla(l)) {
      const grupo: string[] = [];
      while (i < lineas.length && esTabla(lineas[i]!)) {
        grupo.push(lineas[i]!);
        i++;
      }
      const cabecera = celdas(grupo[0]!);
      const resto = grupo.slice(esSeparador(grupo[1] ?? "") ? 2 : 1);
      salida.push({ t: "tabla", cabecera, filas: resto.map(celdas) });
      continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lineas.length && /^\s*[-*]\s+/.test(lineas[i]!)) {
        items.push(lineas[i]!.replace(/^\s*[-*]\s+/, "").trim());
        i++;
      }
      salida.push({ t: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lineas.length && /^\s*\d+[.)]\s+/.test(lineas[i]!)) {
        items.push(lineas[i]!.replace(/^\s*\d+[.)]\s+/, "").trim());
        i++;
      }
      salida.push({ t: "ol", items });
      continue;
    }
    // Párrafo: líneas seguidas hasta una en blanco o el inicio de otro bloque.
    const partes: string[] = [];
    while (
      i < lineas.length &&
      lineas[i]!.trim() !== "" &&
      !/^(#{1,6}\s|\s*>|\s*[-*]\s+|\s*\d+[.)]\s+|\s*(---|\*\*\*|___)\s*$)/.test(lineas[i]!) &&
      !esTabla(lineas[i]!)
    ) {
      partes.push(lineas[i]!.trim());
      i++;
    }
    salida.push({ t: "p", texto: partes.join(" ") });
  }
  return salida;
}

/** Divide un documento en la portada (antes del primer «## ») y sus secciones de nivel 2. */
export function seccionesMd(md: string): { portada: Bloque[]; secciones: { titulo: string; bloques: Bloque[] }[] } {
  const todos = parsearMd(md);
  const portada: Bloque[] = [];
  const secciones: { titulo: string; bloques: Bloque[] }[] = [];
  for (const b of todos) {
    if (b.t === "h" && b.n === 2) secciones.push({ titulo: b.texto, bloques: [] });
    else if (secciones.length) secciones[secciones.length - 1]!.bloques.push(b);
    else portada.push(b);
  }
  return { portada, secciones };
}

const MARCA = /^(?:V|R|NV)(?:\b|,|;|:)/;

/** Trocea un texto en partes con formato. Un corchete que empieza por V, R o NV es una marca de fuente; los demás son campos a rellenar. */
export function trocear(texto: string): Trozo[] {
  const salida: Trozo[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]\n]{1,400})\]/g;
  let ultimo = 0;
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    if (m.index > ultimo) salida.push({ t: "txt", v: texto.slice(ultimo, m.index) });
    if (m[1] !== undefined) salida.push({ t: "b", v: m[1] });
    else if (m[2] !== undefined) salida.push({ t: "i", v: m[2] });
    else if (m[3] !== undefined) salida.push({ t: MARCA.test(m[3]) ? "marca" : "campo", v: m[3] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) salida.push({ t: "txt", v: texto.slice(ultimo) });
  return salida;
}
