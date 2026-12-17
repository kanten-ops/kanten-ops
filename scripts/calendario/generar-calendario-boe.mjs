#!/usr/bin/env node
// Convierte la relación anual de fiestas laborales que publica la Dirección General de Trabajo en el BOE
// (versión XML del documento) en un JSON por comunidad autónoma para src/nomina/calendarios/.
//
// Uso:
//   curl -sS -o boe.xml "https://www.boe.es/diario_boe/xml.php?id=BOE-A-2026-21254"
//   node scripts/calendario/generar-calendario-boe.mjs boe.xml src/nomina/calendarios/boe-2027.json
//
// Condiciones de reutilización de la fuente (https://www.boe.es/informacion/aviso_legal/index.php, licencia tipo
// aprobada por la Agencia Estatal BOE el 27-06-2024): reutilización comercial y no comercial permitida; hay que
// citar la fuente («Basado en datos de la Agencia Estatal Boletín Oficial del Estado»), no desnaturalizar el
// sentido, no sugerir carácter oficial ni patrocinio, mencionar la fecha de actualización y señalar las
// adaptaciones. Este script no inventa ni corrige datos: si la tabla cambia de forma, falla.
import { readFileSync, writeFileSync } from 'node:fs';

const COMUNIDADES = [
  ['ES-AN', 'Andalucía'], ['ES-AR', 'Aragón'], ['ES-AS', 'Asturias'], ['ES-IB', 'Illes Balears'], ['ES-CN', 'Canarias'],
  ['ES-CB', 'Cantabria'], ['ES-CM', 'Castilla-La Mancha'], ['ES-CL', 'Castilla y León'], ['ES-CT', 'Cataluña'],
  ['ES-EX', 'Extremadura'], ['ES-GA', 'Galicia'], ['ES-MD', 'Comunidad de Madrid'], ['ES-MC', 'Región de Murcia'],
  ['ES-NC', 'Comunidad Foral de Navarra'], ['ES-PV', 'País Vasco'], ['ES-RI', 'La Rioja'], ['ES-VC', 'Comunitat Valenciana'],
  ['ES-CE', 'Ciudad de Ceuta'], ['ES-ML', 'Ciudad de Melilla'],
];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const CODIGOS = { '*': 'nacional_no_sustituible', '**': 'nacional_sin_sustitucion', '***': 'comunidad' };

const texto = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function extraer(xml) {
  const id = /<identificador>([^<]+)<\/identificador>/.exec(xml)?.[1];
  const titulo = /<titulo>([^<]+)<\/titulo>/.exec(xml)?.[1];
  const actualizado = /<documento[^>]*fecha_actualizacion="(\d+)"/.exec(xml)?.[1];
  const publicado = /<fecha_publicacion>(\d{8})<\/fecha_publicacion>/.exec(xml)?.[1];
  const anio = Number(/para el año (\d{4})/.exec(titulo ?? '')?.[1]);
  if (!id || !titulo || !actualizado || !publicado || !anio) throw new Error('El documento no tiene los metadatos esperados');
  const tabla = /<table[\s\S]*?<\/table>/.exec(xml)?.[0];
  if (!tabla) throw new Error('No hay tabla de fiestas');
  const cuerpo = tabla.slice(tabla.indexOf('<tbody'));
  const filas = [...cuerpo.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => texto(c[1])));
  const comunidades = COMUNIDADES.map(([codigo, nombre]) => ({ codigo, nombre, festivos: [] }));
  let mes = -1;
  for (const celdas of filas) {
    if (celdas.length !== 20) throw new Error(`Fila con ${celdas.length} celdas, se esperaban 20`);
    const primera = celdas[0];
    const m = MESES.indexOf(primera.toLowerCase());
    if (m >= 0) { mes = m; continue; }
    const f = /^(\d{1,2}) (.+?)\.?$/.exec(primera);
    if (!f || mes < 0) throw new Error(`Fila no reconocida: ${primera}`);
    const fecha = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(Number(f[1])).padStart(2, '0')}`;
    celdas.slice(1).forEach((c, i) => {
      if (!c) return;
      const tipo = CODIGOS[c];
      if (!tipo) throw new Error(`Código de fiesta desconocido «${c}» en ${primera}`);
      comunidades[i].festivos.push({ fecha, nombre: f[2], codigo: c, tipo, ambito: c === '***' ? 'autonomico' : 'nacional' });
    });
  }
  const j = xml.indexOf('Notas aclaratorias');
  const notas = j < 0 ? [] : [...xml.slice(j).matchAll(/<p[^>]*>\s*(\d)\.\s([\s\S]*?)<\/p>/g)].map((n) => `${n[1]}. ${texto(n[2])}`);
  return {
    anio,
    fuente: {
      id, titulo, publicado: `${publicado.slice(0, 4)}-${publicado.slice(4, 6)}-${publicado.slice(6, 8)}`,
      actualizado: `${actualizado.slice(0, 4)}-${actualizado.slice(4, 6)}-${actualizado.slice(6, 8)}`,
      url: `https://www.boe.es/diario_boe/txt.php?id=${id}`,
      organismo: 'Agencia Estatal Boletín Oficial del Estado',
      condiciones: 'https://www.boe.es/informacion/aviso_legal/index.php',
      cita: 'Basado en datos de la Agencia Estatal Boletín Oficial del Estado (https://www.boe.es).',
      adaptacion: 'Las filas y columnas de la tabla del anexo se reordenaron por comunidad autónoma; las fechas y denominaciones son las del original.',
    },
    codigos: { '*': 'Fiesta nacional no sustituible', '**': 'Fiesta nacional sin sustitución por la comunidad', '***': 'Fiesta de la comunidad autónoma' },
    notas,
    comunidades,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [entrada, salida] = process.argv.slice(2);
  if (!entrada || !salida) { console.error('Uso: generar-calendario-boe.mjs <boe.xml> <salida.json>'); process.exit(2); }
  const r = extraer(readFileSync(entrada, 'utf8'));
  writeFileSync(salida, JSON.stringify(r, null, 2) + '\n');
  console.log(`${salida}: ${r.anio}, ${r.comunidades.map((c) => c.festivos.length).join('/')} fiestas por comunidad`);
}
