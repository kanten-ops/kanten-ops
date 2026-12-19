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
  const camara = tarjetas.match(/tj-camara[\s\S]*?<\/div>/)?.[0] ?? "";
  assert.doesNotMatch(camara, /<(ellipse|line|polyline)|mesh|landmark|<circle cx="(4[0-9]|7[0-9])"/);
  assert.match(css, /\.tj-esq/);
  assert.match(css, /\.tj-destello/);
  // Escaneo al estilo de la verificación de rostro de un teléfono: anillo de marcas radiales que se encienden en secuencia,
  // rostro dibujado con código propio (solo trazados, sin foto), círculo que se llena con el visto y el recibo después.
  assert.match(tarjetas, /const MARCAS = Array\.from\(\{ length: 36 \}/, "anillo de 36 marcas");
  assert.match(camara, /className="tj-marca"/);
  assert.match(camara, /className="tj-cara"/);
  assert.match(camara, /className="tj-relleno"/);
  assert.match(camara, /className="tj-visto"/);
  assert.doesNotMatch(camara, /<img|<image|href="|src="/, "el rostro es una ilustración vectorial, no una foto");
  assert.match(css, /\.tj-marca \{ animation: kn-marca 0\.28s calc\(0\.5s \+ var\(--k\) \* 0\.045s\) both linear/);
  assert.match(css, /\.tj-cara \{ animation: kn-encuadra/, "el rostro se encuadra");
  assert.match(css, /\.tj-relleno \{ animation: kn-aparece 0\.4s 2\.4s/, "el círculo se llena al completarse el anillo");
  // La última marca termina antes de que el círculo se llene: 0,5 s + 35 × 0,045 s + 0,28 s = 2,355 s.
  assert.ok(0.5 + 35 * 0.045 + 0.28 <= 2.4);
  // Sin movimiento (sin JavaScript o prefers-reduced-motion) se ve el estado final: anillo completo y círculo con el visto.
  assert.match(css, /\.tj-marca \{[^}]*background: #2F6B08/);
  assert.match(css, /\.tj-cara \{[^}]*opacity: 0/);
  assert.match(t.fichaje.alt, /anillo de marcas que se van encendiendo/);
  assert.match(t.fichaje.alt, /El anillo representa la captura y la comprobación del fichaje/);
  assert.match(t.fichaje.pie, /El anillo representa la captura y la comprobación del fichaje/);
  assert.doesNotMatch(JSON.stringify(t.fichaje), /reconoce|identifica a|verifica tu identidad|autentica con el rostro/i);
  assert.equal(t.fichaje.estado, "Entrada registrada, 08:59");
  // 2. Horas: vista del operador y vista de la empresa con el mismo reloj, lado a lado y apiladas en móvil.
  assert.equal(t.horas.vistaOperador, "Vista del operador");
  assert.equal(t.horas.vistaEmpresa, "Vista de la empresa");
  assert.equal((tarjetas.match(/className="tj-reloj"/g) ?? []).length, 2, "el mismo reloj en las dos vistas");
  assert.match(css, /@media \(min-width: 760px\) \{ \.tj-horas-vistas \{ grid-template-columns: repeat\(2/);
  assert.match(css, /kn-reloj 8s 0\.3s steps\(8, end\)/);
  // 3. Proximidad: Fuera, Lejos, Cerca y Dentro, como lecturas puntuales al fichar y no como seguimiento.
  assert.deepEqual(t.zona.tramos.map((x) => x.texto), ["Fuera", "Lejos", "Cerca", "Dentro"]);
  assert.equal(t.zona.lectura, "Lectura al fichar");
  assert.equal(t.zona.pie, "Si ficharas en este punto, el servidor respondería así. La posición solo se toma al fichar.");
  assert.match(t.zona.alt, /lecturas puntuales/);
  assert.doesNotMatch(JSON.stringify(t.zona), /tiempo real|en directo|rastre|seguimiento en vivo/i);
  // Los tramos llevan icono y palabra, no solo color.
  assert.match(tarjetas, /const ICONOS_PROX: NombreIcono\[\] = \["cerrar", "aviso", "ubicacion", "check"\]/);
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

// ---------- Proximidad: acercamiento continuo y color interpolado, no saltos ----------
const luminancia = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const bloque = (nombre) => css.match(new RegExp(`@keyframes ${nombre} \\{([^\\n]*)\\}\\s*\\n`))?.[1] ?? "";

test("la proximidad avanza de forma continua (una sola curva lineal de 8,4 s) y no por saltos entre lecturas", () => {
  // Nada de la animación de proximidad usa pasos ni mesetas: distancia, posición, trazo y medidor van de principio a fin.
  const prox = css.split("\n").filter((l) => /\.tj-(punto|via|via-borde|zona-aro|dist|pista-prox|prox-muestra|prox-pastilla)\b[^{]*\{ animation/.test(l));
  assert.ok(prox.length >= 7, "las siete piezas de la proximidad están animadas");
  for (const l of prox) {
    assert.doesNotMatch(l, /steps\(/, l);
    for (const m of l.matchAll(/(kn-prox-[\w-]+) ([\d.]+)s ([\d.]+)s/g)) assert.ok(Number(m[2]) === 8.4 && Number(m[3]) === 0.4, `${m[1]}: dura 8,4 s desde los 0,4 s`);
    assert.match(l, /\blinear\b/);
  }
  // El ciclo de la tarjeta (10,5 s) deja el recorrido completo, 8,8 s, más una pausa final: entre 8 y 10 s de movimiento.
  assert.ok(0.4 + 8.4 > 8 && 8.4 <= 10 && 0.4 + 8.4 < 10.5);
  assert.match(tarjetas, /id="demo-modulos" data-bucle="" data-ciclo-ms="10500"/, "la tarjeta de proximidad está en el grupo de 10,5 s");
  // Distancia de 120 m a 8 m con una sola transición (sin paradas intermedias) y el medidor proporcional.
  assert.match(css, /@keyframes kn-prox-dist \{ from \{ --dm: 120; \} to \{ --dm: 8; \} \}/);
  assert.match(css, /@keyframes kn-prox-medidor \{ from \{ transform: scaleX\(1\); \} to \{ transform: scaleX\(0\.0667\); \} \}/);
  assert.ok(Math.abs(8 / 120 - 0.0667) < 0.001);
  // El punto camina por una trayectoria dibujada y deja un trazo que se dibuja a la vez.
  assert.match(css, /\.tj-punto \{[^}]*offset-path: path\(/);
  assert.match(css, /@keyframes kn-prox-camino \{ from \{ offset-distance: 0%; \} to \{ offset-distance: 100%; \} \}/);
  assert.match(css, /@keyframes kn-prox-traza \{ from \{ stroke-dashoffset: 100; \} to \{ stroke-dashoffset: 0; \} \}/);
  assert.match(tarjetas, /const TRAYECTO = "M[^"]+"/);
  assert.match(tarjetas, /className="tj-via-borde"[^>]*d=\{TRAYECTO\}/);
  assert.match(tarjetas, /className="tj-via"[^>]*d=\{TRAYECTO\}/);
  // La trayectoria del CSS y la del marcado son la misma.
  assert.equal(css.match(/offset-path: path\("([^"]+)"\)/)?.[1], tarjetas.match(/const TRAYECTO = "([^"]+)"/)?.[1]);
});

test("el color de la proximidad se interpola de forma continua entre rojo, naranja, amarillo y verde", () => {
  const colores = ["#D62F1F", "#EE7A10", "#F2C200", "#2E9E3C"];
  for (const nombre of ["kn-prox-fondo", "kn-prox-trazo"]) {
    const k = bloque(nombre);
    const paradas = [...k.matchAll(/(\d+(?:\.\d+)?)% \{ [\w-]+: (#[0-9A-Fa-f]{6});/g)];
    assert.deepEqual(paradas.map((m) => Number(m[1])), [0, 33.3, 66.7, 100], `${nombre}: cuatro paradas a lo largo de todo el recorrido`);
    assert.deepEqual(paradas.map((m) => m[2].toUpperCase()), colores, `${nombre}: rojo, naranja, amarillo y verde`);
  }
  // Cada elemento con color anima ese color por todo el recorrido: punto, trazo, anillo de la zona, medidor y muestra.
  for (const sel of ["tj-punto", "tj-via", "tj-zona-aro", "tj-pista-prox i", "tj-prox-muestra", "tj-prox-pastilla"]) assert.match(css, new RegExp(`\\.${sel} \\{ animation: [^}]*kn-prox-(fondo|trazo|relleno|tinte) 8\\.4s 0\\.4s both linear`), sel);
  // El fondo de la pastilla es siempre claro y el texto siempre tinta: contraste AA (4,5:1) en cada color y, por tanto, entre ellos.
  const tintes = [...bloque("kn-prox-tinte").matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0]);
  assert.equal(tintes.length, 4);
  for (const t of tintes) assert.ok(contraste("#1D1D1B", t) >= 7, `texto sobre ${t}: ${contraste("#1D1D1B", t).toFixed(1)}:1`);
  assert.match(css, /\.tj-tramo \{[^}]*color: #1D1D1B/);
  // Los colores intermedios de la interpolación también son claros: el punto medio entre dos tintes mantiene el contraste.
  const medio = (a, b) => "#" + [1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, "0")).join("");
  for (let k = 0; k < 3; k++) assert.ok(contraste("#1D1D1B", medio(tintes[k], tintes[k + 1])) >= 7);
  // Los elementos gráficos llevan contorno oscuro (3:1 sobre el fondo del mapa) para no depender solo del color.
  assert.match(css, /\.tj-punto \{[^}]*border: 3px solid #1D1D1B/);
  assert.match(css, /\.tj-via-borde \{[^}]*stroke: #1D1D1B/);
  assert.ok(contraste("#1D1D1B", "#EDEFE8") >= 3);
  void colores;
});

test("cada tramo de proximidad lleva etiqueta de texto e icono distinto y el cambio de etiqueta no deja el texto a medias", () => {
  const z = msg.inicio.animadas.tarjetas.find((x) => x.id === "zona");
  assert.deepEqual(z.tramos.map((x) => x.texto), ["Fuera", "Lejos", "Cerca", "Dentro"]);
  const iconos = tarjetas.match(/ICONOS_PROX: NombreIcono\[\] = \[([^\]]+)\]/)?.[1].split(",").map((x) => x.trim());
  assert.equal(new Set(iconos).size, 4, "un icono distinto por tramo");
  // Las etiquetas cambian en las distancias de 90, 50 y 25 m de un acercamiento lineal de 120 m a 8 m (0,4 s + 8,4 s).
  const cortes = tarjetas.match(/CORTES_PROX = \[([^\]]+)\]/)?.[1].split(",").map(Number);
  const instante = (d) => 0.4 + ((120 - d) / 112) * 8.4;
  for (const [c, d] of cortes.map((c, k) => [c, [90, 50, 25][k]])) assert.ok(Math.abs(c - instante(d)) < 0.01, `corte de ${d} m: ${c} s`);
  // El cambio de etiqueta es de corte limpio: nunca hay dos a media opacidad.
  assert.match(css, /@keyframes kn-tramo \{ 0%, 99\.9% \{ opacity: 1; \} 100% \{ opacity: 0; \} \}/);
  assert.match(css, /@keyframes kn-tramo-fin \{ from, to \{ opacity: 1; \} \}/);
  // Sin movimiento: el estado final (Dentro, 8 m, verde) y ninguna animación declarada fuera de html[data-bucles].
  assert.match(css, /\.tj-tramo-4 \{ opacity: 1; \}/);
  assert.doesNotMatch(css.split("\n").filter((l) => /kn-prox|kn-tramo|kn-marca|kn-encuadra/.test(l) && /animation:/.test(l) && !l.startsWith("html[data-bucles]")).join(""), /./);
  assert.match(css, /@property --dm \{ syntax: "<integer>"/);
});
