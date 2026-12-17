import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Papa from "papaparse";
import { codigoDeEntrada, codigoValido, enlaceInvitacion, formatearCodigo, normalizarCodigo, problemaDeClave } from "./codigos.ts";
import { CABECERAS_CONTACTOS, generarContactosFicticios } from "./ficticio.ts";
import { informeCsv, informeExcel } from "./informe.ts";
import { celdaATexto, ErrorLectura, leerCsv, leerTabla, MAX_FILAS, type TablaLeida } from "./lector.ts";
import { problemasDeMapeo, proponerMapeo } from "./mapeo.ts";
import { clave, correoValido, nombreDesdeCorreo, normalizarTelefonos, separarNombre } from "./normalizar.ts";
import { qrSvg } from "./qr.ts";
import { agruparPorEmpresa, filasParaEnviar, resumir, validarFilas, type OpcionesValidacion } from "./validar.ts";
import { claveDerivada } from "./cliente-altas.ts";
import { asignarDestinos, aRegla, borradorInicial, codificarDestino, contarPorDestino, problemasDeRegla, valoresDistintos } from "./reparto.ts";

const enc = (s: string) => new TextEncoder().encode(s);
const OPC: OpcionesValidacion = { nombreDesdeCorreo: false, sedeDefecto: "Sede Centro", sedesConocidas: ["Sede Centro", "Sede Norte"], crearSedes: false };
const csvFicticio = () => readFileSync(new URL("./ejemplos/contactos-ficticios.csv", import.meta.url));

test("teléfonos: quita el apóstrofo del exportador, separadores y descarta lo que no es un número", () => {
  assert.deepEqual(normalizarTelefonos("'+593 99 000 0123").validos, ["+593990000123"]);
  assert.deepEqual(normalizarTelefonos("'+34 600-000-123 ; 0990000123").validos, ["+34600000123", "0990000123"]);
  assert.deepEqual(normalizarTelefonos("00 34 600 000 123").validos, ["+34600000123"]);
  const r = normalizarTelefonos("llamar por la tarde");
  assert.deepEqual(r, { validos: [], descartados: 1 });
  assert.deepEqual(normalizarTelefonos("12345").validos, []);
  assert.deepEqual(normalizarTelefonos("600111222;600111222").validos, ["600111222"]);
});

test("correos y nombres", () => {
  assert.equal(correoValido("ana.ruiz+x@dominio.es"), true);
  assert.equal(correoValido("sin-arroba.dominio.es"), false);
  assert.equal(correoValido("a@b"), false);
  assert.equal(nombreDesdeCorreo("juan.perez_ruiz@x.es"), "Juan Perez Ruiz");
  assert.deepEqual(separarNombre("Ana María López Ruiz"), { nombre: "Ana María", apellido: "López Ruiz" });
  assert.deepEqual(separarNombre("Ana"), { nombre: "Ana", apellido: "" });
  assert.equal(clave("  Teléfono_1 "), "telefono 1");
});

test("mapeo: propone las 28 columnas del exportador de contactos", () => {
  const m = proponerMapeo([...CABECERAS_CONTACTOS]);
  assert.equal(m[0], "nombre");
  assert.equal(m[1], "apellido");
  assert.equal(m[2], "correo");
  assert.equal(m[3], "correo2");
  assert.deepEqual([m[4], m[5], m[6]], ["telefono", "telefono", "telefono"]);
  assert.equal(m[20], "puesto");
  assert.equal(m[19], null, "Compañía no se asigna sola");
  assert.equal(m[21], null, "Etiquetas no se asigna sola a equipo");
  assert.equal(m.filter((c) => c !== null).length, 8);
  assert.deepEqual(problemasDeMapeo(m), []);
});

