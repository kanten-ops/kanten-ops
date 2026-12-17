"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { useSesionLista } from "@/lib/sesion";
import { abrirCheckout, abrirPortal, ErrorCobro, obtenerEstado, type EstadoCobro } from "./api-facturacion";
import {
  calcularPedido, ErrorPedido, formatoEuros, MAX_CENTROS, MODULOS, modulosDelCatalogo,
} from "../../../supabase/functions/_shared/cobro/catalogo.ts";
import { estadoLegible, fechaLegible, nombreLinea, nombreModulo, T } from "./textos";

const VIGENTE = ["active", "trialing", "past_due", "incomplete"];

export default function PaginaFacturacion() {
  return (
    <Suspense fallback={<p role="status" className="suave">{T.cargando}</p>}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const { cliente } = useSesionLista();
  const cancelado = useSearchParams().get("cancelado") === "1";
  const [estado, setEstado] = useState<EstadoCobro | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    obtenerEstado(cliente)
      .then((e) => { if (vivo) { setEstado(e); setError(null); } })
      .catch((x) => { if (vivo) setError(x instanceof ErrorCobro ? x.message : T.errorGenerico); });
    return () => { vivo = false; };
  }, [cliente]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!estado) return <p role="status" className="suave">{T.cargando}</p>;
  return (
    <>
      {cancelado ? <Aviso tipo="info">{T.cancelado}</Aviso> : null}
      {!estado.cobro_configurado ? <Aviso tipo="aviso">{T.sinConfigurar}</Aviso> : null}
      {estado.suscripcion && VIGENTE.includes(estado.suscripcion.estado)
        ? <SuscripcionActual estado={estado} />
        : <Configurador />}
    </>
  );
}

function Configurador() {
  const { cliente } = useSesionLista();
  const [centros, setCentros] = useState(1);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pedido = useMemo(() => {
    try {
      return calcularPedido({ plan: "base", centros, modulos: elegidos });
    } catch (e) {
      if (e instanceof ErrorPedido) return null;
      throw e;
    }
  }, [centros, elegidos]);

  async function contratar() {
    if (!pedido) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await abrirCheckout(cliente, { plan: "base", centros: pedido.centros, modulos: pedido.modulos });
      window.location.assign(r.url);
    } catch (e) {
      setError(e instanceof ErrorCobro ? e.message : T.errorGenerico);
      setEnviando(false);
    }
  }

  const alternar = (m: string) => setElegidos((a) => (a.includes(m) ? a.filter((x) => x !== m) : [...a, m]));

  return (
    <section className="tarjeta pila" aria-labelledby="t-plan">
      <h2 id="t-plan">Elige tu plan</h2>
      <p className="suave">{T.intro}</p>

      <div className="campo" style={{ maxWidth: 220 }}>
        <label htmlFor="centros">{T.centros}</label>
        <input id="centros" type="number" inputMode="numeric" min={1} max={MAX_CENTROS} step={1} value={Number.isNaN(centros) ? "" : centros}
          onChange={(e) => setCentros(e.target.value === "" ? Number.NaN : Number(e.target.value))} aria-describedby="centros-ayuda" />
        <span id="centros-ayuda" className="ayuda pequeno suave">{T.centrosAyuda}</span>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
        <legend className="etiqueta">{T.modulos}</legend>
        {modulosDelCatalogo().map((m) => {
          const l = MODULOS[m]!;
          return (
            <label key={m} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
              <input type="checkbox" checked={elegidos.includes(m)} onChange={() => alternar(m)} style={{ marginTop: 4 }} />
              <span>
                <span className="negrita">{nombreModulo(m)}</span>{" "}
                <span className="suave">+{formatoEuros(l.centimos)} por centro y mes</span>
                {l.fuente !== "sitio" ? <span className="insignia aviso" style={{ marginLeft: 8 }}>{T.provisional}</span> : null}
                <span className="suave pequeno" style={{ display: "block" }}>{l.descripcion}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="tarjeta" style={{ background: "var(--fondo)" }} aria-live="polite">
        {pedido ? (
          <div className="pila-s">
            {pedido.lineas.filter((l) => l.lookup_key !== "kanten_ajuste_minimo_centimo").map((l) => (
              <div key={l.lookup_key} className="fila">
                <span>{nombreLinea(l.concepto)} × {l.cantidad}</span>
                <span className="espacio" />
                <span>{formatoEuros(l.centimos_total)}</span>
              </div>
            ))}
            {pedido.ajuste_minimo_centimos > 0 ? <p className="pequeno suave">{T.ajuste} (+{formatoEuros(pedido.ajuste_minimo_centimos)})</p> : null}
            <div className="fila negrita" style={{ fontSize: 18 }}>
              <span>{T.total} ({T.totalSinIva})</span>
              <span className="espacio" />
              <span data-testid="total">{formatoEuros(pedido.total_centimos)}</span>
            </div>
          </div>
        ) : <p className="suave">Indica un número de centros entre 1 y {MAX_CENTROS}.</p>}
      </div>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="fila-envuelta">
        <button className="btn btn-primario" disabled={!pedido || enviando} onClick={() => void contratar()}>
          {enviando ? T.contratando : T.contratar}
        </button>
        <span className="pequeno suave">{T.pagoEnStripe}</span>
      </div>
    </section>
  );
}

function SuscripcionActual({ estado }: { estado: EstadoCobro }) {
  const { cliente } = useSesionLista();
  const s = estado.suscripcion!;
  const e = estadoLegible(s.estado);
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function portal() {
    setAbriendo(true);
    setError(null);
    try {
      window.location.assign((await abrirPortal(cliente)).url);
    } catch (x) {
      setError(x instanceof ErrorCobro ? x.message : T.errorGenerico);
      setAbriendo(false);
    }
  }

  return (
    <section className="tarjeta pila" aria-labelledby="t-susc">
      <div className="fila-envuelta">
        <h2 id="t-susc">{T.suscripcion}</h2>
        <span className={`insignia ${e.tipo === "ok" ? "info" : e.tipo}`} data-testid="estado">{e.texto}</span>
      </div>
      <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 16px" }}>
        <dt className="suave">{T.centrosContratados}</dt><dd style={{ margin: 0 }} data-testid="centros">{s.centros}</dd>
        <dt className="suave">{T.modulosContratados}</dt>
        <dd style={{ margin: 0 }} data-testid="modulos">{s.modulos.length > 0 ? s.modulos.map(nombreModulo).join(", ") : T.ninguno}</dd>
        <dt className="suave">{T.total}</dt><dd style={{ margin: 0 }}>{formatoEuros(s.total_mensual_centimos)} ({T.totalSinIva})</dd>
        <dt className="suave">{s.cancelar_al_final ? T.finalizaEl : T.renovacion}</dt><dd style={{ margin: 0 }}>{fechaLegible(s.periodo_fin)}</dd>
      </dl>
      {s.cancelar_al_final ? <Aviso tipo="aviso">{T.cancelaAlFinal}</Aviso> : null}
      {s.estado === "past_due" ? <Aviso tipo="aviso">El último cobro falló. Actualiza el método de pago desde el portal para no perder los módulos.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="fila-envuelta">
        <button className="btn btn-primario" disabled={abriendo || !estado.tiene_cliente} onClick={() => void portal()}>
          {abriendo ? T.abriendoPortal : T.portal}
        </button>
        <span className="pequeno suave">{T.portalAyuda}</span>
      </div>
    </section>
  );
}
