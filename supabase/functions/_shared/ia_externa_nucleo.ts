// Núcleo del asistente externo (bloque IA-EXTERNA). Sin dependencias de Deno ni de ningún SDK: lo conectan
// supabase/functions/asistente-externo/index.ts (proveedores reales y base) y las pruebas (dobles).
//
// Orden de decisiones, que no se altera:
//   1. Se retiran los datos personales de la pregunta (nada personal viaja fuera).
//   2. Se busca primero en la base de la empresa. Si responde con confianza, no se sale.
//   3. Se clasifica el riesgo con palabras clave (local). Una tarea de riesgo no se busca fuera NUNCA.
//   4. Sin orden de buscar fuera (botón) y sin búsqueda automática de la empresa, solo se ofrece: nada sale.
//   5. Con orden: caché de la empresa, clave configurada, límites (reserva atómica), segunda barrera de
//      riesgo con el modelo pequeño (si falla, no se busca) y, solo entonces, el modelo grande.
//   6. Toda respuesta externa lleva la advertencia obligatoria; los vídeos son enlaces; se registra el uso
//      sin el texto de la pregunta.
import { advertenciaEfectiva, MENSAJE_SIN_BASE, type TipoProveedor } from './ia_externa_texto.ts';
import { consultaAprovechable, retirarDatos, type Retirados } from './ia_externa_privacidad.ts';
import {
  categoriasEfectivas, clasificarRiesgo, leerClasificacion, mensajeRiesgo,
  type CategoriaRiesgo, type ConfigRiesgo,
} from './ia_externa_riesgo.ts';
import {
  claveCache, enlaceBusquedaVideos, esVideo, estimarTokens, limpiarEnlace, normalizar, palabrasClave, plataformaDeVideo,
} from './ia_externa_util.ts';

export const MAX_CONSULTA = 800;
export const MIN_CONSULTA = 5;

export interface ConfigIA {
  externa_activa: boolean;
  automatica: boolean;
  proveedor: TipoProveedor | null;
  modelo_grande: string | null;
  modelo_pequeno: string | null;
  base_url: string | null;
  busqueda_url: string | null;
  sector: string | null;
  riesgo_desactivadas: string[];
  riesgo_personalizadas: { id: string; nombre: string; palabras: string[] }[];
  terminos_privados: string[];
  advertencia: string | null;
  limite_dia_usuario: number;
  limite_dia_empresa: number;
  tope_mes: number;
  cache_dias: number;
}

export interface ResumenBase { slug: string; titulo: string; resumen: string; rango?: number }
export interface FuenteExterna { n: number; titulo: string; url: string; host: string }
export interface VideoExterno { titulo: string; url: string; plataforma: string }
export interface RespuestaExterna {
  resumen: string;
  fuentes: FuenteExterna[];
  videos: VideoExterno[];
  busqueda_videos_url: string;
  consultas: string[];
  proveedor: TipoProveedor;
  modelo: string;
  sin_fuentes: boolean;
}
export interface RespuestaCruda {
  texto: string;
  fuentes: { url: string; titulo?: string }[];
  consultas?: string[];
  tokens_entrada?: number;
  tokens_salida?: number;
}
export interface UsoModelo { texto: string; tokens_entrada?: number; tokens_salida?: number }

/** Lo que el núcleo necesita de un proveedor. El adaptador real usa el Vercel AI SDK (ia_externa_proveedores.ts). */
export interface ProveedorIA {
  tipo: TipoProveedor;
  modeloGrande: string;
  modeloPequeno: string;
  clasificar(consultaLimpia: string, categorias: CategoriaRiesgo[]): Promise<UsoModelo>;
  responder(consultaLimpia: string, contexto: { sector: string | null }): Promise<RespuestaCruda>;
}

export type MotivoLimite = 'dia_usuario' | 'dia_empresa' | 'mes';
export type ResultadoReserva =
  | { ok: true; id: string; restantes_hoy: number }
  | { ok: false; motivo: MotivoLimite; restantes_hoy: number };

export interface CierreUso {
  estado: 'hecha' | 'error' | 'bloqueada_riesgo';
  categoria?: string | null;
  tokens_entrada?: number;
  tokens_salida?: number;
}
export interface AnotacionUso {
  accion: 'cache' | 'riesgo' | 'sin_configurar' | 'limite';
  categoria?: string | null;
  clave_cache?: string | null;
  proveedor?: string | null;
  modelo?: string | null;
}

