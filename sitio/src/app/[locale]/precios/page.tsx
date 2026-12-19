import type { Metadata } from "next";
import "../../detalle.css";
import Calculadora from "../../../componentes/Calculadora";
import Link from "../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { JsonLd, base, preciosLd } from "../../../componentes/DatosEstructurados";
import { Icono } from "../../../componentes/Iconos";
import { marca, mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";
import { calcular, euros, precios } from "../../../lib/precios";
import { pagina } from "../../../lib/paginas";
import NotaHardware from "../../../componentes/NotaHardware";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "precios", { title: m.precios.tituloMeta, description: m.precios.descripcion });
}

export default async function Precios({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.precios;
  const d = precios;
  const planEj = d.planes.find((p) => p.id === d.ejemplo.plan)!;
  const ej = calcular(d, d.ejemplo.plan, d.ejemplo.modalidad, d.ejemplo.trabajadores, []);
  const ejemplo = t.ejemploTexto
    .replace("{trabajadores}", String(d.ejemplo.trabajadores))
    .replace("{plan}", planEj.nombre)
    .replace("{total}", euros(ej.total, 2))
    .replace("{porTrabajador}", euros(ej.porTrabajador, 2));
  const minimo = (id: string) => (d.minimoMes as Record<string, number>)[id];

  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]} />

      <JsonLd datos={preciosLd(marca.completo, `${base()}${ruta(locale, "precios")}`, d.planes.map((p) => ({ nombre: p.nombre, precio: p.precioTrabajadorMes })))} />
      <section className="seccion" aria-labelledby="planes">
        <div className="contenedor">
          <p className="aviso-precios" role="note">
            <Icono nombre="info" />
            {d.aviso}. {d.iva}.
          </p>
          <div className="cabeza-seccion">
            <h2 id="planes">{t.planesTitulo}</h2>
          </div>
          <div className="rejilla r4" style={{ alignItems: "start" }}>
            {d.planes.map((p) => (
              <div className="precio-base" key={p.id}>
                <h3 style={{ fontSize: "1.4rem", margin: 0 }}>{p.nombre}</h3>
                <p style={{ margin: 0, color: "var(--texto-2)" }}>{p.resumen}</p>
                <p className="precio-cifra" style={{ margin: 0, fontSize: "clamp(2.4rem, 1.6rem + 2vw, 3.4rem)" }}>
                  {p.precioTrabajadorMes === 0 ? t.gratisPrecio : euros(p.precioTrabajadorMes, 2)}
                  <small>{p.precioTrabajadorMes === 0 ? t.gratisTitulo : t.porTrabajador}</small>
                </p>
                <h4 className="subtitulo-lista" style={{ margin: 0 }}>
                  {t.incluye}
                </h4>
                <ul className="lista-check">
                  {p.incluye.map((x) => (
                    <li key={x}>
                      <Icono nombre="check" />
                      {x}
                    </li>
                  ))}
                </ul>
                {minimo(p.id) ? <p style={{ margin: 0, color: "var(--texto-2)", fontSize: "0.9rem" }}>{t.minimo.replace("{minimo}", euros(minimo(p.id)!))}</p> : null}
                <div className="plan-uso">
                  <h4 className="subtitulo-lista" style={{ margin: 0 }}>
                    {t.usoTitulo}
                  </h4>
                  <p>{(t.usos as Record<string, { texto: string; modulos: string[] }>)[p.id]?.texto}</p>
                  <ul>
                    {((t.usos as Record<string, { texto: string; modulos: string[] }>)[p.id]?.modulos ?? []).map((id) => {
                      const mod = m.producto.modulos.find((x) => x.id === id);
                      return mod ? (
                        <li key={id}>
                          <Link href={ruta(locale, pagina("producto", id) ? `producto/${id}` : `producto#${id}`)}>{mod.titulo}</Link>
                        </li>
                      ) : null;
                    })}
                  </ul>
                  <Link className="btn btn-secundario" href={`${ruta(locale, m.comun.probarHref)}?plan=${p.id}`}>
                    {t.usoProbar.replace("{plan}", p.nombre)}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="matriz">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="matriz">{t.matrizTitulo}</h2>
            <p>{t.matrizTexto}</p>
          </div>
          <div className="tabla-envoltura" tabIndex={0} role="region" aria-label={t.matrizTitulo}>
            <table className="tabla-matriz">
              <thead>
                <tr>
                  <th scope="col">{t.matrizModulo}</th>
                  {d.planes.map((p) => (
                    <th scope="col" key={p.id}>
                      {p.nombre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{t.matrizPrecio}</th>
                  {d.planes.map((p) => (
                    <td key={p.id}>{p.precioTrabajadorMes === 0 ? t.gratisPrecio : euros(p.precioTrabajadorMes, 2)}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t.matrizMinimo}</th>
                  {d.planes.map((p) => (
                    <td key={p.id}>{minimo(p.id) ? euros(minimo(p.id)!) : "0 €"}</td>
                  ))}
                </tr>
                {m.producto.modulos.map((x) => {
                  const rango = ["esencial", "profesional", "completo"].indexOf(x.plan.toLowerCase());
                  const frase = x.texto.split(". ")[0]!.replace(/\.$/, "");
                  return (
                    <tr key={x.id}>
                      <th scope="row">
                        <Link href={ruta(locale, pagina("producto", x.id) ? `producto/${x.id}` : `producto#${x.id}`)}>{x.titulo}</Link>
                        <span className="matriz-frase">{frase}.</span>
                      </th>
                      {d.planes.map((p) => {
                        const r = ["gratis", "esencial", "profesional", "completo"].indexOf(p.id);
                        const incluido = p.id === "gratis" ? rango === 0 : r - 1 >= rango;
                        return (
                          <td key={p.id}>
                            <span className={incluido ? "si" : "no"} aria-label={incluido ? t.matrizIncluido : t.matrizNo}>
                              {incluido ? "✓" : "–"}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                <tr className="matriz-sep">
                  <th scope="rowgroup" colSpan={5}>
                    {t.matrizLimitesTitulo}
                  </th>
                </tr>
                {t.matrizLimites.map((x) => (
                  <tr key={x.titulo}>
                    <th scope="row">{x.titulo}</th>
                    {x.valores.map((v, k) => (
                      <td key={k}>{v}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{t.matrizGrupo}</th>
                  <td>
                    <span className="no">–</span>
                  </td>
                  <td>
                    <span className="no">–</span>
                  </td>
                  <td>
                    <span className="no">–</span>
                  </td>
                  <td>
                    <span className="pildora ambar">{t.matrizPlanificado}</span>
                  </td>
                </tr>
                {t.matrizExtras.map((x) => (
                  <tr key={x.titulo}>
                    <th scope="row">{x.titulo}</th>
                    {d.planes.map((p) => {
                      const incluido = ["profesional", "completo"].indexOf(p.id) >= ["profesional", "completo"].indexOf(x.plan) && p.id !== "gratis" && p.id !== "esencial";
                      return (
                        <td key={p.id}>
                          <span className={incluido ? "si" : "no"} aria-label={incluido ? t.matrizIncluido : t.matrizNo}>
                            {incluido ? "✓" : "–"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="nota">{t.matrizGratisNota}</p>
          <p className="nota">{t.matrizLimitesNota}</p>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="modalidades">
        <div className="contenedor">
          <div className="dos-col" style={{ alignItems: "start" }}>
            <div>
              <h2 id="modalidades" style={{ fontSize: "1.4rem" }}>
                {t.modalidadesTitulo}
              </h2>
              <p style={{ color: "var(--texto-2)" }}>{t.modalidadesTexto}</p>
              <ul className="lista-modulos">
                {d.modalidades.map((x) => (
                  <li key={x.id}>
                    <span>
                      <strong>{x.nombre}.</strong> {x.texto}
                      {d.modalidades.some((m) => (m.instalacionIncluida as string[]).includes(x.id)) ? (
                        <> {t.incluidaEn.replace("{modalidades}", d.modalidades.filter((m) => (m.instalacionIncluida as string[]).includes(x.id)).map((m) => (t.pagos as Record<string, string>)[m.id] ?? m.id).join(" y "))}</>
                      ) : null}
                    </span>
                    {x.mesesCubiertos > 1 ? <b>{t.pagas.replace("{pagados}", String(x.mesesPagados)).replace("{cubiertos}", String(x.mesesCubiertos))}</b> : null}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 style={{ fontSize: "1.4rem" }}>{t.instalacionTitulo}</h2>
              <p style={{ color: "var(--texto-2)" }}>{t.instalacionTexto}</p>
              <ul className="lista-modulos">
                {d.instalacion.map((x) => (
                  <li key={x.id}>
                    <span>
                      <strong>{x.nombre}.</strong> {x.texto}
                    </span>
                    <b>{"precio" in x ? (x.precio === 0 ? t.gratisInstalacion : euros(x.precio as number)) : t.aPresupuesto}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="complementos">
        <div className="contenedor">
          <div className="dos-col" style={{ alignItems: "start" }}>
            <div>
              <h2 id="complementos" style={{ fontSize: "1.4rem" }}>
                {t.complementosTitulo}
              </h2>
              <p style={{ color: "var(--texto-2)" }}>{t.complementosTexto}</p>
              <ul className="lista-modulos">
                {d.complementos.map((x) => (
                  <li key={x.id}>
                    <span>{x.nombre}</span>
                    <b>
                      +{euros(x.precioMes)} <span style={{ fontFamily: "var(--fuente-cuerpo)", fontWeight: 400, color: "var(--texto-2)", fontSize: "0.85rem" }}>{t.porEmpresa}</span>
                    </b>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rejilla r2">
              <div className="caja-nota">
                <h3>{t.aMedidaTitulo}</h3>
                <ul className="lista-check">
                  {d.aMedida.map((x) => (
                    <li key={x}>
                      <Icono nombre="info" />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="caja-nota">
                <h3>{t.hardwareTitulo}</h3>
                <p style={{ margin: 0, color: "var(--texto-2)" }}>{d.hardware}</p>
                <NotaHardware idioma={locale} />
                <p style={{ margin: "12px 0 0" }}>
                  <Link className="enlace-flecha" href={`${ruta(locale, "servicios/hardware")}#sedes`}>
                    {t.hardwareEnlace}
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="calculadora">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="calculadora">{t.calculadoraTitulo}</h2>
            <p>{t.calculadoraTexto}</p>
          </div>
          <Calculadora
            datos={d}
            t={{
              plan: t.plan,
              modalidad: t.modalidad,
              trabajadores: t.trabajadores,
              complementos: t.complementos,
              instalacion: t.instalacion,
              totalPeriodo: t.totalPeriodo,
              porMes: t.porMes,
              porTrabajador: t.porTrabajadorCalc,
              porTrabajadorSufijo: t.porTrabajadorSufijo,
              unico: t.unico,
              ajuste: t.ajuste,
              permanencia: t.permanencia,
              incluida: t.incluida,
              pagos: t.pagos,
              periodos: t.periodos,
              aviso: d.aviso,
            }}
          />
          <p className="mt-5" style={{ color: "var(--texto-2)" }}>
            <strong>{d.ejemplo.titulo}.</strong> {ejemplo}
          </p>
          <ul className="lista-check mt-5">
            {t.notas.map((x) => (
              <li key={x}>
                <Icono nombre="info" />
                {x}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="seccion" aria-labelledby="comparativa">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="comparativa">{t.comparativaTitulo}</h2>
            <p>{t.comparativaTexto}</p>
          </div>
          <Link className="enlace-flecha" href={ruta(locale, "comparativa")}>
            {t.comparativaVer}
          </Link>
        </div>
      </section>

      <LlamadaDemo idioma={locale} />
    </>
  );
}
