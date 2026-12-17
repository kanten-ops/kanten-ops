// Catálogo de cobro de Kanten Ops: ÚNICO archivo de configuración de precios.
//
// Lo leen el guion que crea los productos en Stripe (scripts/stripe-catalogo.mjs), las funciones
// de borde que calculan el pedido, la base de datos de pruebas y las pantallas de facturación.
// No importa nada: es TypeScript puro para que lo ejecuten Deno, Node y el empaquetador de Next.
//
// Origen de las cifras (marcas del repositorio: V leído en la fuente, NV sin verificar):
//  - Base por centro, módulo de cuadrantes, nivel de garantía reforzado y facturación mínima:
//    sitio/src/datos/precios.json («Precios de ejemplo de la maqueta, sin compromiso») [V].
//  - Resto de módulos del catálogo de la base de datos: el sitio no les pone cifra, porque su
//    lista comercial (L2 a L5 y «reforzado») no coincide con el catálogo técnico de
//    core.modulo_catalogo. Sus importes son PROVISIONALES: inventados para poder probar el cobro,
//    sin ninguna decisión del propietario detrás. Están marcados fuente: 'provisional'.
//
// Los importes van en céntimos de euro, por centro de trabajo y mes, sin IVA.

export type FuentePrecio = 'sitio' | 'sitio_equivalencia' | 'provisional';

export interface LineaCatalogo {
  /** Clave de búsqueda estable del precio en Stripe. */
  lookup_key: string;
  /** Identificador estable del producto en Stripe (se fija al crearlo, por eso es idempotente). */
  producto: string;
  nombre: string;
  descripcion: string;
  centimos: number;
  fuente: FuentePrecio;
}

export const MONEDA = 'eur';
/** El sitio habla de «IVA no incluido»: los precios son netos. */
export const TAX_BEHAVIOR = 'exclusive';

/** Facturación mínima de ejemplo por empresa y mes (sitio, precios.json, minimoMes = 49 €) [V]. */
export const MINIMO_MES_CENTIMOS = 4900;

/** Único plan por ahora: el sitio no define planes, solo base por centro más módulos. */
export const PLANES = ['base'] as const;
export type Plan = (typeof PLANES)[number];

export const BASE: LineaCatalogo = {
  lookup_key: 'kanten_base_centro_mensual',
  producto: 'kanten_base_centro',
  nombre: 'Kanten Ops: base por centro de trabajo',
  descripcion: 'Presencia y jornada, registro íntegro y acceso del equipo. Se cobra por centro y mes.',
  centimos: 900,
  fuente: 'sitio',
};

// Una entrada por cada módulo de core.modulo_catalogo (migraciones 20261216000100 y 20261220000100).
export const MODULOS: Readonly<Record<string, LineaCatalogo>> = {
  cuadrantes: {
    lookup_key: 'kanten_mod_cuadrantes_centro_mensual',
    producto: 'kanten_mod_cuadrantes',
    nombre: 'Módulo: cuadrantes de turnos',
    descripcion: 'Borrador, celdas y publicación versionada de cuadrantes por sede.',
    centimos: 500, // «L4 Turnos y cuadrantes»: 5 €/centro/mes en el sitio [V]
    fuente: 'sitio',
  },
  ofertas_turno: {
    lookup_key: 'kanten_mod_ofertas_turno_centro_mensual',
    producto: 'kanten_mod_ofertas_turno',
    nombre: 'Módulo: ofertas e intercambios de turno',
    descripcion: 'Cesión e intercambio de turnos publicados, con aceptación y aprobación.',
    centimos: 200, // PROVISIONAL
    fuente: 'provisional',
  },
  ausencias: {
    lookup_key: 'kanten_mod_ausencias_centro_mensual',
    producto: 'kanten_mod_ausencias',
    nombre: 'Módulo: ausencias y saldos',
    descripcion: 'Solicitud, decisión y registro de ausencias, saldos y adjuntos.',
    centimos: 300, // PROVISIONAL
    fuente: 'provisional',
  },
  pases_temporales: {
    lookup_key: 'kanten_mod_pases_temporales_centro_mensual',
    producto: 'kanten_mod_pases_temporales',
    nombre: 'Módulo: pases temporales',
    descripcion: 'Pases de 1 a 24 horas para trabajadores temporales, con autorizante registrado.',
    centimos: 300, // PROVISIONAL
    fuente: 'provisional',
  },
  placas_nfc: {
    lookup_key: 'kanten_mod_placas_nfc_centro_mensual',
    producto: 'kanten_mod_placas_nfc',
    nombre: 'Módulo: placas NFC',
    descripcion: 'Provisión y puesta en servicio de placas NTAG 424 DNA. Las placas se presupuestan aparte.',
    centimos: 400, // PROVISIONAL
    fuente: 'provisional',
  },
  dispositivo_registrado_obligatorio: {
    lookup_key: 'kanten_mod_dispositivo_registrado_obligatorio_centro_mensual',
    producto: 'kanten_mod_dispositivo_registrado_obligatorio',
    nombre: 'Módulo: dispositivo registrado obligatorio',
    descripcion: 'El cliente solo admite eventos firmados por un dispositivo registrado.',
    // Se asume equivalente al «Nivel de garantía reforzado» del sitio (6 €/centro/mes) [V la cifra,
    // NV la equivalencia: lo decide el propietario].
    centimos: 600,
    fuente: 'sitio_equivalencia',
  },
  base_conocimiento: {
    lookup_key: 'kanten_mod_base_conocimiento_centro_mensual',
    producto: 'kanten_mod_base_conocimiento',
    nombre: 'Módulo: base de conocimiento propia',
    descripcion: 'Procedimientos propios de la empresa, copiados de la biblioteca o escritos, asignados a puestos y tareas.',
    centimos: 300, // PROVISIONAL
    fuente: 'provisional',
  },
  asistente_ia: {
    lookup_key: 'kanten_mod_asistente_ia_centro_mensual',
    producto: 'kanten_mod_asistente_ia',
    nombre: 'Módulo: asistente de IA',
    descripcion: 'Asistente que responde con citas y propone acciones que decide una persona. Incluye el correo de avisos.',
    centimos: 800, // PROVISIONAL
    fuente: 'provisional',
  },
};

