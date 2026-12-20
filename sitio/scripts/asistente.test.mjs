// Pruebas del motor del asistente automático: recomendación de plan con los precios reales, honestidad al
// negociar, detección de intenciones y respuesta con las preguntas frecuentes de la web.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { calcular } from "../src/lib/calculo.ts";
import { buscarFaq, detectarIntento, inicial, normalizar, responder } from "../src/lib/asistente.ts";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const leer = (r) => JSON.parse(readFileSync(join(SITIO, r), "utf8"));
const datos = leer("src/datos/asistente.json");
const precios = leer("src/datos/precios.json");
const faq = leer("messages/es.json").faq.lista;
const ctx = { datos, precios, faq, marca: "Marca de prueba", ruta: (c) => `/es/${c}/`, calcular };
const dicho = (s) => s.mensajes.filter((m) => m.de === "bot").map((m) => m.texto).join(" ");
const eur = (n) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);

function cuestionario(n, centros, necesidades) {
  let s = inicial(ctx);
  s = responder(s.estado, { chip: "plan" }, ctx);
  s = responder(s.estado, { chip: "sector:limpieza" }, ctx);
  s = responder(s.estado, { chip: `tam:${n}` }, ctx);
  s = responder(s.estado, { chip: `cen:${centros}` }, ctx);
  for (const x of necesidades) s = responder(s.estado, { chip: `nec:${x}` }, ctx);
  return responder(s.estado, { chip: "nec:listo" }, ctx);
}

test("el saludo usa la marca y ofrece las cuatro entradas", () => {
  const s = inicial(ctx);
  assert.match(dicho(s), /Marca de prueba/);
  assert.match(dicho(s), /no soy una persona/i);
  assert.deepEqual(s.chips.map((c) => c.id), ["plan", "precio", "duda", "persona"]);
});

test("equipo de 12 personas que quiere cuadrantes: plan Profesional con el cálculo real del sitio", () => {
  const s = cuestionario(12, "varios", ["cuadrantes"]);
  const t = dicho(s);
  const mensual = calcular(precios, "profesional", "mensual", 12, []);
  const anual = calcular(precios, "profesional", "anual", 12, []);
  assert.match(t, /plan Profesional/);
  assert.ok(t.includes(eur(mensual.total)), `debería incluir ${eur(mensual.total)}: ${t}`);
  assert.ok(t.includes(eur(anual.porMes)), `debería incluir ${eur(anual.porMes)}`);
  assert.doesNotMatch(t, /contrato mínimo|permanencia de \d+/, "D-119: el pago mensual no lleva permanencia");
  assert.match(t, /no tiene permanencia/);
  assert.match(t, /sin IVA/);
  assert.ok(s.chips.some((c) => c.href === "/es/demo/"));
});

test("un equipo pequeño con un centro que solo ficha recibe el plan Gratis, y con rondas no", () => {
  assert.match(dicho(cuestionario(5, "uno", ["fichar"])), /plan Gratis te cubre/);
  assert.doesNotMatch(dicho(cuestionario(5, "uno", ["fichar", "rondas"])), /plan Gratis te cubre/);
  assert.match(dicho(cuestionario(5, "uno", ["fichar", "rondas"])), /plan Completo/);
  assert.doesNotMatch(dicho(cuestionario(12, "uno", ["fichar"])), /plan Gratis te cubre/);
});

test("marcar una necesidad no genera mensajes y se puede desmarcar", () => {
  let s = inicial(ctx);
  for (const id of ["plan", "sector:otro", "tam:12", "cen:uno"]) s = responder(s.estado, { chip: id }, ctx);
  const a = responder(s.estado, { chip: "nec:nomina" }, ctx);
  assert.equal(a.mensajes.length, 0);
  assert.equal(a.chips.find((c) => c.id === "nec:nomina").activo, true);
  const b = responder(a.estado, { chip: "nec:nomina" }, ctx);
  assert.equal(b.chips.find((c) => c.id === "nec:nomina").activo, false);
  assert.match(dicho(responder(b.estado, { chip: "nec:listo" }, ctx)), /al menos una cosa/);
});

test("al negociar no promete descuentos que no existen y cita solo las condiciones publicadas", () => {
  const t = dicho(responder(inicial(ctx).estado, { texto: "¿me haces un descuento si somos muchos?" }, ctx));
  assert.match(t, /no voy a prometerte uno/);
  assert.match(t, /10 meses de 12/);
  assert.match(t, /25 %/);
  assert.doesNotMatch(t, /\b(30|40|50) ?%/);
});

test("detecta intenciones con y sin acentos y signos", () => {
  assert.equal(detectarIntento("¿Cuánto cuesta?", datos), "precio");
  assert.equal(detectarIntento("HOLA!!", datos), "saludo");
  assert.equal(detectarIntento("quiero hablar con una persona", datos), "persona");
  assert.equal(detectarIntento("funciona sin cobertura en un sótano?", datos), "sinred");
  assert.equal(detectarIntento("xyzqw", datos), null);
  assert.equal(normalizar("  ¿Qué TAL, amigo?  "), "que tal amigo");
});

test("responde con la pregunta frecuente de la web cuando la reconoce, y si no, no inventa", () => {
  const f = faq[4];
  const hallada = buscarFaq(f.p, faq, datos);
  assert.ok(hallada, `debería encontrar «${f.p}»`);
  assert.equal(hallada.p, f.p);
  const s = responder(inicial(ctx).estado, { texto: "xyzqw asdfgh" }, ctx);
  assert.match(dicho(s), /prefiero no inventar/);
  assert.ok(s.chips.some((c) => c.href === "/es/demo/"));
});

test("un número escrito responde a la pregunta del tamaño del equipo", () => {
  let s = inicial(ctx);
  s = responder(s.estado, { chip: "plan" }, ctx);
  s = responder(s.estado, { chip: "sector:vigilancia" }, ctx);
  s = responder(s.estado, { texto: "somos 23 personas" }, ctx);
  assert.equal(s.estado.n, 23);
  assert.equal(s.estado.paso, "centros");
});
