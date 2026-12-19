// Pruebas de la demo de /probar (src/lib/probar.ts): datos deterministas, fichar, aprobar, cambio de actividad,
// plan y precio coherentes con el catálogo, y lectura segura de la dirección.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  crearEstado, reducir, crearInforme, planDe, leerConsulta, normalizar, presentes, minutosAprobados, minutosPendientes, huecosPorCubrir, salidaTu, horaTexto,
} from "../src/lib/probar.ts";
import { calcular, totalMensual } from "../src/lib/calculo.ts";

const mensajes = JSON.parse(readFileSync(new URL("../messages/es.json", import.meta.url), "utf8"));
const precios = JSON.parse(readFileSync(new URL("../src/datos/precios.json", import.meta.url), "utf8"));
const sectores = mensajes.probar.sectores;
const cfg = (sector, personas = 12, sedes = 2) => ({ sector, personas, sedes });

test("los mismos datos de entrada dan la misma demo (servidor y navegador generan lo mismo)", () => {
  const a = JSON.stringify(crearEstado(cfg("limpieza")));
  assert.equal(a, JSON.stringify(crearEstado(cfg("limpieza"))));
});

test("cambiar de actividad, de personas o de sedes cambia los datos", () => {
  const base = JSON.stringify(crearEstado(cfg("limpieza")));
  for (const otro of [cfg("vigilancia"), cfg("limpieza", 13), cfg("limpieza", 12, 3)]) assert.notEqual(JSON.stringify(crearEstado(otro)), base);
  assert.equal(crearEstado(cfg("limpieza", 40, 4)).personas.length, 40);
  assert.deepEqual(normalizar(cfg("x", 9999, 99)), { sector: "x", personas: 200, sedes: 10 });
  assert.equal(normalizar(cfg("x", 2, 8)).sedes, 2);
});

test("fichar entrada y salida añade eventos, suma presentes y deja horas por aprobar", () => {
  let e = crearEstado(cfg("limpieza"));
  const p0 = presentes(e);
  const ev0 = e.eventos.length;
  e = reducir(e, { tipo: "fichar", sede: 1, metodo: "pin" });
  assert.equal(presentes(e), p0 + 1);
  assert.equal(e.eventos.at(-1).tipo, "entrada");
  assert.equal(e.eventos.at(-1).persona, 0);
  assert.equal(e.eventos.at(-1).metodo, "pin");
  assert.equal(e.fichajes, ev0 + 1);
  const pend0 = minutosPendientes(e);
  const { minutos } = salidaTu(e);
  e = reducir(e, { tipo: "fichar", sede: 1, metodo: "pin" });
  assert.equal(presentes(e), p0);
  assert.equal(e.eventos.at(-1).tipo, "salida");
  assert.equal(minutosPendientes(e), pend0 + minutos);
  assert.ok(e.pendientes[0].hoy && e.pendientes[0].persona === 0);
});

test("aprobar horas mueve minutos de pendientes a aprobados y aprobar todas deja cero", () => {
  let e = crearEstado(cfg("mantenimiento"));
  const total = minutosPendientes(e);
  assert.ok(total > 0 && minutosAprobados(e) === 0);
  const primera = e.pendientes[0];
  e = reducir(e, { tipo: "aprobar", id: primera.id });
  assert.equal(minutosAprobados(e), primera.minutos);
  assert.equal(minutosPendientes(e), total - primera.minutos);
  e = reducir(e, { tipo: "aprobarTodas" });
  assert.equal(minutosPendientes(e), 0);
  assert.equal(minutosAprobados(e), total);
});

test("el reloj nunca pasa de las 23:59 y el panel en vivo añade un evento por tick", () => {
  let e = crearEstado(cfg("limpieza"));
  const f0 = e.fichajes;
  for (let i = 0; i < 400; i++) e = reducir(e, { tipo: "tick", metodos: ["qr", "pin"] });
  assert.ok(e.hora <= 23 * 60 + 59 && horaTexto(e.hora) <= "23:59");
  assert.ok(e.fichajes > f0);
  assert.ok(e.eventos.length <= 30);
  let uno = crearEstado(cfg("limpieza", 1, 1));
  assert.equal(reducir(uno, { tipo: "tick", metodos: ["qr"] }), uno, "con una sola persona no hay nadie más que fiche");
});

