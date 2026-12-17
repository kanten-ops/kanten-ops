#!/usr/bin/env node
// Genera la semilla SQL de los datos de cobro (mercados, planes, módulos por plan, modalidades,
// paquetes de instalación, complementos y listas de precios) a partir del ÚNICO archivo de datos
// supabase/functions/_shared/cobro/datos_cobro.json. La migración 20270105000100 contiene este
// texto entre las marcas «-- SEMILLA-COBRO-INICIO» y «-- SEMILLA-COBRO-FIN»; una prueba comprueba
// que coincide. Para cambiar un precio de una versión nueva: editar el JSON, subir la versión de la
// lista y escribir una migración nueva con el resultado de este guion (las versiones vigentes no se
// editan: una lista vigente es de solo lectura).
// Uso: node scripts/cobro-semilla.mjs        (imprime la semilla)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const INICIO = '-- SEMILLA-COBRO-INICIO';
export const FIN = '-- SEMILLA-COBRO-FIN';

const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(', ')}]::text[]`;

export function generarSemilla(datos) {
  const L = [INICIO];
  const ins = (tabla, cols, filas) => {
    if (filas.length === 0) return;
    L.push(`insert into ${tabla} (${cols.join(', ')}) values`);
    L.push(filas.map((f, i) => `  (${f.join(', ')})${i === filas.length - 1 ? ';' : ','}`).join('\n'));
  };
  ins('cobro.mercado', ['id', 'nombre', 'region', 'paises', 'por_defecto', 'moneda', 'impuesto_nombre', 'impuesto_tratamiento', 'impuesto_nota', 'entidad_vendedora', 'cuenta_cobro', 'estado'],
    datos.mercados.map((m) => [q(m.id), q(m.nombre), q(m.region), arr(m.paises), q(m.por_defecto), q(m.moneda), q(m.impuesto.nombre), q(m.impuesto.tratamiento), q(m.impuesto.nota), q(m.entidad_vendedora), q(m.cuenta_cobro), q(m.estado)]));
  ins('cobro.plan', ['id', 'nombre', 'orden', 'de_pago', 'max_trabajadores', 'max_centros', 'busqueda_externa', 'fotos_dias', 'resumen'],
    datos.planes.map((p) => [q(p.id), q(p.nombre), q(p.orden), q(p.de_pago), q(p.max_trabajadores), q(p.max_centros), q(p.busqueda_externa), q(p.fotos_dias), q(p.resumen)]));
  for (const p of datos.planes) {
    if (p.equivale_a || p.hereda) L.push(`update cobro.plan set equivale_a = ${q(p.equivale_a)}, hereda = ${q(p.hereda)} where id = ${q(p.id)};`);
  }
  ins('cobro.plan_modulo', ['plan', 'modulo', 'modo'], datos.planes.flatMap((p) => p.modulos.map((m) => [q(p.id), q(m.modulo), q(m.modo)])));
  ins('cobro.modalidad', ['id', 'nombre', 'descripcion', 'pago', 'intervalo', 'meses_cubiertos', 'meses_pagados', 'descuento_pct', 'permanencia_meses', 'instalacion_permitida'],
    datos.modalidades.map((m) => [q(m.id), q(m.nombre), q(m.descripcion), q(m.pago), q(m.intervalo), q(m.meses_cubiertos), q(m.meses_pagados), q(m.descuento_pct), q(m.permanencia_meses), q(m.instalacion)]));
  ins('cobro.modalidad_plan', ['modalidad', 'plan'], datos.modalidades.flatMap((m) => m.planes.map((p) => [q(m.id), q(p)])));
  ins('cobro.paquete_instalacion', ['id', 'nombre', 'descripcion', 'trabajadores_incluidos', 'maximo_trabajadores', 'a_presupuesto'],
    datos.instalacion.map((i) => [q(i.id), q(i.nombre), q(i.descripcion), q(i.trabajadores_incluidos), q(i.maximo_trabajadores), q(i.a_presupuesto)]));
  ins('cobro.complemento', ['id', 'nombre', 'descripcion'], datos.complementos.map((c) => [q(c.id), q(c.nombre), q(c.descripcion)]));
  ins('cobro.complemento_modulo', ['complemento', 'modulo', 'modo'], datos.complementos.flatMap((c) => c.modulos.map((m) => [q(c.id), q(m.modulo), q(m.modo)])));
  // Las listas se cargan en borrador, con sus precios, y pasan a vigentes al final.
  ins('cobro.lista_precios', ['mercado', 'version', 'vigente_desde', 'estado', 'fuente'],
    datos.listas.map((l) => [q(l.mercado), q(l.version), q(l.vigente_desde), q('borrador'), q(l.fuente)]));
  const precios = [];
  for (const l of datos.listas) {
    const f = (concepto, ref, importe, fuente = 'propietario') => precios.push([q(l.mercado), q(l.version), q(concepto), q(ref), q(importe), q(fuente)]);
    for (const [p, v] of Object.entries(l.trabajador_mes)) f('trabajador_mes', p, v);
    for (const [p, v] of Object.entries(l.minimo_mes)) f('minimo_mes', p, v);
    for (const [c, v] of Object.entries(l.complemento_mes)) f('complemento_mes', c, v.centimos, v.fuente);
    for (const [i, v] of Object.entries(l.instalacion)) {
      f('instalacion_base', i, v.base);
      if (v.trabajador_extra) f('instalacion_extra', i, v.trabajador_extra);
    }
  }
  ins('cobro.precio', ['mercado', 'version', 'concepto', 'referencia', 'importe_centimos', 'fuente'], precios);
  for (const l of datos.listas) {
    L.push(`update cobro.lista_precios set estado = ${q(l.estado)} where mercado = ${q(l.mercado)} and version = ${q(l.version)};`);
  }
  L.push(FIN);
  return L.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const datos = JSON.parse(readFileSync(new URL('../supabase/functions/_shared/cobro/datos_cobro.json', import.meta.url), 'utf8'));
  console.log(generarSemilla(datos));
}
