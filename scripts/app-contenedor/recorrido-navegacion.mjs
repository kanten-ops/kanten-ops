#!/usr/bin/env node
// Recorrido del contenedor (out-app) servido como lo sirve Capacitor (servidor-capacitor.mjs), con un trabajador ficticio
// y el servidor simulado de scripts/e2e. Comprueba: acceso, navegación por enlaces sin pedir HTML al servidor, recarga y
// navegación completa a una ruta profunda (el servidor devuelve la raíz y la app debe volver a esa ruta) y llamadas a Supabase.
// Uso: construir antes con KANTEN_SUPABASE_URL=<simulado> KANTEN_SUPABASE_ANON_KEY=<clave simulada> npm run build:app
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { crearServidorCapacitor } from "./servidor-capacitor.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const RAIZ = new URL("../../out-app", import.meta.url).pathname;
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/nativa";
const CORREO = process.env.E2E_CORREO ?? "ana@piloto.test";
const CLAVE = process.env.E2E_CLAVE ?? "Prueba-2026!";
mkdirSync(SALIDA, { recursive: true });
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
if (!existsSync(join(RAIZ, "index.html"))) { console.error("Falta out-app: ejecuta npm run build:app"); process.exit(2); }

const registro = [];
const servidor = crearServidorCapacitor(RAIZ, registro);
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const ORIGEN = `http://localhost:${servidor.address().port}`;
const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true });
  // Reenvía localhost:<puerto> a 127.0.0.1 solo para el origen de la app; el servidor de datos se pide de verdad.
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const llamadasApi = [];
  page.on("request", (r) => { if (r.url().includes(":54621")) llamadasApi.push(r.url()); });

  await page.goto(`${ORIGEN}/`);
  await page.waitForURL(/\/acceso\/?$/, { timeout: 20000 });
  ok(true, "la raíz sin sesión lleva a /acceso por navegación del cliente");
  await page.getByLabel("Correo electrónico").fill(CORREO);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/app\/?$/, { timeout: 20000 });
  ok(llamadasApi.some((u) => u.includes("/auth/v1/")), "el acceso llama a Supabase Auth con la dirección fijada al compilar");
  await page.screenshot({ path: join(SALIDA, "N01_inicio_app.png") });

  // Navegación por la barra inferior: cada destino debe verse sin que el servidor reciba una petición de HTML de esa ruta.
  const antes = registro.length;
  for (const [nombre, patron] of [["Turnos", /planificacion/], ["Fichaje", /fichaje/], ["Solicitudes", /solicitudes/]]) {
    await page.getByRole("link", { name: nombre }).first().click();
    await page.waitForURL(patron, { timeout: 15000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(SALIDA, `N02_${nombre}.png`) });
  }
  const htmlPedidos = registro.slice(antes).filter((x) => x.metodo === "GET" && !/\.[a-z0-9]+$/i.test(x.pedida));
  ok(htmlPedidos.length === 0, `la navegación por enlaces no pide HTML al servidor (GET sin extensión; los HEAD son del calentamiento de rutas de la PWA, inocuos aquí: ${htmlPedidos.map((x) => x.pedida).join(", ") || "ninguna"})`);

  // Recarga en una ruta profunda: Capacitor devuelve la raíz; el guion de rescate debe devolver a /app/fichaje.
  await page.goto(`${ORIGEN}/app/fichaje/`);
  await page.waitForURL(/\/app\/fichaje\/?$/, { timeout: 20000 });
  await page.waitForTimeout(800);
  ok(registro.some((x) => x.pedida === "/app/fichaje/" && x.servida === "/index.html"), "el servidor de tipo Capacitor devolvió la raíz para /app/fichaje/");
  ok(await page.getByText(/fich/i).first().isVisible(), "tras la recarga profunda se ve la pantalla de fichaje, no la raíz");
  await page.screenshot({ path: join(SALIDA, "N03_recarga_profunda.png") });
  await page.reload();
  await page.waitForURL(/\/app\/fichaje\/?$/, { timeout: 20000 });
  ok(true, "una recarga más mantiene la ruta");

  ok(errores.length === 0, `sin errores de página (${errores.slice(0, 2).join(" | ") || "ninguno"})`);
} finally {
  await nav.close();
  servidor.close();
}
console.log(fallos ? `\n${fallos} comprobaciones fallan` : "\nTodo pasa");
process.exit(fallos ? 1 : 0);
