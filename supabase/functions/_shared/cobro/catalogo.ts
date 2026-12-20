// Catálogo de cobro de OpskrOn: lógica sobre el ÚNICO archivo de datos datos_cobro.json.
//
// Modelo (decisión del propietario, 2026-12-17): precio por TRABAJADOR ACTIVO y mes en tres planes
// de pago (Esencial, Profesional, Completo) más el plan Gratis, con tres modalidades (mensual,
// anual prepagada, trienal prepagada), paquetes de instalación de cobro único, complementos por
// empresa y facturación mínima. Las cifras y las reglas son datos por mercado: este archivo no
// lleva ningún importe. Lo leen el guion de Stripe, las funciones de borde, las pantallas de
// facturación y las pruebas. TypeScript puro: lo ejecutan Deno, Node y el empaquetador de Next.
import datosJson from './datos_cobro.json' with { type: 'json' };

export type ModoModulo = 'encendido' | 'disponible';
export interface ModuloDePlan { modulo: string; modo: ModoModulo }

export interface Mercado {
  id: string; nombre: string; region: string; paises: string[]; por_defecto: boolean; moneda: string;
  impuesto: { nombre: string; tratamiento: string; nota: string };
  entidad_vendedora: string | null; cuenta_cobro: string; estado: string;
}
export interface PlanDatos {
  id: string; nombre: string; orden: number; de_pago: boolean; equivale_a: string | null; hereda: string | null;
  max_trabajadores: number | null; max_centros: number | null; busqueda_externa: boolean; fotos_dias: number | null;
  resumen: string; incluye: string[]; modulos: ModuloDePlan[];
}
export interface ModalidadDatos {
  id: string; nombre: string; descripcion: string; pago: 'suscripcion' | 'prepago'; intervalo: 'month' | 'year' | null;
  meses_cubiertos: number; meses_pagados: number; descuento_pct: number | null;
  /** Meses de permanencia por plan. D-119: es 0 en todas las modalidades; el mecanismo queda como capacidad apagada. */
  permanencia_por_plan: Record<string, number>;
  planes: string[]; instalacion: boolean; factura: string;
  /** Paquetes de instalación que esta modalidad bonifica (dato versionado): se piden igual pero no se cobran. */
  instalacion_incluida: string[];
}
export interface InstalacionDatos {
  id: string; nombre: string; descripcion: string; incluye: string[]; trabajadores_incluidos: number | null;
  maximo_trabajadores: number | null; a_presupuesto: boolean;
}
export interface ComplementoDatos { id: string; nombre: string; descripcion: string; modulos: ModuloDePlan[] }
export interface ListaPrecios {
  mercado: string; version: number; vigente_desde: string; estado: string; fuente: string;
  trabajador_mes: Record<string, number>; minimo_mes: Record<string, number>;
  complemento_mes: Record<string, { centimos: number; fuente: string }>;
  instalacion: Record<string, { base: number; trabajador_extra: number | null }>;
}
export interface DatosCobro {
  version: number; mercados: Mercado[]; planes: PlanDatos[]; modalidades: ModalidadDatos[];
  instalacion: InstalacionDatos[]; complementos: ComplementoDatos[]; listas: ListaPrecios[];
}

export const DATOS = datosJson as unknown as DatosCobro;

export type FuentePrecio = 'propietario' | 'provisional';

export const MERCADO_POR_DEFECTO: string = DATOS.mercados.find((m) => m.por_defecto)!.id;
export const PLAN_GRATIS = 'gratis';
export const PLANES_DE_PAGO: string[] = DATOS.planes.filter((p) => p.de_pago).sort((a, b) => a.orden - b.orden).map((p) => p.id);
export const PLANES: string[] = DATOS.planes.slice().sort((a, b) => a.orden - b.orden).map((p) => p.id);
export const MODALIDADES: string[] = DATOS.modalidades.map((m) => m.id);
export const MAX_TRABAJADORES = 10000;

