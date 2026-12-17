"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useApp } from "@/lib/app-trabajador";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { formatearDuracion, rangoSemana } from "@/lib/tiempo";
import type { Contadores, SaldoCubo } from "@/planificacion/tipos";

const h = (min: number | null | undefined) => (min === null || min === undefined ? "—" : formatearDuracion(Math.abs(min)));
const signo = (min: number | null | undefined) => (min === null || min === undefined ? "—" : `${min > 0 ? "+" : min < 0 ? "−" : ""}${formatearDuracion(Math.abs(min))}`);
const dias = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export default function MisHoras() {
  const { cliente } = useSesionLista();
  const { ficha } = useApp();
  const [c, setC] = useState<Contadores | null>(null);
  const [saldos, setSaldos] = useState<SaldoCubo[] | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    if (!ficha) return;
    try {
      const [a, b] = await Promise.all([
        llamar<Contadores>(cliente, "contadores", { p_worker_ref: ficha.worker_ref }),
        llamar<SaldoCubo[]>(cliente, "saldos", { p_worker_ref: ficha.worker_ref }),
      ]);
      setC(a); setSaldos(b); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente, ficha]);
  useCargaDiferida(cargar);

  const pct = (x: number, de: number | null) => (de && de > 0 ? Math.min(100, Math.round((x / de) * 100)) : 0);
  return (
    <>
      <p><Link href="/app/planificacion">‹ Mi planificación</Link></p>
      <h1>Mis horas y saldos</h1>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!c ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <section className="tarjeta pila-s" style={{ padding: 14 }} aria-label="Esta semana" data-testid="contador-semana">
            <h2 style={{ margin: 0 }}>Esta semana</h2>
            <p className="suave">{rangoSemana(c.semana.lunes)}{c.contrato ? ` · contrato de ${c.contrato.horas_semana} h` : " · sin contrato de horas"}</p>
            <div role="img" aria-label={`Planificado ${h(c.semana.planificado_min)} de ${h(c.semana.objetivo_min)}`} style={{ height: 12, borderRadius: 6, background: "var(--linea)", overflow: "hidden" }}>
              <div style={{ width: `${pct(c.semana.planificado_min, c.semana.objetivo_min)}%`, height: "100%", background: "var(--acento)" }} />
            </div>
            <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 4, margin: 0 }}>
              <dt>Planificado</dt><dd style={{ margin: 0, textAlign: "right" }}><strong>{h(c.semana.planificado_min)}</strong></dd>
              <dt>Fichado</dt><dd style={{ margin: 0, textAlign: "right" }}><strong>{h(c.semana.fichado_min)}</strong></dd>
              {c.semana.ausencia_min > 0 ? <><dt>Ausencias</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.semana.ausencia_min)}</dd></> : null}
              <dt>Objetivo</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.semana.objetivo_min)}</dd>
            </dl>
          </section>
          <section className="tarjeta pila-s" style={{ padding: 14 }} aria-label="Este año" data-testid="contador-anual">
            <h2 style={{ margin: 0 }}>Año {c.anual.anio}</h2>
            {c.anual.objetivo_min === null ? <p className="suave">Tu contrato no fija horas anuales.</p> : (
              <>
                <p className="suave">{c.anual.anualizado ? "Jornada anualizada: las horas se reparten por el año." : "Horas anuales según tu contrato."}</p>
                <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 4, margin: 0 }}>
                  <dt>Te tocaba hasta hoy</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.anual.objetivo_a_fecha_min)}</dd>
                  <dt>Trabajadas hasta hoy</dt><dd style={{ margin: 0, textAlign: "right" }}><strong>{h(c.anual.trabajado_min)}</strong></dd>
                  {(c.anual.ausencia_hasta_hoy_min ?? 0) > 0 ? <><dt>Ausencias hasta hoy</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.anual.ausencia_hasta_hoy_min)}</dd></> : null}
                  <dt>Desfase hasta hoy</dt><dd style={{ margin: 0, textAlign: "right" }} data-testid="desfase-hoy"><strong>{signo(c.anual.desfase_min)}</strong></dd>
                  <dt>Previstas hasta fin de año</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.anual.planificado_resto_min)}</dd>
                  <dt>Todavía sin planificar</dt><dd style={{ margin: 0, textAlign: "right" }} data-testid="por-planificar">{h(c.anual.por_planificar_min)}</dd>
                  <dt>Objetivo del año</dt><dd style={{ margin: 0, textAlign: "right" }}>{h(c.anual.objetivo_min)}</dd>
                </dl>
                {c.anual.semanas_sin_planificar ? (
                  <p className="suave pequeno">Quedan {c.anual.semanas_sin_planificar} semanas sin planificar{c.anual.por_planificar_semana_min ? `: para llegar al objetivo serían unas ${h(c.anual.por_planificar_semana_min)} por semana` : ""}.</p>
                ) : null}
              </>
            )}
          </section>
          <section className="tarjeta pila-s" style={{ padding: 14 }} aria-label="Bolsa de horas" data-testid="contador-bolsa">
            <h2 style={{ margin: 0 }}>Bolsa de horas</h2>
            <p style={{ fontSize: 22, margin: 0 }}><strong>{signo(c.bolsa_min)}</strong></p>
            <p className="suave pequeno">Positivo: la empresa te debe tiempo. Negativo: debes horas.</p>
          </section>
          <h2>Mis días libres y permisos</h2>
          {saldos === null || saldos.length === 0 ? <div className="vacio">Tu empresa todavía no ha definido saldos.</div> : (
            <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="lista-saldos">
              {saldos.map((s) => (
                <li key={s.bucket} className="tarjeta" style={{ padding: 12 }}>
                  <div className="fila"><strong>{s.nombre}</strong><div className="espacio" /><strong style={{ fontSize: 20 }}>{dias(s.saldo)} días</strong></div>
                  <p className="suave pequeno">Acreditados {dias(s.acreditado + s.ajustes_negativos)} · tomados {dias(s.tomado)} · planificados {dias(s.planificado)}{s.pendiente ? ` · pendientes de aprobar ${dias(s.pendiente)}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
          <Link className="btn btn-primario" style={{ minHeight: 52 }} href="/app/turno/ausencias">Solicitar una ausencia</Link>
        </>
      )}
    </>
  );
}
