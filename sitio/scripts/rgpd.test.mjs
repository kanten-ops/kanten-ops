// Pruebas de las plantillas RGPD del sitio: lector de Markdown, coherencia del índice con los archivos,
// copias descargables, redacción adaptada al sitio y textos legales con sus fuentes marcadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parsearMd, seccionesMd, trocear } from "../src/lib/md.ts";
import { crearLegal } from "../src/lib/legal.ts";
import { adaptar, conMarcador } from "./sincronizar-rgpd.mjs";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const leer = (r) => readFileSync(join(SITIO, r), "utf8");
const indice = JSON.parse(leer("src/datos/rgpd/indice.json"));
const mensajes = JSON.parse(leer("messages/es.json"));

test("el lector de Markdown entiende títulos, listas, tablas, citas y marcas", () => {
  const b = parsearMd("## Título\n\nTexto con **negrita** y [campo_x].\nSigue.\n\n- uno\n- dos\n\n1. a\n2. b\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n> **Caja**\n>\n> - dentro\n\n---\n");
  assert.deepEqual(b.map((x) => x.t), ["h", "p", "ul", "ol", "tabla", "cita", "hr"]);
  assert.equal(b[1].texto, "Texto con **negrita** y [campo_x]. Sigue.");
  assert.deepEqual(b[4], { t: "tabla", cabecera: ["A", "B"], filas: [["1", "2"]] });
  assert.deepEqual(b[5].bloques.map((x) => x.t), ["p", "ul"]);
  const t = trocear("**Uno** y *dos* [empresa_nombre] [V, art. 13 RGPD] [NV] [R]");
  assert.deepEqual(t.filter((x) => x.t !== "txt").map((x) => x.t), ["b", "i", "campo", "marca", "marca", "marca"]);
  assert.equal(parsearMd("<script>alert(1)</script>")[0].t, "p");
});

test("el índice describe siete plantillas y cada una tiene sus archivos, secciones y fuentes", () => {
  assert.equal(indice.documentos.length, 7);
  assert.deepEqual(indice.documentos.map((d) => d.orden), [1, 2, 3, 4, 5, 6, 7]);
  const ids = indice.fuentes.map((f) => f.id);
  for (const f of indice.fuentes) assert.ok(["V", "R", "NV"].includes(f.marca), `marca de ${f.id}`);
  for (const d of indice.documentos) {
    for (const f of [`src/datos/rgpd/${d.archivo_md}`, `public/plantillas-rgpd/${d.archivo_md}`, `public/plantillas-rgpd/${d.archivo_html}`]) assert.ok(existsSync(join(SITIO, f)), `falta ${f}`);
    for (const f of d.fuentes) assert.ok(ids.includes(f), `${d.id}: fuente ${f} sin definir`);
    assert.ok(d.campos.length >= 10 && d.dudas_para_abogado.length >= 3, d.id);
    const { secciones } = seccionesMd(leer(`src/datos/rgpd/${d.archivo_md}`));
    const titulos = secciones.map((s) => s.titulo);
    for (const t of ["Cómo usar este modelo", "Campos", "Modelo", "Ejemplo rellenado", "Qué sigue siendo tuyo"]) assert.ok(titulos.includes(t), `${d.id}: falta «${t}»`);
    assert.ok(titulos.some((t) => /^Qué hace .* por ti$/.test(t)), `${d.id}: falta «Qué hace… por ti»`);
    const modelo = JSON.stringify(secciones.find((s) => s.titulo === "Modelo").bloques);
    const sinUsar = d.campos.filter((c) => !modelo.includes(`[${c.id}]`) && !leer(`src/datos/rgpd/${d.archivo_md}`).includes(`[${c.id}]`));
    assert.deepEqual(sinUsar.map((c) => c.id), [], `${d.id}: campos que no aparecen en el modelo`);
  }
});

test("los datos y las descargas usan la redacción del sitio: ejemplo, sin el nombre escrito a mano y sin términos vigilados", () => {
  for (const f of [...readdirSync(join(SITIO, "src/datos/rgpd")), ...readdirSync(join(SITIO, "public/plantillas-rgpd")).map((x) => `../../../public/plantillas-rgpd/${x}`)]) {
    const t = leer(f.startsWith("..") ? f.replace("../../../", "") : `src/datos/rgpd/${f}`);
    assert.doesNotMatch(t, /ficticio/i, f);
    assert.doesNotMatch(t, /\binmutable\b/i, f);
    assert.doesNotMatch(t, /\bcertificad[oa]s?\b/i, f);
    if (!f.startsWith("..")) assert.doesNotMatch(t, /\bOpskrOn\b/, `${f} lleva el nombre de la marca escrito a mano`);
  }
  assert.equal(adaptar("Datos ficticios y datos ficticios en un registro inmutable y un libro inmutable; un certificado escrito. Certificado"), "Datos de ejemplo y datos de ejemplo en un registro de solo inserción y un libro de solo inserción; una constancia escrita. Constancia");
  assert.equal(conMarcador("OpskrOn presta el servicio"), "{marca} presta el servicio");
});