export const plan = (id: string): PlanDatos | undefined => DATOS.planes.find((p) => p.id === id);
export const modalidad = (id: string): ModalidadDatos | undefined => DATOS.modalidades.find((m) => m.id === id);
export const mercado = (id: string): Mercado | undefined => DATOS.mercados.find((m) => m.id === id);
export const paqueteInstalacion = (id: string): InstalacionDatos | undefined => DATOS.instalacion.find((i) => i.id === id);
export const complemento = (id: string): ComplementoDatos | undefined => DATOS.complementos.find((c) => c.id === id);

/** Lista de precios vigente de un mercado, o undefined si el mercado aún no tiene precios. */
export function listaVigente(mercadoId: string): ListaPrecios | undefined {
  return DATOS.listas.filter((l) => l.mercado === mercadoId && l.estado === 'vigente').sort((a, b) => b.version - a.version)[0];
}

/** Mercado que corresponde a un país (código ISO de dos letras); el predeterminado si ninguno lo lista. */
export function mercadoDePais(pais: string | null | undefined): Mercado {
  const p = (pais ?? '').toUpperCase();
  return DATOS.mercados.find((m) => m.paises.includes(p)) ?? mercado(MERCADO_POR_DEFECTO)!;
}

/** Módulos de un plan con lo que hereda, sin repetir. «equivale_a» (Gratis) toma los de otro plan. */
export function modulosDelPlan(id: string): ModuloDePlan[] {
  const salida = new Map<string, ModoModulo>();
  const visto = new Set<string>();
  let actual: PlanDatos | undefined = plan(id);
  const cadena: PlanDatos[] = [];
  while (actual && !visto.has(actual.id)) {
    visto.add(actual.id);
    cadena.unshift(actual);
    actual = plan(actual.equivale_a ?? actual.hereda ?? '');
  }
  for (const p of cadena) for (const m of p.modulos) salida.set(m.modulo, m.modo === 'encendido' || !salida.has(m.modulo) ? m.modo : salida.get(m.modulo)!);
  return [...salida].map(([modulo, modo]) => ({ modulo, modo })).sort((a, b) => a.modulo.localeCompare(b.modulo));
}

/** Módulos que el plan enciende por sí mismo (los «disponibles» no se encienden solos). */
export function modulosEncendidos(planId: string, complementos: string[] = []): string[] {
  const s = new Set(modulosDelPlan(planId).filter((m) => m.modo === 'encendido').map((m) => m.modulo));
  for (const c of complementos) for (const m of complemento(c)?.modulos ?? []) if (m.modo === 'encendido') s.add(m.modulo);
  return [...s].sort();
}

/** Todos los módulos que el catálogo de planes y complementos conoce. */
export function modulosDelCatalogo(): string[] {
  const s = new Set<string>();
  for (const p of DATOS.planes) for (const m of p.modulos) s.add(m.modulo);
  for (const c of DATOS.complementos) for (const m of c.modulos) s.add(m.modulo);
  return [...s].sort();
}

