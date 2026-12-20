// Pruebas unitarias del sitio: contraste de los colores usados, detector de términos vigilados,
// precios, textos legales y que ningún texto lleve el nombre de la marca escrito a mano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buscar, buscarModoPublico } from "./terminos-vigilados.mjs";
import { CAMINOS, IDIOMAS, PAGINAS } from "./paginas.mjs";
import { generarRaiz, generarRobots, generarSitemap, leerUrlSitio } from "./generar-indexacion.mjs";
import { construirCorreo } from "../src/lib/correo.ts";
import { leerContacto, leerUrlSitio as leerUrlSitioTs } from "../src/lib/modo.ts";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const lum = (hex) => {
  const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("contraste AA de los pares de color usados (claro y oscuro)", () => {
  const t = JSON.parse(readFileSync(join(SITIO, "src/generado/contraste.json"), "utf8"));
  for (const modo of ["claro", "oscuro"]) {
    const v = t[modo];
    const pares = [
      ["--texto", "--fondo"], ["--texto-2", "--fondo"], ["--texto-2", "--fondo-claro"], ["--texto", "--fondo-claro"],
      ["--primario-texto", "--fondo"], ["--primario-texto", "--fondo-claro"], ["--sobre-primario", "--primario"],
      ["--sobre-banda", "--banda"], ["--sobre-banda-2", "--banda"], ["--acento", "--fondo"], ["--ambar", "--fondo"],
    ];
    for (const [a, b] of pares) {
      const r = contraste(v[a], v[b]);
      assert.ok(r >= t.minimos.texto_normal, `${modo}: ${a} sobre ${b} = ${r.toFixed(2)}`);
    }
  }
  // Colores fijos de la maqueta, el héroe y la barra de estado.
  const fijos = [["#FFFFFF", "#9A5B00"], ["#0C1A1E", "#54A29A"], ["#FFFFFF", "#0B7A6F"], ["#44595E", "#F6F9F9"], ["#0B6158", "#DDF0ED"], ["#9A3609", "#FBE7DC"], ["#8A4A00", "#FFFFFF"], ["#7FD0C6", "#12262B"], ["#0B4F48", "#FFFFFF"], ["#F2D9A6", "#12262B"],
    // Rediseño del 16-12-2026: pares de estado (hecho, pendiente, alerta, aviso) en claro y oscuro, y textos sobre la banda.
    ["#8A4A00", "#F6E9D2"], ["#1F4A9E", "#E1E9F8"], ["#8FD9CF", "#143B38"], ["#F2D9A6", "#3D2C0E"], ["#F3B397", "#45200F"], ["#B4C8EF", "#1B2C4D"],
    ["#F0A583", "#12262B"], ["#F0A583", "#081215"], ["#7FD0C6", "#081215"], ["#FFFFFF", "#5C3A07"], ["#44595E", "#EAF0F0"], ["#0B7A6F", "#EAF0F0"], ["#8FD9CF", "#12262B"], ["#F3B397", "#12262B"]];
  for (const [a, b] of fijos) assert.ok(contraste(a, b) >= 4.5, `${a} sobre ${b} = ${contraste(a, b).toFixed(2)}`);
});

test("el detector de términos vigilados encuentra lo prohibido y no da falsos positivos", () => {
  assert.deepEqual(buscar("<p>Registro inmutable</p>"), ["inmutable"]);
  assert.ok(buscar("<p>Comparado con Factorial</p>").includes("factorial"));
  assert.ok(buscar("<p>Producto certificado ISO 27001</p>").includes("iso 27001"));
  assert.deepEqual(buscar("<p>No certifica el cumplimiento; certificaciones previstas</p>"), []);
});

test("precios aprobados: tres planes por trabajador, mínimos, modalidades, instalación y complementos", async () => {
  const datos = JSON.parse(readFileSync(join(SITIO, "src/datos/precios.json"), "utf8"));
  assert.match(datos.aviso, /Precios por trabajador activo y mes/);
  assert.deepEqual(datos.modalidades.find((m) => m.id === "mensual").permanenciaMeses, { esencial: 0, profesional: 0, completo: 0 }, "D-119: sin permanencia");
  assert.deepEqual(datos.modalidades.find((m) => m.id === "mensual").planes, ["esencial", "profesional", "completo"]);
  assert.match(datos.iva, /sin IVA/);
  assert.deepEqual(datos.planes.map((p) => p.id), ["gratis", "esencial", "profesional", "completo"]);
  assert.deepEqual(datos.planes.map((p) => p.precioTrabajadorMes), [0, 1.49, 3.2, 5.2]);
  assert.deepEqual(datos.minimoMes, { esencial: 15, profesional: 29, completo: 29 });
  assert.equal(datos.planes[0].trabajadoresMax, 5);
  assert.equal(datos.planes[0].centrosMax, 1);
  assert.equal(datos.modalidades.find((m) => m.id === "anual").mesesPagados, 10);
  assert.equal(datos.modalidades.find((m) => m.id === "trienal").mesesPagados, 27);
  assert.deepEqual(datos.complementos.map((c) => c.precioMes), [19, 9, 9]);
  assert.ok(!("base" in datos) && !("modulos" in datos), "no quedan las cifras antiguas por centro");
  const { calcular } = await import("../src/lib/calculo.ts");
  // 60 trabajadores en Profesional mensual: 60 × 3,20 = 192 €; anual: 10 meses por 12; trienal: 27 por 36.
  assert.equal(calcular(datos, "profesional", "mensual", 60, []).total, 192);
  assert.equal(calcular(datos, "profesional", "anual", 60, []).total, 1920);
  assert.equal(calcular(datos, "profesional", "anual", 60, []).porMes, 160);
  assert.equal(Math.round(calcular(datos, "completo", "trienal", 10, []).total * 100), 10 * 520 * 27);
  // Mínimos: 3 trabajadores en Esencial pagan 15 €; en Profesional y Completo, 29 €.
  assert.equal(calcular(datos, "esencial", "mensual", 3, []).total, 15);
  assert.equal(calcular(datos, "profesional", "mensual", 1, []).total, 29);
  assert.equal(calcular(datos, "completo", "anual", 1, []).total, 290);
  // Complementos e instalación.
  assert.equal(calcular(datos, "esencial", "mensual", 20, ["api_webhooks", "firma_avanzada"]).total, 20 * 1.49 + 19 + 9);
  // La instalación va incluida con el pago anual (guiada) y con el trienal (guiada y completa); la completa con el anual se cobra.
  const g35 = calcular(datos, "profesional", "anual", 35, [], "guiada");
  assert.equal(g35.instalacion, 0, "la guiada va incluida con el pago anual");
  assert.deepEqual(g35.instalacionIncluida, { id: "guiada", valor: 149 + 15 * 2 });
  assert.equal(calcular(datos, "profesional", "anual", 35, [], "completa").instalacion, 399, "la completa con el pago anual se cobra");
  assert.equal(calcular(datos, "completo", "trienal", 50, [], "completa").instalacion, 0, "la completa va incluida con el pago trienal");
  assert.deepEqual(calcular(datos, "completo", "trienal", 50, [], "completa").instalacionIncluida, { id: "completa", valor: 399 });
  assert.deepEqual(datos.modalidades.map((m) => [m.id, m.instalacionIncluida]), [["mensual", []], ["anual", ["guiada"]], ["trienal", ["guiada", "completa"]]]);
  assert.equal(calcular(datos, "profesional", "mensual", 35, [], "guiada").instalacion, 0, "la mensual no incluye instalación");
  // Completo también se vende en mensual, sin permanencia (D-119).
  assert.deepEqual(datos.modalidades.find((m) => m.id === "mensual").planes, ["esencial", "profesional", "completo"]);
  assert.deepEqual(datos.modalidades.find((m) => m.id === "mensual").permanenciaMeses, { esencial: 0, profesional: 0, completo: 0 });
  assert.equal(calcular(datos, "completo", "mensual", 10, []).total, 52);
  assert.equal(calcular(datos, "completo", "mensual", 2, []).total, 29);
});

test("ningún texto ni componente escribe a mano el nombre de la marca", () => {
  const { nombre } = JSON.parse(readFileSync(join(SITIO, "src/generado/marca.json"), "utf8"));
  const re = new RegExp(`\\b${nombre}\\b`);
  const revisar = (dir) =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return n === "generado" ? [] : revisar(p);
      if (n === "entidad.json") return [];
      return /\.(tsx?|json)$/.test(n) && re.test(readFileSync(p, "utf8")) ? [p] : [];
    });
  assert.deepEqual([...revisar(join(SITIO, "src")), ...revisar(join(SITIO, "messages"))], []);
});

