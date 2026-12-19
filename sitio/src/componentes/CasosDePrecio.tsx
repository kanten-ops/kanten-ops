import Link from "./Enlace";
import { mensajes, ruta } from "../lib/i18n";
import { calcular, euros, precios } from "../lib/precios";
import { pagina } from "../lib/paginas";

// «Qué módulo entra en qué plan y cuánto cuesta cada caso». Las cifras salen de src/datos/precios.json con la misma
// función de cálculo que la calculadora (src/lib/calculo.ts): nada está escrito a mano. Los precios son sin IVA y el pago
// anual equivale a diez meses de doce. Un trabajador solo paga el mínimo de facturación del plan.
export default function CasosDePrecio({ idioma, titulo = "casos-precio" }: { idioma: string; titulo?: string }) {
  const m = mensajes(idioma);
  const t = m.precios;
  const nombrePlan = (id: string) => precios.planes.find((p) => p.id === id)?.nombre ?? id;
  const planes = precios.planes.filter((p) => p.id !== "gratis");
  const hrefModulo = (id: string) => ruta(idioma, pagina("producto", id) ? `producto/${id}` : `producto#${id}`);
  const minimo = (id: string) => (precios.minimoMes as Record<string, number>)[id] ?? 0;
  return (
    <section className="seccion seccion-alterna" aria-labelledby={titulo} data-prueba="casos-precio">
      <div className="contenedor">
        <div className="cabeza-seccion">
          <h2 id={titulo}>{t.casosTitulo}</h2>
          <p>{t.casosTexto}</p>
        </div>
        <h3 className="subtitulo-lista">{t.casosModulosTitulo}</h3>
        <div className="casos-planes">
          {planes.map((p, k) => {
            const previo = planes[k - 1];
            const modulos = m.producto.modulos.filter((x) => x.plan.toLowerCase() === p.id);
            return (
              <div className="casos-plan" key={p.id}>
                <h4>
                  {p.nombre} <small>{`${euros(p.precioTrabajadorMes, 2)} ${t.porTrabajador}`}</small>
                </h4>
                <p>{previo ? t.casosPlanIncluye.replace("{plan}", previo.nombre) : t.casosPlanSolo}</p>
                <ul>
                  {modulos.map((x) => (
                    <li key={x.id}>
                      <Link href={hrefModulo(x.id)}>{x.titulo}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="casos-rejilla">
          {(t.casos as { id: string; titulo: string; detalle: string; trabajadores: number; plan: string; modulos: string[]; razon: string }[]).map((c) => {
            const plan = precios.planes.find((p) => p.id === c.plan)!;
            const mes = calcular(precios, c.plan, "mensual", c.trabajadores, []);
            const anio = calcular(precios, c.plan, "anual", c.trabajadores, []);
            const subtotal = c.trabajadores * plan.precioTrabajadorMes;
            const detalleMes = (mes.ajuste > 0 ? t.casosMesMinimo : t.casosMesDetalle)
              .replace("{n}", String(c.trabajadores))
              .replace("{precio}", euros(plan.precioTrabajadorMes, 2))
              .replace("{subtotal}", euros(subtotal, 2));
            return (
              <article className="caso-precio" key={c.id} data-caso={c.id} aria-labelledby={`caso-${c.id}`}>
                <h3 id={`caso-${c.id}`}>{c.titulo}</h3>
                <p className="caso-detalle">
                  {c.detalle} · {t.casosPlan.replace("{plan}", plan.nombre)}
                </p>
                <p>{c.razon}</p>
                <ul className="caso-modulos">
                  {c.modulos.map((id) => {
                    const mod = m.producto.modulos.find((x) => x.id === id);
                    return mod ? (
                      <li key={id}>
                        <Link href={hrefModulo(id)}>{mod.titulo}</Link>
                        <span>{mod.plan}</span>
                      </li>
                    ) : null;
                  })}
                </ul>
                <p className="caso-cifra" data-prueba="caso-mes">
                  <b>{t.casosMes.replace("{total}", euros(mes.total, 2))}</b> <small>{t.casosIva}</small>
                </p>
                <p className="caso-nota">{detalleMes}</p>
                <p className="caso-cifra" data-prueba="caso-anio">
                  <b>{t.casosAnio.replace("{total}", euros(anio.total, 2))}</b> <small>{t.casosIva}</small>
                </p>
                <p className="caso-nota">{t.casosAnioDetalle.replace("{mes}", euros(anio.porMes, 2))}</p>
              </article>
            );
          })}
        </div>
        <p className="nota">{t.casosAutonomoNota} {t.casosEsencial.replace("{minimo}", euros(minimo("esencial")))}</p>
        <p className="casos-enlaces">
          <Link className="enlace-flecha" href={ruta(idioma, "precios")}>
            {t.casosVerPrecios}
          </Link>
          <Link className="enlace-flecha" href={`${ruta(idioma, "servicios/hardware")}#sedes`}>
            {t.hardwareEnlace}
          </Link>
        </p>
        <p className="nota">{t.casosHardware}</p>
      </div>
    </section>
  );
}
