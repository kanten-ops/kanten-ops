// Pruebas de las animaciones en bucle (src/lib/animacion.ts y su CSS y marcado): estados, reloj con pausa y reanudación
// sin temporizadores vivos, reinicio al acabar el ciclo, movimiento reducido y reglas de pausa. Sin red ni almacenamiento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { alternar, armadas, crearReloj, debeCorrer, duracionCiclo, estadoInicial, etapasCiclo, etiquetaBoton, FUNDIDO_MS } from "../src/lib/animacion.ts";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const leer = (r) => readFileSync(join(SITIO, r), "utf8");

// Temporizador simulado: el tiempo solo avanza cuando la prueba lo dice.
function falso() {
  let ahora = 0;
  let sig = 1;
  const vivos = new Map();
  return {
    t: {
      ahora: () => ahora,
      poner: (fn, ms) => {
        const id = sig++;
        vivos.set(id, { fn, en: ahora + ms });
        return id;
      },
      quitar: (id) => vivos.delete(id),
    },
    vivos: () => vivos.size,
    avanzar(ms) {
      const fin = ahora + ms;
      for (;;) {
        const proximo = [...vivos.entries()].filter(([, v]) => v.en <= fin).sort((a, b) => a[1].en - b[1].en)[0];
        if (!proximo) break;
        ahora = proximo[1].en;
        vivos.delete(proximo[0]);
        proximo[1].fn();
      }
      ahora = fin;
    },
  };
}

test("estados: marcha por defecto, quieta con movimiento reducido y el botón alterna", () => {
  assert.equal(estadoInicial(false), "marcha");
  assert.equal(estadoInicial(true), "quieta");
  assert.equal(alternar("marcha"), "pausa");
  assert.equal(alternar("pausa"), "marcha");
  assert.equal(alternar("quieta"), "marcha");
  assert.equal(armadas("marcha"), true);
  assert.equal(armadas("pausa"), true);
  assert.equal(armadas("quieta"), false);
  assert.deepEqual([etiquetaBoton("marcha", { pausar: "P", reanudar: "R" }), etiquetaBoton("pausa", { pausar: "P", reanudar: "R" }), etiquetaBoton("quieta", { pausar: "P", reanudar: "R" })], ["P", "R", "R"]);
});

test("una demostración solo corre en marcha, en pantalla y con la pestaña visible", () => {
  assert.equal(debeCorrer("marcha", true, true), true);
  assert.equal(debeCorrer("marcha", false, true), false);
  assert.equal(debeCorrer("marcha", true, false), false);
  assert.equal(debeCorrer("pausa", true, true), false);
  assert.equal(debeCorrer("quieta", true, true), false);
});

test("el ciclo se repite sin fin: fundido, reinicio y otra vuelta", () => {
  const f = falso();
  const registro = [];
  const r = crearReloj(() => etapasCiclo(2000, () => registro.push("fundido"), () => registro.push("reinicio")), f.t);
  r.iniciar();
  f.avanzar(2000 - FUNDIDO_MS - 1);
  assert.deepEqual(registro, []);
  f.avanzar(1);
  assert.deepEqual(registro, ["fundido"]);
  f.avanzar(FUNDIDO_MS);
  assert.deepEqual(registro, ["fundido", "reinicio"]);
  f.avanzar(2000 * 3);
  assert.equal(registro.filter((x) => x === "reinicio").length, 4);
  assert.equal(registro.filter((x) => x === "fundido").length, 4);
});

