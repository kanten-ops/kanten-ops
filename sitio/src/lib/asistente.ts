// Motor del asistente automático de la web. Es una máquina de estados con reglas y con el contenido de la
// propia web (precios, planes y preguntas frecuentes): no usa IA generativa, no envía nada a ningún
// servidor y no guarda la conversación. Recibe sus datos por parámetro para poder probarse en Node.
import type datosAsistente from "../datos/asistente.json";

export type DatosAsistente = typeof datosAsistente;
export type Chip = { id: string; texto: string; href?: string; activo?: boolean };
export type Mensaje = { de: "bot" | "yo"; texto: string };
export type Estado = {
  paso: "libre" | "sector" | "tamano" | "centros" | "necesidades";
  sector?: string;
  n?: number;
  centros?: string;
  necesidades: string[];
};
export type Salida = { estado: Estado; mensajes: Mensaje[]; chips: Chip[] };

type Plan = { id: string; nombre: string; precioTrabajadorMes: number; trabajadoresMax?: number; centrosMax?: number };
type Modalidad = { id: string; mesesCubiertos: number; mesesPagados: number; permanenciaMeses?: Record<string, number> };
export type PreciosAsistente = { planes: Plan[]; minimoMes: Record<string, number>; modalidades: Modalidad[] };
export type Contexto = {
  datos: DatosAsistente;
  precios: PreciosAsistente;
  faq: { p: string; r: string }[];
  marca: string;
  /** Ruta con prefijo de idioma de una página del sitio. */
  ruta: (camino: string) => string;
  /** La función de cálculo de precios del sitio, inyectada para no acoplar el motor a los datos. */
  calcular: (precios: never, plan: string, modalidad: string, trabajadores: number, complementos: string[], instalacion?: string) => { total: number; porMes: number; porTrabajador: number };
};

export const ESTADO_INICIAL: Estado = { paso: "libre", necesidades: [] };

/** Minúsculas, sin acentos ni signos, con espacios simples. */
export function normalizar(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const rellenar = (plantilla: string, v: Record<string, unknown>) => plantilla.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);

export function detectarIntento(texto: string, datos: DatosAsistente): string | null {
  const t = ` ${normalizar(texto)} `;
  let mejor: { id: string; puntos: number } | null = null;
  for (const i of datos.intenciones) {
    const puntos = i.palabras.filter((p) => t.includes(` ${p} `)).length;
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { id: i.id, puntos };
  }
  return mejor?.id ?? null;
}

/** La pregunta frecuente que mejor responde al texto, o null si ninguna lo hace con seguridad. */
export function buscarFaq(texto: string, faq: Contexto["faq"], datos: DatosAsistente): { indice: number; p: string; r: string } | null {
  const vacias = new Set(datos.vacias);
  const tokens = [...new Set(normalizar(texto).split(" ").filter((w) => w.length > 3 && !vacias.has(w)))];
  if (!tokens.length) return null;
  const raiz = (w: string) => (w.length > 5 ? w.slice(0, w.length - 1) : w);
  const puntuadas = faq
    .map((f, indice) => {
      const p = ` ${normalizar(f.p)} `;
      const r = ` ${normalizar(f.r)} `;
      let enPregunta = 0;
      let enRespuesta = 0;
      for (const w of tokens) {
        if (p.includes(raiz(w))) enPregunta += 1;
        else if (r.includes(raiz(w))) enRespuesta += 1;
      }
      return { indice, enPregunta, puntos: enPregunta * 2 + enRespuesta };
    })
    .sort((a, b) => b.puntos - a.puntos);
  const [primera, segunda] = puntuadas;
  if (!primera) return null;
  // Si dos preguntas empatan, la consulta es ambigua: mejor no responder que responder otra cosa.
  if (segunda && segunda.puntos === primera.puntos) return null;
  // Acierta si todas las palabras con contenido caen en la pregunta, o si hay coincidencia amplia.
  const aciertaEnPregunta = primera.enPregunta >= 1 && primera.enPregunta === tokens.length;
  const aciertaAmplio = primera.puntos >= 3 && primera.enPregunta >= 1;
  return aciertaEnPregunta || aciertaAmplio ? { indice: primera.indice, ...faq[primera.indice]! } : null;
}

