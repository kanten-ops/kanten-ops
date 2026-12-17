import type { ComponentType, SVGProps } from "react";
import { IcoCalendario, IcoCandado, IcoChat, IcoCorreo, IcoEquipo, IcoFirma, IcoInicio, IcoLibro, IcoMas, IcoNomina, IcoNota, IcoPersonas, IcoPuesto, IcoReloj, IcoSede, IcoSolicitud, IcoTarjeta, IcoUsuario } from "@/componentes/Iconos";
import type { IconoId } from "@/lib/navegacion";

const MAPA: Record<IconoId, ComponentType<SVGProps<SVGSVGElement>>> = {
  calendario: IcoCalendario, solicitud: IcoSolicitud, reloj: IcoReloj, nota: IcoNota, personas: IcoPersonas, candado: IcoCandado, libro: IcoLibro,
  chat: IcoChat, correo: IcoCorreo, puesto: IcoPuesto, nomina: IcoNomina, firma: IcoFirma, sede: IcoSede, equipo: IcoEquipo, mas: IcoMas,
  tarjeta: IcoTarjeta, inicio: IcoInicio, usuario: IcoUsuario,
};

export function Icono({ id, ...p }: { id: IconoId } & SVGProps<SVGSVGElement>) {
  const C = MAPA[id];
  return <C {...p} width={p.width ?? 20} height={p.height ?? 20} />;
}
