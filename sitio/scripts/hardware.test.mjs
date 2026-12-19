// Pruebas del hardware en varias sedes (src/lib/hardware.ts y src/datos/hardware.json): los precios salen de las
// fórmulas de docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md, el cálculo del ejemplo coincide con el documento y la
// calculadora no guarda nada ni llama a ningún servicio.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { calcularHardware, descuentoPorSedes, fechaLarga, muestraPreciosHardware, normalizar, preciosDeArticulos, textoNotaPrecios, valorRescate } from "../src/lib/hardware.ts";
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

// ---------- Nota de precios de hardware (19-12-2026) ----------
const NOTA = mensajes.hardware.notaPrecios;
const paginasDetalle = ["captura", "servicio"].flatMap((t) =>
  readdirSync(join(SITIO, "src/datos/paginas", t))
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ id: `${t}/${f.replace(/\.json$/, "")}`, texto: leer(`src/datos/paginas/${t}/${f}`), json: JSON.parse(leer(`src/datos/paginas/${t}/${f}`)) })),
);

test("la fecha de los precios está en hardware.json y se muestra en formato largo", () => {
  assert.equal(d.fechaPrecios, "2026-12-19");
  assert.equal(fechaLarga("2026-12-19"), "19 de diciembre de 2026");
  assert.equal(fechaLarga("2027-01-05"), "5 de enero de 2027");
  assert.equal(fechaLarga("sin fecha"), "sin fecha");
  assert.equal(fechaLarga(""), "");
});

test("la nota dice lo que ordenó el propietario, sin alarmismo, y toma la fecha de hardware.json", () => {
  for (const frase of [
    "Precios de referencia en euros, sin IVA, a fecha {fecha}",
    "No son una oferta",
    "se confirman por escrito en una cotización con la vigencia que indique",
    "previa verificación del precio y de las existencias del proveedor",
    "Los equipos de otros fabricantes se rigen por la garantía, las actualizaciones y el soporte de su fabricante o proveedor",
    "Las placas y tarjetas programadas por {marca}, la instalación, el software y los equipos en alquiler se rigen por las condiciones de {marca}",
  ]) assert.ok(NOTA.includes(frase), `la nota no dice «${frase}»`);
  // Redacción revisada: sin «intermediaria», sin «almacén» y sin limitar la venta a empresas.
  assert.doesNotMatch(NOTA, /intermediari|almac[eé]n|solo a empresas|exclusiv/i);
  const texto = textoNotaPrecios(NOTA, d);
  assert.match(texto, /sin IVA, a fecha 19 de diciembre de 2026\./);
  assert.doesNotMatch(texto, /\{fecha\}/);
  assert.doesNotMatch(NOTA, /[—–]|ficticio|¡|URGENTE|atención|aviso importante|cuidado/i);
  // Cambiar la fecha en un solo sitio cambia la nota.
  assert.match(textoNotaPrecios(NOTA, { fechaPrecios: "2027-02-01" }), /a fecha 1 de febrero de 2027\./);
});

test("la nota es un único texto: no se repite escrita a mano en páginas ni en otros mensajes", () => {
  const todo = JSON.stringify(mensajes);
  assert.equal(todo.split("No son una oferta").length - 1, 1, "el texto de la nota debe estar solo en hardware.notaPrecios");
  for (const p of paginasDetalle) assert.doesNotMatch(p.texto, /No son una oferta|previa verificación del precio/, p.id);
  assert.doesNotMatch(JSON.stringify(mensajes.hardware.calc), /Precios de lista que pueden cambiar/);
});

test("se detecta el precio de un artículo de hardware y solo ese", () => {
  assert.equal(preciosDeArticulos(d).length, 12);
  assert.ok(muestraPreciosHardware("Se compra por 390 € o se alquila desde 20,50 € al mes.", d));
  assert.ok(muestraPreciosHardware("La tarjeta personal NFC cuesta 2,50 € y se compra aparte", d));
  assert.ok(muestraPreciosHardware("26,00 € al mes", d));
  assert.ok(muestraPreciosHardware("520\u00a0€", d));
  assert.ok(!muestraPreciosHardware("facturación mínima de 15 € al mes", d));
  assert.ok(!muestraPreciosHardware("desde 1,49 € por trabajador y mes, 3,20 € y 5,20 €", d));
  assert.ok(!muestraPreciosHardware("costó 1.390 € o 0,390 €", d));
  assert.ok(!muestraPreciosHardware("149 € para hasta 20 trabajadores y 399 €", d));
});

test("toda página de captura o de servicios que muestra precios de hardware lleva la nota", () => {
  const conPrecios = paginasDetalle.filter((p) => p.json.notaHardware === true || muestraPreciosHardware(JSON.stringify(p.json), d)).map((p) => p.id);
  for (const esperada of ["servicio/hardware", "servicio/instalacion", "captura/pda-rugerizada", "captura/puente-cuadrilla", "captura/quiosco-nfc"]) assert.ok(conPrecios.includes(esperada), `${esperada} debería llevar la nota`);
  // La página de detalle decide la nota con la misma función y la pinta junto a los datos de cabecera.
  const detalle = leer("src/componentes/Detalle.tsx");
  assert.match(detalle, /muestraPreciosHardware\(JSON\.stringify\(p\)/);
  assert.match(detalle, /p\.notaHardware === true/);
  assert.match(detalle, /<NotaHardware idioma=\{idioma\} \/>/);
  // Hardware: nota bajo la lista de precios y junto al resultado de la calculadora; precios: en el cuadro de hardware.
  assert.match(leer("src/componentes/HardwareBloque.tsx"), /<NotaHardware idioma=\{idioma\}/);
  assert.match(leer("src/componentes/HardwareBloque.tsx"), /nota=\{textoNota\(idioma\)\}/);
  assert.match(leer("src/componentes/CalculadoraHardware.tsx"), /data-nota-hardware/);
  assert.match(leer("src/app/[locale]/precios/page.tsx"), /<NotaHardware idioma=\{locale\} \/>/);
  assert.match(leer("src/componentes/NotaHardware.tsx"), /data-nota-hardware/);
});

test("la nota no usa almacenamiento, red ni terceros", () => {
  assert.doesNotMatch(leer("src/componentes/NotaHardware.tsx"), /localStorage|sessionStorage|fetch\(|https?:\/\//);
});

test("el siguiente paso de un precio de hardware es «Pedir cotización», sin carrito ni pago inmediato", () => {
  assert.equal(mensajes.hardware.cotizar, "Pedir cotización");
  assert.equal(mensajes.hardware.calc.presupuesto, "Pedir cotización");
  assert.match(leer("src/componentes/HardwareBloque.tsx"), /\{t\.cotizar\}/);
  assert.match(leer("src/componentes/HardwareBloque.tsx"), /ruta\(idioma, "demo"\)/);
  // Ningún texto de la web ofrece carrito, compra inmediata ni pago de hardware.
  const todo = JSON.stringify(mensajes) + paginasDetalle.map((p) => p.texto).join("\n") + leer("src/datos/hardware.json");
  assert.doesNotMatch(todo, /carrito|añadir al|comprar ahora|pago inmediato|pagar ahora|checkout/i);
  assert.doesNotMatch(leer("src/componentes/CalculadoraHardware.tsx") + leer("src/componentes/HardwareBloque.tsx"), /<form|stripe|checkout|carrito/i);
});
