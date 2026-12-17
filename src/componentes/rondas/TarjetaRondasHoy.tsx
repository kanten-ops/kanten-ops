"use client";

// Resumen en el Inicio de la app: las rondas que quedan por hacer. Solo si la empresa tiene el módulo.
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { useSesionLista } from "@/lib/sesion";
import { hora } from "@/activos/formato";
import { useAgenda } from "./useAgenda";

export default function TarjetaRondasHoy() {
  const { perfil } = useSesionLista();
  if (!perfil.modulos.includes("rondas")) return null;
  return <Contenido />;
}
function Contenido() {
  const { rondas } = useAgenda();
  const vivas = (rondas ?? []).filter((r) => r.estado === "programada" || r.estado === "en_curso").slice(0, 3);
  if (rondas === null || vivas.length === 0) return null;
  return (
    <section className="tarjeta pila-s" aria-labelledby="h-rondas" data-testid="tarjeta-rondas-hoy">
      <h2 id="h-rondas">Rondas pendientes</h2>
      {vivas.map((r) => <div key={r.id} className="fila" style={{ justifyContent: "space-between" }}><span><strong>{r.nombre}</strong><br /><span className="suave pequeno">{hora(r.inicio_previsto)} a {hora(r.fin_previsto)}</span></span><span className={`insignia ${r.estado === "en_curso" ? "info" : "neutra"}`}>{r.estado === "en_curso" ? "En curso" : "Programada"}</span></div>)}
      <EnlaceApp href="/app/rondas" className="btn">Abrir mis rondas</EnlaceApp>
    </section>
  );
}
