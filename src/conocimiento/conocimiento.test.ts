// Pruebas de la búsqueda local y de la lectura en voz alta, con la biblioteca real generada.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buscarLocal, normalizar, palabras, raiz } from "./busqueda-local.ts";
import type { Biblioteca } from "./tipos.ts";
import { LectorVoz, partirTexto, trozosParaLeer, type EstadoLectura, type MotorVoz } from "./voz.ts";

const bib = JSON.parse(readFileSync(new URL("../../public/conocimiento/biblioteca.json", import.meta.url), "utf8")) as Biblioteca;
const lista = bib.procedimientos;

test("la biblioteca incluida tiene al menos 60 procedimientos con fuente, licencia y fecha de consulta", () => {
  assert.ok(lista.length >= 60);
  for (const p of lista) {
    assert.ok(p.fuente_url?.startsWith("https://"), p.slug);
    assert.ok(p.licencia && p.licencia_url && p.organismo && p.fecha_consulta, p.slug);
    assert.ok(p.pasos.length >= 5, p.slug);
    assert.equal(p.origen, "plataforma");
    assert.equal(p.resumen_propio, true);
  }
});

test("normalizar y raíz ignoran acentos, mayúsculas y plurales", () => {
  assert.equal(normalizar("ESCALERA Eléctrica"), "escalera electrica");
  assert.deepEqual(palabras("¿Cómo limpio los suelos?"), ["limpio", "suelos"]);
  assert.equal(raiz("suelos"), raiz("suelo"));
  assert.equal(raiz("limpiar"), raiz("limpiar"));
});

test("busca sin red con otra forma de la palabra y devuelve primero lo más relevante", () => {
  const r = buscarLocal(lista, "limpiar suelos mojados");
  assert.ok(r.length >= 1);
  assert.equal(r[0]?.slug, "limpieza-suelos-mojados-sin-riesgo-de-resbalon");
});

test("busca sin acentos y con acentos", () => {
  assert.ok(buscarLocal(lista, "electrico").length >= 1);
  assert.ok(buscarLocal(lista, "resbalón").length >= 1);
  assert.ok(buscarLocal(lista, "legionela").some((x) => x.slug.includes("legionella")));
});

test("filtra por sector y lista un sector sin texto", () => {
  const f = buscarLocal(lista, "", { sector: "fincas", limite: 50 });
  assert.ok(f.length >= 10);
  assert.ok(f.every((x) => x.sectores.includes("fincas")));
  assert.equal(buscarLocal(lista, "legionela", { sector: "oficinas" }).length, 0);
});

test("sin coincidencias no devuelve nada y el límite se respeta", () => {
  assert.equal(buscarLocal(lista, "xyzzyplugh").length, 0);
  assert.equal(buscarLocal(lista, "", { limite: 3 }).length, 3);
});

test("el texto a leer lleva título, avisos, materiales y cada paso numerado", () => {
  const p = lista.find((x) => x.slug === "mantenimiento-espacios-confinados-antes-de-entrar");
  assert.ok(p);
  const t = trozosParaLeer(p);
  assert.equal(t[0], p.titulo + ".");
  assert.ok(t.some((x) => x.startsWith("Aviso crítico:")));
  assert.ok(t.some((x) => x.startsWith("Necesitas:")));
  assert.equal(t.filter((x) => /^Paso \d+\./.test(x)).length, p.pasos.length);
});

test("partirTexto no pasa del máximo y conserva todo el texto", () => {
  const largo = "Primera frase corta. " + "Segunda frase bastante más larga que sigue y sigue sin parar, ".repeat(8) + "Final.";
  const trozos = partirTexto(largo, 100);
  assert.ok(trozos.every((x) => x.length <= 100));
  assert.equal(trozos.join(" ").replace(/\s+/g, "").length >= largo.replace(/\s+/g, "").length - 2, true);
});

class MotorFalso implements MotorVoz {
  dicho: string[] = [];
  eventos: string[] = [];
  private fin: (() => void) | null = null;
  speak(u: { text: string; lang: string; rate: number; onend: () => void; onerror: () => void }) { this.dicho.push(`${u.lang}|${u.text}`); this.fin = u.onend; }
  cancel() { this.eventos.push("cancel"); this.fin = null; }
  pause() { this.eventos.push("pause"); }
  resume() { this.eventos.push("resume"); }
  terminar() { const f = this.fin; this.fin = null; f?.(); }
}

test("el lector lee trozo a trozo en español, se puede pausar, reanudar y parar", () => {
  const motor = new MotorFalso();
  const estados: string[] = [];
  const lector = new LectorVoz(motor, (e: EstadoLectura) => estados.push(e));
  lector.leer(["Uno.", "Dos.", "Tres."]);
  assert.deepEqual(motor.dicho, ["es-ES|Uno."]);
  motor.terminar();
  assert.equal(motor.dicho.length, 2);
  lector.pausar();
  lector.reanudar();
  assert.deepEqual(motor.eventos.slice(-2), ["pause", "resume"]);
  motor.terminar();
  assert.equal(motor.dicho.length, 3);
  lector.parar();
  motor.terminar();
  assert.equal(motor.dicho.length, 3, "tras parar no se sigue leyendo");
  assert.equal(estados.at(-1), "parada");
});

test("terminar el último trozo deja el lector parado", () => {
  const motor = new MotorFalso();
  const estados: string[] = [];
  const lector = new LectorVoz(motor, (e) => estados.push(e));
  lector.leer(["Solo uno."]);
  motor.terminar();
  assert.equal(estados.at(-1), "parada");
});