test("mapeo: nombres en inglés, sin acentos y duplicados", () => {
  assert.deepEqual(proponerMapeo(["Full Name", "E-mail", "Mobile", "Job Title", "Team", "Centro de trabajo"]),
    ["nombre_completo", "correo", "telefono", "puesto", "equipo", "sede"]);
  assert.deepEqual(proponerMapeo(["Correo", "Email"]), ["correo", null], "un campo de una columna no se repite");
  assert.ok(problemasDeMapeo(["correo"]).length > 0, "sin nombre no se puede importar");
  assert.deepEqual(problemasDeMapeo(["correo"], true), [], "salvo deduciéndolo del correo");
  assert.ok(problemasDeMapeo(["nombre_completo", "apellido"]).length > 0);
});

test("CSV: lee el archivo ficticio de 28 columnas con BOM, comillas y celdas con coma", async () => {
  const t = await leerTabla(csvFicticio(), "contactos.csv");
  assert.equal(t.formato, "csv");
  assert.equal(t.cabeceras.length, 28);
  assert.equal(t.cabeceras[0], "Nombre", "el BOM no se queda pegado a la primera cabecera");
  assert.equal(t.filas.length, 160);
  assert.ok(t.filas.every((f) => f.length === 28));
  assert.equal(t.filas[22]![1], 'O\'Brien "El Ficticio"');
});

test("CSV: punto y coma, tabulador, filas cortas y Windows-1252", () => {
  const a = leerCsv(enc("Nombre;Correo\nAna;a@b.es\n\nLuis;l@b.es;sobra\n"));
  assert.deepEqual(a.cabeceras.slice(0, 2), ["Nombre", "Correo"]);
  assert.equal(a.filas.length, 2);
  assert.ok(a.avisos.some((x) => /más columnas/.test(x)));
  const t = leerCsv(enc("Nombre\tCorreo\nAna\ta@b.es\n"));
  assert.equal(t.filas[0]![1], "a@b.es");
  const latin1 = Uint8Array.from([...enc("Nombre,Correo\n"), 0x4a, 0x6f, 0x73, 0xe9, 0x2c, 0x6a, 0x40, 0x62, 0x2e, 0x65, 0x73, 0x0a]);
  const l = leerCsv(latin1);
  assert.equal(l.filas[0]![0], "José");
  assert.ok(l.avisos.some((x) => /Windows-1252/.test(x)));
});

test("CSV: vacío, sin datos, demasiadas filas y xls antiguo", async () => {
  await assert.rejects(leerTabla(new Uint8Array(0), "a.csv"), ErrorLectura);
  assert.throws(() => leerCsv(enc("Nombre,Correo\n")), /sin filas de datos/);
  const grande = "Nombre\n" + Array.from({ length: MAX_FILAS + 1 }, (_, i) => `n${i}`).join("\n");
  assert.throws(() => leerCsv(enc(grande)), /máximo/);
  await assert.rejects(leerTabla(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0, 0]), "a.xls"), /Excel antiguo/);
});

test("Excel: lee el .xlsx equivalente y da la misma tabla que el CSV", async () => {
  const x = await leerTabla(readFileSync(new URL("./ejemplos/contactos-ficticios.xlsx", import.meta.url)), "contactos.xlsx");
  const c = await leerTabla(csvFicticio(), "contactos.csv");
  assert.equal(x.formato, "xlsx");
  assert.deepEqual(x.cabeceras, c.cabeceras);
  assert.equal(x.filas.length, c.filas.length);
  assert.deepEqual(x.filas[5], c.filas[5]);
  assert.deepEqual(x.filas[22], c.filas[22]);
});

test("Excel: número, texto, lógico y vacío pasan a texto; fechas, fórmulas, hipervínculos y texto con formato los resuelve el lector", () => {
  assert.equal(celdaATexto(600111222), "600111222");
  assert.equal(celdaATexto(1.5), "1.5");
  assert.equal(celdaATexto(true), "Sí");
  assert.equal(celdaATexto("ana@x.es"), "ana@x.es");
  assert.equal(celdaATexto(null), "");
});

