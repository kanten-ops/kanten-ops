import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { docEtiquetas, docHojaCombinada, docHojaEntrada, docHojaIncidencia, docHojaSalida, docInforme, docInventario, type DefPdf } from "./pdf.ts";
import type { InformePublico } from "./tipos.ts";

const require = createRequire(import.meta.url);
const pdfmake = require("pdfmake");
const fuentes = require.resolve("pdfmake/package.json").replace("package.json", "fonts/Roboto/");
pdfmake.setFonts({ Roboto: { normal: `${fuentes}Roboto-Regular.ttf`, bold: `${fuentes}Roboto-Medium.ttf`, italics: `${fuentes}Roboto-Italic.ttf`, bolditalics: `${fuentes}Roboto-MediumItalic.ttf` } });

async function render(def: DefPdf): Promise<{ bytes: Uint8Array; texto: string }> {
  const bytes = (await pdfmake.createPdf(def).getBuffer()) as Uint8Array;
  return { bytes, texto: Buffer.from(bytes).toString("latin1") };
}

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const informe: InformePublico = {
  empresa: { nombre: "Servicios Ejemplo", color: "#1B5E91", telefono: "600 000 000", web: "https://ejemplo.invalid", logo: null },
  cliente: "Casa Ejemplo", inmueble: { nombre: "Casa Ejemplo", direccion: "Calle Prueba 1, Sevilla" }, servicio: "Mantenimiento de piscina", zona_horaria: "Europe/Madrid",
  fecha: "2026-12-17", llegada: "2026-12-17T00:47:00Z", salida: "2026-12-17T00:48:30Z", geocerca: "dentro", duracion_min: 2, tecnico: "Lucía",
  tareas: [{ texto: "Limpiar la superficie", hecha: true }, { texto: "Aspirar el suelo", hecha: true }, { texto: "Cesta del skimmer vacía", hecha: false }],
  mediciones: [{ etiqueta: "pH", unidad: "", valor: 7.9, min: 7, max: 7.6 }],
  fotos: [{ archivo: "a1", momento: "antes", hora: "2026-12-17T00:47:10Z", geocerca: "dentro", latitud: null, longitud: null, leyenda: null }, { archivo: "a2", momento: "despues", hora: "2026-12-17T00:48:10Z", geocerca: "dentro", latitud: null, longitud: null, leyenda: null }],
  incidencias: [{ descripcion: "Bomba con ruido", urgente: true, foto: "a1" }], nota_tecnico: "Todo correcto", nota_cliente: "Gracias", firma_cliente: { archivo: "a3", nombre: "Cliente Ejemplo" },
  verificacion: { integro: true, hash: "f2b9533c" + "0".repeat(56), ancla_seq: 12, ancla_fecha: "2026-12-17T00:49:00Z", motivos: [] }, generado_en: "2026-12-17T00:49:00Z",
};

test("el informe de visita se genera como PDF con su página de verificación", async () => {
  const { bytes, texto } = await render(docInforme(informe, { urlVerificacion: "https://app.ejemplo.invalid/v/?t=abc", imagenes: { a1: PNG, a2: PNG, a3: PNG } }));
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), "%PDF-");
  assert.ok((texto.match(/\/Type \/Page\b/g) ?? []).length >= 2);
  assert.ok(bytes.length > 5000);
});

test("las hojas de almacén y los listados se generan", async () => {
  const datos = { empresa: "Empresa Ejemplo", sede: "Sede Uno", fecha: "17/12/2026", elemento: "Cortacésped", codigo: "AC-000001", estado: "Bueno", recibe: "Persona Ejemplo", prevista: "20/12/2026" };
  for (const def of [docHojaEntrada(datos), docHojaSalida(datos), docHojaIncidencia({ ...datos, incidencia: { tipo: "averia", urgente: true, descripcion: "Se apaga" } }), docHojaCombinada(datos)]) {
    const { bytes } = await render(def);
    assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), "%PDF-");
  }
  const a = { codigo: "AC-000001", nombre: "Cortacésped", ubicacion: "Almacén" };
  assert.ok((await render(docEtiquetas([a, { ...a, codigo: "AC-000002" }, { ...a, codigo: "AC-000003" }], "https://x.test", "Empresa"))).bytes.length > 3000);
  assert.ok((await render(docInventario({ empresa: "E", sede: "S", fecha: new Date("2026-12-17"), activos: [] }))).bytes.length > 1000);
});