/** Plan más bajo cuyos módulos cubren los dados; null si alguno no está en ningún plan. */
export function planMinimoParaModulos(modulos: string[]): string | null {
  for (const p of PLANES_DE_PAGO) {
    const tiene = new Set(modulosDelPlan(p).map((m) => m.modulo));
    if (modulos.every((m) => tiene.has(m))) return p;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Claves de búsqueda de Stripe
// ---------------------------------------------------------------------------------------------
export const claveAsiento = (planId: string, mod: string) => `ops_${planId}_trabajador_${mod}`;
export const claveComplemento = (id: string, mod: string) => `ops_compl_${id}_${mod}`;
export const claveAjuste = (mod: string) => `ops_ajuste_minimo_${mod}`;
export const claveInstalacionBase = (paquete: string) => `ops_instalacion_${paquete}_base`;
export const claveInstalacionExtra = (paquete: string) => `ops_instalacion_${paquete}_trabajador_extra`;

export type ClaveInterpretada =
  | { tipo: 'asiento'; plan: string; modalidad: string }
  | { tipo: 'complemento'; complemento: string; modalidad: string }
  | { tipo: 'ajuste'; modalidad: string }
  | { tipo: 'instalacion'; paquete: string; parte: 'base' | 'extra' };

/** Traduce una clave de búsqueda de precio a lo que representa, o null si no es de este catálogo. */
export function interpretarClave(clave: string | null | undefined): ClaveInterpretada | null {
  if (!clave) return null;
  for (const p of PLANES_DE_PAGO) for (const m of MODALIDADES) if (clave === claveAsiento(p, m)) return { tipo: 'asiento', plan: p, modalidad: m };
  for (const c of DATOS.complementos) for (const m of MODALIDADES) if (clave === claveComplemento(c.id, m)) return { tipo: 'complemento', complemento: c.id, modalidad: m };
  for (const m of MODALIDADES) if (clave === claveAjuste(m)) return { tipo: 'ajuste', modalidad: m };
  for (const i of DATOS.instalacion) {
    if (clave === claveInstalacionBase(i.id)) return { tipo: 'instalacion', paquete: i.id, parte: 'base' };
    if (clave === claveInstalacionExtra(i.id)) return { tipo: 'instalacion', paquete: i.id, parte: 'extra' };
  }
  return null;
}

/** Claves del modelo anterior (base por centro más módulos): ya no se venden, pero pueden llegar en eventos viejos. */
export const esClaveAntigua = (clave: string | null | undefined) => !!clave && /^ops_(base_centro|mod_)/.test(clave) || clave === 'ops_ajuste_minimo_centimo';

// ---------------------------------------------------------------------------------------------
// Líneas que existen en Stripe (las crea scripts/stripe-catalogo.mjs)
// ---------------------------------------------------------------------------------------------
export interface LineaCatalogo {
  lookup_key: string;
  producto: string;
  nombre: string;
  descripcion: string;
  centimos: number;
  /** Intervalo de facturación en Stripe; null = cobro único. */
  intervalo: 'month' | 'year' | null;
  fuente: FuentePrecio;
  tipo: 'asiento' | 'complemento' | 'ajuste' | 'instalacion';
}

export const MONEDA = 'eur';
/** El IVA se calcula aparte: los precios son netos. */
export function taxBehavior(mercadoId: string): 'exclusive' | 'inclusive' {
  return mercado(mercadoId)?.impuesto.tratamiento === 'incluido' ? 'inclusive' : 'exclusive';
}

const factor = (m: ModalidadDatos) => m.meses_pagados;

/** Todas las líneas de precio de un mercado con lista vigente. Vacío si no hay lista. */
export function todasLasLineas(mercadoId: string = MERCADO_POR_DEFECTO): LineaCatalogo[] {
  const lista = listaVigente(mercadoId);
  if (!lista) return [];
  const out: LineaCatalogo[] = [];
  for (const m of DATOS.modalidades) {
    for (const p of m.planes) {
      const base = lista.trabajador_mes[p];
      if (base === undefined) continue;
      out.push({
        lookup_key: claveAsiento(p, m.id), producto: `ops_plan_${p}`, nombre: `OpskrOn ${plan(p)!.nombre}: trabajador activo`,
        descripcion: `Plan ${plan(p)!.nombre}. Una unidad es un trabajador activo (${m.nombre.toLowerCase()}).`,
        centimos: base * factor(m), intervalo: m.intervalo, fuente: 'propietario', tipo: 'asiento',
      });
    }
    out.push({
      lookup_key: claveAjuste(m.id), producto: 'ops_ajuste_minimo', nombre: 'Ajuste a la facturación mínima',
      descripcion: 'Completa hasta la facturación mínima por empresa. Una unidad es un céntimo.',
      centimos: 1, intervalo: m.intervalo, fuente: 'propietario', tipo: 'ajuste',
    });
    for (const c of DATOS.complementos) {
      const precio = lista.complemento_mes[c.id];
      if (!precio) continue;
      out.push({
        lookup_key: claveComplemento(c.id, m.id), producto: `ops_compl_${c.id}`, nombre: `Complemento: ${c.nombre}`,
        descripcion: `${c.descripcion} Por empresa (${m.nombre.toLowerCase()}).`,
        centimos: precio.centimos * factor(m), intervalo: m.intervalo,
        fuente: precio.fuente === 'provisional' ? 'provisional' : 'propietario', tipo: 'complemento',
      });
    }
  }
  for (const i of DATOS.instalacion) {
    const precio = lista.instalacion[i.id];
    if (!precio) continue;
    out.push({
      lookup_key: claveInstalacionBase(i.id), producto: `ops_instalacion_${i.id}`, nombre: `Instalación ${i.nombre.toLowerCase()}`,
      descripcion: i.descripcion, centimos: precio.base, intervalo: null, fuente: 'propietario', tipo: 'instalacion',
    });
    if (precio.trabajador_extra) {
      out.push({
        lookup_key: claveInstalacionExtra(i.id), producto: `ops_instalacion_${i.id}`, nombre: `Instalación ${i.nombre.toLowerCase()}: trabajador adicional`,
        descripcion: `Por cada trabajador por encima de ${i.trabajadores_incluidos}.`, centimos: precio.trabajador_extra, intervalo: null,
        fuente: 'propietario', tipo: 'instalacion',
      });
    }
  }
  return out;
}

export interface ProductoCatalogo { id: string; nombre: string; descripcion: string }

/** Productos de Stripe que agrupan las líneas de precio de un mercado (un producto por plan, complemento, paquete y el ajuste). */
export function productosDelCatalogo(mercadoId: string = MERCADO_POR_DEFECTO): ProductoCatalogo[] {
  const out = new Map<string, ProductoCatalogo>();
  for (const l of todasLasLineas(mercadoId)) {
    if (out.has(l.producto)) continue;
    const k = interpretarClave(l.lookup_key)!;
    if (k.tipo === 'asiento') {
      out.set(l.producto, { id: l.producto, nombre: `OpskrOn: plan ${plan(k.plan)!.nombre}`, descripcion: `${plan(k.plan)!.resumen} Se cobra por trabajador activo.` });
    } else if (k.tipo === 'complemento') {
      const c = complemento(k.complemento)!;
      out.set(l.producto, { id: l.producto, nombre: `OpskrOn, complemento: ${c.nombre}`, descripcion: c.descripcion });
    } else if (k.tipo === 'instalacion') {
      const i = paqueteInstalacion(k.paquete)!;
      out.set(l.producto, { id: l.producto, nombre: `OpskrOn: instalación ${i.nombre.toLowerCase()}`, descripcion: i.descripcion });
    } else {
      out.set(l.producto, { id: l.producto, nombre: 'OpskrOn: ajuste a la facturación mínima', descripcion: 'Completa hasta la facturación mínima por empresa. Una unidad es un céntimo.' });
    }
  }
  return [...out.values()];
}

// ---------------------------------------------------------------------------------------------
// Pedido
// ---------------------------------------------------------------------------------------------
export interface PeticionPedido {
  mercado?: string;
  plan: string;
  modalidad: string;
  /** Trabajadores activos de la empresa, contados en la base de datos. */
  trabajadores: number;
  instalacion?: string;
  complementos?: string[];
}

export interface LineaPedido {
  lookup_key: string;
  tipo: 'asiento' | 'complemento' | 'ajuste' | 'instalacion';
  concepto: string;
  cantidad: number;
  centimos_unidad: number;
  centimos_total: number;
  /** Se repite cada periodo (true) o se cobra una vez en la primera factura (false). */
  recurrente: boolean;
}

export interface Pedido {
  mercado: string;
  moneda: string;
  plan: string;
  modalidad: string;
  trabajadores: number;
  complementos: string[];
  instalacion: string | null;
  /** Instalación bonificada por la modalidad: el paquete se presta, pero no hay cobro único ni línea en Stripe. */
  instalacion_incluida: { paquete: string; etiqueta: string; valor_centimos: number } | null;
  lineas: LineaPedido[];
  /** Meses que cubre cada periodo de facturación (1, 12 o 36). */
  meses_periodo: number;
  /** Suma de asientos y complementos de un periodo, antes del ajuste. */
  subtotal_centimos: number;
  /** Lo que falta para la facturación mínima del periodo. */
  ajuste_minimo_centimos: number;
  minimo_periodo_centimos: number;
  /** Total recurrente de un periodo, con el ajuste. Es la «próxima factura» estimada. */
  total_recurrente_centimos: number;
  /** Cobro único de la instalación. */
  total_unico_centimos: number;
  /** Primera factura: recurrente más instalación. */
  total_primera_factura_centimos: number;
  /** Equivalente mensual del total recurrente (redondeado al céntimo). */
  equivalente_mensual_centimos: number;
  /** Cuántos trabajadores cubre el pago (solo en prepago; en suscripción se factura por uso). */
  trabajadores_cubiertos: number | null;
  permanencia_meses: number;
}

export class ErrorPedido extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErrorPedido';
  }
}

