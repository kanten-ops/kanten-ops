"use client";

import type { ReactNode } from "react";
import MarcoConsola from "@/componentes/consola/MarcoConsola";

export default function ConsolaLayout({ children }: { children: ReactNode }) {
  return <MarcoConsola>{children}</MarcoConsola>;
}
