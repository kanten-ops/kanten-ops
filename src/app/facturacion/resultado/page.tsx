"use client";

// Página a la que vuelve Stripe tras el Checkout (success_url con ?session_id=...). El pago se
// confirma por el webhook, no por esta página: aquí solo se consulta el estado hasta que la
// suscripción aparece activa, y si tarda, se dice con claridad.
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { useSesionLista } from "@/lib/sesion";
import { ErrorCobro, obtenerEstado, type EstadoCobro } from "../api-facturacion";
import { estadoLegible, nombreModalidad, nombreModulo, nombrePlan, T } from "../textos";

const INTERVALO_MS = 2000;
const INTENTOS_MAX = 30;

export default function PaginaResultado() {
  return (
    <Suspense fallback={<p role="status" className="suave">{T.cargando}</p>}>
      <Resultado />
    </Suspense>
  );
}

function Resultado() {
  const { cliente } = useSesionLista();
  const sesionId = useSearchParams().get("session_id");
  const [estado, setEstado] = useState<EstadoCobro | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [agotado, setAgotado] = useState(false);
  const intentos = useRef(0);

  useEffect(() => {
    let vivo = true;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    async function sondear() {
      try {
        const e = await obtenerEstado(cliente);
        if (!vivo) return;
        setEstado(e);
        setError(null);
        if (e.suscripcion && ["active", "trialing"].includes(e.suscripcion.estado)) return;
      } catch (x) {
        if (!vivo) return;
        setError(x instanceof ErrorCobro ? x.message : T.errorGenerico);
      }
      intentos.current += 1;
      if (intentos.current >= INTENTOS_MAX) setAgotado(true);
      else temporizador = setTimeout(() => void sondear(), INTERVALO_MS);
    }
    void sondear();
    return () => { vivo = false; if (temporizador) clearTimeout(temporizador); };
  }, [cliente]);

  const s = estado?.suscripcion ?? null;
  const activa = s !== null && ["active", "trialing"].includes(s.estado);

  return (
    <section className="tarjeta pila" aria-labelledby="t-res">
      <h2 id="t-res">{T.resultadoTitulo}</h2>
      {sesionId ? <p className="pequeno suave">Referencia: {sesionId}</p> : null}
      {error && !activa ? <Aviso tipo="error">{error}</Aviso> : null}
      {activa ? (
        <>
          <Aviso tipo="ok">{T.activada}</Aviso>
          <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 16px" }}>
            <dt className="suave">{T.estado}</dt><dd style={{ margin: 0 }} data-testid="estado">{estadoLegible(s.estado).texto}</dd>
            <dt className="suave">Plan</dt><dd style={{ margin: 0 }} data-testid="plan">{nombrePlan(s.plan)}</dd>
            <dt className="suave">{T.modalidad}</dt><dd style={{ margin: 0 }} data-testid="modalidad">{nombreModalidad(s.modalidad)}</dd>
            <dt className="suave">{T.trabajadoresActivos}</dt><dd style={{ margin: 0 }} data-testid="trabajadores">{s.trabajadores ?? estado!.trabajadores_activos}</dd>
            <dt className="suave">{T.modulosContratados}</dt>
            <dd style={{ margin: 0 }} data-testid="modulos">{s.modulos.length > 0 ? s.modulos.map(nombreModulo).join(", ") : T.ninguno}</dd>
          </dl>
          <p className="pequeno suave">
            Módulos encendidos ahora en tu empresa: {estado!.modulos_activos.length > 0 ? estado!.modulos_activos.map(nombreModulo).join(", ") : "ninguno"}.
          </p>
        </>
      ) : agotado ? (
        <Aviso tipo="aviso">{T.confirmandoLargo}</Aviso>
      ) : (
        <Aviso tipo="info" rol="status">{T.confirmando}</Aviso>
      )}
      <div className="fila-envuelta">
        <Link className="btn btn-primario" href="/facturacion">{T.volver}</Link>
        <Link className="btn" href="/consola/planificacion">{T.irConsola}</Link>
      </div>
    </section>
  );
}
