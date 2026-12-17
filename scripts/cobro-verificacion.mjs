#!/usr/bin/env node
// Genera las comprobaciones pgTAP que dicen que el ESTADO FINAL de la base de datos, tras aplicar todas las migraciones,
// coincide con el único archivo de datos supabase/functions/_shared/cobro/datos_cobro.json (mercados, planes, módulos por
// plan, modalidades con su permanencia por plan, instalación, complementos y la lista de precios vigente de cada mercado).
// El bloque generado vive entre marcas en supabase/tests/database/19_cobro_datos.test.sql y una prueba de node comprueba que
// es el que sale hoy del JSON. Así la semilla de la migración 20270105000100 (ya aplicada, no se edita) y las migraciones
// posteriores (20270106000100 en adelante) se verifican como cadena: si se cambia el JSON hay que escribir la migración que
// lleve la base al mismo estado, y esta prueba lo exige.
// Uso: node scripts/cobro-verificacion.mjs        (imprime el bloque)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const INICIO = '-- VERIFICACION-COBRO-INICIO';
export const FIN = '-- VERIFICACION-COBRO-FIN';

const n = (v) => (v === null || v === undefined ? '-' : String(v));
const b = (v) => (v ? 't' : 'f'); // concat_ws escribe los booleanos como t/f
const q = (t) => `'${String(t).replace(/'/g, "''")}'`;

