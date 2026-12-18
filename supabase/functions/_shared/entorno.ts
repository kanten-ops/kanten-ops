// Lee una variable de entorno o secreto de la función. Transición del cambio de nombre a OpskrOn: si no
// existe `OPS_X`, se lee el nombre anterior `KANTEN_X`, que es el que tienen hoy los secretos alojados.
// Cuando los secretos del proyecto se hayan renombrado a `OPS_*`, se borra la segunda lectura.
// Se accede a `Deno` por `globalThis` para que este archivo también se pueda comprobar con tsc, que no
// conoce ese objeto.
type ConDeno = { Deno?: { env: { get(nombre: string): string | undefined } } };
const leer = (nombre: string): string | undefined => (globalThis as ConDeno).Deno?.env.get(nombre);

export function entorno(nombre: string): string | undefined {
  const v = leer(nombre);
  if (v !== undefined && v !== '') return v;
  return nombre.startsWith('OPS_') ? leer(`KANTEN_${nombre.slice(4)}`) : undefined;
}
