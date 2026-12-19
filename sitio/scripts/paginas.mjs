import { readdirSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Páginas de detalle: una por archivo en src/datos/paginas/<tipo>/<id>.json (carpeta pública por tipo).
const CARPETA_PUBLICA = { producto: "producto", captura: "captura", servicio: "servicios" };
const raizDetalle = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "datos", "paginas");
const DETALLE = Object.entries(CARPETA_PUBLICA).flatMap(([tipo, carpeta]) => {
  const dir = join(raizDetalle, tipo);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => `/es/${carpeta}/${f.replace(/\.json$/, "")}/`);
});

// Plantillas RGPD: una página por documento del índice src/datos/rgpd/indice.json.
const RGPD = JSON.parse(readFileSync(join(raizDetalle, "..", "rgpd", "indice.json"), "utf8")).documentos.map((d) => `/es/recursos/rgpd/${d.id}/`);

// Lista de páginas del prototipo que recorren las pruebas.
export const PAGINAS = [
  "/es/",
  "/es/producto/",
  "/es/captura/",
  "/es/servicios/",
  "/es/sectores/",
  "/es/probar/",
  "/es/precios/",
  "/es/comparativa/",
  "/es/seguridad-privacidad/",
  "/es/seguridad-privacidad/registro-de-jornada/",
  "/es/preguntas-frecuentes/",
  "/es/demo/",
  "/es/recursos/",
  "/es/recursos/rgpd/",
  ...RGPD,
  "/es/legal/aviso-legal/",
  "/es/legal/privacidad/",
  "/es/legal/privacidad-acceso/",
  "/es/legal/encargo/",
  "/es/legal/terminos/",
  "/es/legal/cookies/",
  ...DETALLE,
];

// Idiomas publicados (debe coincidir con `idiomas` de src/lib/i18n.ts; una prueba lo comprueba) y
// caminos de página sin el prefijo de idioma, que son los del sitemap.
export const IDIOMAS = ["es"];
export const CAMINOS = PAGINAS.map((p) => p.replace(/^\/es\//, ""));
