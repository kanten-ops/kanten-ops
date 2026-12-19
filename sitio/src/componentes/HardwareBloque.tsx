import "../app/hardware.css";
import Link from "./Enlace";
import NotaHardware, { textoNota } from "./NotaHardware";
import CalculadoraHardware from "./CalculadoraHardware";
import datos from "../datos/hardware.json";
import { marca, mensajes, ruta } from "../lib/i18n";
import { euros } from "../lib/precios";
import type { DatosHardware, EntradaHardware } from "../lib/hardware";

// Bloque «Instalación en varias sedes» de la página de hardware: qué se vende, qué se alquila y qué trae el
// cliente, lista de precios de lista y calculadora. Los textos de los artículos llevan el marcador {marca}.
const llenar = (t: string) => t.replace(/\{marca\}/g, marca.completo);
const pct = (n: number) => `${Math.round(n * 100)} %`;

export default function HardwareBloque({ idioma }: { idioma: string }) {
  const m = mensajes(idioma);
  const t = m.hardware;
  const d = { ...datos, articulos: datos.articulos.map((a) => ({ ...a, texto: llenar(a.texto) })) } as unknown as DatosHardware;
  const ins = datos.instalacion;
  const tramos = [...ins.descuentoSedes].sort((a, b) => a.desde - b.desde);
  const instalacionTexto = t.instalacionTexto
    .replace("{visita}", euros(ins.visitaSede))
    .replace("{punto}", euros(ins.puntoControl))
    .replace("{pct1}", pct(tramos[0]!.descuento))
    .replace("{sedes1}", String(tramos[0]!.desde))
    .replace("{pct2}", pct(tramos[1]!.descuento))
    .replace("{sedes2}", String(tramos[1]!.desde))
    .replace("{envio}", euros(ins.envioSede));
  return (
    <section className="det-sec" id="sedes" aria-labelledby="h-sedes">
      <div className="contenedor">
        <p className="ceja">{t.etiqueta}</p>
        <h2 id="h-sedes">{t.titulo}</h2>
        <p className="det-problema">{t.intro}</p>

        <div className="hw-tres" style={{ marginTop: 28 }}>
          {t.tres.map((x) => (
            <article key={x.titulo}>
              <h3>{x.titulo}</h3>
              <p>{x.texto}</p>
            </article>
          ))}
        </div>

        <div className="hw-lista" id="precios-hardware">
          <h3>{t.tablaTitulo}</h3>
          <p className="nota" style={{ marginBottom: 12 }}>
            {t.tablaTexto}
          </p>
          <NotaHardware idioma={idioma} clase="nota-hw-tabla" />
          <p className="hw-cotizar">
            <a className="btn btn-primario" href={ruta(idioma, "demo")}>
              {t.cotizar}
            </a>
          </p>
          <div className="tabla-envoltura" tabIndex={0} role="region" aria-label={t.tablaTitulo}>
            <table className="hw-precios">
              <thead>
                <tr>
                  <th scope="col">{t.colArticulo}</th>
                  <th scope="col">{t.colCompra}</th>
                  <th scope="col">{t.colAlquiler24}</th>
                  <th scope="col">{t.colAlquiler36}</th>
                </tr>
              </thead>
              <tbody>
                {d.articulos.map((a) => (
                  <tr key={a.id}>
                    <th scope="row">
                      {a.nombre}
                      <span className="hw-sub">{a.texto}</span>
                    </th>
                    <td>{euros(a.venta, 2)}</td>
                    {a.alquiler ? (
                      <>
                        <td>
                          {euros(a.alquiler["24"]!, 2)} <small>{t.alMes}</small>
                        </td>
                        <td>
                          {euros(a.alquiler["36"]!, 2)} <small>{t.alMes}</small>
                        </td>
                      </>
                    ) : (
                      <td colSpan={2}>
                        <small>{t.soloCompra}</small>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="hw-notas">
            <li>{instalacionTexto}</li>
            <li>{t.rescateTexto.replace("{suelo}", pct(datos.valorRescate.suelo))}</li>
            {t.limite.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>

        <div className="hw-sedes" style={{ marginTop: 40 }}>
          <h3>{t.calcTitulo}</h3>
          <p className="det-problema" style={{ fontSize: "1rem" }}>
            {t.calcTexto}
          </p>
          <CalculadoraHardware
            datos={d}
            ejemplo={datos.ejemplo as unknown as EntradaHardware}
            t={t.calc as never}
            hrefPresupuesto={ruta(idioma, "demo")}
            iva={datos.iva}
            nota={textoNota(idioma)}
          />
          <p style={{ marginTop: 16 }}>
            <Link className="enlace-flecha" href={ruta(idioma, "precios")}>
              {m.detalle.verPrecios}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
