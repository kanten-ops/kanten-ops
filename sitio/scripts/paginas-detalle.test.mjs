// Comprueba las páginas de detalle (src/datos/paginas/<tipo>/<id>.json): forma, estilo y enlaces.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "datos", "paginas");
const CARPETAS = { producto: "producto", captura: "captura", servicio: "servicios" };
const paginas = [];
for (const tipo of Object.keys(CARPETAS)) {
  const dir = join(raiz, tipo);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    paginas.push({ tipo, id: f.replace(/\.json$/, ""), d: JSON.parse(readFileSync(join(dir, f), "utf8")) });
  }
}
const imagenes = JSON.parse(readFileSync(join(raiz, "..", "imagenes.json"), "utf8"));
const existentes = new Set(paginas.map((p) => `${p.tipo}/${p.id}`));
const refs = (r) => (r.startsWith("servicios/") ? r.replace("servicios/", "servicio/") : r);

// Texto publicable: todo menos ids, rutas y metadatos internos.
function textos(d) {
  const salida = [];
  const visitar = (n, clave) => {
    if (typeof n === "string") {
      if (!["id", "tipo", "plan", "estado", "nombre", "src", "poster", "con", "maqueta", "_fuentes"].includes(clave ?? "")) salida.push(n);
    } else if (Array.isArray(n)) n.forEach((x) => visitar(x, clave === "relacionados" || clave === "_fuentes" ? "_fuentes" : clave));
    else if (n && typeof n === "object") for (const [k, v] of Object.entries(n)) if (k !== "_fuentes") visitar(v, k);
  };
  visitar(d);
  return salida;
}

test("hay páginas de detalle", () => assert.ok(paginas.length >= 11));

for (const { tipo, id, d } of paginas) {
  const nombre = `${tipo}/${id}`;
  test(`${nombre}: forma`, () => {
    assert.equal(d.id, id);
    assert.equal(d.tipo, tipo);
    for (const k of ["titulo", "meta", "h1", "promesa", "hechos", "problema", "pasos", "componentes", "roles", "composiciones", "comparacion", "guias", "limites", "faq", "relacionados", "_fuentes"]) assert.ok(d[k], `falta ${k}`);
    assert.ok(d.meta.titulo.length <= 50, "título largo (con el sufijo de marca pasa de 60)");
    assert.ok(d.meta.descripcion.length >= 60 && d.meta.descripcion.length <= 165, "descripción fuera de rango");
    assert.ok(d.hechos.length >= 3 && d.hechos.length <= 4);
    assert.ok(d.pasos.length >= 3 && d.pasos.length <= 5);
    assert.ok(d.faq.length >= 5 && d.faq.length <= 7);
    assert.ok(d._fuentes.length >= 1);
    for (const c of d.componentes) if (c.estado) assert.ok(["disponible", "en-desarrollo", "planificado"].includes(c.estado));
    if (d.imagen) assert.ok(d.imagen.nombre in imagenes, `imagen ${d.imagen.nombre}`);
    if (d.movil) assert.ok(d.movil.nombre in imagenes, `móvil ${d.movil.nombre}`);
    if (d.video) assert.ok(existsSync(join(raiz, "..", "..", "..", "public", d.video.src)), "vídeo");
  });
  test(`${nombre}: estilo`, () => {
    for (const t of textos(d)) {
      assert.ok(!/[—–]/.test(t), `raya en «${t.slice(0, 50)}»`);
      assert.ok(!/(^|\s)-(\s|$)/.test(t), `guion suelto en «${t.slice(0, 50)}»`);
      assert.ok(!/OpskrOn|Opskron|Kanten/i.test(t), `marca escrita a mano en «${t.slice(0, 50)}»`);
      assert.ok(!/\bpotentes?\b|revolucionari|sin fricción|solución integral/i.test(t), `retórica en «${t.slice(0, 50)}»`);
      assert.ok(!/provisional|en construcción|prototipo|piloto|sin indexar/i.test(t), `texto de prototipo en «${t.slice(0, 50)}»`);
      assert.ok(!/solo para empresas|exclusivo para empresas/i.test(t), "restringe a empresas");
    }
  });
  test(`${nombre}: enlaces`, () => {
    for (const r of d.relacionados) {
      const [c, i] = r.split("/");
      const tipoRef = Object.entries(CARPETAS).find(([, carpeta]) => carpeta === c)?.[0] ?? c;
      assert.ok(existentes.has(`${tipoRef}/${i}`), `relacionado inexistente: ${r}`);
    }
    for (const c of d.composiciones) {
      if (!c.con.includes("/")) continue; // etiqueta de texto sin página propia
      const [car, i] = c.con.split("/");
      const tipoRef = Object.entries(CARPETAS).find(([, carpeta]) => carpeta === car)?.[0] ?? car;
      assert.ok(existentes.has(`${tipoRef}/${i}`), `composición inexistente: ${c.con}`);
    }
  });
}
