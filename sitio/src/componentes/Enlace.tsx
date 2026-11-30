import NextLink from "next/link";
import type { ComponentProps } from "react";

// Enlace interno sin precarga: el sitio es pequeño y estático, y precargar cada página enlazada
// multiplicaba el peso transferido por visita sin beneficio apreciable.
export default function Enlace(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
