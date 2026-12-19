"use client";

// Configurador de plan: una sola columna. Arriba, los casos de partida como pestañas; en medio, una tarjeta por
// módulo (toda la tarjeta se pulsa); justo debajo, la barra de resumen con los trabajadores, el plan, el total y
// los dos botones. No hay precios por módulo: cada módulo pertenece a un plan y el plan resultante es el más alto
// de los módulos marcados. Los precios salen de src/datos/precios.json con la misma función `totalMensual` que usa
// la página de precios, de modo que no puede haber dos cifras distintas.
import { useId, useMemo, useState } from "react";
import Link from "./Enlace";
import { euros } from "../lib/precios";
import { totalMensual } from "../lib/calculo";

/** Lo mínimo de cada plan que necesita el configurador: así no viaja el JSON de precios entero al navegador. */
export type PlanConfigurador = { id: string; nombre: string; precioTrabajadorMes: number; minimoMes: number; incluye: string[]; trabajadoresMax?: number };
export type ModuloConfigurador = { id: string; titulo: string; plan: string; frase: string; href?: string };
export type AjusteConfigurador = { id: string; titulo: string; texto: string; modulos: string[] };
export type TextosConfigurador = {
  casoTitulo: string;
  modulosTitulo: string;
  trabajadores: string;
  resultado: string;
  gratis: string;
  gratisTexto: string;
  porTrabajador: string;
  totalMes: string;
  minimo: string;
  incluye: string;
  exige: string;
  nota: string;
  verPrecios: string;
  probar: string;
  vacio: string;
  comoFunciona: string;
  casosAria: string;
  modulosAria: string;
  base: string;
  activo: string;
  activar: string;
  incluido: string;
  desdePlan: string;
  baseTexto: string;
  resumenAria: string;
};

const ORDEN = ["esencial", "profesional", "completo"] as const;
const rango = (planEtiqueta: string) => ORDEN.indexOf(planEtiqueta.toLowerCase() as (typeof ORDEN)[number]);

