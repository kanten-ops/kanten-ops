import Link from "./Enlace";
import { mensajes, ruta } from "../lib/i18n";

// Aviso junto a los botones «Acceder» y «Empezar gratis»: enlaza la política de privacidad del acceso y del alta.
export default function NotaAcceso({ idioma }: { idioma: string }) {
  const c = mensajes(idioma).comun;
  return (
    <p className="acceso-nota">
      {c.accesoAntes} <Link href={ruta(idioma, c.accesoHref)}>{c.accesoEnlace}</Link>.
    </p>
  );
}
