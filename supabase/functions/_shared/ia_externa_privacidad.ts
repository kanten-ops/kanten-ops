// Retirada de datos personales ANTES de enviar nada a un servicio externo. Solo viaja la consulta técnica.
// Reglas por capas: direcciones web, correos, cuentas, documentos de identidad, teléfonos, códigos de
// empleado, nombres de persona (por expresiones de presentación y por nombres de pila frecuentes) y los
// términos privados que fije la empresa (clientes, sedes). Devuelve cuántas cosas retiró, nunca su valor.
// Es una barrera heurística, no una garantía: por eso la interfaz avisa de no escribir datos personales.

export interface Retirados {
  enlaces: number; correos: number; cuentas: number; documentos: number; telefonos: number;
  codigos: number; nombres: number; terminos: number;
}
export interface ResultadoRetirada { texto: string; retirados: Retirados; total: number }

const NOMBRES_PILA = (
  'antonio manuel jose francisco david juan javier daniel carlos jesus alejandro miguel rafael pablo pedro angel sergio fernando luis jorge alberto alvaro adrian '
  + 'diego ivan ruben raul oscar enrique ramon vicente andres joaquin santiago eduardo mario victor roberto jaime salvador hugo marcos ignacio gonzalo cesar '
  + 'maria carmen ana isabel laura cristina marta lucia elena paula sara patricia raquel beatriz sandra monica silvia teresa julia irene natalia nuria alicia '
  + 'inmaculada concepcion encarnacion antonia josefa francisca manuela juana rosario angeles esther lorena noelia yolanda sonia veronica andrea eva ines '
  + 'alba carla claudia sofia lidia olga pilar rosa dolores mercedes montserrat marina miriam celia emilia nerea irina samuel gabriel nicolas guillermo '
  + 'lorenzo felix tomas ismael hector aitor unai iker xavier jordi oriol marc pol arnau borja'
).split(/\s+/);
// Nombres que además son palabras del oficio (rosa, pilar, mar, sol…): solo se retiran si llevan apellido.
const AMBIGUOS = new Set(['rosa', 'pilar', 'mar', 'sol', 'luz', 'paz', 'cruz', 'rocio', 'amparo', 'consuelo', 'dolores', 'salud', 'esperanza',
  'victoria', 'iris', 'violeta', 'margarita', 'azucena', 'lourdes', 'mercedes', 'gloria', 'aurora', 'estrella', 'soledad', 'remedios',
  'milagros', 'angeles', 'concepcion', 'rosario', 'alba', 'marina', 'angel', 'felix', 'marc', 'pol', 'eva', 'ines']);
const SET_NOMBRES = new Set(NOMBRES_PILA);

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const APELLIDO = String.raw`\p{Lu}[\p{L}'’-]+`;
const PARTICULA = String.raw`(?:\s+(?:de|del|de\s+la|de\s+los|de\s+las|y))?`;
const NOMBRE_COMPLETO = String.raw`${APELLIDO}(?:${PARTICULA}\s+${APELLIDO}){0,2}`;

const vacio = (): Retirados => ({ enlaces: 0, correos: 0, cuentas: 0, documentos: 0, telefonos: 0, codigos: 0, nombres: 0, terminos: 0 });

function sustituir(texto: string, re: RegExp, marca: string, clave: keyof Retirados, r: Retirados): string {
  return texto.replace(re, () => { r[clave]++; return marca; });
}

