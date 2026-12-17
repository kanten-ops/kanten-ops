// Enlace a «Pruebas del móvil». Solo existe en la app nativa (compilación del contenedor); en la PWA no pinta nada.
import Link from "next/link";

export default function EnlacePruebasMovil() {
  if (process.env.NEXT_PUBLIC_KANTEN_APP !== "1") return null;
  return (
    <p style={{ textAlign: "center", margin: "16px 0 0" }}>
      <Link href="/diagnostico/" className="pequeno" data-testid="enlace-pruebas-movil">Pruebas del móvil</Link>
    </p>
  );
}
