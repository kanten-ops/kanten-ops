// Pruebas del hardware en varias sedes (src/lib/hardware.ts y src/datos/hardware.json): los precios salen de las
// fórmulas de docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md, el cálculo del ejemplo coincide con el documento y la
// calculadora no guarda nada ni llama a ningún servicio.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { calcularHardware, descuentoPorSedes, normalizar, valorRescate } from "../src/lib/hardware.ts";
import { PAGINAS } from "./paginas.mjs";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const leer = (r) => readFileSync(join(SITIO, r), "utf8");
const d = JSON.parse(leer("src/datos/hardware.json"));
const art = (id) => d.articulos.find((a) => a.id === id);
const mensajes = JSON.parse(leer("messages/es.json"));

// Costes de ejemplo del documento (sección 3). No viajan al sitio: solo sirven para comprobar las fórmulas.
const COSTE = { "placa-antimetal": 1.22 + 2.5 + 0.4, "placa-adhesiva": 0.88 + 0.4, tarjeta: 0.95, tableta: 300, terminal: 350, pda: 400 };
const arriba = (x, paso) => Math.ceil(Math.round((x / paso) * 1e6) / 1e6) * paso;
const venta = (c, margen, paso) => arriba(c * (1 + margen), paso);
const cuota = (c, n) => arriba(1.25 * (c / n + (c * 0.12) / 12 + (c * 0.1) / 12 + 2.5), 0.5);

test("los precios de venta salen de la fórmula coste × (1 + margen)", () => {
  for (const id of ["placa-antimetal", "placa-adhesiva", "tarjeta"]) assert.equal(art(id).venta, venta(COSTE[id], 1.5, 0.5), id);
  for (const id of ["tableta", "terminal", "pda"]) assert.equal(art(id).venta, venta(COSTE[id], 0.3, 5), id);
});

test("las cuotas de alquiler salen de la fórmula con 24 y 36 meses de permanencia", () => {
  for (const id of ["tableta", "terminal", "pda"]) {
    assert.equal(art(id).alquiler["24"], cuota(COSTE[id], 24), `${id} a 24 meses`);
    assert.equal(art(id).alquiler["36"], cuota(COSTE[id], 36), `${id} a 36 meses`);
    assert.ok(art(id).alquiler["36"] < art(id).alquiler["24"]);
  }
  assert.deepEqual(d.permanencias, [24, 36]);
  assert.equal(art("tableta").alquiler["24"], 26);
  assert.equal(art("tableta").alquiler["36"], 20.5);
  // Con la compra el cliente paga menos en 36 meses que alquilando, y el alquiler no regala el equipo.
  for (const id of ["tableta", "terminal", "pda"]) assert.ok(art(id).alquiler["36"] * 36 > art(id).venta);
});

test("el ejemplo de cinco sedes da las cifras del documento", () => {
  const compra = calcularHardware(d, { ...d.ejemplo, modalidad: "compra" });
  assert.equal(compra.puntual, 3025);
  assert.equal(compra.cuotaMes, 0);
  const alquiler = calcularHardware(d, d.ejemplo);
  assert.equal(alquiler.puntual, 1075);
  assert.equal(alquiler.cuotaMes, 130);
  assert.equal(alquiler.permanencia, 24);
  assert.equal(alquiler.coste36, 5755);
  assert.equal(alquiler.descuentoInstalacion, 0.1);
  const por = Object.fromEntries(alquiler.lineas.map((l) => [l.id, l.total]));
  assert.deepEqual(por, { "placa-antimetal": 210, tarjeta: 150, tableta: 130, instalacion: 750, "descuento-sedes": -75, envio: 40 });
});

test("la instalación y el envío siguen a las sedes y a los puntos de control", () => {
  const base = { sedes: 1, puntosPorSede: 4, tarjetas: 0, placa: "placa-adhesiva", equipo: "ninguno", equiposPorSede: 0, modalidad: "compra", instalacion: "presencial" };
  let r = calcularHardware(d, base);
  assert.equal(r.puntual, 4 * 3.5 + 90 + 4 * 15 + 8);
  assert.equal(descuentoPorSedes(d, 2), 0);
  assert.equal(descuentoPorSedes(d, 3), 0.1);
  assert.equal(descuentoPorSedes(d, 9), 0.1);
  assert.equal(descuentoPorSedes(d, 10), 0.15);
  r = calcularHardware(d, { ...base, sedes: 10 });
  assert.equal(r.puntual, 40 * 3.5 + (10 * 90 + 40 * 15) * 0.85 + 10 * 8);
  r = calcularHardware(d, { ...base, instalacion: "autoservicio" });
  assert.equal(r.puntual, 4 * 3.5 + 8);
  // Sin nada que enviar no hay envío ni instalación de más.
  r = calcularHardware(d, { ...base, puntosPorSede: 0, instalacion: "autoservicio" });
  assert.deepEqual(r.lineas, []);
  assert.equal(r.puntual, 0);
});