test("validación del archivo ficticio: rechaza, duplica y avisa donde toca", async () => {
  const t = await leerTabla(csvFicticio(), "contactos.csv");
  const m = proponerMapeo(t.cabeceras);
  const r = validarFilas(t, m, OPC);
  const s = resumir(r);
  assert.equal(s.total, 160);
  assert.equal(s.validas + s.rechazadas + s.duplicadas, 160);
  assert.ok(s.rechazadas > 40, "más de la cuarta parte no tiene nombre");
  assert.ok((s.porMotivo.falta_nombre ?? 0) > 40);
  assert.equal(s.porMotivo.correo_no_valido, 1, "una sola fila con correo mal formado");
  assert.equal(s.duplicadas, 2, "dos correos repetidos (uno en mayúsculas)");
  const dup = r.find((x) => x.estado === "duplicada")!;
  assert.deepEqual(dup.motivos, ["duplicada_en_archivo"]);
  assert.ok(dup.duplicadaDe && dup.duplicadaDe < dup.fila);
  assert.ok(r.some((x) => x.avisos.includes("telefono_no_valido")), "el teléfono con texto avisa");
  const f = filasParaEnviar(r);
  assert.equal(f.length, s.validas);
  assert.ok(f.every((x) => x.nombre !== "" && !JSON.stringify(x).includes("undefined")));
  assert.ok(f.some((x) => x.telefonos.some((tel) => tel.startsWith("+593"))));
});

test("validación: nombre deducido del correo, sede propia, existentes y sin sede", async () => {
  const t = await leerTabla(csvFicticio(), "contactos.csv");
  const m = proponerMapeo(t.cabeceras);
  const r = validarFilas(t, m, { ...OPC, nombreDesdeCorreo: true });
  assert.ok((resumir(r).porMotivo.falta_nombre ?? 0) <= 1, "solo queda sin nombre la fila con el correo mal formado");
  assert.ok(r.some((x) => x.avisos.includes("nombre_desde_correo")));
  const t2 = leerCsv(enc("Nombre,Correo,Sede\nAna,a@x.es,Sede Norte\nLuis,l@x.es,Sede Inventada\nRosa,r@x.es,\n"));
  const m2 = proponerMapeo(t2.cabeceras);
  const r2 = validarFilas(t2, m2, OPC, new Map([[4, { correo: true, telefono: false, nombre: false }]]));
  assert.deepEqual(r2.map((x) => x.estado), ["valida", "rechazada", "duplicada"]);
  assert.deepEqual(r2[1]!.motivos, ["sede_no_existe"]);
  assert.deepEqual(r2[2]!.motivos, ["duplicada_existente"]);
  const sinSede = validarFilas(t2, m2, { ...OPC, sedeDefecto: null });
  assert.deepEqual(sinSede[2]!.motivos, ["sin_sede"]);
  const crea = validarFilas(t2, m2, { ...OPC, crearSedes: true });
  assert.equal(crea[1]!.estado, "valida");
});

test("informe de rechazadas: CSV con BOM, columnas originales y fórmulas neutralizadas", async () => {
  const t = leerCsv(enc("Nombre,Correo\n=cmd|' /C calc'!A0,mala\nAna,a@x.es\n"));
  const r = validarFilas(t, proponerMapeo(t.cabeceras), OPC);
  const csv = informeCsv(t, r);
  assert.ok(csv.startsWith("\uFEFF"));
  const p = Papa.parse<string[]>(csv.slice(1), { skipEmptyLines: true });
  assert.deepEqual(p.data[0], ["Fila", "Estado", "Motivo", "Nombre", "Correo"]);
  assert.equal(p.data.length, 2, "solo la fila rechazada");
  assert.equal(p.data[1]![0], "2");
  assert.match(p.data[1]![2]!, /formato válido/);
  assert.ok(p.data[1]![3]!.startsWith("'="), "la fórmula queda neutralizada");
  const x = await informeExcel(t, r);
  const leido = await leerTabla(x, "informe.xlsx");
  assert.deepEqual(leido.cabeceras.slice(0, 3), ["Fila", "Estado", "Motivo"]);
});