export function retirarDatos(entrada: string, opciones: { nombres?: string[]; terminos?: string[] } = {}): ResultadoRetirada {
  const r = vacio();
  let t = entrada.normalize('NFC');

  t = sustituir(t, /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi, '[enlace]', 'enlaces', r);
  t = sustituir(t, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo]', 'correos', r);
  t = sustituir(t, /\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){3,7}(?:[ -]?[A-Z0-9]{1,4})?\b/g, '[cuenta]', 'cuentas', r);
  t = sustituir(t, /\b\d{8}[-\s]?[A-Za-z]\b/g, '[documento]', 'documentos', r);
  t = sustituir(t, /\b[XYZxyz][-\s]?\d{7}[-\s]?[A-Za-z]\b/g, '[documento]', 'documentos', r);
  // Códigos de empleado: «código de empleado 4821», «empleado nº 77», «EMP-1234», «#4821».
  t = sustituir(t, /\b(?:c[oó]digo|n[uú]mero|n[ºo°.]{1,2}|id)\s+(?:de\s+)?(?:emplead[oa]|trabajador[a]?|operari[oa]|personal)\s*[:#]?\s*[A-Za-z0-9-]{2,}\b/gi, '[código]', 'codigos', r);
  t = sustituir(t, /\bemplead[oa]\s*(?:n[ºo°.]{0,2}\s*)?[:#]?\s*\d{2,}\b/gi, '[código]', 'codigos', r);
  t = sustituir(t, /\b(?:EMP|EMPL|TRAB|OPE|OPER|COD)[-_ ]?\d{2,}\b/gi, '[código]', 'codigos', r);
  t = sustituir(t, /(?<![\w&])#\d{3,}\b/g, '[código]', 'codigos', r);
  // Teléfonos: 9 a 15 cifras con separadores habituales (los valores técnicos como 230 V o 25 mm no llegan).
  t = t.replace(/(?<![\d.,])(?:\+|00)?\(?\d[\d\s().-]{7,18}\d(?!\d)/g, (m) => {
    const cifras = m.replace(/\D/g, '').length;
    if (cifras < 9 || cifras > 15) return m;
    r.telefonos++;
    return '[teléfono]';
  });

  // Nombres tras una presentación o un tratamiento.
  const presenta = new RegExp(String.raw`\b(me\s+llamo|mi\s+nombre\s+es|soy|se\s+llama|llamad[oa])\s+(${NOMBRE_COMPLETO})`, 'giu');
  t = t.replace(presenta, (_m, pre: string) => { r.nombres++; return `${pre} [persona]`; });
  const rol = new RegExp(String.raw`\b((?:mi|el|la|nuestr[oa]|su|un|una)\s+(?:jef[ea]|compa[ñn]er[oa]|encargad[oa]|supervisor[a]?|cliente|responsable|coordinador[a]?|gerente|director[a]?|vecin[oa]|t[eé]cnic[oa])(?:\s+se\s+llama)?)\s+(${NOMBRE_COMPLETO})`, 'giu');
  t = t.replace(rol, (m, pre: string, nom: string) => {
    // Un rol seguido de una palabra capitalizada de oficio (p. ej. «el responsable Rain Bird») no es una persona: solo si empieza por nombre de pila o por «se llama».
    const primero = sinAcentos(nom.split(/\s+/)[0] ?? '');
    if (!/se\s+llama/i.test(pre) && !SET_NOMBRES.has(primero) && !/^(don|do[ñn]a)$/.test(primero)) return m;
    r.nombres++;
    return `${pre} [persona]`;
  });
  const trato = new RegExp(String.raw`\b(don|do[ñn]a|d\.|d[ñn]a\.?|sr\.?|sra\.?|srta\.?|se[ñn]or|se[ñn]ora|se[ñn]orita)\s+(${NOMBRE_COMPLETO})`, 'giu');
  t = t.replace(trato, (_m, pre: string) => { r.nombres++; return `${pre} [persona]`; });

  // Nombre de pila frecuente, solo o con apellidos. Los ambiguos exigen apellido.
  t = retirarNombresDePila(t, r);

  for (const n of opciones.nombres ?? []) {
    const nn = n.trim();
    if (nn.length < 2) continue;
    t = conservarAcentos(t, nn, '[persona]', 'nombres', r);
  }
  for (const w of opciones.terminos ?? []) {
    const ww = w.trim();
    if (ww.length < 2) continue;
    t = conservarAcentos(t, ww, '[dato interno]', 'terminos', r);
  }

  const total = Object.values(r).reduce((a, b) => a + b, 0);
  return { texto: t.replace(/\s{2,}/g, ' ').trim(), retirados: r, total };
}

function retirarNombresDePila(texto: string, r: Retirados): string {
  const palabra = /(?<![\p{L}\p{N}\[])\p{Lu}[\p{L}'’-]+(?![\p{L}\p{N}\]])/gu;
  const apellido = new RegExp(String.raw`\s+(?:(?:de\s+la|de\s+los|de\s+las|del|de|y)\s+)?(${APELLIDO})(?![\p{L}\p{N}\]])`, 'yu');
  let salida = '';
  let ultimo = 0;
  for (let m = palabra.exec(texto); m; m = palabra.exec(texto)) {
    const k = sinAcentos(m[0]);
    if (!SET_NOMBRES.has(k)) continue;
    let fin = m.index + m[0].length;
    let apellidos = 0;
    while (apellidos < 3) {
      apellido.lastIndex = fin;
      const a = apellido.exec(texto);
      if (!a) break;
      fin = apellido.lastIndex;
      apellidos++;
    }
    if (AMBIGUOS.has(k) && apellidos === 0) continue;
    salida += texto.slice(ultimo, m.index) + '[persona]';
    ultimo = fin;
    palabra.lastIndex = fin;
    r.nombres++;
  }
  return salida + texto.slice(ultimo);
}

// Sustituye un término sin distinguir mayúsculas ni acentos, como palabra completa.
function conservarAcentos(texto: string, termino: string, marca: string, clave: keyof Retirados, r: Retirados): string {
  const buscado = sinAcentos(termino);
  const base = sinAcentos(texto);
  // sinAcentos conserva la longitud solo si cada carácter acentuado precompuesto da uno; se comprueba.
  if (base.length !== texto.length) return texto;
  const re = new RegExp(`(?<![a-z0-9])${escapar(buscado)}(?![a-z0-9])`, 'g');
  let salida = '';
  let ultimo = 0;
  for (let m = re.exec(base); m; m = re.exec(base)) {
    salida += texto.slice(ultimo, m.index) + marca;
    ultimo = m.index + m[0].length;
    r[clave]++;
  }
  return salida + texto.slice(ultimo);
}

/** ¿Queda una consulta técnica aprovechable tras retirar los datos? */
export function consultaAprovechable(limpio: string): boolean {
  const palabras = limpio.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter((p) => /\p{L}{3,}/u.test(p));
  const marcas = (limpio.match(/\[[^\]]*\]/g) ?? []).length;
  return palabras.length >= 2 && palabras.length >= marcas;
}
