"use client";

import type { ReactNode } from "react";

export function Seccion({ id, titulo, ayuda, children }: { id: string; titulo: string; ayuda?: string; children: ReactNode }) {
  return (
    <section id={id} className="tarjeta pila" aria-labelledby={`${id}-t`} style={{ scrollMarginTop: 16 }}>
      <div><h2 id={`${id}-t`} style={{ margin: 0 }}>{titulo}</h2>{ayuda ? <p className="suave" style={{ margin: "4px 0 0" }}>{ayuda}</p> : null}</div>
      {children}
    </section>
  );
}
