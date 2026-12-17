"use client";

// Tarjeta de conversión para el administrador: enseña lo que su plan deja bloqueado (lo de Profesional y Completo) y lleva a
// Facturación para cambiar de plan. No bloquea nada por sí sola y nunca limita el registro de jornada ni su exportación (derecho
// legal de la plantilla): solo informa. Si el cobro no responde (sin Stripe, sin red), no se muestra.
import { useEffect, useState } from "react";
import Link from "next/link";
import { obtenerEstado } from "@/app/facturacion/api-facturacion";
import { plan as planDe } from "../../../supabase/functions/_shared/cobro/catalogo.ts";
import { useSesionLista } from "@/lib/sesion";

const SIGUIENTE: Record<string, string[]> = { gratis: ["profesional", "completo"], esencial: ["profesional", "completo"], profesional: ["completo"] };

export default function TarjetaPlanes() {
  const { cliente } = useSesionLista();
  const [plan, setPlan] = useState<string | null>(null);
  const [oculta, setOculta] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("kanten-tarjeta-planes") === "1") {
        // Lectura única del almacén del navegador al montar.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOculta(true);
        return;
      }
    } catch { /* sin almacén: se muestra */ }
    let vivo = true;
    obtenerEstado(cliente).then((e) => { if (vivo) setPlan(e.plan); }).catch(() => { /* soft: sin tarjeta */ });
    return () => { vivo = false; };
  }, [cliente]);

  if (oculta || !plan || !SIGUIENTE[plan]) return null;
  const bloqueados = SIGUIENTE[plan]!.map((id) => planDe(id)).filter((p): p is NonNullable<ReturnType<typeof planDe>> => Boolean(p));
  const anterior = planDe("esencial");
  const nuevas = (incluye: string[]) => incluye.filter((x) => !/^Todo lo de /.test(x) && !(anterior?.incluye ?? []).includes(x));

  return (
    <section className="tarjeta pila-s" aria-labelledby="t-planes" data-testid="tarjeta-planes" style={{ marginBottom: 16 }}>
      <div className="fila-envuelta">
        <h2 id="t-planes" style={{ fontSize: 16, margin: 0 }}>Funciones que tu plan no incluye</h2>
        <span className="espacio" />
        <button className="btn btn-s" onClick={() => { try { window.sessionStorage.setItem("kanten-tarjeta-planes", "1"); } catch { /* ignorar */ } setOculta(true); }}>Ocultar</button>
      </div>
      <div className="cuadricula-2">
        {bloqueados.map((p) => (
          <div key={p.id} className="pila-s">
            <span className="negrita">{p.nombre}</span>
            <ul className="pequeno suave" style={{ margin: 0, paddingLeft: 18 }}>{nuevas(p.incluye).map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="fila-envuelta">
        <span className="pequeno suave">Tu registro de jornada y su exportación siguen disponibles en cualquier plan.</span>
        <span className="espacio" />
        <Link className="btn btn-primario" href="/facturacion">Cambiar de plan</Link>
      </div>
    </section>
  );
}
