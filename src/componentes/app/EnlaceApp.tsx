"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useConRed } from "@/lib/efectos";

/**
 * Enlace interno de la app del trabajador. Con red es el de Next (navegación suave). Sin red es un
 * enlace normal: una navegación completa que el service worker sirve desde las pantallas guardadas al
 * instalarse. La navegación suave sin red falla al pedir los datos de la pantalla y Next cae a una
 * navegación completa que compite con la suya, y a veces gana la equivocada.
 */
export default function EnlaceApp(props: ComponentProps<typeof Link>) {
  const conRed = useConRed();
  if (conRed) return <Link {...props} />;
  const { href, children, className, ...resto } = props;
  const destino = typeof href === "string" ? href : (href.pathname ?? "/");
  return <a href={destino} className={className} aria-current={resto["aria-current"]} data-testid={resto["data-testid" as keyof typeof resto] as string | undefined}>{children}</a>;
}
