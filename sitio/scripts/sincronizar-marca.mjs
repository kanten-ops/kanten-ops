#!/usr/bin/env node
// Lee la identidad de la marca desde docs/ y genera los archivos que usa el sitio.
// El nombre «OpskrOn» está confirmado por el propietario. Ningún texto del sitio lo escribe a mano:
// cambiarlo es cambiar marca.config.json y volver a compilar.
//
// Genera:
//   src/generado/marca.json   nombre, sufijo, descriptor y capas
//   src/generado/tokens.css   variables de color, tipografía, espaciado y radios (claro y oscuro)
//   public/fuentes/*.woff2    Inter y Space Grotesk (subconjunto latino), autoalojadas

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = join(dirname(fileURLToPath(import.meta.url)), "..");
const IDENTIDAD = join(SITIO, "..", "docs", "presentacion", "identidad", "assets");
const config = JSON.parse(readFileSync(join(IDENTIDAD, "build", "marca.config.json"), "utf8"));
const tokens = JSON.parse(readFileSync(join(IDENTIDAD, "tokens.json"), "utf8"));

const marca = {
  nombre: config.nombre,
  sufijo: config.sufijo,
  completo: `${config.nombre} ${config.sufijo}`.trim(),
  descriptor: config.descriptor,
  capas: config.capas,
  version: config.version,
  fuente: "docs/presentacion/identidad/assets/build/marca.config.json",
};

const c = tokens.color.claro;
const o = tokens.color.oscuro;
const variablesClaro = {
  "--tinta": c.tinta,
  "--texto": c.tinta,
  "--texto-2": c.gris,
  "--primario": c.verde,
  "--primario-texto": c.verdeAzulado,
  "--sobre-primario": c.tinta,
  "--verde": c.verde,
  "--verde-2": c.verde2,
  "--lima": c.lima,
  "--acento": c.acento,
  "--azul": c.azul,
  "--ambar": c.ambar,
  "--borde": c.borde,
  "--fondo": c.blanco,
  "--fondo-suave": c.fondoSuave,
  "--fondo-claro": c.fondoClaro,
  "--superficie": c.blanco,
  "--banda": c.tinta,
  "--sobre-banda": c.fondoSuave,
  "--sobre-banda-2": "#C4C9BC",
};
const variablesOscuro = {
  "--tinta": o.texto,
  "--texto": o.texto,
  "--texto-2": o.textoSecundario,
  "--primario": o.verde,
  "--primario-texto": o.verdeAzulado,
  "--sobre-primario": o.fondo,
  "--verde": o.verde,
  "--verde-2": o.verde,
  "--lima": o.lima,
  "--acento": o.acento,
  "--azul": o.azul,
  "--ambar": o.ambar,
  "--borde": o.borde,
  "--fondo": o.fondo,
  "--fondo-suave": o.superficie,
  "--fondo-claro": "#171716",
  "--superficie": o.superficie,
  "--banda": "#0B0B0A",
  "--sobre-banda": o.texto,
  "--sobre-banda-2": o.textoSecundario,
};
const bloque = (vars) => Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");
const t = tokens.tipografia;
const css = `/* Generado por scripts/sincronizar-marca.mjs desde docs/presentacion/identidad/assets/tokens.json. No editar a mano. */
:root {
${bloque(variablesClaro)}
  --fuente-titulos: ${t.titulos.pila};
  --fuente-cuerpo: ${t.cuerpo.pila};
${t.escala.pasos_px.map((p, i) => `  --paso-${i}: ${(p / 16).toFixed(4)}rem;`).join("\n")}
${tokens.espaciado_px.map((p, i) => `  --esp-${i}: ${p / 16}rem;`).join("\n")}
  --radio-sm: ${tokens.radio_px.sm}px;
  --radio-md: ${tokens.radio_px.md}px;
  --radio-lg: ${tokens.radio_px.lg}px;
  --radio-pill: ${tokens.radio_px.pill}px;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root {
${bloque(variablesOscuro).replace(/^/gm, "  ")}
    color-scheme: dark;
  }
}
`;

mkdirSync(join(SITIO, "src", "generado"), { recursive: true });
writeFileSync(join(SITIO, "src", "generado", "marca.json"), JSON.stringify(marca, null, 2) + "\n");
writeFileSync(join(SITIO, "src", "generado", "tokens.css"), css);
writeFileSync(
  join(SITIO, "src", "generado", "contraste.json"),
  JSON.stringify({ claro: variablesClaro, oscuro: variablesOscuro, minimos: tokens.contraste_minimos }, null, 2) + "\n",
);

// Logotipo del propietario: las formas se escriben una vez en un sprite SVG que las páginas referencian con <use>.
const logo = JSON.parse(readFileSync(join(IDENTIDAD, "build", "logo_propietario.json"), "utf8"));
const sy = logo.simbolo.y, sw = logo.simbolo.w, sh = logo.simbolo.h, tx1 = logo.texto.x1;
const marcas = `<path fill="#459A0F" d="${logo.plate}"/><path fill="#FFFFFF" d="${logo.slash}"/><path fill="#EDFE00" d="${logo.dot}"/>`;
mkdirSync(join(SITIO, "public", "marca"), { recursive: true });
writeFileSync(
  join(SITIO, "public", "marca", "logotipo.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="simbolo" viewBox="0 ${sy} ${sw} ${sh}">${marcas}</symbol>` +
    `<symbol id="logotipo" viewBox="0 ${sy} ${tx1} ${sh}">${marcas}<path fill="currentColor" d="${logo.texto.d}"/></symbol></svg>\n`,
);

const fuentes = [
  ["@fontsource/inter/files/inter-latin-400-normal.woff2", "inter-400.woff2"],
  ["@fontsource/inter/files/inter-latin-600-normal.woff2", "inter-600.woff2"],
  ["@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2", "space-grotesk-500.woff2"],
  ["@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2", "space-grotesk-700.woff2"],
  // Monoespaciada para horas, recibos y huellas (rediseño del 16-12-2026). SIL OFL 1.1, como las otras dos.
  ["@fontsource/space-mono/files/space-mono-latin-400-normal.woff2", "space-mono-400.woff2"],
];
mkdirSync(join(SITIO, "public", "fuentes"), { recursive: true });
for (const [origen, destino] of fuentes) {
  copyFileSync(join(SITIO, "node_modules", origen), join(SITIO, "public", "fuentes", destino));
}
console.log(`Marca sincronizada: «${marca.completo}», versión ${marca.version}. Tokens y fuentes generados.`);
