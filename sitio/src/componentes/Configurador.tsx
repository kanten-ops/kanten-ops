"use client";

// Configurador de plan: el cliente marca los módulos que usará su equipo y ve qué plan le corresponde y
// cuánto cuesta. No hay precios por módulo: cada módulo pertenece a un plan y el plan resultante es el más
// alto de los módulos marcados. Los precios salen de src/datos/precios.json con la misma función `calcular`
// que usa la página de precios, de modo que no puede haber dos cifras distintas.
import { useId, useMemo, useState } from "react";
import Link from "./Enlace";
import { euros } from "../lib/precios";
import { totalMensual } from "../lib/calculo";

/** Lo mínimo de cada plan que necesita el configurador: así no viaja el JSON de precios entero al navegador. */
export type PlanConfigurador = { id: string; nombre: string; precioTrabajadorMes: number; minimoMes: number; incluye: string[]; trabajadoresMax?: number };
export type ModuloConfigurador = { id: string; titulo: string; plan: string; href?: string };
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
  const gratisMax = planes.find((p) => p.id === "gratis")?.trabajadoresMax ?? 5;
  const esGratis = planId === "esencial" && n <= gratisMax;
  const total = totalMensual(plan, n);
  const ajuste = total - plan.precioTrabajadorMes * n;
  const exigentes = marcados.filter((m) => rango(modulos.find((x) => x.id === m)?.plan ?? "esencial") === ORDEN.indexOf(planId));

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
      <div className="conf-izq">
        <h3 className="conf-h">{t.casoTitulo}</h3>
        <div className="conf-casos" role="group" aria-label={t.casoTitulo}>
          {ajustes.map((a) => (
            <button key={a.id} type="button" className="conf-caso" aria-pressed={caso === a.id} onClick={() => elegirCaso(a)}>
              <b>{a.titulo}</b>
              <span>{a.texto}</span>
            </button>
          ))}
        </div>
        <h3 className="conf-h">{t.modulosTitulo}</h3>
        <ul className="conf-modulos">
          {ORDEN.map((p) => (
            <li key={p} className="conf-nivel" data-plan={p}>
              <span className="conf-nivel-nombre">{planes.find((x) => x.id === p)!.nombre}</span>
              <div className="conf-nivel-lista">
                {modulos
                  .filter((m) => m.plan.toLowerCase() === p)
                  .map((m) => (
                    <span key={m.id} className="conf-fila">
                      <label className="conf-modulo" data-activo={marcados.includes(m.id) ? "1" : "0"}>
                        <input type="checkbox" checked={marcados.includes(m.id)} onChange={() => alternar(m.id)} />
                        <span className="conf-marca" aria-hidden="true" />
                        {m.titulo}
                      </label>
                      {m.href ? (
                        <a className="conf-info" href={m.href} aria-label={`${t.comoFunciona}: ${m.titulo}`} title={`${t.comoFunciona}: ${m.titulo}`}>
                          ?
                        </a>
                      ) : null}
                    </span>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="conf-der" aria-live="polite">
        <div className="conf-escalera" aria-hidden="true">
          {ORDEN.map((p, k) => (
            <i key={p} data-on={k <= ORDEN.indexOf(planId) ? "1" : "0"} />
          ))}
        </div>
        <p className="conf-etiqueta">{t.resultado}</p>
        <p className="conf-plan">{esGratis ? t.gratis : plan.nombre}</p>
        <p className="conf-cifra">
          {esGratis ? "0 €" : euros(plan.precioTrabajadorMes, 2)}
          <small>{t.porTrabajador}</small>
        </p>
        <div className="campo-rango">
          <label htmlFor={`${id}-n`}>
            {t.trabajadores}: <b>{n}</b>
          </label>
          <input id={`${id}-n`} type="range" min={1} max={200} value={n} onChange={(e) => setN(Number(e.target.value))} />
        </div>
        <p className="conf-total">
          {esGratis ? t.gratisTexto : `${t.totalMes}: `}
          {esGratis ? null : <b>{euros(total, 2)}</b>}
        </p>
        {!esGratis && ajuste > 0.001 ? <p className="nota">{t.minimo.replace("{minimo}", euros(plan.minimoMes, 0))}</p> : null}
        {exigentes.length && planId !== "esencial" ? (
          <p className="nota">
            {t.exige} {exigentes.map((m) => modulos.find((x) => x.id === m)?.titulo).join(", ")}.
          </p>
        ) : null}
        {marcados.length === 0 ? <p className="nota">{t.vacio}</p> : null}
        <ul className="conf-incluye">
          {plan.incluye.slice(0, 5).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <div className="hero-ctas">
          <a className="btn btn-primario" href={`${hrefAlta}?plan=${esGratis ? "gratis" : planId}`}>
            {t.probar}
          </a>
          <Link className="btn btn-secundario" href={hrefPrecios}>
            {t.verPrecios}
          </Link>
        </div>
        <p className="nota">{t.nota}</p>
      </div>
    </div>
  );
}
