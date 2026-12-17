// Enlace a «Pruebas del móvil». Solo existe en la app nativa (compilación del contenedor); en la PWA no pinta nada.
import Link from "next/link";
import { esContenedor } from "@/plataforma/contenedor";

export default function EnlacePruebasMovil() {
  if (!esContenedor()) return null;
  return (
    <p style={{ textAlign: "center", margin: "16px 0 0" }}>
      <Link href="/diagnostico/" className="pequeno" data-testid="enlace-pruebas-movil">Conexión y pruebas del móvil</Link>
    </p>
  );
}
