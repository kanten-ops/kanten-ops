import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { GUION_VISTA_COMPLETA, MARCO_MOVIL, RUTAS_EN_MARCO, pideVistaCompleta, rutaEnMarcoMovil } from "./marco-movil.ts";

const raiz = join(import.meta.dirname, "..", "..");

test("la app del trabajador, el acceso, el alta y la guía del primer día van dentro del marco", () => {
  for (const r of ["/acceso", "/acceso/invitacion", "/acceso/invitacion/recuperar", "/alta", "/primeros-pasos", "/app", "/app/fichaje", "/app/planificacion/semana"]) {
    assert.equal(rutaEnMarcoMovil(r), true, r);
  }
});

test("consola, plataforma, grupo, quiosco y páginas públicas siguen a pantalla completa", () => {
  for (const r of ["/", "/consola", "/consola/planificacion", "/plataforma/empresas", "/grupo", "/quiosco", "/quiosco/qr", "/privacidad", "/diagnostico", "/facturacion", "/r", "/v", "/~offline"]) {
    assert.equal(rutaEnMarcoMovil(r), false, r);
  }
});

test("una ruta que solo empieza igual no cuenta, y la barra final de la exportación sí se admite", () => {
  assert.equal(rutaEnMarcoMovil("/aplicacion"), false);
  assert.equal(rutaEnMarcoMovil("/altas"), false);
  assert.equal(rutaEnMarcoMovil("/acceso/"), true);
  assert.equal(rutaEnMarcoMovil("/app/"), true);
  assert.equal(rutaEnMarcoMovil("/app?x=1"), true);
  assert.equal(rutaEnMarcoMovil(null), false);
  assert.equal(rutaEnMarcoMovil(undefined), false);
  assert.equal(rutaEnMarcoMovil(""), false);
});

test("?vista=completa desactiva el marco y cualquier otro valor no", () => {
  assert.equal(pideVistaCompleta("?vista=completa"), true);
  assert.equal(pideVistaCompleta("?a=1&vista=completa"), true);
  assert.equal(pideVistaCompleta("?vista=otra"), false);
  assert.equal(pideVistaCompleta(""), false);
  assert.equal(pideVistaCompleta(null), false);
  assert.match(GUION_VISTA_COMPLETA, /vista/);
  assert.match(GUION_VISTA_COMPLETA, /completa/);
  assert.doesNotMatch(GUION_VISTA_COMPLETA, /localStorage|sessionStorage|indexedDB|cookie/, "el marco no guarda nada en el navegador");
});

test("el CSS dibuja el teléfono con las medidas de MARCO_MOVIL, solo con pantalla ancha y puntero fino", () => {
  const css = readFileSync(join(raiz, "src", "app", "globals.css"), "utf8");
  assert.equal(MARCO_MOVIL.ancho, 390);
  assert.equal(MARCO_MOVIL.alto, 844);
  assert.match(css, new RegExp(`width: ${MARCO_MOVIL.ancho}px; height: ${MARCO_MOVIL.alto}px`));
  assert.match(css, /@media \(min-width: 900px\) and \(pointer: fine\)/);
  assert.match(css, /html:not\(\[data-vista-completa\]\) \[data-marco="si"\] > \.marco-movil-telefono/);
  assert.equal(RUTAS_EN_MARCO.length, 4);
});

test("el marco no se aplica en el contenedor nativo y no guarda nada en el navegador", () => {
  const fuente = readFileSync(join(raiz, "src", "componentes", "MarcoMovil.tsx"), "utf8");
  assert.match(fuente, /!esContenedor\(\)/);
  assert.doesNotMatch(fuente, /localStorage|sessionStorage|indexedDB|document\.cookie/);
});