/** Valida la petición y calcula líneas y totales. Es la única fórmula: el servidor y la pantalla la comparten. */
export function calcularPedido(p: PeticionPedido): Pedido {
  const mercadoId = p.mercado ?? MERCADO_POR_DEFECTO;
  if (!mercado(mercadoId)) throw new ErrorPedido(`Mercado no válido: ${String(mercadoId)}`);
  const lista = listaVigente(mercadoId);
  if (!lista) throw new ErrorPedido('Este mercado todavía no tiene tarifas. Escríbanos para contratar.');
  if (p.plan === PLAN_GRATIS) throw new ErrorPedido('El plan Gratis no se contrata: no tiene suscripción.');
  if (!PLANES_DE_PAGO.includes(p.plan)) throw new ErrorPedido(`Plan no válido: ${String(p.plan)}`);
  const mod = modalidad(p.modalidad);
  if (!mod) throw new ErrorPedido(`Modalidad no válida: ${String(p.modalidad)}`);
  if (!mod.planes.includes(p.plan)) {
    throw new ErrorPedido(`La modalidad ${mod.nombre.toLowerCase()} no está disponible para el plan ${plan(p.plan)!.nombre}.`);
  }
  if (!Number.isInteger(p.trabajadores) || p.trabajadores < 1 || p.trabajadores > MAX_TRABAJADORES) {
    throw new ErrorPedido(`Número de trabajadores no válido: debe ser un entero entre 1 y ${MAX_TRABAJADORES}`);
  }
  const compl = p.complementos ?? [];
  if (!Array.isArray(compl) || compl.some((c) => typeof c !== 'string')) throw new ErrorPedido('Lista de complementos mal formada');
  const complementos = [...new Set(compl)].sort();
  const fuera = complementos.filter((c) => !complemento(c) || !lista.complemento_mes[c]);
  if (fuera.length > 0) throw new ErrorPedido(`Complementos fuera del catálogo: ${fuera.join(', ')}`);

  const f = factor(mod);
  const precioAsiento = lista.trabajador_mes[p.plan];
  if (precioAsiento === undefined) throw new ErrorPedido(`El plan ${plan(p.plan)!.nombre} no tiene precio en este mercado`);
  const lineas: LineaPedido[] = [{
    lookup_key: claveAsiento(p.plan, mod.id), tipo: 'asiento', concepto: `Plan ${plan(p.plan)!.nombre}: trabajador activo`,
    cantidad: p.trabajadores, centimos_unidad: precioAsiento * f, centimos_total: precioAsiento * f * p.trabajadores, recurrente: true,
  }];
  for (const c of complementos) {
    const u = lista.complemento_mes[c]!.centimos * f;
    lineas.push({ lookup_key: claveComplemento(c, mod.id), tipo: 'complemento', concepto: `Complemento: ${complemento(c)!.nombre}`, cantidad: 1, centimos_unidad: u, centimos_total: u, recurrente: true });
  }
  const subtotal = lineas.reduce((s, l) => s + l.centimos_total, 0);
  const minimo = (lista.minimo_mes[p.plan] ?? 0) * f;
  const ajuste = Math.max(0, minimo - subtotal);
  if (ajuste > 0) {
    lineas.push({ lookup_key: claveAjuste(mod.id), tipo: 'ajuste', concepto: 'Ajuste a la facturación mínima', cantidad: ajuste, centimos_unidad: 1, centimos_total: ajuste, recurrente: true });
  }

  let instalacion: string | null = null;
  let instalacionIncluida: Pedido['instalacion_incluida'] = null;
  if (p.instalacion !== undefined && p.instalacion !== null && p.instalacion !== '') {
    const paq = paqueteInstalacion(p.instalacion);
    if (!paq) throw new ErrorPedido(`Paquete de instalación no válido: ${String(p.instalacion)}`);
    if (paq.a_presupuesto) throw new ErrorPedido(`La instalación ${paq.nombre.toLowerCase()} se presupuesta aparte: escríbanos.`);
    const precio = lista.instalacion[paq.id];
    if (precio) {
      if (!mod.instalacion) throw new ErrorPedido(`La modalidad ${mod.nombre.toLowerCase()} no incluye instalación.`);
      if (paq.maximo_trabajadores !== null && p.trabajadores > paq.maximo_trabajadores) {
        throw new ErrorPedido(`La instalación ${paq.nombre.toLowerCase()} llega hasta ${paq.maximo_trabajadores} trabajadores: para más, pida presupuesto.`);
      }
      instalacion = paq.id;
      const extraN = paq.trabajadores_incluidos !== null && precio.trabajador_extra ? Math.max(0, p.trabajadores - paq.trabajadores_incluidos) : 0;
      if (mod.instalacion_incluida.includes(paq.id)) {
        // Bonificada por la modalidad (dato): valor informativo, sin línea ni cobro único.
        instalacionIncluida = {
          paquete: paq.id, etiqueta: `incluida con el pago ${mod.id === 'anual' ? 'anual' : mod.id === 'trienal' ? 'trienal' : mod.nombre.toLowerCase()}`,
          valor_centimos: precio.base + extraN * (precio.trabajador_extra ?? 0),
        };
      } else {
      lineas.push({ lookup_key: claveInstalacionBase(paq.id), tipo: 'instalacion', concepto: `Instalación ${paq.nombre.toLowerCase()}`, cantidad: 1, centimos_unidad: precio.base, centimos_total: precio.base, recurrente: false });
      const extra = paq.trabajadores_incluidos !== null && precio.trabajador_extra ? Math.max(0, p.trabajadores - paq.trabajadores_incluidos) : 0;
      if (extra > 0) {
        lineas.push({ lookup_key: claveInstalacionExtra(paq.id), tipo: 'instalacion', concepto: `Instalación ${paq.nombre.toLowerCase()}: trabajadores adicionales`, cantidad: extra, centimos_unidad: precio.trabajador_extra!, centimos_total: precio.trabajador_extra! * extra, recurrente: false });
      }
      }
    }
    // Autoservicio: gratis, sin línea.
  }
  const unico = lineas.filter((l) => !l.recurrente).reduce((s, l) => s + l.centimos_total, 0);
  const recurrente = subtotal + ajuste;
  return {
    mercado: mercadoId, moneda: mercado(mercadoId)!.moneda, plan: p.plan, modalidad: mod.id, trabajadores: p.trabajadores,
    complementos, instalacion, instalacion_incluida: instalacionIncluida, lineas, meses_periodo: mod.meses_cubiertos, subtotal_centimos: subtotal,
    ajuste_minimo_centimos: ajuste, minimo_periodo_centimos: minimo, total_recurrente_centimos: recurrente,
    total_unico_centimos: unico, total_primera_factura_centimos: recurrente + unico,
    equivalente_mensual_centimos: Math.round(recurrente / mod.meses_cubiertos),
    trabajadores_cubiertos: mod.pago === 'prepago' ? p.trabajadores : null,
    permanencia_meses: mod.permanencia_por_plan[p.plan] ?? 0,
  };
}

/** Importe en la moneda del mercado, con el formato de España. */
export function formatoDinero(centimos: number, moneda: string = MONEDA): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: moneda.toUpperCase() }).format(centimos / 100);
}
export const formatoEuros = (centimos: number) => formatoDinero(centimos, 'eur');
