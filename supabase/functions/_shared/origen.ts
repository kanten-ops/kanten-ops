// Origen de una llamada a una función de borde pública: la dirección IP se convierte en una huella SHA-256 antes de salir de la función, de modo que
// la base de datos cuenta intentos y anota abusos sin guardar ninguna dirección (revisión de seguridad 19-12-2026, B-3). Probada en origen.test.ts.

/** Dirección del cliente: cf-connecting-ip, x-real-ip o la última de x-forwarded-for (la que vio el primer proxy de confianza). */
export function origenDe(cab: { get(n: string): string | null }): string | null {
  const directa = cab.get('cf-connecting-ip') ?? cab.get('x-real-ip');
  if (directa && directa.trim()) return directa.trim().slice(0, 80);
  const xff = (cab.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1]!.slice(0, 80) : null;
}

/** SHA-256 en hexadecimal de «sal + dirección». Con la misma sal y la misma dirección da siempre lo mismo; sin la sal no se recupera la dirección por fuerza bruta. */
export async function huellaDeOrigen(ip: string, sal = ''): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sal}|${ip.trim().toLowerCase()}`));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