test("códigos: formato, lectura de enlaces y contraseñas", () => {
  assert.equal(formatearCodigo("k7qm4txp9hra"), "K7QM-4TXP-9HRA");
  assert.equal(normalizarCodigo(" k7qm-4txp 9hra "), "K7QM4TXP9HRA");
  assert.equal(codigoValido("K7QM-4TXP-9HRA"), true);
  assert.equal(codigoValido("K7QM-4TXP-9HR0"), false, "el cero no está en el alfabeto");
  assert.equal(codigoValido("K7QM-4TXP"), false);
  const enlace = enlaceInvitacion("https://app.kanten.test/", "K7QM-4TXP-9HRA");
  assert.equal(enlace, "https://app.kanten.test/acceso/invitacion?c=K7QM-4TXP-9HRA");
  assert.equal(codigoDeEntrada(enlace), "K7QM-4TXP-9HRA");
  assert.equal(codigoDeEntrada("k7qm 4txp 9hra"), "K7QM-4TXP-9HRA");
  assert.equal(problemaDeClave("corta", "a@b.es"), "clave_corta");
  assert.equal(problemaDeClave("ana@dominio.es", "ana@dominio.es"), "clave_igual_correo");
  assert.equal(problemaDeClave("aaaaaaaaaaaa", "a@b.es"), "clave_comun");
  assert.equal(problemaDeClave("Una-clave-larga-1", "a@b.es"), null);
});

test("QR: SVG con título accesible y solo marcas válidas", () => {
  const svg = qrSvg("https://app.kanten.test/acceso/invitacion?c=K7QM-4TXP-9HRA", { titulo: "QR de invitación" });
  assert.match(svg, /^<svg [^>]*viewBox="0 0 \d+ \d+"/);
  assert.match(svg, /aria-label="QR de invitación"/);
  assert.ok(svg.length > 500 && !svg.includes("undefined"));
});

test("el generador ficticio es determinista y no contiene dominios reales", () => {
  const a = generarContactosFicticios(40, 3);
  const b = generarContactosFicticios(40, 3);
  assert.deepEqual(a, b);
  for (const f of a.filas) assert.ok(!/@/.test(f[2]!) || /\.invalid$/i.test(f[2]!.trim()) , f[2]);
});

// ---- Reparto entre empresas y sedes ----------------------------------------------------------------

const tablaReparto = (): TablaLeida => ({
  cabeceras: ["Nombre", "Email 1", "Compañía"],
  filas: [
    ["Ana Uno", "ana@a.invalid", "Norte"], ["Beto Dos", "beto@a.invalid", "Sur"], ["Cira Tres", "cira@a.invalid", "norte"],
    ["Dani Cuatro", "dani@a.invalid", ""], ["Eva Cinco", "eva@a.invalid", "Este"],
  ],
  hojas: [], hoja: null, avisos: [], formato: "csv",
});
const D1 = { empresa: "e1", sede: "s1" }, D2 = { empresa: "e2", sede: "s2" }, D3 = { empresa: "e2", sede: "s3" };

test("reparto por columna: agrupa sin acentos ni mayúsculas, el vacío tiene su grupo y el resto va aparte", () => {
  const t = tablaReparto();
  const v = valoresDistintos(t, 2);
  assert.deepEqual(v.map((x) => [x.clave, x.n]), [["norte", 2], ["este", 1], ["sur", 1], ["(vacío)", 1]].sort((a, b) => (b[1] as number) - (a[1] as number) || String(a[0]).localeCompare(String(b[0]))));
  const d = asignarDestinos(t, { tipo: "columna", columna: 2, porValor: { norte: D1, sur: D2, "(vacío)": D3 }, resto: null });
  assert.deepEqual(d, [D1, D2, D1, D3, null]);
  const c = contarPorDestino(d);
  assert.equal(c.sinDestino, 1);
  assert.equal(c.porDestino.get("e1/s1"), 2);
});

test("reparto por rangos de fila, equitativo y a un solo destino", () => {
  const t = tablaReparto();
  assert.deepEqual(asignarDestinos(t, { tipo: "rangos", rangos: [{ desde: 2, hasta: 3, destino: D1 }, { desde: 5, hasta: 6, destino: D2 }], resto: D3 }), [D1, D1, D3, D2, D2]);
  assert.deepEqual(asignarDestinos(t, { tipo: "equitativo", destinos: [D1, D2] }), [D1, D2, D1, D2, D1]);
  assert.deepEqual(asignarDestinos(t, { tipo: "equitativo", destinos: [] }), [null, null, null, null, null]);
  assert.deepEqual(asignarDestinos(t, { tipo: "una", destino: D3 }), [D3, D3, D3, D3, D3]);
});

