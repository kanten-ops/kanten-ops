// Genera los datos de siembra de la biblioteca de plataforma a partir de supabase/seed/biblioteca/*.json.
// Salidas:
//   supabase/seed/biblioteca_plataforma.sql   siembra idempotente (la carga el servicio, no un cliente)
//   public/conocimiento/biblioteca.json       copia para el uso sin red (solo biblioteca de plataforma,
//                                             sin datos de ninguna empresa)
// Uso: node scripts/kb-genera-semilla.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(raiz, "supabase/seed/biblioteca");
const FECHA_CONSULTA = "2026-12-17";
const CREDITOS_ILUSTRACION = 135;
const SECTORES = ["limpieza", "mantenimiento", "seguridad", "piscinas", "fincas", "oficinas"];

const fuentes = JSON.parse(readFileSync(join(dir, "fuentes.json"), "utf8"));
const archivos = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "fuentes.json").sort();

const q = (t) => {
  if (t == null) return "null";
  if (t.includes("$k$")) throw new Error("Texto con la marca de cita $k$");
  return `$k$${t}$k$`;
};
const arr = (a) => `array[${a.map(q).join(", ")}]::text[]`;
const jb = (o) => `${q(JSON.stringify(o))}::jsonb`;

export function cargar() {
  const lista = [];
  const slugs = new Set();
  for (const f of archivos) {
    for (const p of JSON.parse(readFileSync(join(dir, f), "utf8"))) {
      if (slugs.has(p.slug)) throw new Error(`slug repetido ${p.slug}`);
      slugs.add(p.slug);
      const fu = fuentes.fuentes[p.fuente];
      if (!fu) throw new Error(`fuente desconocida ${p.fuente} en ${p.slug}`);
      const lic = fuentes.licencias[fu.licencia];
      const sec = p.sectores.filter((s) => !SECTORES.includes(s));
      if (sec.length) throw new Error(`sector desconocido ${sec} en ${p.slug}`);
      const medios = p.medios.map((m, i) => {
        if (m.tipo === "video") {
          const v = fuentes.medios.video[m.ref];
          if (!v) throw new Error(`vídeo desconocido ${m.ref}`);
          return { tipo: "video", url: v.url, titulo: v.titulo, autor: v.autor, licencia: v.licencia,
            licencia_url: null, pagina_fuente: v.pagina, generada: false, herramienta: null,
            creditos_generacion: null, orden: i };
        }
        const il = fuentes.medios.ilustracion[m.ref];
        if (!il) throw new Error(`ilustración desconocida ${m.ref}`);
        return { tipo: "imagen", url: il.archivo, titulo: il.titulo,
          autor: "OpskrOn (ilustración generada con IA)",
          licencia: "Ilustración generada con Magnific por encargo de OpskrOn; no es una fotografía real",
          licencia_url: null, pagina_fuente: null, generada: true,
          herramienta: "Magnific, images_generate (modo auto, 4:3)",
          creditos_generacion: CREDITOS_ILUSTRACION, orden: i };
      });
      const adicional = p.fuente_adicional ? fuentes.fuentes[p.fuente_adicional] : null;
      lista.push({
        slug: p.slug, titulo: p.titulo, resumen: p.resumen, sectores: p.sectores, oficios: p.oficios,
        tareas: p.tareas, idioma: "es", version: 1, pasos: p.pasos, avisos: p.avisos, materiales: p.materiales,
        origen: "plataforma", fuente_url: fu.url, fuente_titulo: fu.titulo, organismo: lic.organismo,
        licencia: lic.licencia, licencia_url: lic.licencia_url,
        atribucion: lic.atribucion + (adicional ? ` Fuente adicional: ${adicional.titulo} (${adicional.url}).` : ""),
        nota_licencia: lic.nota, fecha_consulta: FECHA_CONSULTA, resumen_propio: true,
        fuente_adicional_url: adicional ? adicional.url : null, medios });
    }
  }
  return lista;
}

export function sql(lista) {
  const o = [
    "-- Siembra de la biblioteca de plataforma. Generada por scripts/kb-genera-semilla.mjs; no se edita a mano.",
    "-- Se carga con el rol de servicio (sin RLS). Es idempotente: repetirla actualiza el contenido.",
    "-- Cada resumen está redactado por OpskrOn en español a partir de una fuente pública; no es el texto oficial.",
    "-- Debe ejecutarse dentro de una transacción (psql --single-transaction o un bloque begin/commit del llamador).",
  ];
  for (const p of lista) {
    o.push(`insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, oficios, tareas, idioma, estado,
  pasos, avisos, materiales, origen, fuente_url, organismo, licencia, licencia_url, atribucion, nota_licencia,
  fecha_consulta, resumen_propio)
values (null, ${q(p.slug)}, ${q(p.titulo)}, ${q(p.resumen)}, ${arr(p.sectores)}, ${arr(p.oficios)}, ${arr(p.tareas)},
  'es', 'publicado', ${jb(p.pasos)}, ${jb(p.avisos)}, ${jb(p.materiales)}, 'plataforma', ${q(p.fuente_url)},
  ${q(p.organismo)}, ${q(p.licencia)}, ${q(p.licencia_url)}, ${q(p.atribucion)}, ${q(p.nota_licencia)},
  date '${p.fecha_consulta}', true)
on conflict (tenant_id, slug) do update set titulo = excluded.titulo, resumen = excluded.resumen,
  sectores = excluded.sectores, oficios = excluded.oficios, tareas = excluded.tareas, pasos = excluded.pasos,
  avisos = excluded.avisos, materiales = excluded.materiales, fuente_url = excluded.fuente_url,
  organismo = excluded.organismo, licencia = excluded.licencia, licencia_url = excluded.licencia_url,
  atribucion = excluded.atribucion, nota_licencia = excluded.nota_licencia,
  fecha_consulta = excluded.fecha_consulta;`);
    o.push(`delete from kb.medio where procedimiento_id = (select id from kb.procedimiento where tenant_id is null and slug = ${q(p.slug)});`);
    for (const m of p.medios) {
      o.push(`insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo, autor, licencia, licencia_url,
  pagina_fuente, generada, herramienta, creditos_generacion, fecha_consulta, orden)
select null, id, ${q(m.tipo)}, ${q(m.url)}, ${q(m.titulo)}, ${q(m.autor)}, ${q(m.licencia)}, ${q(m.licencia_url)},
  ${q(m.pagina_fuente)}, ${m.generada}, ${q(m.herramienta)}, ${m.creditos_generacion ?? "null"},
  date '${FECHA_CONSULTA}', ${m.orden}
from kb.procedimiento where tenant_id is null and slug = ${q(p.slug)};`);
    }
  }
  o.push("");
  return o.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lista = cargar();
  writeFileSync(join(raiz, "supabase/seed/biblioteca_plataforma.sql"), sql(lista));
  mkdirSync(join(raiz, "public/conocimiento"), { recursive: true });
  writeFileSync(join(raiz, "public/conocimiento/biblioteca.json"),
    JSON.stringify({ generado_para: "biblioteca de plataforma", fecha_consulta: FECHA_CONSULTA, procedimientos: lista }));
  const porSector = {};
  for (const p of lista) porSector[p.sectores[0]] = (porSector[p.sectores[0]] ?? 0) + 1;
  console.log(`${lista.length} procedimientos`, porSector);
}