export interface Puertos {
  config(): Promise<ConfigIA | null>;
  buscarBase(consulta: string): Promise<ResumenBase[]>;
  cacheLeer(clave: string): Promise<RespuestaExterna | null>;
  cacheEscribir(clave: string, r: RespuestaExterna, dias: number): Promise<void>;
  proveedor(cfg: ConfigIA): Promise<ProveedorIA | null>;
  reservar(p: { clave_cache: string; proveedor: string; modelo: string }): Promise<ResultadoReserva>;
  cerrar(id: string, c: CierreUso): Promise<void>;
  /** Devuelve el identificador de la fila de uso, para poder valorar una respuesta servida desde la caché. */
  anotar(a: AnotacionUso): Promise<string | null>;
  restantesHoy(): Promise<number>;
}

export interface Entrada { pregunta: string; modo?: 'consultar' | 'buscar_fuera' | 'auto' }

export type Salida =
  | { estado: 'base_responde'; resultados: ResumenBase[] }
  | { estado: 'sin_base'; mensaje: string; ofrece_externa: true; base_parcial: ResumenBase[]; restantes_hoy: number; automatica: boolean }
  | { estado: 'riesgo'; categorias: string[]; mensaje: string }
  | { estado: 'externa'; respuesta: RespuestaExterna; advertencia: string; desde_cache: boolean; base_parcial: ResumenBase[]; restantes_hoy: number; uso_id: string | null }
  | { estado: 'externa_desactivada'; mensaje: string }
  | { estado: 'sin_configurar'; mensaje: string }
  | { estado: 'limite'; motivo: MotivoLimite; mensaje: string; restantes_hoy: number }
  | { estado: 'consulta_invalida'; mensaje: string }
  | { estado: 'error'; mensaje: string };

// ---------------------------------------------------------------------------------------------
// Base de la empresa: cobertura de la consulta por lo que devuelve la búsqueda
// ---------------------------------------------------------------------------------------------

export function cobertura(consulta: string, r: ResumenBase): number {
  const clave = palabrasClave(consulta);
  if (clave.length === 0) return 0;
  const texto = normalizar(`${r.titulo} ${r.resumen} ${r.slug.replace(/-/g, ' ')}`).split(' ').filter((w) => w.length >= 3);
  const cubre = (k: string) => texto.some((w) => {
    const n = Math.min(5, k.length, w.length);
    return n >= 4 ? w.slice(0, n) === k.slice(0, n) : w === k;
  });
  return clave.filter(cubre).length / clave.length;
}

export const UMBRAL_BASE_RESPONDE = 0.6;
export const UMBRAL_BASE_PARCIAL = 0.34;

export function consultaParaBase(consultaLimpia: string): string {
  const k = palabrasClave(consultaLimpia).slice(0, 8);
  return k.join(' or ');
}

async function evaluarBase(p: Puertos, consultaLimpia: string): Promise<{ fuerte: ResumenBase[]; parcial: ResumenBase[] }> {
  const q = consultaParaBase(consultaLimpia);
  if (!q) return { fuerte: [], parcial: [] };
  const todos = await p.buscarBase(q).catch(() => [] as ResumenBase[]);
  const con = todos.map((r) => ({ r, c: cobertura(consultaLimpia, r) })).sort((a, b) => b.c - a.c);
  return {
    fuerte: con.filter((x) => x.c >= UMBRAL_BASE_RESPONDE).map((x) => x.r).slice(0, 5),
    parcial: con.filter((x) => x.c >= UMBRAL_BASE_PARCIAL && x.c < UMBRAL_BASE_RESPONDE).map((x) => x.r).slice(0, 3),
  };
}

// ---------------------------------------------------------------------------------------------
// Preparar la respuesta del proveedor para mostrarla
// ---------------------------------------------------------------------------------------------

