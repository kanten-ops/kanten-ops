// Cliente de la función de borde «asistente»: una sola llamada POST con el JWT de la persona. No
// guarda nada en el navegador y no reintenta solo: una pregunta repetida es otra fila de auditoría.

export interface FuenteRespuesta {
  tipo: "procedimiento" | "turno" | "fichaje" | "saldo";
  ref: string;
  etiqueta: string;
  url?: string;
  organismo?: string;
}

export interface PropuestaRespuesta {
  id: string;
  tipo: "solicitar_ausencia" | "ofrecer_turno" | "proponer_correccion" | "crear_procedimiento_propio";
  descripcion: string;
}

export interface RespuestaAsistente {
  ok: true;
  conversacion_id: string;
  registro_id: string;
  respuesta: string;
  fuentes: FuenteRespuesta[];
  propuestas: PropuestaRespuesta[];
  modelo: string;
  aviso: string;
}

export type CodigoError = "asistente_sin_configurar" | "modulo_no_contratado" | "pregunta_invalida" | "error_del_asistente" | "no_autenticado" | "sin_red" | "respuesta_ilegible";

export interface ErrorAsistente {
  ok: false;
  error: CodigoError;
  mensaje: string;
}

export interface DependenciasAsistente {
  /** URL del proyecto de Supabase, sin barra final. */
  url: string;
  token: () => Promise<string | null>;
  anon?: string;
  fetch?: typeof fetch;
}

export interface Pregunta {
  pregunta: string;
  conversacion_id?: string;
  historial?: { role: "user" | "assistant"; text: string }[];
}

export const urlFuncionAsistente = (url: string): string => `${url.replace(/\/+$/, "")}/functions/v1/asistente`;

export async function preguntar(d: DependenciasAsistente, p: Pregunta): Promise<RespuestaAsistente | ErrorAsistente> {
  const token = await d.token();
  if (!token) return { ok: false, error: "no_autenticado", mensaje: "Inicia sesión para usar el asistente." };
  let r: Response;
  try {
    r = await (d.fetch ?? fetch)(urlFuncionAsistente(d.url), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(d.anon ? { apikey: d.anon } : {}) },
      body: JSON.stringify(p),
    });
  } catch {
    return { ok: false, error: "sin_red", mensaje: "Sin conexión. El asistente necesita red; la base de conocimiento sigue disponible sin ella." };
  }
  let j: unknown;
  try {
    j = await r.json();
  } catch {
    return { ok: false, error: "respuesta_ilegible", mensaje: "El asistente ha devuelto una respuesta que no se entiende. Inténtalo de nuevo." };
  }
  const o = (j ?? {}) as Record<string, unknown>;
  if (o.ok === true && typeof o.respuesta === "string") return o as unknown as RespuestaAsistente;
  const error = (typeof o.error === "string" ? o.error : r.status === 401 ? "no_autenticado" : "error_del_asistente") as CodigoError;
  const mensaje = typeof o.mensaje === "string" ? o.mensaje : "El asistente no ha podido responder.";
  return { ok: false, error, mensaje };
}

// ---------------------------------------------------------------------------------------------
// Citas dentro del texto: [P:slug], [T:inicio], [F:entrada], [S:categoría]
// ---------------------------------------------------------------------------------------------

export type Segmento =
  | { tipo: "texto"; texto: string }
  | { tipo: "cita"; marca: "P" | "T" | "F" | "S"; ref: string; texto: string };

export function dividirConCitas(texto: string): Segmento[] {
  const salida: Segmento[] = [];
  const re = /\[([PTFS]):([^\]\n]{1,160})\]/g;
  let ultimo = 0;
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    if (m.index > ultimo) salida.push({ tipo: "texto", texto: texto.slice(ultimo, m.index) });
    salida.push({ tipo: "cita", marca: m[1] as "P" | "T" | "F" | "S", ref: (m[2] ?? "").trim(), texto: m[0] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) salida.push({ tipo: "texto", texto: texto.slice(ultimo) });
  return salida;
}
