import type { ReactNode, SVGProps } from "react";

// Iconos propios de trazo, 24x24, sin dependencias. Siempre acompañan a un texto o llevan etiqueta.
function Base({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}
type P = SVGProps<SVGSVGElement>;
export const IcoAviso = (p: P) => <Base {...p}><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17.2v.1" /></Base>;
export const IcoInfo = (p: P) => <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.8v.1" /></Base>;
export const IcoOk = (p: P) => <Base {...p}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.5 9.5" /></Base>;
export const IcoCandado = (p: P) => <Base {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Base>;
export const IcoMas = (p: P) => <Base {...p}><path d="M12 5v14M5 12h14" /></Base>;
export const IcoFlechaIzq = (p: P) => <Base {...p}><path d="m15 5-7 7 7 7" /></Base>;
export const IcoFlechaDer = (p: P) => <Base {...p}><path d="m9 5 7 7-7 7" /></Base>;
export const IcoCalendario = (p: P) => <Base {...p}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Base>;
export const IcoSede = (p: P) => <Base {...p}><path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6" /></Base>;
export const IcoPersonas = (p: P) => <Base {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></Base>;
export const IcoEquipo = (p: P) => <Base {...p}><circle cx="8" cy="9" r="2.8" /><circle cx="16.5" cy="9" r="2.8" /><path d="M3 19a5 5 0 0 1 10 0M13 19a4.5 4.5 0 0 1 8 0" /></Base>;
export const IcoPuesto = (p: P) => <Base {...p}><path d="M4 8h16v11H4zM9 8V5h6v3" /></Base>;
export const IcoSolicitud = (p: P) => <Base {...p}><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></Base>;
export const IcoInicio = (p: P) => <Base {...p}><path d="m3 11 9-7 9 7M5.5 9.5V20h13V9.5" /></Base>;
export const IcoReloj = (p: P) => <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Base>;
export const IcoUsuario = (p: P) => <Base {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Base>;
export const IcoBorrar = (p: P) => <Base {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Base>;
export const IcoSalir = (p: P) => <Base {...p}><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" /></Base>;
export const IcoNota = (p: P) => <Base {...p} width="12" height="12"><path d="M5 4h14v12l-5 4H5zM14 20v-4h5" /></Base>;
export const IcoSinRed = (p: P) => <Base {...p}><path d="M3 9a14 14 0 0 1 4-2.5M21 9a14 14 0 0 0-9-3M6 12.5a9 9 0 0 1 3-1.7M18 12.5a9 9 0 0 0-4-2.1M9.5 16a4 4 0 0 1 5 0M12 19.5v.1M3 3l18 18" /></Base>;
export const IcoToque = (p: P) => <Base {...p} width="34" height="34"><path d="M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11M12.6 10.5V9a1.8 1.8 0 0 1 3.6 0v2M16.2 11a1.8 1.8 0 0 1 3.6 0v4.5a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.6-2.2L4 14a1.8 1.8 0 0 1 2.8-2.2L9 14" /></Base>;
export const IcoLibro = (p: P) => <Base {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /><path d="M9 8h7M9 12h5" /></Base>;
export const IcoChat = (p: P) => <Base {...p}><path d="M4 5h16v11H10l-5 4v-4H4z" /><path d="M8 9.5h8M8 12.5h5" /></Base>;
export const IcoTarjeta = (p: P) => <Base {...p}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></Base>;
export const IcoCorreo = (p: P) => <Base {...p}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></Base>;
export const IcoNomina = (p: P) => <Base {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6.5 9.5v.1M17.5 14.5v.1" /></Base>;
export const IcoFirma = (p: P) => <Base {...p}><path d="M4 20h16M5 16.5 15.5 6a2.1 2.1 0 0 1 3 3L8 19.5l-4 .5z" /></Base>;
export const IcoDescarga = (p: P) => <Base {...p}><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14" /></Base>;
