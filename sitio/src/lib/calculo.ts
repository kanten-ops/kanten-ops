// Cálculo de precios de ejemplo, sin importar el JSON de datos: así lo ejecutan igual Next y las pruebas de Node.
export interface DatosCalculo {
  planes: { id: string; precioTrabajadorMes: number }[];
  minimoMes: Record<string, number>;
  modalidades: { id: string; nombre: string; mesesCubiertos: number; mesesPagados: number; planes: string[]; permanenciaMeses?: Record<string, number>; instalacionIncluida?: string[] }[];
  complementos: { id: string; precioMes: number }[];
  instalacion: { id: string; precio?: number; trabajadoresIncluidos?: number; trabajadorExtra?: number }[];
}


export type ResultadoPrecio = {
  /** Total recurrente de un periodo de facturación (un mes, un año o tres años), con la facturación mínima. */
  total: number;
  /** Lo que se suma para llegar a la facturación mínima. */
  ajuste: number;
  /** Equivalente por mes del total recurrente. */
  porMes: number;
  /** Equivalente por trabajador y mes. */
  porTrabajador: number;
  /** Cobro único de la instalación (0 si la modalidad la incluye). */
  instalacion: number;
  /** Instalación bonificada por la modalidad: paquete y valor de lista que no se cobra. */
  instalacionIncluida: { id: string; valor: number } | null;
  mesesPeriodo: number;
};

export function modalidadDe(d: DatosCalculo, id: string): DatosCalculo["modalidades"][number] {
  return d.modalidades.find((m) => m.id === id) ?? d.modalidades[0]!;
}

export function calcular(d: DatosCalculo, planId: string, modalidadId: string, trabajadores: number, complementos: string[], instalacionId = "autoservicio"): ResultadoPrecio {
  const plan = d.planes.find((p) => p.id === planId && p.id !== "gratis") ?? d.planes[1]!;
  const mod = modalidadDe(d, modalidadId);
  const n = Math.max(1, Math.round(trabajadores));
  const f = mod.mesesPagados;
  const asientos = plan.precioTrabajadorMes * 100 * f * n;
  const compl = d.complementos.filter((c) => complementos.includes(c.id)).reduce((s, c) => s + c.precioMes * 100 * f, 0);
  const minimo = d.minimoMes[plan.id]! * 100 * f;
  const subtotal = asientos + compl;
  const total = Math.max(minimo, subtotal);
  const inst = d.instalacion.find((i) => i.id === instalacionId) ;
  let instalacion = 0;
  let instalacionIncluida: ResultadoPrecio["instalacionIncluida"] = null;
  if (inst?.precio && mod.id !== "mensual") {
    const extra = inst.trabajadoresIncluidos && inst.trabajadorExtra ? Math.max(0, n - inst.trabajadoresIncluidos) * inst.trabajadorExtra : 0;
    if (mod.instalacionIncluida?.includes(inst.id)) instalacionIncluida = { id: inst.id, valor: inst.precio + extra };
    else instalacion = inst.precio + extra;
  }
  return {
    total: total / 100,
    ajuste: (total - subtotal) / 100,
    porMes: total / 100 / mod.mesesCubiertos,
    porTrabajador: total / 100 / mod.mesesCubiertos / n,
    instalacion,
    instalacionIncluida,
    mesesPeriodo: mod.mesesCubiertos,
  };
}


/** Total de un mes con pago mensual y sin complementos: la misma cuenta que `calcular` para ese caso, sin cargar todos los datos. Una prueba comprueba que coinciden. */
export const totalMensual = (p: { precioTrabajadorMes: number; minimoMes: number }, n: number) =>
  Math.max(p.minimoMes * 100, Math.round(p.precioTrabajadorMes * 100) * Math.max(1, Math.round(n))) / 100;