export default function Configurador({
  planes,
  modulos,
  ajustes,
  t,
  hrefPrecios,
  hrefAlta,
}: {
  planes: PlanConfigurador[];
  modulos: ModuloConfigurador[];
  ajustes: AjusteConfigurador[];
  t: TextosConfigurador;
  hrefPrecios: string;
  hrefAlta: string;
}) {
  const id = useId();
  const [caso, setCaso] = useState(ajustes[0]!.id);
  const [marcados, setMarcados] = useState<string[]>(ajustes[0]!.modulos);
  const [n, setN] = useState(20);

  const planId = useMemo(() => {
    if (!marcados.length) return "esencial";
    const r = Math.max(...marcados.map((m) => rango(modulos.find((x) => x.id === m)?.plan ?? "esencial")));
    return ORDEN[Math.max(0, r)]!;
  }, [marcados, modulos]);

  const plan = planes.find((p) => p.id === planId)!;
  const nivel = ORDEN.indexOf(planId);
  const gratisMax = planes.find((p) => p.id === "gratis")?.trabajadoresMax ?? 5;
  const esGratis = planId === "esencial" && n <= gratisMax;
  const total = totalMensual(plan, n);
  const ajuste = total - plan.precioTrabajadorMes * n;
  const exigentes = marcados.filter((m) => rango(modulos.find((x) => x.id === m)?.plan ?? "esencial") === nivel);

  const elegirCaso = (a: AjusteConfigurador) => {
    setCaso(a.id);
    setMarcados(a.modulos);
  };
  const alternar = (m: string) => {
    setCaso("");
    setMarcados((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]));
  };

  return (
    <div className="conf">
      <div className="conf-casos" role="group" aria-label={t.casosAria}>
        {ajustes.map((a) => (
          <button key={a.id} type="button" className="conf-caso" aria-pressed={caso === a.id} onClick={() => elegirCaso(a)} title={a.texto}>
            {a.titulo}
          </button>
        ))}
      </div>
      <p className="conf-caso-texto" aria-live="polite">
        {ajustes.find((a) => a.id === caso)?.texto ?? t.nota}
      </p>

      <ul className="conf-rejilla" aria-label={t.modulosAria}>
        {modulos.map((m) => {
          const fija = rango(m.plan) === 0;
          const marcado = marcados.includes(m.id);
          const cubierto = !fija && !marcado && rango(m.plan) <= nivel;
          const estado = fija ? "base" : marcado ? "activo" : cubierto ? "incluido" : "libre";
          const etiqueta = { base: t.base, activo: t.activo, incluido: t.incluido, libre: t.activar }[estado];
          return (
            <li key={m.id} className="conf-card" data-estado={estado} data-plan={m.plan.toLowerCase()}>
              {fija ? null : (
                <input
                  type="checkbox"
                  className="conf-card-input"
                  checked={marcado}
                  onChange={() => alternar(m.id)}
                  aria-labelledby={`${id}-${m.id}-t`}
                  aria-describedby={`${id}-${m.id}-f`}
                />
              )}
              <div className="conf-card-cabeza">
                <h3 id={`${id}-${m.id}-t`}>{m.titulo}</h3>
                <span className="conf-insignia" aria-hidden={fija ? undefined : "true"}>
                  {etiqueta}
                </span>
              </div>
              <p id={`${id}-${m.id}-f`} className="conf-card-frase">
                {m.frase}
              </p>
              <div className="conf-card-pie">
                <span>{fija ? t.baseTexto : t.desdePlan.replace("{plan}", m.plan)}</span>
                {m.href ? (
                  <a className="conf-info" href={m.href}>
                    {t.comoFunciona}
                    <span className="sr-only">: {m.titulo}</span>
                  </a>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="conf-barra banda" role="group" aria-label={t.resumenAria}>
        <div className="conf-barra-n campo-rango">
          <label htmlFor={`${id}-n`}>
            {t.trabajadores}: <output htmlFor={`${id}-n`}>{n}</output>
          </label>
          <input id={`${id}-n`} type="range" min={1} max={200} value={n} onChange={(e) => setN(Number(e.target.value))} />
        </div>
        <div className="conf-barra-plan" aria-live="polite">
          <span className="conf-escalera" aria-hidden="true">
            {ORDEN.map((p, k) => (
              <i key={p} data-on={k <= nivel ? "1" : "0"} />
            ))}
          </span>
          <span className="conf-etiqueta">{t.resultado}</span>
          <b className="conf-plan">{esGratis ? t.gratis : plan.nombre}</b>
          <small>{esGratis ? t.gratisTexto : `${euros(plan.precioTrabajadorMes, 2)} ${t.porTrabajador}`}</small>
        </div>
        <div className="conf-barra-total" aria-live="polite">
          <span className="conf-etiqueta">{t.totalMes}</span>
          <b className="conf-cifra">{esGratis ? "0 €" : euros(total, 2)}</b>
        </div>
        <div className="conf-barra-acciones">
          <a className="btn btn-primario" href={`${hrefAlta}?plan=${esGratis ? "gratis" : planId}`}>
            {t.probar}
          </a>
          <Link className="btn btn-secundario" href={hrefPrecios}>
            {t.verPrecios}
          </Link>
        </div>
      </div>

      <div className="conf-pie">
        {!esGratis && ajuste > 0.001 ? <p className="nota">{t.minimo.replace("{minimo}", euros(plan.minimoMes, 0))}</p> : null}
        {exigentes.length && planId !== "esencial" ? (
          <p className="nota">
            {t.exige} {exigentes.map((m) => modulos.find((x) => x.id === m)?.titulo).join(", ")}.
          </p>
        ) : null}
        {marcados.length === 0 ? <p className="nota">{t.vacio}</p> : null}
        <p className="nota">{t.nota}</p>
      </div>
    </div>
  );
}
