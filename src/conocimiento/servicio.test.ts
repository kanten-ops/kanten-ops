import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { BibliotecaLocal } from "./almacen-local.ts";
import { slugDe, textoALista, validarBorrador } from "./api-supabase.ts";
import { ServicioConocimiento, type ApiConocimiento } from "./servicio.ts";
import type { Biblioteca, Procedimiento } from "./tipos.ts";

const bib = JSON.parse(readFileSync(new URL("../../public/conocimiento/biblioteca.json", import.meta.url), "utf8")) as Biblioteca;

const propio = (slug: string, titulo: string): Procedimiento => ({
  ...bib.procedimientos[0]!, slug, titulo, origen: "propio", tenant_id: "tenant-a", fuente_url: null, organismo: null,
  licencia: null, licencia_url: null, atribucion: null, nota_licencia: null, fecha_consulta: null, resumen_propio: false,
  sectores: ["mantenimiento"], resumen: "Procedimiento propio de la empresa A para calibrar la máquina azul.", medios: [],
});

function montar(api: ApiConocimiento | null, tenant: string | null = "tenant-a") {
  let descargas = 0;
  const almacen = crearAlmacenMemoria();
  const local = new BibliotecaLocal(almacen, async () => { descargas++; return bib; });
  return { local, servicio: new ServicioConocimiento(local, api, tenant), descargas: () => descargas, almacen };
}

test("la biblioteca se descarga una vez y queda en el dispositivo", async () => {
  const { local, descargas } = montar(null);
  const a = await local.asegurarPlataforma();
  assert.equal(a.plataforma, bib.procedimientos.length);
  assert.equal(a.fecha_consulta, bib.fecha_consulta);
  await local.asegurarPlataforma();
  assert.equal(descargas(), 1, "la segunda vez no vuelve a descargar");
  await local.asegurarPlataforma(true);
  assert.equal(descargas(), 2, "forzar sí descarga");
  assert.equal((await local.estado()).plataforma, bib.procedimientos.length, "y no duplica");
});

test("sin red busca y lee lo ya descargado", async () => {
  const { local, servicio } = montar(null);
  await local.asegurarPlataforma();
  const r = await servicio.buscar("levantar carga", null, false);
  assert.equal(r.origen, "local");
  assert.ok(r.resultados.some((x) => x.slug === "limpieza-levantar-una-carga-con-buena-tecnica"));
  const l = await servicio.leer("limpieza-levantar-una-carga-con-buena-tecnica", false);
  assert.equal(l.origen, "local");
  assert.equal(l.procedimiento?.pasos.length, 10);
});

test("con red pregunta al servidor y guarda lo propio para leerlo después sin red", async () => {
  const api: ApiConocimiento = {
    buscar: async () => [{ slug: "a-calibrar", titulo: "Calibrar", resumen: "r", sectores: ["mantenimiento"], origen: "propio", organismo: null, version: 1 }],
    leer: async (slug) => (slug === "a-calibrar" ? propio("a-calibrar", "Calibrar la máquina azul") : null),
    asignados: async () => [],
  };
  const { local, servicio } = montar(api);
  await local.asegurarPlataforma();
  const b = await servicio.buscar("calibrar", null, true);
  assert.equal(b.origen, "servidor");
  assert.equal((await servicio.leer("a-calibrar", true)).origen, "servidor");
  const sinRed = await servicio.leer("a-calibrar", false);
  assert.equal(sinRed.origen, "local");
  assert.equal(sinRed.procedimiento?.titulo, "Calibrar la máquina azul");
  const busca = await servicio.buscar("calibrar maquina azul", null, false);
  assert.equal(busca.resultados[0]?.slug, "a-calibrar", "el contenido propio ya leído se encuentra sin red");
});

test("si el servidor falla, responde con lo descargado", async () => {
  const api: ApiConocimiento = {
    buscar: async () => { throw new Error("Sin conexión"); },
    leer: async () => { throw new Error("Sin conexión"); },
    asignados: async () => { throw new Error("Sin conexión"); },
  };
  const { local, servicio } = montar(api);
  await local.asegurarPlataforma();
  const b = await servicio.buscar("legionela", null, true);
  assert.equal(b.origen, "local");
  assert.ok(b.resultados.length >= 1);
  assert.equal((await servicio.leer("seguridad-trabajo-en-solitario", true)).origen, "local");
  assert.deepEqual(await servicio.asignados(null, null, true), { resultados: [], disponible: false });
});

test("lo propio de una empresa no se ve desde otra y se olvida al cerrar la sesión", async () => {
  const api: ApiConocimiento = { buscar: async () => [], leer: async () => propio("a-calibrar", "Calibrar la máquina azul"), asignados: async () => [] };
  const a = montar(api, "tenant-a");
  await a.local.asegurarPlataforma();
  await a.servicio.leer("a-calibrar", true);
  assert.equal((await a.local.leer("a-calibrar", "tenant-a"))?.slug, "a-calibrar");
  assert.equal(await a.local.leer("a-calibrar", "tenant-b"), null, "otra empresa no lo ve");
  assert.equal((await a.local.buscar("calibrar", null, "tenant-b")).some((x) => x.slug === "a-calibrar"), false);
  await a.local.olvidarPropios();
  assert.equal(await a.local.leer("a-calibrar", "tenant-a"), null);
  assert.ok((await a.local.leer("seguridad-trabajo-en-solitario", "tenant-a")), "la biblioteca de plataforma se conserva");
});

test("lo asignado exige red", async () => {
  const api: ApiConocimiento = { buscar: async () => [], leer: async () => null, asignados: async () => [{ slug: "x", titulo: "X", resumen: "r", sectores: ["limpieza"], origen: "plataforma", organismo: null, version: 1, obligatorio: true }] };
  const { servicio } = montar(api);
  assert.equal((await servicio.asignados(null, null, true)).resultados.length, 1);
  assert.equal((await servicio.asignados(null, null, false)).disponible, false);
});

test("validación y utilidades del editor", () => {
  const base = { slug: "mi-proc", titulo: "Mi procedimiento", resumen: "Resumen suficiente.", sectores: ["limpieza"], oficios: [], tareas: [], estado: "publicado" as const, pasos: ["Uno"], avisos: [], materiales: [] };
  assert.equal(validarBorrador(base), null);
  assert.match(validarBorrador({ ...base, titulo: "ab" }) ?? "", /título/);
  assert.match(validarBorrador({ ...base, sectores: [] }) ?? "", /sector/);
  assert.match(validarBorrador({ ...base, pasos: [] }) ?? "", /paso/);
  assert.match(validarBorrador({ ...base, slug: "Mal Slug" }) ?? "", /identificador/);
  assert.equal(validarBorrador({ ...base, pasos: [], estado: "borrador" }), null);
  assert.deepEqual(textoALista(" a \n\n b\r\nc "), ["a", "b", "c"]);
  assert.equal(slugDe("Cómo limpiar el suelo, ¡rápido!"), "como-limpiar-el-suelo-rapido");
  assert.match(slugDe("??"), /^[a-z0-9-]{3,}$/);
});
