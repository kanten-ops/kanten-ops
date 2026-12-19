import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { OBJETO_POR_TIPO, esSalidaReal, etiquetaOjo, tipoDeEntrada, usaMascaraCss, visibleTrasSalir } from "./campo-secreto.ts";

const raiz = join(import.meta.dirname, "..", "..");

test("el botón del ojo dice lo que hará: mostrar u ocultar la contraseña", () => {
  assert.equal(etiquetaOjo(false, OBJETO_POR_TIPO.contrasena), "Mostrar contraseña");
  assert.equal(etiquetaOjo(true, OBJETO_POR_TIPO.contrasena), "Ocultar contraseña");
  assert.equal(etiquetaOjo(false, OBJETO_POR_TIPO.codigo), "Mostrar código");
  assert.equal(etiquetaOjo(true, "clave"), "Ocultar clave");
});

test("la contraseña alterna entre password y text, con o sin máscara de CSS", () => {
  for (const mascara of [false, true]) {
    assert.equal(tipoDeEntrada("contrasena", false, mascara), "password");
    assert.equal(tipoDeEntrada("contrasena", true, mascara), "text");
    assert.equal(usaMascaraCss("contrasena", false, mascara), false);
  }
});

test("el código oculto es text con máscara de CSS si el navegador la admite, y password si no", () => {
  assert.equal(tipoDeEntrada("codigo", false, true), "text");
  assert.equal(usaMascaraCss("codigo", false, true), true);
  assert.equal(tipoDeEntrada("codigo", false, false), "password");
  assert.equal(usaMascaraCss("codigo", false, false), false);
  assert.equal(tipoDeEntrada("codigo", true, true), "text");
  assert.equal(usaMascaraCss("codigo", true, true), false);
  assert.equal(tipoDeEntrada("codigo", true, false), "text");
});

test("al salir del campo un código se vuelve a ocultar y una contraseña se queda como estaba", () => {
  assert.equal(visibleTrasSalir("codigo", true), false);
  assert.equal(visibleTrasSalir("codigo", false), false);
  assert.equal(visibleTrasSalir("contrasena", true), true);
  assert.equal(visibleTrasSalir("contrasena", false), false);
});

test("pasar del texto al ojo y al revés no cuenta como salir del campo", () => {
  const dentro = new Set(["texto", "ojo"]);
  const contiene = (n: unknown) => dentro.has(n as string);
  assert.equal(esSalidaReal(contiene, "ojo"), false);
  assert.equal(esSalidaReal(contiene, "texto"), false);
  assert.equal(esSalidaReal(contiene, "otro"), true);
  assert.equal(esSalidaReal(contiene, null), true);
});

/** Todos los archivos .tsx de src, salvo el propio componente. */
function fuentes(dir: string, salida: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) fuentes(ruta, salida);
    else if (ruta.endsWith(".tsx") && !ruta.endsWith(join("componentes", "CampoSecreto.tsx"))) salida.push(ruta);
  }
  return salida;
}

test("ningún campo de contraseña ni de código de un solo uso se escribe a mano: todos usan CampoSecreto", () => {
  const culpables: string[] = [];
  for (const archivo of fuentes(join(raiz, "src"))) {
    const texto = readFileSync(archivo, "utf8");
    // Se mira cada etiqueta <input ...> o <Input ...> entera, también si ocupa varias líneas.
    for (const etiqueta of texto.match(/<[Ii]nput\b[\s\S]*?\/>/g) ?? []) {
      if (/type=["{'`]*password/.test(etiqueta) || /autoComplete=["{']*(one-time-code|current-password|new-password)/.test(etiqueta)) culpables.push(`${relative(raiz, archivo)}: ${etiqueta.slice(0, 80)}`);
    }
  }
  assert.deepEqual(culpables, []);
});

test("el componente conserva autoComplete, id y valor del campo y no toma el foco con el ratón", () => {
  const fuente = readFileSync(join(raiz, "src", "componentes", "CampoSecreto.tsx"), "utf8");
  assert.match(fuente, /\.\.\.resto/);
  assert.match(fuente, /aria-pressed=\{visible\}/);
  assert.match(fuente, /aria-label=\{etiquetaOjo\(visible, palabra\)\}/);
  assert.match(fuente, /onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/);
  assert.doesNotMatch(fuente, /key=/, "un key cambiante volvería a crear el campo y perdería el foco");
});

test("el botón del ojo mide al menos 44 px", () => {
  const css = readFileSync(join(raiz, "src", "app", "globals.css"), "utf8");
  const regla = css.match(/\.secreto-ojo \{[^}]*\}/)?.[0] ?? "";
  assert.match(regla, /width: 44px/);
  assert.match(regla, /min-height: 44px/);
});