test("en pausa no queda ningún temporizador vivo y al reanudar solo falta lo que faltaba", () => {
  const f = falso();
  let reinicios = 0;
  const r = crearReloj(() => etapasCiclo(1000, () => {}, () => (reinicios += 1)), f.t);
  r.iniciar();
  assert.equal(f.vivos(), 1);
  f.avanzar(400);
  r.pausar();
  assert.equal(f.vivos(), 0, "en pausa no debe haber temporizadores");
  assert.equal(r.pendiente, false);
  f.avanzar(60_000);
  assert.equal(reinicios, 0, "en pausa el ciclo no avanza");
  r.reanudar();
  assert.equal(f.vivos(), 1);
  f.avanzar(1000 - 400 - 1);
  assert.equal(reinicios, 0);
  f.avanzar(1);
  assert.equal(reinicios, 1, "tras reanudar, termina el ciclo donde iba");
  // Pausar dos veces o reanudar dos veces no duplica temporizadores.
  r.pausar();
  r.pausar();
  assert.equal(f.vivos(), 0);
  r.reanudar();
  r.reanudar();
  assert.equal(f.vivos(), 1);
  r.detener();
  assert.equal(f.vivos(), 0);
});

test("reanudar un reloj que nunca arrancó lo inicia, y la duración del ciclo se vuelve a leer en cada vuelta", () => {
  const f = falso();
  let ciclo = 1500;
  let reinicios = 0;
  const r = crearReloj(() => etapasCiclo(ciclo, () => {}, () => (reinicios += 1)), f.t);
  r.reanudar();
  assert.equal(f.vivos(), 1);
  f.avanzar(1500);
  assert.equal(reinicios, 1);
  ciclo = 3000;
  f.avanzar(1500);
  assert.equal(reinicios, 2, "el cambio vale desde el ciclo siguiente");
  f.avanzar(2999);
  assert.equal(reinicios, 2);
  f.avanzar(1);
  assert.equal(reinicios, 3);
});

test("duracionCiclo corrige valores ausentes o absurdos", () => {
  assert.equal(duracionCiclo("9000"), 9000);
  assert.equal(duracionCiclo(undefined), 10000);
  assert.equal(duracionCiclo("abc"), 10000);
  assert.equal(duracionCiclo("50"), 10000);
  assert.equal(duracionCiclo("1200", 5000), 1200);
  const e = etapasCiclo(100, () => {}, () => {});
  assert.ok(e[0].ms > 0 && e[1].ms === FUNDIDO_MS);
});

// ---------- CSS y marcado ----------
const css = [leer("src/app/inicio.css"), leer("src/app/globals.css")].join("\n");
const tarjetas = leer("src/componentes/TarjetasAnimadas.tsx");
const portada = leer("src/app/[locale]/page.tsx");
const msg = JSON.parse(leer("messages/es.json"));

test("ya no queda el modelo de una sola pasada: ni data-una-vez, ni el botón Repetir", () => {
  for (const f of ["src/app/inicio.css", "src/app/globals.css", "src/componentes/Movimiento.tsx", "src/componentes/TarjetasAnimadas.tsx", "src/app/[locale]/page.tsx"]) assert.doesNotMatch(leer(f), /data-una-vez|<Repetir|html\[data-mov\] \[data-una-vez\]/, f);
  assert.ok(!existsSync(join(SITIO, "src/componentes/Repetir.tsx")));
  assert.equal(msg.inicio.animadas.repetir, undefined);
  assert.equal(msg.inicio.verOtraVez, undefined);
});

test("todas las demostraciones en bucle declaran su ciclo y las animaciones solo existen con html[data-bucles]", () => {
  const marcadas = [...(tarjetas + portada).matchAll(/data-bucle=""\s*(data-ciclo-ms="(\d+)")?/g)];
  assert.ok(marcadas.length >= 5, "demostraciones: tres rejillas, el parte sin red y el día de trabajo");
  for (const m of marcadas) assert.ok(m[2] && Number(m[2]) >= 9000, "cada demostración declara data-ciclo-ms de al menos 9 s");
  // Toda regla que declara animation en inicio.css cuelga de html[data-bucles] (con data-visible) o es de otro componente conocido.
  const propias = css.split("\n").filter((l) => /\banimation\s*:/.test(l) && /\.(tj|dia|sync|corte|vuelta|pend|env|servidor)/.test(l));
  assert.ok(propias.length > 25);
  for (const l of propias) assert.match(l, /html\[data-bucles\]/, `animación fuera de html[data-bucles]: ${l.slice(0, 90)}`);
});

