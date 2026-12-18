// Lee una variable de entorno o secreto de la función. Se accede a `Deno` por `globalThis` para que este
// archivo también se pueda comprobar con tsc, que no conoce ese objeto.
type ConDeno = { Deno?: { env: { get(nombre: string): string | undefined } } };

export function entorno(nombre: string): string | undefined {
  const v = (globalThis as ConDeno).Deno?.env.get(nombre);
  return v === undefined || v === '' ? undefined : v;
}