function textoPlano(t: string): string {
  return t.replace(/<[^>]*>/g, ' ').replace(/!?\[([^\]]*)\]\((?:[^)]*)\)/g, '$1').replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/(\*\*|__|`)/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function armarRespuesta(
  cruda: RespuestaCruda, consultaLimpia: string, tipo: TipoProveedor, modelo: string,
): RespuestaExterna | null {
  const vistos = new Set<string>();
  const fuentes: FuenteExterna[] = [];
  const videos: VideoExterno[] = [];
  for (const f of cruda.fuentes) {
    const e = limpiarEnlace(f.url, f.titulo);
    if (!e || vistos.has(e.url)) continue;
    vistos.add(e.url);
    if (esVideo(e)) {
      if (videos.length < 4) videos.push({ titulo: e.titulo, url: e.url, plataforma: plataformaDeVideo(e) });
    } else if (fuentes.length < 6) {
      fuentes.push({ n: fuentes.length + 1, titulo: e.titulo, url: e.url, host: e.host });
    }
  }
  let resumen = textoPlano(cruda.texto);
  if (resumen.length > 1400) {
    const corte = resumen.slice(0, 1400);
    const punto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('\n'));
    resumen = (punto > 600 ? corte.slice(0, punto + 1) : corte).trim();
  }
  // Una cita [n] solo vale si existe esa fuente: las inventadas se quitan.
  resumen = resumen.replace(/\s?\[(\d{1,2})\]/g, (m, n: string) => (Number(n) >= 1 && Number(n) <= fuentes.length ? m : ''));
  if (!resumen) return null;
  return {
    resumen, fuentes, videos, busqueda_videos_url: enlaceBusquedaVideos(consultaLimpia),
    consultas: (cruda.consultas ?? []).map((c) => String(c).slice(0, 160)).slice(0, 5),
    proveedor: tipo, modelo, sin_fuentes: fuentes.length === 0 && videos.length === 0,
  };
}

// ---------------------------------------------------------------------------------------------
// Entrada principal
// ---------------------------------------------------------------------------------------------

export function limpiarPregunta(pregunta: string, cfg: Pick<ConfigIA, 'terminos_privados'> | null): { texto: string; retirados: Retirados; total: number } {
  const r = retirarDatos(pregunta.slice(0, MAX_CONSULTA * 2), { terminos: cfg?.terminos_privados ?? [] });
  return { texto: r.texto.slice(0, MAX_CONSULTA), retirados: r.retirados, total: r.total };
}

const configRiesgo = (c: ConfigIA): ConfigRiesgo => ({ sector: c.sector, desactivadas: c.riesgo_desactivadas, personalizadas: c.riesgo_personalizadas });

export async function consultar(p: Puertos, e: Entrada): Promise<Salida> {
  if (typeof e.pregunta !== 'string' || e.pregunta.trim().length < MIN_CONSULTA) {
    return { estado: 'consulta_invalida', mensaje: 'Escribe una pregunta algo más larga.' };
  }
  if (e.pregunta.length > MAX_CONSULTA * 2) return { estado: 'consulta_invalida', mensaje: `La pregunta es demasiado larga (máximo ${MAX_CONSULTA} caracteres).` };
  const cfg = await p.config();
  if (!cfg || !cfg.externa_activa) {
    return { estado: 'externa_desactivada', mensaje: 'Tu empresa no tiene activada la búsqueda fuera de la base de conocimiento.' };
  }

  const limpio = limpiarPregunta(e.pregunta, cfg);
  if (!consultaAprovechable(limpio.texto)) {
    return { estado: 'consulta_invalida', mensaje: 'Tras quitar los datos personales no queda una consulta técnica. Descríbela sin nombres, teléfonos ni códigos.' };
  }
  const consulta = limpio.texto;

  const base = await evaluarBase(p, consulta);
  if (base.fuerte.length > 0) return { estado: 'base_responde', resultados: base.fuerte };

  const categorias = categoriasEfectivas(configRiesgo(cfg));
  const riesgo = clasificarRiesgo(consulta, categorias);
  if (riesgo.riesgo) {
    await p.anotar({ accion: 'riesgo', categoria: riesgo.categorias.map((c) => c.id).join(','), proveedor: cfg.proveedor }).catch(() => undefined);
    return { estado: 'riesgo', categorias: riesgo.categorias.map((c) => c.nombre), mensaje: mensajeRiesgo(riesgo.categorias.map((c) => c.nombre)) };
  }

  const modo = e.modo ?? 'consultar';
  const quiereFuera = modo === 'buscar_fuera' || (modo === 'auto' && cfg.automatica);
  if (!quiereFuera) {
    return { estado: 'sin_base', mensaje: MENSAJE_SIN_BASE, ofrece_externa: true, base_parcial: base.parcial,
      restantes_hoy: await p.restantesHoy().catch(() => 0), automatica: cfg.automatica };
  }

  const advertencia = advertenciaEfectiva(cfg.advertencia);
  const clave = await claveCache(consulta);

  if (cfg.cache_dias > 0) {
    const guardada = await p.cacheLeer(clave).catch(() => null);
    if (guardada) {
      const usoId = await p.anotar({ accion: 'cache', clave_cache: clave, proveedor: guardada.proveedor, modelo: guardada.modelo }).catch(() => null);
      return { estado: 'externa', respuesta: guardada, advertencia, desde_cache: true, base_parcial: base.parcial,
        restantes_hoy: await p.restantesHoy().catch(() => 0), uso_id: usoId };
    }
  }

  const prov = await p.proveedor(cfg);
  if (!prov) {
    await p.anotar({ accion: 'sin_configurar', proveedor: cfg.proveedor }).catch(() => undefined);
    return { estado: 'sin_configurar', mensaje: 'La búsqueda fuera de la base todavía no está configurada: el administrador de tu empresa debe indicar el proveedor y su clave en la consola.' };
  }

  const reserva = await p.reservar({ clave_cache: clave, proveedor: prov.tipo, modelo: prov.modeloGrande });
  if (!reserva.ok) {
    await p.anotar({ accion: 'limite', categoria: reserva.motivo, proveedor: prov.tipo }).catch(() => undefined);
    const que = reserva.motivo === 'dia_usuario' ? 'Has alcanzado tu límite de consultas externas de hoy.'
      : reserva.motivo === 'dia_empresa' ? 'Tu empresa ha alcanzado el límite diario de consultas externas.'
      : 'Tu empresa ha alcanzado el tope mensual de consultas externas.';
    return { estado: 'limite', motivo: reserva.motivo, mensaje: `${que} Inténtalo más tarde o consulta a tu responsable.`, restantes_hoy: reserva.restantes_hoy };
  }

  let tokensEntrada = 0;
  let tokensSalida = 0;
  try {
    // Segunda barrera: el modelo pequeño. Si no se puede comprobar, no se busca.
    const c = await prov.clasificar(consulta, categorias);
    tokensEntrada += c.tokens_entrada ?? estimarTokens(consulta);
    tokensSalida += c.tokens_salida ?? estimarTokens(c.texto);
    const lectura = leerClasificacion(c.texto, categorias);
    if (!lectura.ok) {
      await p.cerrar(reserva.id, { estado: 'error', tokens_entrada: tokensEntrada, tokens_salida: tokensSalida });
      return { estado: 'error', mensaje: 'No he podido comprobar si es seguro buscar esto fuera. Por precaución no se ha buscado: inténtalo de nuevo o consulta a tu responsable.' };
    }
    if (lectura.riesgo) {
      await p.cerrar(reserva.id, { estado: 'bloqueada_riesgo', categoria: lectura.categorias.map((x) => x.id).join(','), tokens_entrada: tokensEntrada, tokens_salida: tokensSalida });
      return { estado: 'riesgo', categorias: lectura.categorias.map((x) => x.nombre), mensaje: mensajeRiesgo(lectura.categorias.map((x) => x.nombre)) };
    }

    const cruda = await prov.responder(consulta, { sector: cfg.sector });
    tokensEntrada += cruda.tokens_entrada ?? estimarTokens(consulta) + 400;
    tokensSalida += cruda.tokens_salida ?? estimarTokens(cruda.texto);
    const respuesta = armarRespuesta(cruda, consulta, prov.tipo, prov.modeloGrande);
    if (!respuesta) {
      await p.cerrar(reserva.id, { estado: 'error', tokens_entrada: tokensEntrada, tokens_salida: tokensSalida });
      return { estado: 'error', mensaje: 'El servicio externo no ha devuelto nada aprovechable. Inténtalo de nuevo más tarde.' };
    }
    await p.cerrar(reserva.id, { estado: 'hecha', tokens_entrada: tokensEntrada, tokens_salida: tokensSalida });
    if (cfg.cache_dias > 0) await p.cacheEscribir(clave, respuesta, cfg.cache_dias).catch(() => undefined);
    return { estado: 'externa', respuesta, advertencia, desde_cache: false, base_parcial: base.parcial,
      restantes_hoy: Math.max(0, reserva.restantes_hoy), uso_id: reserva.id };
  } catch {
    await p.cerrar(reserva.id, { estado: 'error', tokens_entrada: tokensEntrada || undefined, tokens_salida: tokensSalida || undefined }).catch(() => undefined);
    return { estado: 'error', mensaje: 'El servicio externo no ha podido responder ahora. Inténtalo de nuevo en unos minutos.' };
  }
}

/** Texto de una sugerencia de contenido para el administrador, sin datos personales. */
export function prepararSugerencia(pregunta: string, cfg: Pick<ConfigIA, 'terminos_privados'> | null): { ok: true; tema: string } | { ok: false; mensaje: string } {
  const l = limpiarPregunta(pregunta, cfg);
  if (!consultaAprovechable(l.texto)) return { ok: false, mensaje: 'No queda un tema técnico tras quitar los datos personales.' };
  return { ok: true, tema: l.texto.slice(0, 300) };
}