test("cubrir huecos y marcar puntos de la ronda funcionan una sola vez", () => {
  let e = crearEstado(cfg("vigilancia"));
  const h0 = huecosPorCubrir(e);
  e = reducir(e, { tipo: "cubrir", indice: 0 });
  assert.equal(huecosPorCubrir(e), h0 - 1);
  const hechos0 = e.ronda.filter(Boolean).length;
  e = reducir(e, { tipo: "punto", indice: 5 });
  assert.equal(e.ronda.filter(Boolean).length, hechos0 + 1);
  const mismo = reducir(e, { tipo: "punto", indice: 5 });
  assert.equal(mismo, e);
});

test("el informe se calcula con la plantilla y crece con las horas aprobadas", () => {
  const s = sectores.find((x) => x.id === "limpieza");
  const suma = (v) => v.reduce((t, x) => t + x.enlaces.reduce((a, l) => a + l.horas, 0), 0);
  const a = crearInforme(cfg("limpieza", 20, 3), s, 0);
  const b = crearInforme(cfg("limpieza", 20, 3), s, 60 * 40);
  assert.equal(a.length, 2);
  assert.ok(suma(b) > suma(a));
  for (const v of a) for (const l of v.enlaces) assert.ok(l.tarifa > l.coste && l.horas >= 1);
  const ids = new Set(a[0].izq.map((n) => n.id).concat(a[0].der.map((n) => n.id)));
  for (const l of a[0].enlaces) assert.ok(ids.has(l.de) && ids.has(l.a));
});

test("cada actividad tiene sedes, clientes, servicios y puntos de ronda de sobra", () => {
  assert.deepEqual(sectores.map((s) => s.id).sort(), ["limpieza", "mantenimiento", "profesionales", "vigilancia"]);
  for (const s of sectores) {
    assert.ok(s.sedes.length >= 10 && s.clientes.length >= 4 && s.servicios.length >= 4 && s.puntos.length >= 6, s.id);
    assert.ok(mensajes.inicio.ajustes.some((a) => a.id === s.id), `${s.id} tiene módulos de partida`);
  }
});

test("el plan sale del módulo más alto y el precio coincide con el del catálogo", () => {
  const plan = (m) => mensajes.producto.modulos.find((x) => x.id === m).plan;
  assert.equal(planDe([], plan), "esencial");
  assert.equal(planDe(["cuadrantes"], plan), "profesional");
  assert.equal(planDe(["cuadrantes", "rentabilidad"], plan), "completo");
  for (const p of precios.planes.filter((x) => x.id !== "gratis")) {
    for (const n of [1, 5, 6, 12, 60, 200]) {
      assert.equal(totalMensual({ precioTrabajadorMes: p.precioTrabajadorMes, minimoMes: precios.minimoMes[p.id] }, n), calcular(precios, p.id, "mensual", n, []).total);
    }
  }
});

test("la dirección solo se lee con identificadores de forma segura", () => {
  assert.deepEqual(leerConsulta("?modulo=rondas&plan=profesional&sector=vigilancia&personas=30&sedes=4"), { modulo: "rondas", plan: "profesional", sector: "vigilancia", personas: 30, sedes: 4 });
  assert.deepEqual(leerConsulta("?plan=%3Cscript%3E&modulo=../../x&personas=-5&sedes=abc"), {});
  assert.deepEqual(leerConsulta(""), {});
  assert.equal(leerConsulta("?modulo=" + "a".repeat(80)).modulo, undefined);
});

test("la demo no usa almacenamiento del navegador ni servidores de terceros", () => {
  for (const f of ["../src/componentes/Probar.tsx", "../src/lib/probar.ts"]) {
    const t = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|https?:\/\//.test(t), f);
    assert.ok(!/Math\.random|Date\.now|new Date\(/.test(t), `${f} no usa azar ni reloj reales`);
  }
});