test("las reglas con rangos mal puestos se rechazan antes de aplicarse", () => {
  assert.equal(problemasDeRegla({ tipo: "rangos", rangos: [{ desde: 2, hasta: 4, destino: D1 }, { desde: 4, hasta: 6, destino: D2 }], resto: null }, 10).length, 1, "solapados");
  assert.equal(problemasDeRegla({ tipo: "rangos", rangos: [{ desde: 1, hasta: 4, destino: D1 }], resto: null }, 10).length, 1, "la fila 1 es la cabecera");
  assert.equal(problemasDeRegla({ tipo: "rangos", rangos: [{ desde: 5, hasta: 3, destino: D1 }], resto: null }, 10).length, 1, "al revés");
  assert.equal(problemasDeRegla({ tipo: "rangos", rangos: [{ desde: 2, hasta: 99, destino: D1 }], resto: null }, 10).length, 1, "pasa de la última fila");
  assert.equal(problemasDeRegla({ tipo: "rangos", rangos: [{ desde: 2, hasta: 5, destino: D1 }, { desde: 6, hasta: 11, destino: D2 }], resto: null }, 10).length, 0);
  assert.equal(problemasDeRegla({ tipo: "equitativo", destinos: [] }, 10).length, 1);
});

test("el borrador de la pantalla se convierte en regla", () => {
  const b = borradorInicial();
  b.modo = "columna"; b.columna = 2; b.porValor = { norte: codificarDestino(D1), sur: "" }; b.resto = codificarDestino(D3);
  assert.deepEqual(aRegla(b), { tipo: "columna", columna: 2, porValor: { norte: D1, sur: null }, resto: D3 });
  b.modo = "equitativo"; b.equitativo = [codificarDestino(D1), "", codificarDestino(D2)];
  assert.deepEqual(aRegla(b), { tipo: "equitativo", destinos: [D1, D2] });
});

test("validar con reparto: sin destino se omite, el mismo correo en dos empresas no es duplicado y en la misma sí", () => {
  const t: TablaLeida = { cabeceras: ["Nombre", "Email 1"], filas: [["Ana", "x@a.invalid"], ["Ana B", "x@a.invalid"], ["Ana C", "x@a.invalid"], ["Ana D", "d@a.invalid"]], hojas: [], hoja: null, avisos: [], formato: "csv" };
  const mapeo = proponerMapeo(t.cabeceras);
  const r = validarFilas(t, mapeo, { nombreDesdeCorreo: false, sedeDefecto: null, sedesConocidas: [], crearSedes: false, destinos: [D1, D2, D1, null] });
  assert.deepEqual(r.map((x) => x.estado), ["valida", "valida", "duplicada", "omitida"]);
  assert.deepEqual(r[2]!.motivos, ["duplicada_en_archivo"]);
  assert.deepEqual(r[3]!.motivos, ["sin_destino"]);
  const res = resumir(r);
  assert.equal(res.omitidas, 1);
  assert.equal(res.validas, 2);
  const g = agruparPorEmpresa(r);
  assert.deepEqual([...g.keys()].sort(), ["e1", "e2"]);
  const env = filasParaEnviar(r);
  assert.deepEqual(env.map((f) => (f as { sede_id?: string }).sede_id), ["s1", "s2"]);
});

test("la clave de idempotencia por empresa se deriva de la del conjunto: estable, distinta por empresa y con forma de uuid", async () => {
  const a = await claveDerivada("11111111-1111-4111-8111-111111111111", "e1");
  assert.equal(a, await claveDerivada("11111111-1111-4111-8111-111111111111", "e1"));
  assert.notEqual(a, await claveDerivada("11111111-1111-4111-8111-111111111111", "e2"));
  assert.notEqual(a, await claveDerivada("22222222-1111-4111-8111-111111111111", "e1"));
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
});
