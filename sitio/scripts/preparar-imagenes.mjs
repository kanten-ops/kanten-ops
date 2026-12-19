#!/usr/bin/env node
// Prepara las imágenes del sitio: recorta las capturas reales de la aplicación (datos ficticios) y
// las ilustraciones de sector, y las guarda en AVIF y WebP a dos anchos en public/img/. Escribe
// src/datos/imagenes.json con las dimensiones, que usa el componente Captura para reservar el hueco
// y evitar saltos de diseño. No se ejecuta al compilar: el resultado queda en el repositorio.
// Las capturas salen de la aplicación en local con la semilla de demostración (scripts/e2e/) a
// 1440 × 900 (escritorio) o 390 × 844 (móvil) con factor de escala 2. Los recortes están en píxeles CSS.
// Uso: SRC=<carpeta de capturas> node scripts/preparar-imagenes.mjs
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const SRC = process.env.SRC ?? "/tmp/claude-0/s/079110742797/scratchpad";
const require = createRequire(import.meta.url);
const sharp = (() => { for (const b of [SITIO, "/home/user/ops-code/node_modules"]) { try { return require(require.resolve("sharp", { paths: [b] })); } catch {} } throw new Error("sharp no está instalado"); })();

// [id, archivo origen, tipo, recorte css [x, y, ancho, alto] (o null), escala del origen]
const E = (id, f, c) => [id, f, "escritorio", c];
const M = (id, f, c) => [id, f, "movil", c];
const I = (id, f) => [id, f, "ilustracion", null];
// Fotografía de archivo con licencia: se recorta a 4:3 con el encuadre más interesante.
const F = (id, f) => [id, f, "foto", null];
export const LISTA = [
  E("cuadrante", "sitio/app/d_planificacion.png", [0, 0, 1440, 800]),
  E("ausencias", "sitio/app/d_ausencias.png", [0, 0, 1440, 800]),
  E("acceso-dispositivos", "sitio/app/d_acceso.png", [0, 0, 1440, 800]),
  E("conocimiento", "sitio/app/d_conocimiento.png", [0, 0, 1440, 800]),
  E("fichaje-politica", "fichaje/01_politica_escritorio.png", [0, 0, 1440, 800]),
  E("nomina-variables", "nomina-capturas/06_exportar_gestoria.png", [0, 0, 1440, 800]),
  E("hojas-firma", "nomina-capturas/19_hojas_seguimiento.png", [0, 0, 1440, 800]),
  E("rondas-informe", "rondas/i02_informe.png", [0, 0, 1440, 800]),
  E("rondas-calendario", "rondas/c10_calendario.png", [0, 0, 1440, 800]),
  E("activos-inventario", "activos/a04_inventario_importado.png", [0, 0, 1440, 800]),
  E("incidencias", "pausas/12_consola_incidencias.png", [0, 0, 1440, 800]),
  E("rentabilidad", "horas/a05_coste_frente_a_ventas.png", [0, 0, 1440, 800]),
  E("asistente", "integracion/32_consola_asistente.png", [0, 0, 1440, 800]),
  E("visitas-agenda", "visitas_real/v05_agenda_visitas.png", [0, 0, 1440, 800]),
  E("tablon", "equipo/04d_seguimiento.png", [0, 0, 1440, 800]),
  M("m-inicio", "sitio/app/m_inicio.png", [0, 0, 390, 844]),
  M("m-turnos", "sitio/app/m_turnos.png", [0, 0, 390, 844]),
  M("m-fichaje", "sitio/app/m_fichaje.png", [0, 0, 390, 844]),
  M("m-solicitudes", "sitio/app/m_solicitudes.png", [0, 0, 390, 844]),
  M("m-pausa", "pausas/02_movil_dentro_con_boton_pausar.png", [0, 0, 390, 844]),
  M("m-ronda-firma", "rondas3/w02_firma.png", [0, 0, 390, 844]),
  M("m-tarea-foto", "equipo/02b_con_foto.png", [0, 0, 390, 844]),
  M("m-hoja-firma", "nomina/12_movil_firma_dibujada.png", [0, 0, 390, 844]),
  M("m-visita-ruta", "visitas_real/v06_ruta_del_dia_movil.png", [0, 0, 390, 844]),
  M("m-visita-informe", "visitas_real/v11_informe_listo_movil.png", [0, 0, 390, 844]),
  M("m-sin-red", "offline/o01_sin_red_inicio.png", [0, 0, 390, 780]),
  M("m-qr", "fichaje/11_movil_qr_recibo.png", [0, 0, 390, 770]),
  ["informe-visita", "publico_visita/p01_informe_visita.png", "informe", [340, 60, 1530, 2300]],
  F("sector-limpieza", "sitio/mag/limpieza.jpg"),
  F("sector-mantenimiento", "sitio/mag/mantenimiento.jpg"),
  F("sector-vigilancia", "sitio/mag/vigilancia.jpg"),
  F("sector-profesionales", "sitio/mag/profesionales.jpg"),
];

const ANCHOS = { escritorio: [800, 1600], movil: [390, 780], ilustracion: [640, 1280], foto: [640, 1280], informe: [640, 1200] };
const destino = join(SITIO, "public", "img");
mkdirSync(destino, { recursive: true });
const manifiesto = {};
const FILTRO = process.env.FILTRO ? new Set(process.env.FILTRO.split(",")) : null;
const previo = (() => { try { return JSON.parse(readFileSync(join(SITIO, "src", "datos", "imagenes.json"), "utf8")); } catch { return {}; } })();
Object.assign(manifiesto, previo);
for (const [id, f, tipo, c] of LISTA) {
  if (FILTRO && !FILTRO.has(id)) continue;
  const ruta = join(SRC, f);
  const meta = await sharp(ruta).metadata();
  let base = sharp(ruta);
  let ancho = meta.width, alto = meta.height;
  if (c) {
    // El origen de escritorio y móvil está a escala 2 (2880 / 1440); el informe público está a 2200 px reales.
    const k = tipo === "informe" ? 1 : meta.width / (tipo === "movil" ? 390 : 1440);
    const r = { left: Math.round(c[0] * k), top: Math.round(c[1] * k), width: Math.round(c[2] * k), height: Math.round(c[3] * k) };
    r.height = Math.min(r.height, meta.height - r.top);
    base = base.extract(r);
    ancho = r.width; alto = r.height;
  }
  if (tipo === "foto") { base = base.resize({ width: 1600, height: 1200, fit: "cover", position: "attention" }); ancho = 1600; alto = 1200; }
  const png = await base.png().toBuffer();
  for (const w of ANCHOS[tipo]) {
    for (const [ext, opc] of [["avif", { quality: 52, effort: 6, chromaSubsampling: "4:4:4" }], ["webp", { quality: 78, effort: 5 }]]) {
      const t = sharp(png).resize({ width: w, withoutEnlargement: true });
      writeFileSync(join(destino, `${id}-${w}.${ext}`), await (ext === "avif" ? t.avif(opc) : t.webp(opc)).toBuffer());
    }
  }
  manifiesto[id] = { tipo, ancho, alto, anchos: ANCHOS[tipo], origen: f.replace(/^sitio\/(app|mag)\//, "") };
  console.log(id.padEnd(22), `${ancho}x${alto}`, `${(statSync(join(destino, `${id}-${ANCHOS[tipo][1]}.avif`)).size / 1024).toFixed(0)} KB avif`);
}
writeFileSync(join(SITIO, "src", "datos", "imagenes.json"), JSON.stringify(manifiesto, null, 2) + "\n");
