import type { Metadata } from "next";
import "../../detalle.css";
import Probar, { type SectorProbar } from "../../../componentes/Probar";
import { CabezaPagina } from "../../../componentes/Bloques";
import Link from "../../../componentes/Enlace";
import NotaAcceso from "../../../componentes/NotaAcceso";
import { mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";
import { pagina } from "../../../lib/paginas";
import { precios } from "../../../lib/precios";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "probar", { title: m.probar.tituloMeta, description: m.probar.descripcion });
}

export default async function ProbarPagina({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.probar;
  const informe = pagina("producto", "rentabilidad")!.informe!;
  const { vistas, ...etiquetas } = informe;
  const sectores: SectorProbar[] = t.sectores.map((d) => {
    const lista = m.sectores.lista.find((x) => x.id === d.id);
    const ajuste = m.inicio.ajustes.find((a) => a.id === d.id);
    return { ...d, titulo: lista?.titulo ?? d.id, corto: lista?.corto ?? "", modulos: ajuste?.modulos ?? ["fichaje"] };
  });
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]}>
        <p className="nota" style={{ marginTop: 12 }}>
          {t.nota}
        </p>
        <p className="nota" style={{ marginTop: 8 }}>
          <Link className="enlace-flecha" href={`${ruta(locale, "servicios/hardware")}#sedes`}>
            {t.hardwareEnlace}
          </Link>
        </p>
        <NotaAcceso idioma={locale} />
      </CabezaPagina>
      <section className="seccion" aria-label={t.h1} style={{ paddingTop: 0 }}>
        <div className="contenedor">
          <Probar
            t={t}
            sectores={sectores}
            modulos={m.producto.modulos.map((x) => ({
              id: x.id,
              titulo: x.titulo,
              plan: x.plan,
              frase: (m.inicio.configurador.frases as Record<string, string>)[x.id] ?? x.titulo,
              href: ruta(locale, pagina("producto", x.id) ? `producto/${x.id}` : `producto#${x.id}`),
            }))}
            planes={precios.planes.map((p) => ({
              id: p.id,
              nombre: p.nombre,
              precioTrabajadorMes: p.precioTrabajadorMes,
              minimoMes: (precios.minimoMes as Record<string, number>)[p.id] ?? 0,
              ...("trabajadoresMax" in p ? { trabajadoresMax: p.trabajadoresMax } : {}),
              ...("centrosMax" in p ? { centrosMax: p.centrosMax } : {}),
            }))}
            informe={etiquetas}
            vistas={vistas.map((v) => ({ id: v.id, pestana: v.pestana, subtitulo: v.subtitulo }))}
            hrefAlta={m.comun.empezarHref}
            hrefPrecios={ruta(locale, "precios")}
            hrefHablar={ruta(locale, "demo")}
          />
        </div>
      </section>
    </>
  );
}
