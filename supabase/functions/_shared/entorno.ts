// Lee una variable de entorno o secreto de la función. Transición del cambio de nombre a OpskrOn: si no
// existe `OPS_X`, se lee el nombre anterior `KANTEN_X`, que es el que tienen hoy los secretos alojados.
// Cuando los secretos del proyecto se hayan renombrado a `OPS_*`, se borra la segunda lectura.
export function entorno(nombre: string): string | undefined {
  const v = Deno.env.get(nombre);
  if (v !== undefined && v !== '') return v;
  return nombre.startsWith('OPS_') ? Deno.env.get(`KANTEN_${nombre.slice(4)}`) : undefined;
}
