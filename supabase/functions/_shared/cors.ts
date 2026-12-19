// CORS de las funciones de borde que llama la consola desde un navegador. En lugar de «*», se contesta con el origen de la petición solo si está
// en la lista de orígenes permitidos (variable OPS_CORS_ORIGENES, separada por comas; por defecto, la aplicación en https://app.opskron.com).
// Estas funciones se autentican con una cabecera Authorization y no con una cookie, de modo que un origen ajeno no podía hacer nada con «*»; se
// restringe igualmente porque no hay motivo para dejarlo abierto (revisión de seguridad 19-12-2026, B-9). Probada en cors.test.ts.

export const ORIGENES_POR_DEFECTO = ['https://app.opskron.com'];

/** Lista de orígenes a partir de la variable de entorno: solo se admiten https y http://localhost; lo demás se descarta. */
export function origenesPermitidos(valor: string | undefined): string[] {
  const lista = (valor ?? '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter((s) => /^(https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?|http:\/\/localhost(:[0-9]{1,5})?)$/.test(s));
  return lista.length > 0 ? lista : ORIGENES_POR_DEFECTO;
}

/** Cabeceras CORS de la respuesta: con el origen permitido se refleja; con otro (o sin origen) no se añade ninguna cabecera de permiso. */
export function cabecerasCors(origen: string | null, permitidos: string[], metodos = 'POST, OPTIONS'): Record<string, string> {
  const base: Record<string, string> = { vary: 'Origin' };
  if (origen && permitidos.includes(origen)) {
    return {
      ...base,
      'access-control-allow-origin': origen,
      'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
      'access-control-allow-methods': metodos,
      'access-control-max-age': '600',
    };
  }
  return base;
}
