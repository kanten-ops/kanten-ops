// D-119 (propietario, 20-12-2026): no hay permanencias en ningún contrato, acuerdo ni cláusula de la suscripción. Estas pruebas
// vigilan tres cosas: que ninguna modalidad de la suscripción tenga permanencia mayor que cero (y que el sitio y el cobro estén
// de acuerdo), que el texto público no hable de permanencia de la suscripción salvo para negarla, y que el alquiler de equipos
// (24 o 36 meses), que espera una decisión aparte del propietario, siga como estaba. Sin red ni almacenamiento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { crearLegal } from "../src/lib/legal.ts";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const RAIZ = join(SITIO, "..");
const json = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));
const precios = json(join(SITIO, "src/datos/precios.json"));
const cobro = json(join(RAIZ, "supabase/functions/_shared/cobro/datos_cobro.json"));
const msg = json(join(SITIO, "messages/es.json"));

/** Todas las cadenas de un JSON con su ruta, para poder decir dónde está un texto que no debe estar. */
function cadenas(valor, ruta = "") {
  if (typeof valor === "string") return [[ruta, valor]];
  if (Array.isArray(valor)) return valor.flatMap((v, i) => cadenas(v, `${ruta}[${i}]`));
  if (valor && typeof valor === "object") return Object.entries(valor).flatMap(([k, v]) => cadenas(v, ruta ? `${ruta}.${k}` : k));
  return [];
}
function archivosJson(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivosJson(p) : n.endsWith(".json") ? [p] : [];
  });
}

test("ninguna modalidad de la suscripción tiene permanencia mayor que cero, ni en el sitio ni en los datos de cobro (D-119)", () => {
  // Para reactivar una permanencia hay que cambiar esta prueba a propósito, junto con los textos públicos y la base de datos.
  for (const m of precios.modalidades) {
    for (const plan of m.planes) assert.equal(m.permanenciaMeses?.[plan] ?? 0, 0, `precios.json: permanencia de ${m.id}/${plan}`);
  }
  for (const m of cobro.modalidades) {
    for (const plan of m.planes) assert.equal(m.permanencia_por_plan[plan] ?? 0, 0, `datos_cobro.json: permanencia de ${m.id}/${plan}`);
  }
  // Las dos copias del dato coinciden modalidad por modalidad y plan por plan.
  assert.deepEqual(precios.modalidades.map((m) => m.id), cobro.modalidades.map((m) => m.id));
  for (const m of cobro.modalidades) {
    const s = precios.modalidades.find((x) => x.id === m.id);
    for (const plan of m.planes) assert.equal(s.permanenciaMeses?.[plan] ?? 0, m.permanencia_por_plan[plan] ?? 0, `${m.id}/${plan}`);
  }
  // La modalidad mensual lo dice con claridad en las dos copias del texto.
  for (const t of [precios.modalidades.find((m) => m.id === "mensual").texto, cobro.modalidades.find((m) => m.id === "mensual").descripcion]) {
    assert.match(t, /Sin permanencia/);
    assert.doesNotMatch(t, /contrato m[ií]nimo|m[ií]nimo de \d+ meses/i);
  }
});

test("el prepago anual y el trienal se conservan como forma de pago con descuento, no como permanencia", () => {
  const a = precios.modalidades.find((m) => m.id === "anual");
  const t = precios.modalidades.find((m) => m.id === "trienal");
  assert.equal(a.mesesPagados, 10);
  assert.equal(a.mesesCubiertos, 12);
  assert.equal(t.mesesPagados, 27);
  assert.equal(t.mesesCubiertos, 36);
});

test("el texto público no habla de permanencia de la suscripción salvo para negarla", () => {
  const textos = [
    ...cadenas(msg, "messages/es.json"),
    ...archivosJson(join(SITIO, "src/datos")).filter((p) => !p.endsWith("hardware.json")).flatMap((p) => cadenas(json(p), relative(SITIO, p))),
    ...cadenas(crearLegal(json(join(SITIO, "src/datos/entidad.json"))).terminos, "legal.terminos"),
  ];
  // Quedan fuera, a propósito, el alquiler de equipos (decisión aparte del propietario) y la comparativa con la competencia.
  const ajeno = /alquil|equipos|hardware|\bPDA\b|tableta|terminal|custodia|según su web|\d+ o \d+ meses/i;
  const niega = /\b(sin|no|ninguna|ningún|ni)\b|^¿/i;
  const fallos = [];
  for (const [ruta, texto] of textos) {
    if (/^messages\/es\.json\.hardware\b/.test(ruta) || /\._fuentes\[/.test(ruta)) continue; // las fuentes son rutas de archivos, no texto público
    for (const frase of texto.split(/(?<=[.!?])\s+/)) {
      if (!/permanencia|contrato m[ií]nimo|compromiso de permanencia/i.test(frase)) continue;
      if (ajeno.test(frase) || niega.test(frase)) continue;
      fallos.push(`${ruta}: «${frase.slice(0, 120)}»`);
    }
    // Cifras de contrato mínimo de la suscripción, sin excepción.
    if (/contrato m[ií]nimo de \d+|permanencia de \d+ meses en los planes|respetando la permanencia/i.test(texto)) fallos.push(`${ruta}: contrato mínimo o permanencia de la suscripción`);
  }
  assert.deepEqual(fallos, []);
});

test("las preguntas frecuentes dicen con claridad que no hay permanencia y que se cancela cuando se quiera, sin costes de salida y con preaviso de dos meses como máximo", () => {
  const q = (p) => msg.faq.lista.find((x) => x.p === p);
  const hay = q("¿Hay permanencia?");
  assert.ok(hay);
  assert.match(hay.r, /^No\./);
  assert.match(hay.r, /Ninguna modalidad de la suscripción tiene permanencia/);
  assert.match(hay.r, /formas de pago con descuento/);
  const sale = q("¿Cómo se sale de la permanencia?");
  assert.ok(sale);
  assert.match(sale.r, /^No hay permanencia de la que salir\./);
  assert.match(sale.r, /cuando quiera/);
  assert.match(sale.r, /preaviso que fije el contrato, que nunca es superior a dos meses/);
  assert.match(sale.r, /sin costes de salida/);
  assert.doesNotMatch(sale.r, /penalizaci|indemnizaci|devoluci|reembolso/i, "no se inventa una política de devolución: la redacta el abogado");
});

test("los términos del servicio dicen que no hay permanencia y no inventan una política de devolución", () => {
  const terminos = crearLegal(json(join(SITIO, "src/datos/entidad.json"))).terminos;
  const todo = JSON.stringify(terminos);
  assert.match(todo, /Ninguna modalidad de la suscripción tiene permanencia/);
  assert.match(todo, /sin permanencia y sin costes de salida, con el preaviso que fije el contrato, que nunca será superior a dos meses/);
  assert.doesNotMatch(todo, /respetando la permanencia|permanencia vigente|permanencia de 6 meses|permanencia de 12 meses/);
  assert.doesNotMatch(todo, /devoluci|reembolso/i, "no se inventa una política de devolución: la redacta el abogado");
});

test("el alquiler de equipos con 24 o 36 meses no se toca en esta decisión", () => {
  const hw = json(join(SITIO, "src/datos/hardware.json"));
  assert.deepEqual(hw.permanencias, [24, 36]);
  assert.match(msg.hardware.calc.permanencia, /Permanencia de \{meses\} meses en los equipos alquilados/);
});
