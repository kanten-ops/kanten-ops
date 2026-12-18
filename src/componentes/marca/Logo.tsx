import type { SVGProps } from "react";
import { LOGO } from "./logo-trazos";

// Logotipo de OpskrOn tal como lo dibujó el propietario: placa verde, trazo blanco y punto lima. El texto toma el
// color del contexto (currentColor), así sirve sobre fondo claro y oscuro.
export function Simbolo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={LOGO.viewBoxSimbolo} aria-hidden="true" focusable="false" {...props}>
      <path fill="#459A0F" d={LOGO.placa} />
      <path fill="#FFFFFF" d={LOGO.trazo} />
      <path fill="#EDFE00" d={LOGO.punto} />
    </svg>
  );
}

export function LogoTipo({ titulo = "OpskrOn", ...props }: SVGProps<SVGSVGElement> & { titulo?: string }) {
  return (
    <svg viewBox={LOGO.viewBoxLogotipo} role="img" aria-label={titulo} focusable="false" {...props}>
      <path fill="#459A0F" d={LOGO.placa} />
      <path fill="#FFFFFF" d={LOGO.trazo} />
      <path fill="#EDFE00" d={LOGO.punto} />
      <path fill="currentColor" d={LOGO.texto} />
    </svg>
  );
}
