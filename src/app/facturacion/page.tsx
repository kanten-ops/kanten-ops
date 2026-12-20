"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { useSesionLista } from "@/lib/sesion";
import {
  abrirCheckout, abrirPortal, cambiarPlan, cancelarSuscripcion, ErrorCobro, obtenerEstado, sincronizarAsientosSuave,
  type EstadoCobro, type SuscripcionEstado,
} from "./api-facturacion";
import {
  calcularPedido, DATOS, ErrorPedido, formatoDinero, listaVigente, mercado as mercadoDe, modalidad as modalidadDe, plan as planDe,
  PLAN_GRATIS, type Pedido,
} from "../../../supabase/functions/_shared/cobro/catalogo.ts";
import { guardarIntencion, leerIntencion, leerIntencionGuardada, type IntencionCompra } from "@/altas/alta-publica";
import { estadoLegible, fechaLegible, nombreComplemento, nombreLinea, nombreModalidad, nombreModulo, nombrePlan, T } from "./textos";

const planInstalacion = (id: string) => (DATOS.instalacion.find((i) => i.id === id)?.nombre ?? id).toLowerCase();
const VIGENTE = ["active", "trialing", "past_due", "incomplete"];
const ACTIVA = ["active", "trialing", "past_due"];

export default function PaginaFacturacion() {
  return (
    <Suspense fallback={<p role="status" className="suave">{T.cargando}</p>}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const { cliente } = useSesionLista();
  const params = useSearchParams();
  const cancelado = params.get("cancelado") === "1";
  // Lo que la persona eligió en el configurador del sitio o en el alta: llega por la dirección o, si se perdió en el camino, del
  // navegador. Solo precarga el selector; el cálculo y el cobro siguen siendo los de siempre.
  const consulta = params.toString();
  const intencion = useMemo(() => leerIntencion(consulta) ?? leerIntencionGuardada(), [consulta]);
  const [estado, setEstado] = useState<EstadoCobro | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      let e = await obtenerEstado(cliente);
      // Al abrir la pantalla se deja la suscripción al día con las altas y bajas de trabajadores. Falla suavemente.
      if (e.asientos_pendientes && e.suscripcion) {
        await sincronizarAsientosSuave(cliente);
        e = await obtenerEstado(cliente);
      }
      setEstado(e);
      setError(null);
    } catch (x) {
      setError(x instanceof ErrorCobro ? x.message : T.errorGenerico);
    }
  }, [cliente]);

  useEffect(() => {
    // La carga inicial es una consulta al servidor; el estado se escribe al volver.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!estado) return <p role="status" className="suave">{T.cargando}</p>;
  const vigente = estado.suscripcion && VIGENTE.includes(estado.suscripcion.estado) ? estado.suscripcion : null;
  return (
    <>
      {cancelado ? <Aviso tipo="info">{T.cancelado}</Aviso> : null}
      {!estado.cobro_configurado ? <Aviso tipo="aviso">{T.sinConfigurar}</Aviso> : null}
      <PlanActual estado={estado} suscripcion={vigente} alCambiar={cargar} />
      <Selector estado={estado} suscripcion={vigente} alCambiar={cargar} intencion={intencion} />
    </>
  );
}

function Medidor({ etiqueta, valor, tope, ayuda, id }: { etiqueta: string; valor: number; tope: number | null; ayuda?: string; id: string }) {
  const lleno = tope !== null && valor >= tope;
  const pct = tope ? Math.min(100, Math.round((valor / tope) * 100)) : 0;
  return (
    <div className="pila-s" data-testid={id}>
      <div className="fila">
        <span className="etiqueta">{etiqueta}</span>
        <span className="espacio" />
        <span className="negrita">{valor}{tope !== null ? ` ${T.de} ${tope}` : ""}</span>
      </div>
      {tope !== null ? (
        <div role="progressbar" aria-label={etiqueta} aria-valuenow={Math.min(valor, tope)} aria-valuemin={0} aria-valuemax={tope}
          style={{ height: 8, borderRadius: 4, background: "var(--linea)", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: lleno ? "var(--aviso)" : "var(--acento)" }} />
        </div>
      ) : null}
      {ayuda ? <span className="ayuda">{ayuda}</span> : null}
    </div>
  );
}

function PlanActual({ estado, suscripcion, alCambiar }: { estado: EstadoCobro; suscripcion: SuscripcionEstado | null; alCambiar: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [abriendo, setAbriendo] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const plan = suscripcion ? suscripcion.plan : estado.plan;
  const p = planDe(plan);
  const e = estadoLegible(suscripcion?.estado);
  const listaOk = Boolean(listaVigente(estado.mercado));
  const moneda = mercadoDe(estado.mercado)?.moneda ?? "eur";

  // Próxima factura estimada con los trabajadores de hoy (la suscripción periódica lo va ajustando).
  const siguiente: Pedido | null = useMemo(() => {
    if (!suscripcion || suscripcion.origen === "prepago" || !listaOk) return null;
    try {
      return calcularPedido({ mercado: estado.mercado, plan: suscripcion.plan, modalidad: suscripcion.modalidad, trabajadores: Math.max(1, estado.trabajadores_activos), complementos: suscripcion.complementos });
    } catch (x) {
      if (x instanceof ErrorPedido) return null;
      throw x;
    }
  }, [suscripcion, estado, listaOk]);

  const [ahora] = useState(() => Date.now());
  const enLimite = estado.tope_trabajadores !== null && estado.trabajadores_activos >= estado.tope_trabajadores;
  const enLimiteCentros = estado.max_centros !== null && estado.centros >= estado.max_centros;
  const excede = (estado.tope_trabajadores !== null && estado.trabajadores_activos > estado.tope_trabajadores) || (estado.max_centros !== null && estado.centros > estado.max_centros);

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
  async function cancelar(reanudar: boolean) {
    if (!reanudar && !window.confirm(T.confirmaCancelar)) return;
    setCancelando(true);
    setError(null);
    setAviso(null);
    try {
      const r = await cancelarSuscripcion(cliente, reanudar);
      setAviso(r.aviso ?? null);
      await alCambiar();
    } catch (x) {
      setError(x instanceof ErrorCobro ? x.message : T.errorGenerico);
    }
    setCancelando(false);
  }

  return (
    <section className="tarjeta pila" aria-labelledby="t-plan">
      <div className="fila-envuelta">
        <h2 id="t-plan">{T.tuPlan}: <span data-testid="plan-actual">{nombrePlan(plan)}</span></h2>
        {suscripcion ? <span className={`insignia ${e.tipo === "ok" ? "info" : e.tipo}`} data-testid="estado">{e.texto}</span> : <span className="insignia neutra">Sin suscripción</span>}
      </div>
      {p ? <p className="suave">{p.resumen}</p> : null}
      {estado.plan === "gratis" && estado.estado_gratis === "durmiente" ? <Aviso tipo="info"><span data-testid="gratis-durmiente">{T.gratisDurmiente}</span></Aviso> : null}
      {estado.plan === "gratis" && estado.estado_gratis === "lista_espera" ? <Aviso tipo="aviso"><span data-testid="gratis-lista-espera">{T.gratisListaEspera}</span></Aviso> : null}
      {estado.plan === "gratis" && estado.estado_gratis === "prueba" && estado.prueba_hasta ? <Aviso tipo="info"><span data-testid="gratis-prueba">{T.gratisPrueba} {fechaLegible(estado.prueba_hasta)}.</span></Aviso> : null}
      {estado.plan === "gratis" && estado.estado_gratis === "activa" && estado.dias_inactividad && (estado.dias_sin_actividad ?? 0) >= Math.floor(estado.dias_inactividad / 2) ? (
        <p className="pequeno suave" data-testid="gratis-inactividad">{T.gratisInactividad.replace("{dias}", String(estado.dias_inactividad)).replace("{sin}", `${estado.dias_sin_actividad} días`)}</p>
      ) : null}
      {estado.cupo_asistente?.aplica && estado.cupo_asistente.limite ? (
        <Medidor etiqueta={T.cupoAsistente} valor={estado.cupo_asistente.usadas ?? 0} tope={estado.cupo_asistente.limite} id="m-asistente"
          ayuda={estado.cupo_asistente.ok ? undefined : T.cupoAgotado} />
      ) : null}

      <div className="rejilla-formulario">
        <Medidor id="m-trabajadores" etiqueta={T.trabajadoresActivos} valor={estado.trabajadores_activos} tope={estado.tope_trabajadores} ayuda={T.trabajadoresAyuda} />
        <Medidor id="m-centros" etiqueta={T.centros} valor={estado.centros} tope={estado.max_centros} />
      </div>
      {enLimite || enLimiteCentros ? <Aviso tipo="aviso">{excede ? T.excesoGratis : T.limiteGratis}</Aviso> : null}

      {suscripcion ? (
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 16px" }}>
          <dt className="suave">{T.modalidad}</dt><dd style={{ margin: 0 }} data-testid="modalidad">{nombreModalidad(suscripcion.modalidad)}</dd>
          {suscripcion.complementos.length > 0 ? (<><dt className="suave">{T.complementos}</dt><dd style={{ margin: 0 }}>{suscripcion.complementos.map(nombreComplemento).join(", ")}</dd></>) : null}
          {suscripcion.origen === "prepago" ? (
            <><dt className="suave">{T.pagadoHasta}</dt><dd style={{ margin: 0 }} data-testid="pagado-hasta">{fechaLegible(suscripcion.periodo_fin)}</dd></>
          ) : (
            <>
              <dt className="suave">{T.proximaFactura}</dt>
              <dd style={{ margin: 0 }}>
                <span className="negrita" data-testid="proxima-factura">{siguiente ? formatoDinero(siguiente.total_recurrente_centimos, moneda) : formatoDinero(suscripcion.total_mensual_centimos, suscripcion.moneda)}</span>{" "}
                <span className="suave">({T.totalSinIva}) · {suscripcion.cancelar_al_final ? T.finalizaEl : T.renovacion} {fechaLegible(suscripcion.cancelar_al_final && suscripcion.cancela_en ? suscripcion.cancela_en : suscripcion.periodo_fin)}</span>
                <span className="ayuda" style={{ display: "block" }}>{T.proximaFacturaAyuda}</span>
              </dd>
            </>
          )}
          {suscripcion.permanencia_hasta && Date.parse(suscripcion.permanencia_hasta) > ahora ? (
            <><dt className="suave">{T.permanencia}</dt><dd style={{ margin: 0 }}>{fechaLegible(suscripcion.permanencia_hasta)}</dd></>
          ) : null}
          <dt className="suave">{T.modulosContratados}</dt>
          <dd style={{ margin: 0 }} data-testid="modulos">{estado.modulos_activos.length > 0 ? estado.modulos_activos.map(nombreModulo).join(", ") : T.ninguno}</dd>
        </dl>
      ) : null}
      {suscripcion?.origen === "prepago" ? <Aviso tipo="info">{T.prepagoAviso}</Aviso> : null}
      {suscripcion?.cancelar_al_final ? <Aviso tipo="aviso"><span data-testid="cancelacion-programada">{suscripcion.cancela_en ? T.cancelaProgramada.replace("{fecha}", fechaLegible(suscripcion.cancela_en)) : T.cancelaAlFinal}</span></Aviso> : null}
      {suscripcion?.estado === "past_due" ? <Aviso tipo="aviso">El último cobro falló. Actualiza el método de pago desde el portal para no perder los módulos.</Aviso> : null}
      {aviso ? <Aviso tipo="info">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {suscripcion || estado.tiene_cliente ? (
        <div className="fila-envuelta">
          <button className="btn btn-primario" disabled={abriendo || !estado.tiene_cliente} onClick={() => void portal()}>{abriendo ? T.abriendoPortal : T.portal}</button>
          {suscripcion && suscripcion.origen === "suscripcion" && ACTIVA.includes(suscripcion.estado) ? (
            suscripcion.cancelar_al_final
              ? <button className="btn" disabled={cancelando} onClick={() => void cancelar(true)}>{T.reanudar}</button>
              : <button className="btn btn-peligro" disabled={cancelando} onClick={() => void cancelar(false)}>{cancelando ? T.cancelando : T.cancelarSusc}</button>
          ) : null}
          <span className="pequeno suave">{T.portalAyuda}</span>
        </div>
      ) : null}
      {suscripcion && suscripcion.origen === "suscripcion" && ACTIVA.includes(suscripcion.estado) && !(suscripcion.permanencia_hasta && Date.parse(suscripcion.permanencia_hasta) > ahora) ? (
        <p className="pequeno suave" data-testid="sin-permanencia">{T.sinPermanencia}</p>
      ) : null}
    </section>
  );
}

function pedidoSeguro(p: Parameters<typeof calcularPedido>[0] | null): Pedido | null {
  if (!p) return null;
  try {
    return calcularPedido(p);
  } catch (e) {
    if (e instanceof ErrorPedido) return null;
    throw e;
  }
}

/** Una intención solo precarga lo que existe en el catálogo: un plan, una modalidad o un complemento inventados se ignoran. */
function inicialDeIntencion(i: IntencionCompra | null) {
  const planOk = i && DATOS.planes.some((x) => x.de_pago && x.id === i.plan) ? i.plan : null;
  const modOk = planOk && DATOS.modalidades.some((x) => x.id === i!.modalidad && x.planes.includes(planOk)) ? i!.modalidad : null;
  const compl = planOk ? i!.complementos.filter((c) => DATOS.complementos.some((x) => x.id === c)) : [];
  return { plan: planOk, modalidad: modOk, complementos: compl };
}

function Selector({ estado, suscripcion, alCambiar, intencion }: { estado: EstadoCobro; suscripcion: SuscripcionEstado | null; alCambiar: () => Promise<void>; intencion: IntencionCompra | null }) {
  const { cliente } = useSesionLista();
  const lista = listaVigente(estado.mercado);
  const m = mercadoDe(estado.mercado);
  const moneda = m?.moneda ?? "eur";
  const prepago = suscripcion?.origen === "prepago";
  const previa = suscripcion ? { plan: null, modalidad: null, complementos: [] as string[] } : inicialDeIntencion(intencion);
  const [plan, setPlan] = useState<string>(suscripcion?.plan ?? previa.plan ?? "profesional");
  const [mod, setMod] = useState<string>(suscripcion?.modalidad ?? previa.modalidad ?? "anual");
  const [instalacion, setInstalacion] = useState<string>("autoservicio");
  const [compl, setCompl] = useState<string[]>(suscripcion?.complementos ?? previa.complementos);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const permitidas = DATOS.modalidades.filter((x) => x.planes.includes(plan));
  const modEf = permitidas.some((x) => x.id === mod) ? mod : (permitidas[0]?.id ?? "anual");
  const mo = modalidadDe(modEf)!;
  const instEf = mo.instalacion && !suscripcion ? instalacion : "autoservicio";

  const pedido = pedidoSeguro(lista ? { mercado: estado.mercado, plan, modalidad: modEf, trabajadores: Math.max(1, estado.trabajadores_activos), complementos: compl, instalacion: instEf } : null);

  if (prepago) return null;
  if (!lista || m?.estado !== "activo") return <Aviso tipo="info">{T.sinTarifas}</Aviso>;

  async function enviar() {
    if (!pedido) return;
    setEnviando(true);
    setError(null);
    setAviso(null);
    try {
      if (suscripcion) {
        const r = await cambiarPlan(cliente, { plan: pedido.plan, modalidad: pedido.modalidad, complementos: pedido.complementos });
        setAviso(r.aviso ?? T.cambioEnStripe);
        await alCambiar();
        setEnviando(false);
      } else {
        const r = await abrirCheckout(cliente, { plan: pedido.plan, modalidad: pedido.modalidad, complementos: pedido.complementos, instalacion: pedido.instalacion ?? undefined });
        // La intención ya se convirtió en un pedido: no vuelve a precargarse.
        guardarIntencion(null);
        window.location.assign(r.url);
      }
    } catch (e) {
      setError(e instanceof ErrorCobro ? e.message : T.errorGenerico);
      setEnviando(false);
    }
  }

  const alternar = (id: string) => setCompl((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const gratis = planDe(PLAN_GRATIS)!;
  const mismo = suscripcion && pedido && suscripcion.plan === pedido.plan && suscripcion.modalidad === pedido.modalidad
    && JSON.stringify([...suscripcion.complementos].sort()) === JSON.stringify(pedido.complementos);

  return (
    <section className="tarjeta pila" aria-labelledby="t-elegir">
      <h2 id="t-elegir">{suscripcion ? T.cambiarPlan : T.elegirPlan}</h2>
      <p className="suave">{T.intro}</p>

      <div role="radiogroup" aria-label={T.elegirPlan} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
        {DATOS.planes.filter((x) => x.de_pago).map((x) => {
          const precio = lista.trabajador_mes[x.id] ?? 0;
          const actual = estado.plan === x.id;
          return (
            <label key={x.id} className="tarjeta pila-s" style={{ cursor: "pointer", display: "flex", borderColor: plan === x.id ? "var(--acento)" : undefined, boxShadow: plan === x.id ? "0 0 0 2px var(--acento)" : undefined }}>
              <span className="fila">
                <input type="radio" name="plan" value={x.id} checked={plan === x.id} onChange={() => setPlan(x.id)} />
                <span className="negrita">{x.nombre}</span>
                {actual ? <span className="insignia info">{T.planActual}</span> : null}
              </span>
              <span className="negrita" style={{ fontSize: 22, display: "block" }}>{formatoDinero(precio, moneda)} <span className="suave pequeno" style={{ fontWeight: 400 }}>{T.porTrabajador}</span></span>
              <span className="pequeno suave" style={{ display: "block" }}>{x.resumen}</span>
              <ul className="pequeno" style={{ margin: 0, paddingLeft: 18 }}>
                {x.incluye.map((i) => <li key={i}>{i}</li>)}
              </ul>
              <span className="ayuda">{T.minimo}: {formatoDinero(lista.minimo_mes[x.id] ?? 0, moneda)}/mes</span>
            </label>
          );
        })}
      </div>
      <p className="pequeno suave">{gratis.nombre}: {gratis.incluye.slice(0, 2).join(". ")}. {suscripcion ? "Para volver a Gratis, cancela la suscripción al final del periodo." : ""}</p>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
        <legend className="etiqueta">{T.modalidades}</legend>
        {permitidas.map((x) => (
          <label key={x.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
            <input type="radio" name="modalidad" value={x.id} checked={modEf === x.id} onChange={() => setMod(x.id)} style={{ marginTop: 4 }} />
            <span><span className="negrita">{x.nombre}</span> <span className="suave pequeno">{x.descripcion}</span></span>
          </label>
        ))}
      </fieldset>

      {!suscripcion ? (
        <div className="campo" style={{ maxWidth: 420 }}>
          <label htmlFor="instalacion">{T.instalacion}</label>
          <select id="instalacion" value={instEf} disabled={!mo.instalacion} onChange={(e) => setInstalacion(e.target.value)}>
            {DATOS.instalacion.map((i) => (
              <option key={i.id} value={i.id} disabled={i.a_presupuesto}>
                {i.nombre}{i.a_presupuesto ? ` (${T.presupuesto})` : mo.instalacion_incluida.includes(i.id) ? ` (${T.incluidaCon} ${mo.id === "anual" ? "anual" : "trienal"})` : lista.instalacion[i.id] ? ` (${formatoDinero(lista.instalacion[i.id]!.base, moneda)}${i.trabajadores_incluidos ? `, hasta ${i.trabajadores_incluidos} trabajadores` : ""})` : " (gratis)"}
              </option>
            ))}
          </select>
          {!mo.instalacion ? <span className="ayuda">{T.instalacionSoloPrepago}</span> : <span className="ayuda">{DATOS.instalacion.find((i) => i.id === instEf)?.descripcion}</span>}
        </div>
      ) : null}

      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
        <legend className="etiqueta">{T.complementos}</legend>
        {DATOS.complementos.map((c) => (
          <label key={c.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
            <input type="checkbox" checked={compl.includes(c.id)} onChange={() => alternar(c.id)} style={{ marginTop: 4 }} />
            <span>
              <span className="negrita">{c.nombre}</span>{" "}
              <span className="suave">+{formatoDinero(lista.complemento_mes[c.id]?.centimos ?? 0, moneda)} por empresa y mes</span>
              {lista.complemento_mes[c.id]?.fuente === "provisional" ? <span className="insignia aviso" style={{ marginLeft: 8 }}>{T.provisional}</span> : null}
              <span className="suave pequeno" style={{ display: "block" }}>{c.descripcion}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="tarjeta" style={{ background: "var(--fondo)" }} aria-live="polite" data-testid="resumen">
        <h3>{T.resumen}</h3>
        {pedido ? (
          <div className="pila-s">
            {pedido.lineas.filter((l) => l.tipo !== "ajuste" && l.tipo !== "instalacion").map((l) => (
              <div key={l.lookup_key} className="fila">
                <span>{nombreLinea(l.concepto)}{l.cantidad > 1 ? ` × ${l.cantidad}` : ""}</span>
                <span className="espacio" />
                <span>{formatoDinero(l.centimos_total, moneda)}</span>
              </div>
            ))}
            {pedido.ajuste_minimo_centimos > 0 ? <p className="pequeno suave">{T.ajuste} (+{formatoDinero(pedido.ajuste_minimo_centimos, moneda)})</p> : null}
            <div className="fila negrita" style={{ fontSize: 18 }}>
              <span>{T.total} {mo.id === "mensual" ? "al mes" : mo.id === "anual" ? "al año" : "por tres años"} ({T.totalSinIva})</span>
              <span className="espacio" />
              <span data-testid="total">{formatoDinero(pedido.total_recurrente_centimos, moneda)}</span>
            </div>
            {pedido.meses_periodo > 1 ? <p className="pequeno suave">{T.equivalente} {formatoDinero(pedido.equivalente_mensual_centimos, moneda)} {T.porMes}</p> : null}
            {pedido.instalacion_incluida ? (
              <p className="pequeno" data-testid="instalacion-incluida">
                {T.instalacionIncluida.replace("{paquete}", planInstalacion(pedido.instalacion_incluida.paquete)).replace("{etiqueta}", pedido.instalacion_incluida.etiqueta).replace("{valor}", formatoDinero(pedido.instalacion_incluida.valor_centimos, moneda))}
              </p>
            ) : null}
            {pedido.total_unico_centimos > 0 ? (
              <div className="fila">
                <span>{T.unico}</span><span className="espacio" /><span data-testid="unico">{formatoDinero(pedido.total_unico_centimos, moneda)}</span>
              </div>
            ) : null}
            {pedido.permanencia_meses > 0 ? <p className="pequeno suave" data-testid="permanencia-plan">{T.permanenciaPlan.replace("{meses}", String(pedido.permanencia_meses))}</p> : null}
            <p className="pequeno suave">Con tus {estado.trabajadores_activos} trabajadores activos de hoy. Si cambian, la factura se ajusta sola.</p>
          </div>
        ) : <p className="suave">No se puede calcular este pedido.</p>}
      </div>

      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="info">{aviso}</Aviso> : null}
      <div className="fila-envuelta">
        <button className="btn btn-primario" disabled={!pedido || enviando || Boolean(mismo)} onClick={() => void enviar()}>
          {enviando ? (suscripcion ? T.cambiando : T.contratando) : suscripcion ? T.cambiar : T.contratar}
        </button>
        <span className="pequeno suave">{suscripcion ? T.cambioEnStripe : T.pagoEnStripe}</span>
      </div>
    </section>
  );
}