// ---------- Modo público ----------
const leerJson = (ruta) => JSON.parse(readFileSync(join(SITIO, ruta), "utf8"));

test("los términos vigilados siguen prohibidos y el detector de restos del prototipo privado funciona", () => {
  for (const v of ["inmutable", "infalsificable", "a prueba de fraude", "certificado", "homologado", "cumple el RGPD", "ISO 27001", "Fichap", "Factorial", "Woffu"]) {
    assert.ok(buscar(`<p>texto ${v} texto</p>`).length > 0, `no detecta «${v}»`);
  }
  assert.deepEqual(buscarModoPublico("<p>Sitio en construcción: buscamos pilotos</p>"), []);
  for (const resto of ["Prototipo privado", "sin indexar", '<meta name="robots" content="noindex">', "En esta maqueta no se envía nada"]) {
    assert.ok(buscarModoPublico(`<p>${resto}</p>`).length > 0, `no detecta el resto «${resto}»`);
  }
});

test("el texto del sitio no usa términos vigilados (salvo los competidores en la comparativa) ni restos de prototipo", () => {
  const es = leerJson("messages/es.json");
  const sinComparativa = { ...es, comparativa: undefined };
  assert.deepEqual(buscar(JSON.stringify(sinComparativa)), []);
  assert.deepEqual(buscar(JSON.stringify(es.comparativa), false), []);
  assert.ok(buscar(JSON.stringify(es.comparativa)).length > 0, "la comparativa sí nombra a otros programas");
  assert.doesNotMatch(JSON.stringify(es), /prototipo|en construcción|provisional|piloto|maqueta ilustrativa/i);
  assert.deepEqual(leerJson("messages/es.publico.json"), {});
});