test("las animaciones en bucle se detienen en pausa, con la pestaña oculta y fuera de pantalla", () => {
  assert.match(css, /html\[data-anim="pausa"\] \*/);
  assert.match(css, /html\[data-oculta\] \*/);
  assert.match(css, /\[data-bucle\]\[data-fuera\] \*/);
  assert.match(css, /animation-play-state: paused !important/);
  assert.match(css, /\.anim-control/);
});

test("movimiento reducido: no hay avance automático hasta pulsar Reanudar, y entonces sí corre", () => {
  const bloque = css.match(/@media \(prefers-reduced-motion: reduce\) \{\s*html \{ scroll-behavior: auto; \}[\s\S]*?\n\}/)?.[0] ?? "";
  assert.ok(bloque, "falta el bloque global de movimiento reducido");
  assert.match(bloque, /transition-duration: 0\.01ms/);
  assert.match(bloque, /:not\(\[data-anim="marcha"\]\):not\(\[data-anim="pausa"\]\)/);
  assert.match(bloque, /animation-duration: 0\.01ms/);
  const comp = leer("src/componentes/Animaciones.tsx");
  assert.match(comp, /prefers-reduced-motion: reduce/);
  assert.match(comp, /estadoInicial\(mq\.matches\)/);
  const lib = leer("src/lib/animacion.ts");
  assert.match(lib, /movimientoReducido \? "quieta" : "marcha"/);
});

test("el botón se llama «Pausar animaciones» y «Reanudar animaciones» y afecta a recorrido, demo en vivo y vídeo", () => {
  assert.equal(msg.comun.animPausar, "Pausar animaciones");
  assert.equal(msg.comun.animReanudar, "Reanudar animaciones");
  assert.match(leer("src/app/[locale]/layout.tsx"), /<Animaciones textos=\{\{ pausar: m\.comun\.animPausar, reanudar: m\.comun\.animReanudar \}\} \/>/);
  for (const f of ["src/componentes/Recorrido.tsx", "src/componentes/Probar.tsx", "src/componentes/VideoSitio.tsx"]) assert.match(leer(f), /suscribirEstado/, f);
});