test("las plantillas dicen qué hace y qué no hace OpskrOn y no prometen cumplimiento", () => {
  for (const d of indice.documentos) {
    const md = leer(`src/datos/rgpd/${d.archivo_md}`);
    assert.match(md, /orientativo y no constituye asesoramiento legal/);
    assert.doesNotMatch(md, /cumple el RGPD|cumple la ley|garantiza el cumplimiento/i);
  }
  assert.match(indice.rol_opskron, /responsabilidad laboral y de protección de datos de cada empresa es de esa empresa/);
});

test("los títulos y las descripciones de las plantillas caben en una pestaña y en un buscador", () => {
  const docs = mensajes.rgpd.docs;
  assert.deepEqual(Object.keys(docs).sort(), indice.documentos.map((d) => d.id).sort());
  const vistos = new Set();
  for (const [id, d] of Object.entries(docs)) {
    assert.ok(d.corto.length <= 50, `${id}: título de ${d.corto.length}`);
    const meta = d.meta.replace(/\{marca\}/g, "OpskrOn");
    assert.ok(meta.length >= 60 && meta.length <= 165, `${id}: descripción de ${meta.length}`);
    assert.ok(!vistos.has(meta), `${id}: descripción repetida`);
    vistos.add(meta);
  }
  assert.ok(mensajes.rgpd.titulo.length <= 50 && mensajes.rgpd.descripcion.length >= 60);
});

test("los textos legales del sitio dicen lo que el sitio hace y llevan sus fuentes con marca", () => {
  const e = JSON.parse(leer("src/datos/entidad.json"));
  const L = crearLegal(e);
  const todo = (k) => JSON.stringify(L[k]);
  for (const k of ["aviso-legal", "privacidad", "privacidad-acceso", "cookies"]) {
    const f = L[k].find((s) => s.h === "Fuentes y marcas");
    assert.ok(f && f.lista.length >= 2, `${k}: sin fuentes`);
    assert.ok(f.lista.every((x) => /Marca (V|R|NV)\.$/.test(x)), `${k}: fuente sin marca`);
  }
  // Privacidad del sitio: sin cookies ni terceros, formulario con base, destinatarios, plazo, derechos y reclamación.
  const p = todo("privacidad");
  for (const frase of ["no instala cookies", "no usa herramientas de analítica", "otros dominios", "no envía nada por internet", "artículo 6.1.a", "artículo 6.1.b", "doce meses", "artículo 28", "capítulo V", "artículos 15 a 22", "Agencia Española de Protección de Datos", "interés legítimo"]) assert.ok(p.includes(frase), `privacidad: falta «${frase}»`);
  assert.match(p, /Vercel Inc\./);
  // Acceso y alta: datos del alta, segundo factor, almacenamiento técnico exento, pagos, derechos.
  const a = todo("privacidad-acceso");
  for (const frase of ["identificador fiscal", "segundo factor", "artículo 22.2 de la LSSI", "Stripe", "no recibe ni guarda esa biometría", "artículos 15 a 22", "obligación legal"]) assert.ok(a.includes(frase), `acceso: falta «${frase}»`);
  // Cookies: no hay banner porque no hay almacenamiento.
  const c = todo("cookies");
  assert.match(c, /no usa cookies/);
  assert.match(c, /no muestra un aviso de consentimiento/);
  // Sin datos del titular inventados.
  assert.doesNotMatch(JSON.stringify(L), /lorem|pendiente de completar/i);
});

test("los botones «Acceder» y «Empezar gratis» enlazan la privacidad del acceso", () => {
  assert.equal(mensajes.comun.accesoHref, "legal/privacidad-acceso");
  for (const f of ["src/componentes/Bloques.tsx", "src/componentes/Detalle.tsx", "src/app/[locale]/page.tsx", "src/app/[locale]/probar/page.tsx"]) assert.match(leer(f), /NotaAcceso/, f);
  assert.match(leer("src/componentes/Cabecera.tsx"), /accesoEnlace/);
  assert.ok(mensajes.pie.columnas.some((c) => c.enlaces.some((x) => x.href === "legal/privacidad-acceso")));
  assert.ok(mensajes.pie.columnas.some((c) => c.enlaces.some((x) => x.href === "recursos/rgpd")));
  assert.ok(mensajes.nav.recursos.items.some((x) => x.href === "recursos/rgpd"));
});
