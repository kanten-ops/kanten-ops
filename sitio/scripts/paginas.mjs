// Lista de páginas del prototipo que recorren las pruebas.
export const PAGINAS = [
  "/es/",
  "/es/producto/",
  "/es/como-funciona/",
  "/es/seguridad-privacidad/",
  "/es/sectores/",
  "/es/precios/",
  "/es/pilotos/",
  "/es/preguntas-frecuentes/",
  "/es/recursos/",
  "/es/legal/aviso-legal/",
  "/es/legal/privacidad/",
  "/es/legal/cookies/",
  "/es/legal/condiciones-piloto/",
];

// Idiomas publicados (debe coincidir con `idiomas` de src/lib/i18n.ts; una prueba lo comprueba) y
// caminos de página sin el prefijo de idioma, que son los del sitemap.
export const IDIOMAS = ["es"];
export const CAMINOS = PAGINAS.map((p) => p.replace(/^\/es\//, ""));