/**
 * Ajuste a la facturación mínima. Stripe no tiene mínimo por suscripción, de modo que cuando el
 * total calculado queda por debajo, el pedido añade una línea de este precio con tantas unidades
 * como céntimos faltan (el precio vale 1 céntimo).
 */
export const AJUSTE_MINIMO: LineaCatalogo = {
  lookup_key: 'kanten_ajuste_minimo_centimo',
  producto: 'kanten_ajuste_minimo',
  nombre: 'Ajuste a la facturación mínima mensual',
  descripcion: 'Completa hasta la facturación mínima mensual por empresa. Una unidad es un céntimo.',
  centimos: 1,
  fuente: 'sitio',
};

export const MAX_CENTROS = 500;

export function todasLasLineas(): LineaCatalogo[] {
  return [BASE, ...Object.values(MODULOS), AJUSTE_MINIMO];
}

export function modulosDelCatalogo(): string[] {
  return Object.keys(MODULOS);
}

/** Módulo de la base de datos que corresponde a una clave de búsqueda de precio, o null. */
export function moduloDeLookupKey(lookupKey: string | null | undefined): string | null {
  if (!lookupKey) return null;
  for (const [modulo, l] of Object.entries(MODULOS)) if (l.lookup_key === lookupKey) return modulo;
  return null;
}

export interface PeticionPedido {
  plan: string;
  centros: number;
  modulos: string[];
}

export interface LineaPedido {
  lookup_key: string;
  concepto: string;
  cantidad: number;
  centimos_unidad: number;
  centimos_total: number;
}

export interface Pedido {
  plan: Plan;
  centros: number;
  modulos: string[];
  lineas: LineaPedido[];
  /** Total mensual sin IVA, en céntimos, incluido el ajuste a la mínima. */
  total_centimos: number;
  /** Suma de base y módulos antes del ajuste. */
  subtotal_centimos: number;
  ajuste_minimo_centimos: number;
}

export class ErrorPedido extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErrorPedido';
  }
}

/** Valida la petición y calcula líneas y total. Es la única fórmula: el servidor y la pantalla la comparten. */
export function calcularPedido(p: PeticionPedido): Pedido {
  if (!(PLANES as readonly string[]).includes(p.plan)) throw new ErrorPedido(`Plan no válido: ${String(p.plan)}`);
  if (!Number.isInteger(p.centros) || p.centros < 1 || p.centros > MAX_CENTROS) {
    throw new ErrorPedido(`Número de centros no válido: debe ser un entero entre 1 y ${MAX_CENTROS}`);
  }
  if (!Array.isArray(p.modulos) || p.modulos.some((m) => typeof m !== 'string')) {
    throw new ErrorPedido('Lista de módulos mal formada');
  }
  const modulos = [...new Set(p.modulos)].sort();
  const fuera = modulos.filter((m) => !(m in MODULOS));
  if (fuera.length > 0) throw new ErrorPedido(`Módulos fuera del catálogo: ${fuera.join(', ')}`);

  const lineas: LineaPedido[] = [
    { lookup_key: BASE.lookup_key, concepto: BASE.nombre, cantidad: p.centros, centimos_unidad: BASE.centimos, centimos_total: BASE.centimos * p.centros },
  ];
  for (const m of modulos) {
    const l = MODULOS[m]!;
    lineas.push({ lookup_key: l.lookup_key, concepto: l.nombre, cantidad: p.centros, centimos_unidad: l.centimos, centimos_total: l.centimos * p.centros });
  }
  const subtotal = lineas.reduce((s, l) => s + l.centimos_total, 0);
  const ajuste = Math.max(0, MINIMO_MES_CENTIMOS - subtotal);
  if (ajuste > 0) {
    lineas.push({ lookup_key: AJUSTE_MINIMO.lookup_key, concepto: AJUSTE_MINIMO.nombre, cantidad: ajuste, centimos_unidad: AJUSTE_MINIMO.centimos, centimos_total: ajuste });
  }
  return {
    plan: p.plan as Plan, centros: p.centros, modulos, lineas,
    total_centimos: subtotal + ajuste, subtotal_centimos: subtotal, ajuste_minimo_centimos: ajuste,
  };
}

export function formatoEuros(centimos: number): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(centimos / 100);
}