test("las animaciones no usan librerías, almacenamiento, red ni terceros", () => {
  const pkg = JSON.parse(leer("package.json"));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ["next", "react", "react-dom"]);
  for (const f of ["src/componentes/Animaciones.tsx", "src/componentes/TarjetasAnimadas.tsx", "src/lib/animacion.ts", "src/lib/animacion-cliente.ts"]) {
    assert.doesNotMatch(leer(f), /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|https?:\/\/|from "(?!react|next|\.)/, f);
  }
  assert.doesNotMatch(css, /url\(["']?https?:|@import\s+url/);
});

test("cada keyframes usado existe y cada animación nueva tiene un texto alternativo equivalente", () => {
  const definidos = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  const usados = new Set([...css.matchAll(/animation:\s*([\w-]+)\s/g)].map((m) => m[1]));
  for (const u of usados) if (u.startsWith("kn-")) assert.ok(definidos.has(u), `falta @keyframes ${u}`);
  const t = msg.inicio.animadas;
  const ids = t.tarjetas.map((x) => x.id);
  assert.deepEqual(ids.sort(), ["activos", "cuadrante", "fichaje", "gracia", "horas", "partes", "rondas", "zona"]);
  for (const c of t.tarjetas) {
    if (c.id !== "cuadrante") assert.ok(c.alt && c.alt.length > 80, `${c.id}: sin texto alternativo equivalente`);
    assert.ok(c.modulo && existsSync(join(SITIO, "src/datos/paginas", c.modulo.startsWith("servicios/") ? "servicio" : c.modulo.split("/")[0], `${c.modulo.split("/")[1]}.json`)), `${c.id}: módulo ${c.modulo} sin página`);
  }
  assert.ok(t.dia.alt.length > 80 && t.dia.paradas.length === 4);
  for (const p of t.dia.paradas) assert.ok(existsSync(join(SITIO, "src/datos/paginas", p.modulo.split("/")[0], `${p.modulo.split("/")[1]}.json`)), p.modulo);
  // Cada escena es decorativa y lleva antes su texto alternativo (sr-only).
  assert.ok((tarjetas.match(/className="sr-only"/g) ?? []).length >= 8);
  assert.ok((tarjetas.match(/className="tj-escena[^"]*" aria-hidden="true"/g) ?? []).length >= 8);
});

test("los tres detalles de las tarjetas existentes: foto de evidencia, horas en dos vistas y proximidad por lecturas", () => {
  const t = Object.fromEntries(msg.inicio.animadas.tarjetas.map((x) => [x.id, x]));
  // 1. Fichaje: foto de evidencia opcional, sin reconocimiento facial.
  assert.equal(t.fichaje.camara, "Foto de evidencia opcional");
  assert.match(t.fichaje.pie, /Sin reconocimiento facial/);
  assert.match(t.fichaje.alt, /No hay reconocimiento facial/);
  const texto = JSON.stringify(t.fichaje).toLowerCase();
  assert.doesNotMatch(texto, /biometr[ií]a verificada|identidad verificada|rostro verificado|puntos faciales|malla/);
  assert.doesNotMatch(tarjetas.match(/tj-camara[\s\S]*?<\/div>/)?.[0] ?? "", /<(ellipse|line)|mesh|landmark|<circle cx="(4[0-9]|7[0-9])"/);
  assert.match(css, /\.tj-esq/);
  assert.match(css, /\.tj-destello/);
  // 2. Horas: vista del operador y vista de la empresa con el mismo reloj, lado a lado y apiladas en móvil.
  assert.equal(t.horas.vistaOperador, "Vista del operador");
  assert.equal(t.horas.vistaEmpresa, "Vista de la empresa");
  assert.equal((tarjetas.match(/className="tj-reloj"/g) ?? []).length, 2, "el mismo reloj en las dos vistas");
  assert.match(css, /@media \(min-width: 760px\) \{ \.tj-horas-vistas \{ grid-template-columns: repeat\(2/);
  assert.match(css, /kn-reloj 8s 0\.3s steps\(8, end\)/);
  // 3. Proximidad: fuera, cerca y dentro, como lecturas puntuales al fichar y no como seguimiento.
  assert.deepEqual(t.zona.tramos.map((x) => x.texto), ["Fuera", "Cerca", "Dentro"]);
  assert.equal(t.zona.lectura, "Lectura al fichar");
  assert.match(t.zona.pie, /solo se toma en el instante de fichar/);
  assert.match(t.zona.pie, /No hay seguimiento continuo/);
  assert.match(t.zona.alt, /lecturas puntuales/);
  assert.doesNotMatch(JSON.stringify(t.zona), /tiempo real|en directo|rastre|seguimiento en vivo/i);
  // Los tramos llevan icono y palabra, no solo color.
  assert.match(tarjetas, /iconosProx: NombreIcono\[\] = \["cerrar", "aviso", "check"\]/);
});

test("la portada incluye un día de trabajo con enlaces siempre visibles a su módulo", () => {
  assert.match(portada, /className="dia"/);
  assert.match(portada, /data-ciclo-ms="15000"/);
  assert.match(portada, /className="enlace-flecha" href=\{ruta\(locale, p\.modulo\)\}/);
  assert.doesNotMatch(css.match(/\.dia-parada[^{]*\{[^}]*opacity: 0[^}]*\}/g)?.join("") ?? "", /\.dia-parada \.enlace-flecha/);
});

test("sin parpadeos: ninguna animación repetida dura menos de un tercio de segundo y el destello es único por ciclo", () => {
  for (const m of css.matchAll(/animation:\s*[\w-]+\s+([\d.]+)(m?s)[^;]*\binfinite\b/g)) {
    const seg = m[2] === "ms" ? Number(m[1]) / 1000 : Number(m[1]);
    assert.ok(seg >= 0.33, `animación infinita demasiado rápida: ${m[0]}`);
  }
  assert.match(css, /kn-flash 0\.5s 2\.1s both linear/);
});
