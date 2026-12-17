"use client";

// Superficie pública de solo lectura: el informe de rondas de un cliente (?t=). No pide sesión: el enlace no adivinable es la credencial.
import InformePublicoRondas from "@/componentes/rondas/InformePublicoRondas";

export default function Informe() {
  return <InformePublicoRondas />;
}