export function generarVerificacion(datos) {
  const L = [INICIO];
  const comprobar = (consulta, esperado, descripcion) => {
    L.push(`select is((${consulta}), ${q(esperado)}, ${q(descripcion)});`);
  };
  const ordenar = (a) => [...a].sort();
  comprobar(
    `select string_agg(concat_ws('|', id, nombre, region, array_to_string(paises, '+'), por_defecto, moneda, impuesto_tratamiento, coalesce(entidad_vendedora, '-'), cuenta_cobro, estado), ';' order by id) from cobro.mercado`,
    ordenar(datos.mercados.map((m) => [m.id, m.nombre, m.region, m.paises.join('+'), b(m.por_defecto), m.moneda, m.impuesto.tratamiento, n(m.entidad_vendedora), m.cuenta_cobro, m.estado].join('|'))).join(';'),
    'los mercados de la base de datos son los de datos_cobro.json');
  comprobar(
    `select string_agg(concat_ws('|', id, nombre, orden, de_pago, coalesce(equivale_a, '-'), coalesce(hereda, '-'), coalesce(max_trabajadores::text, '-'), coalesce(max_centros::text, '-'), busqueda_externa, coalesce(fotos_dias::text, '-')), ';' order by id) from cobro.plan`,
    ordenar(datos.planes.map((p) => [p.id, p.nombre, p.orden, b(p.de_pago), n(p.equivale_a), n(p.hereda), n(p.max_trabajadores), n(p.max_centros), b(p.busqueda_externa), n(p.fotos_dias)].join('|'))).join(';'),
    'los planes y sus límites son los de datos_cobro.json');
  comprobar(
    `select string_agg(plan || ':' || modulo || ':' || modo, ';' order by plan, modulo) from cobro.plan_modulo`,
    datos.planes.flatMap((p) => p.modulos.map((m) => [p.id, m.modulo, m.modo])).sort((a, b) => (a[0] + ':' + a[1]).localeCompare(b[0] + ':' + b[1], 'en')).map((x) => x.join(':')).join(';'),
    'la equivalencia plan a módulos es la de datos_cobro.json');
  comprobar(
    `select string_agg(concat_ws('|', id, pago, coalesce(intervalo, '-'), meses_cubiertos, meses_pagados, instalacion_permitida), ';' order by id) from cobro.modalidad`,
    ordenar(datos.modalidades.map((m) => [m.id, m.pago, n(m.intervalo), m.meses_cubiertos, m.meses_pagados, b(m.instalacion)].join('|'))).join(';'),
    'las modalidades son las de datos_cobro.json');
  comprobar(
    `select string_agg(modalidad || ':' || plan || ':' || permanencia_meses, ';' order by modalidad, plan) from cobro.modalidad_plan`,
    datos.modalidades.flatMap((m) => m.planes.map((p) => [m.id, p, m.permanencia_por_plan[p] ?? 0])).sort((a, b) => (a[0] + ':' + a[1]).localeCompare(b[0] + ':' + b[1], 'en')).map((x) => x.join(':')).join(';'),
    'los planes de cada modalidad y su permanencia son los de datos_cobro.json');
  comprobar(
    `select coalesce(string_agg(modalidad || ':' || paquete, ';' order by modalidad, paquete), '') from cobro.modalidad_instalacion_incluida`,
    datos.modalidades.flatMap((m) => m.instalacion_incluida.map((i) => [m.id, i])).sort((a, b) => (a[0] + ':' + a[1]).localeCompare(b[0] + ':' + b[1], 'en')).map((x) => x.join(':')).join(';'),
    'las instalaciones bonificadas por modalidad son las de datos_cobro.json');
  comprobar(
    `select string_agg(concat_ws('|', id, coalesce(trabajadores_incluidos::text, '-'), coalesce(maximo_trabajadores::text, '-'), a_presupuesto), ';' order by id) from cobro.paquete_instalacion`,
    ordenar(datos.instalacion.map((i) => [i.id, n(i.trabajadores_incluidos), n(i.maximo_trabajadores), b(i.a_presupuesto)].join('|'))).join(';'),
    'los paquetes de instalación son los de datos_cobro.json');
  comprobar(
    `select string_agg(complemento || ':' || modulo || ':' || modo, ';' order by complemento, modulo) from cobro.complemento_modulo`,
    datos.complementos.flatMap((c) => c.modulos.map((m) => [c.id, m.modulo, m.modo])).sort((a, b) => (a[0] + ':' + a[1]).localeCompare(b[0] + ':' + b[1], 'en')).map((x) => x.join(':')).join(';'),
    'los complementos y sus módulos son los de datos_cobro.json');
  comprobar(
    `select string_agg(mercado || ':' || version || ':' || vigente_desde || ':' || estado, ';' order by mercado, version) from cobro.lista_precios where estado = 'vigente'`,
    datos.listas.filter((l) => l.estado === 'vigente').map((l) => [l.mercado, l.version, l.vigente_desde, l.estado].join(':')).sort().join(';'),
    'las listas de precios vigentes son las de datos_cobro.json');
  const precios = [];
  for (const l of datos.listas.filter((x) => x.estado === 'vigente')) {
    const f = (concepto, ref, importe, fuente = 'propietario') => precios.push([l.mercado, l.version, concepto, ref, importe, fuente].join(':'));
    for (const [p, v] of Object.entries(l.trabajador_mes)) f('trabajador_mes', p, v);
    for (const [p, v] of Object.entries(l.minimo_mes)) f('minimo_mes', p, v);
    for (const [c, v] of Object.entries(l.complemento_mes)) f('complemento_mes', c, v.centimos, v.fuente);
    for (const [i, v] of Object.entries(l.instalacion)) {
      f('instalacion_base', i, v.base);
      if (v.trabajador_extra) f('instalacion_extra', i, v.trabajador_extra);
    }
  }
  comprobar(
    `select string_agg(p.mercado || ':' || p.version || ':' || p.concepto || ':' || p.referencia || ':' || p.importe_centimos || ':' || p.fuente, ';' order by p.mercado, p.version, p.concepto, p.referencia)
       from cobro.precio p join cobro.lista_precios l using (mercado, version) where l.estado = 'vigente'`,
    precios.sort((a, b) => a.split(':').slice(0, 4).join(':').localeCompare(b.split(':').slice(0, 4).join(':'), 'en')).join(';'),
    'los precios vigentes son los de datos_cobro.json');
  L.push(FIN);
  return L.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const datos = JSON.parse(readFileSync(new URL('../supabase/functions/_shared/cobro/datos_cobro.json', import.meta.url), 'utf8'));
  console.log(generarVerificacion(datos));
}
