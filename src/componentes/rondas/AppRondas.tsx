"use client";

// Agenda de rondas del trabajador: lo que le toca hoy y mañana, con su avance y su plazo. Funciona sin red con la copia del móvil.
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { estilos } from "@/componentes/activos/comun";
import { useSesionLista } from "@/lib/sesion";
import { useAhora } from "@/lib/efectos";
import { fechaHora, hora } from "@/activos/formato";
import { CLASE_ESTADO, ROTULO_ESTADO } from "@/rondas/textos";
import { textoPlazo } from "@/rondas/local";
import type { RondaAgenda, Situacion } from "@/rondas/tipos";
import { useAgenda } from "./useAgenda";

export const situacionDe = (r: RondaAgenda, ahora: number): Situacion => {
  if (r.estado === "programada" && ahora > Date.parse(r.inicio_previsto) + r.tolerancia_inicio_min * 60_000) return "retrasada";
  if (r.estado === "en_curso" && ahora > Date.parse(r.fin_previsto) + r.prorroga_min * 60_000) return "retrasada";
  return r.estado;
};

export default function AppRondas() {
  const { perfil } = useSesionLista();
  const { rondas, copiaDe, error } = useAgenda();
  const ahora = useAhora();
  if (!perfil.modulos.includes("rondas")) return <Aviso tipo="info">Las rondas no están contratadas en tu empresa.</Aviso>;
  const vivas = (rondas ?? []).filter((r) => r.estado === "programada" || r.estado === "en_curso");
  const hechas = (rondas ?? []).filter((r) => r.estado !== "programada" && r.estado !== "en_curso" && r.estado !== "cancelada");
  const Fila = (r: RondaAgenda) => {
    const s = situacionDe(r, ahora);
    const leidos = new Set(r.lecturas.filter((l) => l.valida).map((l) => l.punto)).size;
    return (
      <li key={r.id}>
        <Link href={`/app/rondas/ejecutar?id=${r.id}`} className={`${estilos.item} ${estilos.itemLink}`} data-alerta={s === "retrasada" ? "1" : "0"} data-testid="ronda-fila">
          <div>
            <strong>{r.nombre}</strong>
            <div className="suave">{hora(r.inicio_previsto)} a {hora(r.fin_previsto)}{r.sin_asignar ? " · abierta, sin asignar" : ""}</div>
            <div className="suave" style={{ fontSize: 12 }}>{leidos}/{r.puntos.length} puntos{r.estado === "programada" || r.estado === "en_curso" ? ` · ${textoPlazo(ahora, r.inicio_previsto, r.fin_previsto, r.estado)}` : ""}</div>
          </div>
          <span className={`insignia ${CLASE_ESTADO(s)}`}>{ROTULO_ESTADO[s]}</span>
        </Link>
      </li>
    );
  };
  return (
    <div className="pila" data-testid="app-rondas">
      <div className="cabecera-pagina"><h1 style={{ margin: 0 }}>Mis rondas</h1></div>
      {copiaDe ? <Aviso tipo="aviso">Sin conexión: agenda guardada en el móvil el {fechaHora(new Date(copiaDe).toISOString())}.</Aviso> : null}
      {error ? <Aviso tipo="aviso">{error}</Aviso> : null}
      {rondas === null ? <p role="status" className="suave">Cargando…</p> : vivas.length === 0 && hechas.length === 0 ? <div className="vacio">No tienes rondas en estos días.</div> : (
        <>
          <section className="pila-s"><h2 style={{ margin: 0, fontSize: 17 }}>Pendientes</h2>{vivas.length === 0 ? <p className="suave">Nada pendiente.</p> : <ol className="lista-recibos" style={{ listStyle: "none" }}>{vivas.map(Fila)}</ol>}</section>
          {hechas.length > 0 ? <section className="pila-s"><h2 style={{ margin: 0, fontSize: 17 }}>Hechas</h2><ol className="lista-recibos" style={{ listStyle: "none" }}>{hechas.map(Fila)}</ol></section> : null}
        </>
      )}
    </div>
  );
}
