import type { Metadata } from "next";
import Calculadora from "../../../componentes/Calculadora";
import { CabezaPagina, LlamadaPiloto } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";
import { calcular, euros, precios } from "../../../lib/precios";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "precios", { title: m.precios.titulo, description: m.precios.descripcion });
}

export default async function Precios({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.precios;
  const d = precios;
  const ej = calcular(d, d.ejemplo.centros, d.ejemplo.trabajadores, d.ejemplo.modulos);
  const ejemplo = t.ejemploTexto
    .replace("{centros}", String(d.ejemplo.centros))
    .replace("{trabajadores}", String(d.ejemplo.trabajadores))
    .replace("{total}", euros(ej.total))
    .replace("{porTrabajador}", euros(ej.porTrabajador, 2));

  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]} />

      <section className="seccion" aria-label={t.titulo}>
        <div className="contenedor">
          <p className="aviso-precios" role="note">
            <Icono nombre="aviso" />
            {d.aviso}. {d.iva}.
          </p>
          <div className="dos-col" style={{ alignItems: "start" }}>
            <div className="precio-base">
              <h2 style={{ fontSize: "1.4rem", margin: 0 }}>{d.base.nombre}</h2>
              <p className="precio-cifra" style={{ margin: 0 }}>
                {euros(d.base.precioCentroMes)}
                <small>{t.porCentro}</small>
              </p>
              <h3 className="subtitulo-lista" style={{ margin: 0 }}>
                {t.incluye}
              </h3>
              <ul className="lista-check">
                {d.base.incluye.map((x) => (
                  <li key={x}>
                    <Icono nombre="check" />
                    {x}
                  </li>
                ))}
              </ul>
              <p style={{ margin: 0, color: "var(--texto-2)", fontSize: "0.9rem" }}>{t.minimo.replace("{minimo}", euros(d.minimoMes))}</p>
            </div>
            <div style={{ display: "grid", gap: 24 }}>
              <div>
                <h2 style={{ fontSize: "1.4rem" }}>{t.modulosTitulo}</h2>
                <ul className="lista-modulos">
                  {d.modulos.map((x) => (
                    <li key={x.id}>
                      <span>{x.nombre}</span>
                      <b>
                        +{euros(x.precioCentroMes)} <span style={{ fontFamily: "var(--fuente-cuerpo)", fontWeight: 400, color: "var(--texto-2)", fontSize: "0.85rem" }}>{t.porCentro}</span>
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
                </div>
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
              centros: t.centros,
              trabajadores: t.trabajadores,
              modulos: t.modulos,
              totalMes: t.totalMes,
              porTrabajador: t.porTrabajador,
              porTrabajadorSufijo: t.porTrabajadorSufijo,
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

      <LlamadaPiloto idioma={locale} />
    </>
  );
}
