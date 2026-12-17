// Capacitor sirve SIEMPRE index.html para cualquier ruta sin extensión (modo SPA de su servidor local en
// Android y su gestor de esquema en iPhone). Una recarga o una navegación completa a /app/fichaje/ recibe, por
// tanto, el HTML de la raíz y Next lo hidrataría con la ruta equivocada. Este guion, que corre antes de la
// hidratación, guarda la ruta pedida y deja la dirección en «/», y la entrada la recupera después. Solo se
// emite en la compilación del contenedor.
import { esContenedor } from "../plataforma/contenedor.ts";

const GUION =
  '(function(){try{var p=location.pathname;if(p!=="/"&&p!=="/index.html"){sessionStorage.setItem("kanten:destino",p+location.search+location.hash);history.replaceState(null,"","/");}}catch(e){}})();';

export const CLAVE_DESTINO = "kanten:destino";

export function GuionRescateRuta() {
  if (!esContenedor()) return null;
  return <script dangerouslySetInnerHTML={{ __html: GUION }} />;
}

/** Ruta que la persona pidió antes de que el contenedor sirviera la raíz. Se consume una sola vez. */
export function tomarDestinoGuardado(): string | null {
  try {
    const d = sessionStorage.getItem(CLAVE_DESTINO);
    if (d) sessionStorage.removeItem(CLAVE_DESTINO);
    return d && d.startsWith("/") && !d.startsWith("//") ? d : null;
  } catch {
    return null;
  }
}