test("las entradas raras se corrigen y nunca dan precios negativos ni NaN", () => {
  const e = normalizar(d, { sedes: -4, puntosPorSede: 9999, tarjetas: "abc", placa: "<script>", equipo: "x", equiposPorSede: NaN, modalidad: "gratis", instalacion: "otra" });
  assert.deepEqual(e, { sedes: 1, puntosPorSede: 50, tarjetas: 0, placa: "placa-antimetal", equipo: "ninguno", equiposPorSede: 0, modalidad: "compra", instalacion: "autoservicio" });
  assert.equal(normalizar(d, { sedes: 5000 }).sedes, 200);
  assert.equal(normalizar(d, { sedes: 2.6 }).sedes, 3);
  for (const m of ["compra", "alquiler24", "alquiler36"]) {
    const r = calcularHardware(d, { sedes: 200, puntosPorSede: 50, tarjetas: 5000, placa: "placa-antimetal", equipo: "pda", equiposPorSede: 10, modalidad: m, instalacion: "presencial" });
    for (const n of [r.puntual, r.cuotaMes, r.coste36]) assert.ok(Number.isFinite(n) && n >= 0);
    for (const l of r.lineas) assert.ok(Number.isInteger(Math.round(l.total * 100)));
  }
  assert.equal(calcularHardware(d, { ...d.ejemplo, equipo: "ninguno" }).cuotaMes, 0);
  assert.equal(calcularHardware(d, { ...d.ejemplo, equiposPorSede: 0 }).permanencia, 0);
});

test("el valor de rescate de un equipo alquilado baja cada mes hasta un mínimo", () => {
  assert.equal(valorRescate(d, 390, 0), 390);
  assert.equal(valorRescate(d, 390, 12), 260);
  assert.equal(valorRescate(d, 390, 24), 130);
  assert.equal(valorRescate(d, 390, 36), 97.5);
  assert.equal(valorRescate(d, 390, 60), 97.5);
  assert.equal(valorRescate(d, 390, -3), 390);
});

test("la página de hardware cita los mismos precios que la lista y se recorre en las pruebas", () => {
  const pag = leer("src/datos/paginas/servicio/hardware.json");
  const eur = (n) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n).replace(/\u00a0/g, " ");
  for (const n of [art("placa-antimetal").venta, art("placa-adhesiva").venta, art("tarjeta").venta, art("tableta").venta, art("terminal").venta, art("pda").venta, art("tableta").alquiler["36"], art("terminal").alquiler["36"], art("pda").alquiler["36"]]) assert.ok(pag.includes(eur(n)), `la página no cita ${eur(n)}`);
  assert.ok(pag.includes("26,00 €"));
  assert.ok(PAGINAS.includes("/es/servicios/hardware/"));
  assert.doesNotMatch(pag, /todavía no|aún no|en desarrollo|planificado|provisional|maqueta|ficticio/i);
});

test("los textos de la calculadora están completos y los enlaces de /probar y /precios existen", () => {
  const ts = leer("src/componentes/CalculadoraHardware.tsx");
  const claves = [...ts.match(/export type TextosCalculadoraHardware = \{([\s\S]*?)\n\};/)[1].matchAll(/^\s+(\w+):/gm)].map((m) => m[1]);
  assert.ok(claves.length >= 25);
  for (const k of claves) assert.ok(k in mensajes.hardware.calc, `falta hardware.calc.${k}`);
  assert.deepEqual(Object.keys(mensajes.hardware.calc.modalidades).sort(), ["alquiler24", "alquiler36", "compra"]);
  assert.match(leer("src/app/[locale]/probar/page.tsx"), /servicios\/hardware.*#sedes|hardwareEnlace/s);
  assert.match(leer("src/app/[locale]/precios/page.tsx"), /hardwareEnlace/);
  assert.ok(mensajes.probar.hardwareEnlace && mensajes.precios.hardwareEnlace);
  assert.ok(mensajes.pie.columnas.some((c) => c.enlaces.some((x) => x.href === "servicios/hardware")));
});

test("la calculadora no usa almacenamiento, red ni terceros", () => {
  for (const f of ["src/componentes/CalculadoraHardware.tsx", "src/componentes/HardwareBloque.tsx", "src/lib/hardware.ts"]) {
    const t = leer(f);
    assert.doesNotMatch(t, /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|https?:\/\//, f);
  }
  assert.doesNotMatch(leer("src/datos/hardware.json"), /OpskrOn/);
});
