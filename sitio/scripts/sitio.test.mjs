// Pruebas unitarias del prototipo: contraste de los colores usados, detector de términos vigilados,
// precios de ejemplo y que ningún texto lleve el nombre provisional escrito a mano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buscar } from "./terminos-vigilados.mjs";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const lum = (hex) => {
  const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("contraste AA de los pares de color usados (claro y oscuro)", () => {
  const t = JSON.parse(readFileSync(join(SITIO, "src/generado/contraste.json"), "utf8"));
  for (const modo of ["claro", "oscuro"]) {
    const v = t[modo];
    const pares = [
      ["--texto", "--fondo"], ["--texto-2", "--fondo"], ["--texto-2", "--fondo-claro"], ["--texto", "--fondo-claro"],
      ["--primario-texto", "--fondo"], ["--primario-texto", "--fondo-claro"], ["--sobre-primario", "--primario"],
      ["--sobre-banda", "--banda"], ["--sobre-banda-2", "--banda"], ["--acento", "--fondo"], ["--ambar", "--fondo"],
    ];
    for (const [a, b] of pares) {
      const r = contraste(v[a], v[b]);
      assert.ok(r >= t.minimos.texto_normal, `${modo}: ${a} sobre ${b} = ${r.toFixed(2)}`);
    }
  }
  // Colores fijos de la maqueta, el héroe y la barra de estado.
  const fijos = [["#FFFFFF", "#9A5B00"], ["#0C1A1E", "#54A29A"], ["#FFFFFF", "#0B7A6F"], ["#44595E", "#F6F9F9"], ["#0B6158", "#DDF0ED"], ["#9A3609", "#FBE7DC"], ["#8A4A00", "#FFFFFF"], ["#7FD0C6", "#12262B"], ["#0B4F48", "#FFFFFF"], ["#F2D9A6", "#12262B"]];
  for (const [a, b] of fijos) assert.ok(contraste(a, b) >= 4.5, `${a} sobre ${b} = ${contraste(a, b).toFixed(2)}`);
});

test("el detector de términos vigilados encuentra lo prohibido y no da falsos positivos", () => {
  assert.deepEqual(buscar("<p>Registro inmutable</p>"), ["inmutable"]);
  assert.ok(buscar("<p>Comparado con Factorial</p>").includes("factorial"));
  assert.ok(buscar("<p>Producto certificado ISO 27001</p>").includes("iso 27001"));
  assert.deepEqual(buscar("<p>No certifica el cumplimiento; certificaciones previstas</p>"), []);
});

test("precios de ejemplo: el ejemplo de 12 centros y 60 trabajadores", async () => {
  const datos = JSON.parse(readFileSync(join(SITIO, "src/datos/precios.json"), "utf8"));
  assert.match(datos.aviso, /Precios de ejemplo de la maqueta, sin compromiso/);
  const porCentro = datos.base.precioCentroMes + datos.modulos.filter((m) => datos.ejemplo.modulos.includes(m.id)).reduce((s, m) => s + m.precioCentroMes, 0);
  assert.equal(porCentro * datos.ejemplo.centros, 168);
});

test("ningún texto ni componente escribe a mano el nombre provisional", () => {
  const { nombre } = JSON.parse(readFileSync(join(SITIO, "src/generado/marca.json"), "utf8"));
  const re = new RegExp(`\\b${nombre}\\b`);
  const revisar = (dir) =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return n === "generado" ? [] : revisar(p);
      return /\.(tsx?|json)$/.test(n) && re.test(readFileSync(p, "utf8")) ? [p] : [];
    });
  assert.deepEqual([...revisar(join(SITIO, "src")), ...revisar(join(SITIO, "messages"))], []);
});