function numeroDe(texto: string): number | null {
  const m = normalizar(texto).match(/\b(\d{1,4})\b/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 5000 ? n : null;
}

const NIVELES = ["esencial", "profesional", "completo"] as const;

function datosPrecio(ctx: Contexto) {
  const p = ctx.precios;
  const precio = (id: string) => p.planes.find((x) => x.id === id)!;
  const gratis = precio("gratis");
  const mensual = p.modalidades.find((m) => m.id === "mensual")!;
  const anual = p.modalidades.find((m) => m.id === "anual")!;
  const trienal = p.modalidades.find((m) => m.id === "trienal")!;
  return {
    esencial: `${eur(precio("esencial").precioTrabajadorMes)}`,
    profesional: `${eur(precio("profesional").precioTrabajadorMes)}`,
    completo: `${eur(precio("completo").precioTrabajadorMes)}`,
    minEsencial: eur(p.minimoMes["esencial"]!),
    minProfesional: eur(p.minimoMes["profesional"]!),
    minCompleto: eur(p.minimoMes["completo"]!),
    gratisMax: gratis.trabajadoresMax ?? 5,
    gratisCentros: gratis.centrosMax ?? 1,
    pagados: anual.mesesPagados,
    cubiertos: anual.mesesCubiertos,
    descuentoTrienal: Math.round(100 - (100 * trienal.mesesPagados) / trienal.mesesCubiertos),
    mensual,
  };
}

const chipsFin = (ctx: Contexto, ids: ("precios" | "contacto" | "otra" | "faq" | "seguridad" | "producto")[]): Chip[] =>
  ids.map((id) =>
    id === "otra"
      ? { id: "volver", texto: ctx.datos.chipsFin.otra }
      : { id: `ir:${id}`, texto: ctx.datos.chipsFin[id], href: ctx.ruta(id === "contacto" ? "demo" : id === "faq" ? "preguntas-frecuentes" : id === "seguridad" ? "seguridad-privacidad" : id) },
  );

export function inicial(ctx: Contexto): Salida {
  return {
    estado: { ...ESTADO_INICIAL, necesidades: [] },
    mensajes: [{ de: "bot", texto: rellenar(ctx.datos.saludo, { marca: ctx.marca }) }],
    chips: ctx.datos.chipsInicio.map((c) => ({ ...c })),
  };
}

export function recomendar(estado: Estado, ctx: Contexto): { texto: string; planId: string } {
  const d = ctx.datos.plan;
  const n = estado.n ?? 5;
  const nivelMax = Math.max(0, ...estado.necesidades.map((id) => NIVELES.indexOf(d.necesidadesOpciones.find((o) => o.id === id)!.nivel as (typeof NIVELES)[number])));
  const v = datosPrecio(ctx);
  const planBase = NIVELES[nivelMax]!;
  if (planBase === "esencial" && n <= v.gratisMax && estado.centros === "uno") {
    return { planId: "gratis", texto: rellenar(d.recomGratis, { n, ...v }) };
  }
  const plan = ctx.precios.planes.find((p) => p.id === planBase)!;
  const mensual = ctx.calcular(ctx.precios as never, planBase, "mensual", n, []);
  const anual = ctx.calcular(ctx.precios as never, planBase, "anual", n, []);
  const meses = v.mensual.permanenciaMeses?.[planBase];
  const permanencia = meses ? rellenar(d.permanencia, { meses }) : "";
  const cuerpo = rellenar(d.recomPago, { n, plan: plan.nombre, total: eur(mensual.total), porTrabajador: eur(mensual.porTrabajador), pagados: v.pagados, cubiertos: v.cubiertos, anualMes: eur(anual.porMes), permanencia });
  return { planId: planBase, texto: `${cuerpo} ${d.notaRecom}`.replace(/ {2,}/g, " ").trim() };
}

const chipsNecesidades = (estado: Estado, ctx: Contexto): Chip[] => [
  ...ctx.datos.plan.necesidadesOpciones.map((o) => ({ id: `nec:${o.id}`, texto: o.texto, activo: estado.necesidades.includes(o.id) })),
  { id: "nec:listo", texto: ctx.datos.plan.listo },
];

/** Avanza la conversación con un chip pulsado o con un texto escrito. */
export function responder(estado: Estado, entrada: { chip?: string; texto?: string }, ctx: Contexto): Salida {
  const { datos } = ctx;
  const bot = (texto: string): Mensaje => ({ de: "bot", texto });
  const yo = (texto: string): Mensaje => ({ de: "yo", texto });
  const libre: Estado = { paso: "libre", necesidades: [] };
  const v = datosPrecio(ctx);
  const salida = (e: Estado, mensajes: Mensaje[], chips: Chip[]): Salida => ({ estado: e, mensajes, chips });
  const preguntaSector = (e: Estado, previo: Mensaje[]) => salida({ ...e, paso: "sector" }, [...previo, bot(datos.plan.sector)], datos.plan.sectores.map((s) => ({ id: `sector:${s.id}`, texto: s.texto })));
  const preguntaTamano = (e: Estado, previo: Mensaje[]) => salida({ ...e, paso: "tamano" }, [...previo, bot(datos.plan.tamano)], datos.plan.tramos.map((t) => ({ id: `tam:${t.n}`, texto: t.texto })));
  const preguntaCentros = (e: Estado, previo: Mensaje[]) => salida({ ...e, paso: "centros" }, [...previo, bot(datos.plan.centros)], datos.plan.centrosOpciones.map((c) => ({ id: `cen:${c.id}`, texto: c.texto })));
  const preguntaNecesidades = (e: Estado, previo: Mensaje[]) => salida({ ...e, paso: "necesidades" }, [...previo, bot(datos.plan.necesidades)], chipsNecesidades(e, ctx));
  const temas = (): Chip[] => ctx.faq.slice(0, 5).map((f, i) => ({ id: `faq:${i}`, texto: f.p }));

  if (entrada.chip) {
    const id = entrada.chip;
    const texto = [...datos.chipsInicio, ...datos.plan.sectores.map((s) => ({ id: `sector:${s.id}`, texto: s.texto })), ...datos.plan.tramos.map((t) => ({ id: `tam:${t.n}`, texto: t.texto })), ...datos.plan.centrosOpciones.map((c) => ({ id: `cen:${c.id}`, texto: c.texto }))].find((c) => c.id === id)?.texto;
    const eco = texto ? [yo(texto)] : [];
    if (id === "volver") return inicial(ctx);
    if (id === "plan") return preguntaSector({ ...libre }, eco);
    if (id === "precio") return salida(libre, [...eco, bot(rellenar(datos.respuestas.precio, v))], chipsFin(ctx, ["precios", "contacto", "otra"]));
    if (id === "duda") return salida(libre, [...eco, bot(datos.respuestas.duda)], [...temas(), ...chipsFin(ctx, ["faq"])]);
    if (id === "persona") return salida(libre, [...eco, bot(datos.respuestas.persona)], chipsFin(ctx, ["contacto", "otra"]));
    if (id.startsWith("faq:")) {
      const f = ctx.faq[Number(id.slice(4))];
      if (f) return salida(libre, [yo(f.p), bot(`${datos.respuestas.faqIntro} ${f.r}`)], chipsFin(ctx, ["faq", "contacto", "otra"]));
    }
    if (id.startsWith("sector:")) return preguntaTamano({ ...estado, sector: id.slice(7) }, eco);
    if (id.startsWith("tam:")) return preguntaCentros({ ...estado, n: Number(id.slice(4)) }, eco);
    if (id.startsWith("cen:")) return preguntaNecesidades({ ...estado, centros: id.slice(4) }, eco);
    if (id.startsWith("nec:") && id !== "nec:listo") {
      const n = id.slice(4);
      const necesidades = estado.necesidades.includes(n) ? estado.necesidades.filter((x) => x !== n) : [...estado.necesidades, n];
      const e = { ...estado, necesidades };
      return salida(e, [], chipsNecesidades(e, ctx));
    }
    if (id === "nec:listo") {
      if (!estado.necesidades.length) return salida(estado, [bot(datos.plan.ningunaNecesidad)], chipsNecesidades(estado, ctx));
      const r = recomendar(estado, ctx);
      return salida(libre, [yo(datos.plan.listo), bot(r.texto)], chipsFin(ctx, ["precios", "contacto", "otra"]));
    }
    return inicial(ctx);
  }

  const texto = (entrada.texto ?? "").trim().slice(0, 300);
  if (!texto) return salida(estado, [], []);
  const eco = [yo(texto)];
  // Dentro del cuestionario, un texto responde a la pregunta pendiente.
  if (estado.paso === "tamano") {
    const n = numeroDe(texto);
    if (n) return preguntaCentros({ ...estado, n }, eco);
  }
  if (estado.paso === "sector") {
    const t = normalizar(texto);
    const s = datos.plan.sectores.find((x) => t.includes(normalizar(x.texto).split(" ")[0]!));
    return preguntaTamano({ ...estado, sector: s?.id ?? "otro" }, eco);
  }
  const intento = detectarIntento(texto, datos);
  const r = datos.respuestas;
  switch (intento) {
    case "plan":
      return preguntaSector({ ...libre }, eco);
    case "precio":
      return salida(libre, [...eco, bot(rellenar(r.precio, v))], chipsFin(ctx, ["precios", "contacto", "otra"]));
    case "gratis":
      return salida(libre, [...eco, bot(rellenar(r.gratis, v))], chipsFin(ctx, ["contacto", "precios", "otra"]));
    case "descuento":
      return salida(libre, [...eco, bot(rellenar(r.descuento, v))], chipsFin(ctx, ["precios", "contacto", "otra"]));
    case "persona":
      return salida(libre, [...eco, bot(r.persona)], chipsFin(ctx, ["contacto", "otra"]));
    case "demo":
      return salida(libre, [...eco, bot(r.demo)], chipsFin(ctx, ["contacto", "otra"]));
    case "seguridad":
      return salida(libre, [...eco, bot(r.seguridad)], chipsFin(ctx, ["seguridad", "contacto", "otra"]));
    case "sinred":
      return salida(libre, [...eco, bot(r.sinred)], chipsFin(ctx, ["producto", "contacto", "otra"]));
    case "gracias":
      return salida(libre, [...eco, bot(r.gracias)], datos.chipsInicio.map((c) => ({ ...c })));
    case "adios":
      return salida(libre, [...eco, bot(r.adios)], []);
    case "saludo":
      return salida(libre, [...eco, bot(r.saludo)], datos.chipsInicio.map((c) => ({ ...c })));
    default: {
      const f = buscarFaq(texto, ctx.faq, datos);
      if (f) return salida(libre, [...eco, bot(`${r.faqIntro} ${f.r}`)], chipsFin(ctx, ["faq", "contacto", "otra"]));
      return salida(libre, [...eco, bot(r.fallback)], [...temas().slice(0, 3), ...chipsFin(ctx, ["contacto"])]);
    }
  }
}