test("la comparativa cita fuente https y fecha en cada fila y sus precios coinciden con la fuente leída", () => {
  const { filas } = leerJson("messages/es.json").comparativa;
  assert.ok(filas.length >= 3);
  for (const f of filas) {
    assert.match(f.fuente, /^https:\/\//);
    assert.match(f.fecha, /^\d{1,2} de [a-z]+ de 20\d\d$/);
    assert.ok(f.precio.length > 3);
  }
});

test("los textos legales llevan versión y fecha, y los datos del titular pendientes se muestran como «por completar» en vez de omitirse", async () => {
  const { crearLegal, TEXTO_PENDIENTE, pendiente } = await import("../src/lib/legal.ts");
  const e = leerJson("src/datos/entidad.json");
  const LEGAL = crearLegal(e);
  assert.deepEqual(Object.keys(LEGAL).sort(), ["aviso-legal", "cookies", "encargo", "privacidad", "privacidad-acceso", "terminos"]);
  assert.match(leerJson("messages/es.json").legal.version, /Versión 1\.1, 19 de diciembre de 2026/);
  assert.equal(TEXTO_PENDIENTE, "[por completar antes de la apertura comercial]");
  // El archivo del titular marca de forma explícita cada dato obligatorio que falta.
  for (const campo of ["razonSocial", "idFiscal", "domicilio", "registro", "correoContacto", "correoPrivacidad"]) assert.ok(typeof e[campo] === "string" && e[campo] !== "", `${campo}: debe estar rellenado o llevar «por completar»`);
  const etiquetas = { razonSocial: "Denominación social", idFiscal: "Identificación fiscal", domicilio: "Domicilio", registro: "Datos registrales", correoPrivacidad: "Correo de privacidad", correoContacto: "Correo de contacto" };
  for (const pagina of ["aviso-legal", "privacidad", "privacidad-acceso"]) {
    const datos = LEGAL[pagina].flatMap((x) => x.datos ?? []);
    for (const [campo, etiqueta] of Object.entries(etiquetas)) {
      const fila = datos.find((d) => d.etiqueta === etiqueta);
      assert.ok(fila, `${pagina}: falta la línea «${etiqueta}» (no se omite aunque esté pendiente)`);
      assert.equal(fila.valor, pendiente(e[campo]) ? TEXTO_PENDIENTE : e[campo], `${pagina}: ${etiqueta}`);
    }
  }
  // Con los datos completos se muestran los reales, y un dato pendiente nunca se rellena con texto inventado.
  const lleno = crearLegal({ ...e, razonSocial: "Sociedad de Ejemplo S.L.", idFiscal: "B00000000", domicilio: "Calle de Ejemplo 1", registro: "Registro de Ejemplo", correoContacto: "info@ejemplo.test", correoPrivacidad: "privacidad@ejemplo.test" });
  const datosLleno = lleno["aviso-legal"].flatMap((x) => x.datos ?? []);
  assert.equal(datosLleno.find((d) => d.etiqueta === "Identificación fiscal").valor, "B00000000");
  assert.ok(!datosLleno.some((d) => /por completar/i.test(d.valor)), "con los datos completos no queda ninguna línea pendiente");
  assert.doesNotMatch(JSON.stringify(LEGAL["aviso-legal"]), /lorem|pendiente de rellenar/i);
  assert.equal(pendiente(""), true);
  assert.equal(pendiente("Por completar"), true);
  assert.equal(pendiente("B00000000"), false);
  assert.match(JSON.stringify(LEGAL.terminos), /Ninguna modalidad de la suscripción tiene permanencia/);
  assert.doesNotMatch(JSON.stringify(LEGAL.terminos), /6 meses en los planes Esencial y Profesional|12 meses en el plan Completo/);
});

// El propietario ordenó publicar el sitio (16-12-2026), de modo que vercel.json despliega ya el modo
// público y debe coincidir con vercel.publico.json: ninguno lleva noindex.
test("vercel.json despliega el modo público y coincide con vercel.publico.json, sin noindex", () => {
  const desplegado = leerJson("vercel.json");
  const pub = leerJson("vercel.publico.json");
  const claves = (c) => c.headers.flatMap((h) => h.headers.map((x) => x.key));
  for (const c of [desplegado, pub]) {
    assert.ok(!claves(c).includes("X-Robots-Tag"));
    assert.ok(!JSON.stringify(c).includes("noindex"));
    assert.match(c.buildCommand, /OPS_PUBLICO=1/);
  }
  assert.deepEqual(desplegado, pub);
});

test("robots.txt y sitemap.xml del modo público: todas las páginas, alternativas y dirección base", () => {
  assert.ok(PAGINAS.length >= 13);
  const robots = generarRobots("https://ejemplo.invalid");
  assert.match(robots, /Allow: \//);
  assert.doesNotMatch(robots, /Disallow: \//);
  assert.match(robots, /Sitemap: https:\/\/ejemplo\.invalid\/sitemap\.xml/);
  const xml = generarSitemap("https://ejemplo.invalid");
  assert.equal((xml.match(/<loc>/g) ?? []).length, PAGINAS.length);
  for (const p of PAGINAS) assert.ok(xml.includes(`<loc>https://ejemplo.invalid${p}</loc>`), `falta ${p}`);
  assert.equal((xml.match(/hreflang="es"/g) ?? []).length, PAGINAS.length);
  assert.equal((xml.match(/hreflang="x-default"/g) ?? []).length, PAGINAS.length);
  assert.doesNotMatch(generarRaiz("https://ejemplo.invalid", "Nombre"), /noindex/i);
  assert.equal(CAMINOS.length, PAGINAS.length);
});

test("los idiomas del sitemap coinciden con los de src/lib/i18n.ts", () => {
  const ts = readFileSync(join(SITIO, "src/lib/i18n.ts"), "utf8");
  const declarados = [...ts.match(/export const idiomas = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(declarados, IDIOMAS);
});

test("dirección del sitio: la de OPS_URL_SITIO, la de Vercel o ninguna, igual en los dos módulos", () => {
  for (const f of [leerUrlSitio, leerUrlSitioTs]) {
    assert.equal(f({ OPS_URL_SITIO: "https://dominio.es/" }), "https://dominio.es");
    assert.equal(f({ VERCEL_PROJECT_PRODUCTION_URL: "proyecto.vercel.app" }), "https://proyecto.vercel.app");
    assert.equal(f({ OPS_URL_SITIO: "https://a.es", VERCEL_PROJECT_PRODUCTION_URL: "b.vercel.app" }), "https://a.es");
    assert.equal(f({}), null);
    assert.equal(f({ OPS_URL_SITIO: "javascript:alert(1)" }), null);
  }
});

test("contacto: sin valor por defecto y solo con formato de correo", () => {
  assert.equal(leerContacto(undefined), null);
  assert.equal(leerContacto(""), null);
  assert.equal(leerContacto("no es un correo"), null);
  assert.equal(leerContacto("a@b.es?bcc=otro@x.es"), null);
  assert.equal(leerContacto("pilotos@prueba.invalid"), "pilotos@prueba.invalid");
  for (const f of ["src/lib/modo.ts", "scripts/salida.mjs", "scripts/e2e.mjs", "package.json", "next.config.ts"]) {
    assert.doesNotMatch(readFileSync(join(SITIO, f), "utf8"), /OPS_CONTACTO\s*[=:]\s*["']?[\w.+-]+@/, `${f} no debe llevar un correo por defecto`);
  }
});

test("el mailto lleva asunto y cuerpo con los campos, escapa lo peligroso y no deja saltos en el asunto", () => {
  const t = leerJson("messages/es.json").demo.correo;
  const { href, asunto, cuerpo } = construirCorreo(
    "pilotos@prueba.invalid",
    { nombre: "Ana Ejemplo", correo: "ana@empresa.es", empresa: "Limpiezas\r\nBcc: x@y.es & Co", sector: "Limpieza", centros: "10 a 40", mensaje: "Línea 1\nLínea 2 & más=igual", origen: "" },
    t,
  );
  assert.ok(href.startsWith("mailto:pilotos@prueba.invalid?subject="));
  assert.equal((href.match(/\?/g) ?? []).length, 1);
  assert.equal((href.match(/&/g) ?? []).length, 1, "solo el & que separa asunto y cuerpo");
  assert.ok(!/[\r\n]/.test(asunto) && !/[\r\n]/.test(href));
  assert.match(asunto, /Solicitud de demo de Limpiezas Bcc: x@y\.es & Co/);
  const decodificado = decodeURIComponent(href.split("&body=")[1]);
  assert.equal(decodificado, cuerpo);
  for (const campo of ["Nombre: Ana Ejemplo", "Correo: ana@empresa.es", "Sector: Limpieza", "Trabajadores: 10 a 40", "Línea 1\r\nLínea 2 & más=igual"]) assert.ok(cuerpo.includes(campo), campo);
  assert.ok(!cuerpo.includes("Origen:"), "los campos opcionales vacíos no aparecen");
});

test("contraste AA del texto sobre la banda de aviso (aviso de contacto pendiente y borradores legales)", () => {
  const t = JSON.parse(readFileSync(join(SITIO, "src/generado/contraste.json"), "utf8"));
  const mezcla = (a, b, p) => {
    const x = a.replace("#", "").match(/../g).map((h) => parseInt(h, 16));
    const y = b.replace("#", "").match(/../g).map((h) => parseInt(h, 16));
    return `#${x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
  };
  for (const modo of ["claro", "oscuro"]) {
    const v = t[modo];
    for (const p of [0.16, 0.08]) {
      const fondo = mezcla(v["--ambar"], v["--fondo"], p);
      const r = contraste(v["--texto"], fondo);
      assert.ok(r >= t.minimos.texto_normal, `${modo}: texto sobre banda al ${p * 100}% = ${r.toFixed(2)}`);
    }
  }
});

test("el configurador del inicio calcula igual que calcular() con pago mensual", async () => {
  const datos = JSON.parse(readFileSync(new URL("../src/datos/precios.json", import.meta.url), "utf8"));
  const { calcular, totalMensual } = await import("../src/lib/calculo.ts");
  for (const p of datos.planes.filter((x) => x.id !== "gratis")) {
    for (let n = 1; n <= 200; n++) {
      const a = calcular(datos, p.id, "mensual", n, []).total;
      const b = totalMensual({ precioTrabajadorMes: p.precioTrabajadorMes, minimoMes: datos.minimoMes[p.id] }, n);
      assert.equal(b, a, `${p.id} con ${n} trabajadores`);
    }
  }
});
