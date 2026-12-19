// Marco de teléfono para ver la app del trabajador en un navegador de escritorio (src/componentes/MarcoMovil.tsx).
// Aquí está lo que se puede probar sin navegador: qué rutas van dentro del marco y el guion que respeta ?vista=completa.

/** Medidas de la pantalla del teléfono dentro del marco, en píxeles CSS (las mismas que en src/app/globals.css). */
export const MARCO_MOVIL = { ancho: 390, alto: 844 } as const;

/** Rutas que se ven dentro del marco: entrada, alta, guía del primer día y toda la app del trabajador. */
export const RUTAS_EN_MARCO = ["/acceso", "/alta", "/primeros-pasos", "/app"] as const;

/** Parámetro que desactiva el marco: `?vista=completa`. */
export const PARAMETRO_VISTA = { nombre: "vista", valor: "completa" } as const;

/**
 * ¿Esta ruta se muestra dentro del marco? La consola, la plataforma, el grupo, el quiosco y las páginas públicas (`/privacidad`,
 * `/r`, `/v`, `/diagnostico`, `/facturacion`) siguen a pantalla completa. Admite la barra final que añade la exportación del contenedor.
 */
export function rutaEnMarcoMovil(ruta: string | null | undefined): boolean {
  if (!ruta) return false;
  const limpia = (ruta.split(/[?#]/)[0] ?? "").replace(/\/+$/, "") || "/";
  return RUTAS_EN_MARCO.some((r) => limpia === r || limpia.startsWith(`${r}/`));
}

/** ¿La dirección pide la vista completa? Recibe el `location.search` tal cual. */
export function pideVistaCompleta(busqueda: string | null | undefined): boolean {
  if (!busqueda) return false;
  try {
    return new URLSearchParams(busqueda).get(PARAMETRO_VISTA.nombre) === PARAMETRO_VISTA.valor;
  } catch {
    return false;
  }
}

/**
 * Guion que va en la cabecera y marca `<html data-vista-completa>` antes de pintar, para que con `?vista=completa` el marco no
 * aparezca ni un instante. No guarda nada en el navegador: la marca vive en la página y se pierde al recargar sin el parámetro.
 */
export const GUION_VISTA_COMPLETA = `try{if(new URLSearchParams(location.search).get("${PARAMETRO_VISTA.nombre}")==="${PARAMETRO_VISTA.valor}")document.documentElement.setAttribute("data-vista-completa","")}catch(e){}`;
