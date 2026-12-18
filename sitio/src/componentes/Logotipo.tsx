import type { SVGProps } from "react";

// Logotipo de la marca tal como lo dibujó el propietario: placa verde, trazo blanco y punto lima, con el texto en el
// color del contexto (currentColor). Las formas viven una sola vez en public/marca/logotipo.svg, que genera
// scripts/sincronizar-marca.mjs desde docs/presentacion/identidad/assets/build/logo_propietario.json; así no pesan
// en cada página ni en el código de cliente.
const ARCHIVO = "/marca/logotipo.svg";

export function Simbolo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 147.3878 147.4034" aria-hidden="true" focusable="false" {...props}>
      <use href={`${ARCHIVO}#simbolo`} />
    </svg>
  );
}

export function LogoTipo({ titulo, ...props }: SVGProps<SVGSVGElement> & { titulo: string }) {
  return (
    <svg viewBox="0 0 671.452 147.4034" role="img" aria-label={titulo} focusable="false" {...props}>
      <use href={`${ARCHIVO}#logotipo`} />
    </svg>
  );
}
