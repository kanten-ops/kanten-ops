// Textos y constantes del asistente externo que comparten la función de borde, las pruebas y la interfaz.
// Sin dependencias: lo importan Deno, Node y Next.
//
// BORRADOR SIN REVISIÓN JURÍDICA (D-IA-9). OpskrOn propone esta plantilla de advertencia; la empresa la edita
// desde la consola y es la empresa quien responde de su texto final. Un abogado debe revisarla antes de la
// salida al público (CLAUDE.md, sección 9). La función de borde nunca devuelve una respuesta externa sin
// advertencia: si la empresa la vacía, rige esta plantilla.

export const PLANTILLA_ADVERTENCIA =
  'Información de consulta externa: no procede de la base de tu empresa. Puede ser inexacta o no aplicarse a tu equipo, ' +
  'tu instalación o tu país. Contrástala con la realidad y verifícala con un técnico o con tu responsable antes de actuar. ' +
  'La responsabilidad de aplicarla es de quien la aplica; ni OpskrOn ni el proveedor del servicio de IA responden de ella. ' +
  'Si hay riesgo para las personas, no sigas: avisa a tu responsable o llama al 112.';

export const ETIQUETA_BORRADOR_ADVERTENCIA = 'Borrador de OpskrOn sin revisión jurídica. La empresa decide su texto final.';

export const MAX_ADVERTENCIA = 4000;

/** Texto que se muestra siempre: el de la empresa o, si lo dejó vacío, la plantilla. */
export function advertenciaEfectiva(textoEmpresa: string | null | undefined): string {
  const t = (textoEmpresa ?? '').trim();
  return t.length >= 20 ? t.slice(0, MAX_ADVERTENCIA) : PLANTILLA_ADVERTENCIA;
}

export const MENSAJE_SIN_BASE = 'No tenemos esta información en la base de tu empresa.';

export const PROVEEDORES = ['anthropic', 'gemini', 'openai_compatible'] as const;
export type TipoProveedor = (typeof PROVEEDORES)[number];

export const NOMBRE_PROVEEDOR: Record<TipoProveedor, string> = {
  anthropic: 'Claude (Anthropic) con búsqueda web',
  gemini: 'Gemini de pago con Búsqueda de Google y fuentes citadas',
  openai_compatible: 'Servicio compatible con la API de OpenAI (propio o alojado en la UE)',
};

/** Modelos por defecto: solo una propuesta editable por la empresa. Se fijan al contratar. */
export const MODELOS_PROPUESTOS: Record<TipoProveedor, { grande: string; pequeno: string }> = {
  anthropic: { grande: 'claude-sonnet-5-5', pequeno: 'claude-haiku-4-5' },
  gemini: { grande: 'gemini-2.5-pro', pequeno: 'gemini-2.5-flash' },
  openai_compatible: { grande: '', pequeno: '' },
};
