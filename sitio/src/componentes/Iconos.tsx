// Iconos propios en SVG (sin dependencias ni peticiones externas). Trazo de 2 px sobre rejilla de 24.
import type { SVGProps } from "react";

const trazos = {
  flecha: "M5 12h14M13 6l6 6-6 6",
  chevron: "M6 9l6 6 6-6",
  menu: "M4 7h16M4 12h16M4 17h16",
  cerrar: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.2 4.2L19 7",
  cruz: "M12 5v14M5 12h14",
  aviso: "M12 3.5l9.5 16.5h-19L12 3.5zM12 10v4.5M12 17.6v.1",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5.5M12 7.6v.1",
  escudo: "M12 3l8 3v6c0 4.6-3.4 8.2-8 9-4.6-.8-8-4.4-8-9V6l8-3zM8.5 12l2.4 2.4L15.5 10",
  toque: "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM12 9.8a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z",
  sinRed: "M3 3l18 18M8.5 16.5a5 5 0 017 0M5 12.5a10 10 0 014.4-2.4M14.6 10.1A10 10 0 0119 12.5M2 8.8a15 15 0 014.3-2.6M17.7 6.2A15 15 0 0122 8.8M12 20h.01",
  red: "M8.5 16.5a5 5 0 017 0M5 12.5a10 10 0 0114 0M2 8.8a15 15 0 0120 0M12 20h.01",
  registro: "M7 3h7l5 5v13H7a2 2 0 01-2-2V5a2 2 0 012-2zM14 3v5h5M9 13h6M9 17h6",
  cadena: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  paquete: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9",
  lupa: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  persona: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20a7.5 7.5 0 0115 0",
  equipo: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.3a3.5 3.5 0 010 6.4M18 14.5a6.5 6.5 0 013.5 5.5",
  ubicacion: "M12 21s-7-6.1-7-11.5a7 7 0 0114 0C19 14.9 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  ojo: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  huella: "M12 4.5a7 7 0 017 7c0 2.6-.4 5-1.2 7.2M5 11.5a7 7 0 012.5-5.4M8.6 19.6A13 13 0 009 11.5a3 3 0 016 0c0 3.3-.6 6.3-1.7 8.9M12 11.5c0 3.4-.6 6.4-1.8 9",
  europa: "M12 21a9 9 0 100-18 9 9 0 000 18zM3.5 9h17M3.5 15h17M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z",
  candado: "M6 10h12a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zM8 10V7a4 4 0 018 0v3",
  movil: "M8 2.5h8a2 2 0 012 2v15a2 2 0 01-2 2H8a2 2 0 01-2-2v-15a2 2 0 012-2zM11 18.5h2",
  monitor: "M3.5 4.5h17a1 1 0 011 1v10a1 1 0 01-1 1h-17a1 1 0 01-1-1v-10a1 1 0 011-1zM8 20.5h8M12 16.5v4",
  chip: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  ruta: "M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM6 15V9a4 4 0 014-4h2M18 9v6a4 4 0 01-4 4h-2",
  llave: "M14.5 9.5a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM13 13l7.5 7.5M17 17l2-2M19.5 19.5l1.5-1.5",
  calendario: "M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4",
  visita: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM15 15h2v2h-2zM13 13h2M19 13h1v2M13 19h2v1M19 19h1v1",
  sirena: "M7 18v-6a5 5 0 0110 0v6M5 18h14v3H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4",
  escoba: "M14 3l-4 9M7 12h8l2 9H5l2-9zM9.5 16.5V21M12.5 16.5V21",
  llaveInglesa: "M14.7 6.3a4 4 0 00-5.4 5.2L3.5 17.3a1.8 1.8 0 002.5 2.5l5.8-5.8a4 4 0 005.2-5.4l-2.6 2.6-2.3-.4-.4-2.3 2.6-2.6z",
  edificio: "M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 9h4a1 1 0 011 1v11M3 21h18M8 8h3M8 12h3M8 16h3",
  maletin: "M4 7.5h16a1 1 0 011 1V19a1 1 0 01-1 1H4a1 1 0 01-1-1V8.5a1 1 0 011-1zM9 7.5V5a1 1 0 011-1h4a1 1 0 011 1v2.5M3 13h18",
  reloj: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  entrada: "M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 011 1v14a1 1 0 01-1 1h-5",
  salida: "M15 17l5-5-5-5M20 12H8M10 20H5a1 1 0 01-1-1V5a1 1 0 011-1h5",
  euro: "M17 6.5A6.5 6.5 0 008 12a6.5 6.5 0 009 5.5M5 10h8M5 14h8",
} as const;

export type NombreIcono = keyof typeof trazos;

export function Icono({ nombre, ...props }: { nombre: NombreIcono } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d={trazos[nombre]} />
    </svg>
  );
}

// Símbolo de la marca, tomado de docs/presentacion/identidad/assets/svg/simbolo.svg.
export function Simbolo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" {...props}>
      <rect width="64" height="64" rx="14" fill="#459A0F" />
      <circle cx="17.5" cy="36.5" r="6.6" fill="#EDFE00" />
      <g fill="#FFFFFF" stroke="#FFFFFF">
        <path d="M28.5 45.5 L47.5 19.5" fill="none" strokeWidth="9" strokeLinecap="round" />
      </g>
    </svg>
  );
}
