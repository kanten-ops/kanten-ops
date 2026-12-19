import "../../../../rgpd.css";
import "../../../../detalle.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "../../../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../../../componentes/Bloques";
import { Bloques, Texto } from "../../../../../componentes/ContenidoMd";
import { Icono } from "../../../../../componentes/Iconos";
import { idiomas, mensajes, ruta } from "../../../../../lib/i18n";
import { contenidoRgpd, datosRgpd, descargasRgpd, documentoRgpd, documentosRgpd, fuentesDe, idsRgpd } from "../../../../../lib/rgpd";
import type { Bloque } from "../../../../../lib/md";
import { metaPagina } from "../../../../../lib/seo";

type P = { params: Promise<{ locale: string; id: string }> };

const fechaLarga = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const dynamicParams = false;
export function generateStaticParams() {
  return idiomas.flatMap((locale) => idsRgpd().map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, id } = await params;
  const d = documentoRgpd(id);
  if (!d) return {};
  const doc = mensajes(locale).rgpd.docs[id as keyof ReturnType<typeof mensajes>["rgpd"]["docs"]];
  return metaPagina(locale, `recursos/rgpd/${id}`, { title: doc.corto, description: doc.meta });
}

// Una caja «Qué hace…» o «Qué sigue siendo tuyo» viene del Markdown como una cita cuyo primer párrafo repite el título en negrita.
function contenidoCaja(bloques: Bloque[]): Bloque[] {
  const salida: Bloque[] = [];
  for (const b of bloques) {
    if (b.t !== "cita") {
      salida.push(b);
      continue;
    }
    const interior = [...b.bloques];
    const primero = interior[0];
    if (primero && primero.t === "p") {
      const resto = primero.texto.replace(/^\*\*[^*]+\*\*\.?\s*/, "").trim();
      if (resto) interior[0] = { t: "p", texto: resto };
      else interior.shift();
    }
    salida.push(...interior);
  }
  return salida;
}

export default async function PlantillaRgpd({ params }: P) {
  const { locale, id } = await params;
  const d = documentoRgpd(id);
  if (!d) notFound();
  const m = mensajes(locale);
  const t = m.rgpd;
  const doc = t.docs[id as keyof typeof t.docs];
  const c = contenidoRgpd(d);
  const seccion = (titulo: string) => c.secciones.find((s) => s.titulo === titulo)?.bloques ?? [];
  const uso = seccion("Cómo usar este modelo");
  const modelo = seccion("Modelo");
  const ejemplo = seccion("Ejemplo rellenado");
  const secHace = c.secciones.find((s) => s.titulo.startsWith("Qué hace"));
  const hace = contenidoCaja(secHace?.bloques ?? []);
  const tuyo = contenidoCaja(seccion("Qué sigue siendo tuyo"));
  const fuentes = fuentesDe(d);
  const dl = descargasRgpd(d);
  const total = documentosRgpd.length;
  const i = documentosRgpd.findIndex((x) => x.id === id);
  const anterior = i > 0 ? documentosRgpd[i - 1] : undefined;
  const siguiente = i < total - 1 ? documentosRgpd[i + 1] : undefined;
  const hechos = [
    ["datos", t.ancla.datos],
    ["uso", t.ancla.uso],
    ["campos", t.ancla.campos],
    ["modelo", t.ancla.modelo],
    ["ejemplo", t.ancla.ejemplo],
    ["hace", t.ancla.hace],
    ["tuyo", t.ancla.tuyo],
    ["fuentes", t.ancla.fuentes],
    ["dudas", t.ancla.dudas],
  ] as const;
  const rotuloHace = secHace?.titulo ?? t.haceTitulo;
  return (
    <>
      <CabezaPagina
        idioma={locale}
        etiqueta={t.numero.replace("{n}", String(d.orden)).replace("{total}", String(total))}
        titulo={d.titulo}
        intro={d.descripcion}
        migas={[{ texto: m.nav.recursos.titulo, href: "recursos" }, { texto: t.etiqueta, href: "recursos/rgpd" }, { texto: doc.corto }]}
      >
        <p className="rg-aviso">{datosRgpd.aviso}</p>
        <div className="rg-descargas">
          <a className="btn btn-primario" href={dl.html} download>
            {t.descargarHtml}
          </a>
          <a className="btn btn-secundario" href={dl.md} download>
            {t.descargarMd}
          </a>
        </div>
      </CabezaPagina>

      <nav className="det-indice" aria-label={t.indice}>
        <div className="contenedor">
          <ul>
            {hechos.map(([k, texto]) => (
              <li key={k}>
                <a href={`#${k}`}>{texto}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <section className="det-sec rg-sec" id="datos" aria-labelledby="h-datos">
        <div className="contenedor">
          <h2 id="h-datos">{t.resumenTitulo}</h2>
          <dl className="rg-resumen">
            <div>
              <dt>{t.quien}</dt>
              <dd>{d.quien_lo_rellena}</dd>
            </div>
            <div>
              <dt>{t.finalidad}</dt>
              <dd>{d.finalidad}</dd>
            </div>
            <div>
              <dt>{t.cuando}</dt>
              <dd>{d.cuando_se_usa}</dd>
            </div>
          </dl>
          <p className="nota" style={{ marginTop: 12 }}>
            {t.version} {datosRgpd.version}, {fechaLarga(datosRgpd.fecha)}
          </p>
        </div>
      </section>

      <section className="det-sec rg-sec" id="uso" aria-labelledby="h-uso">
        <div className="contenedor">
          <h2 id="h-uso">{t.usoTitulo}</h2>
          <div className="rg-contenido">
            <Bloques bloques={uso} />
          </div>
        </div>
      </section>

      <section className="det-sec rg-sec" id="campos" aria-labelledby="h-campos">
        <div className="contenedor">
          <h2 id="h-campos">{t.camposTitulo}</h2>
          <p className="det-problema" style={{ marginBottom: 20 }}>
            {t.camposTexto}
          </p>
          <ul className="rg-campos">
            {d.campos.map((f) => (
              <li key={f.id}>
                <span className="rg-campo-nombre">
                  {f.etiqueta}
                  <span className="rg-campo-id">[{f.id}]</span>
                </span>
                <p>
                  <Texto texto={f.ayuda} />
                </p>
                <p className="rg-ej">
                  <small>{t.ejemploCol}</small>
                  {f.ejemplo}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="det-sec rg-sec" id="modelo" aria-labelledby="h-modelo">
        <div className="contenedor">
          <h2 id="h-modelo">{t.modeloTitulo}</h2>
          <p className="det-problema" style={{ marginBottom: 12 }}>
            {t.modeloTexto}
          </p>
          <div className="rg-contenido">
            <Bloques bloques={modelo} />
          </div>
        </div>
      </section>

      <section className="det-sec rg-sec" id="ejemplo" aria-labelledby="h-ejemplo">
        <div className="contenedor">
          <h2 id="h-ejemplo">{t.ejemploTitulo}</h2>
          <div className="rg-contenido">
            <Bloques bloques={ejemplo} />
          </div>
        </div>
      </section>

      <section className="det-sec rg-sec" aria-label={`${rotuloHace} · ${t.tuyoTitulo}`}>
        <div className="contenedor">
          <div className="rg-cajas">
            <div className="rg-caja hace" id="hace">
              <h2>{rotuloHace}</h2>
              <div className="rg-contenido">
                <Bloques bloques={hace} />
              </div>
            </div>
            <div className="rg-caja tuyo" id="tuyo">
              <h2>{t.tuyoTitulo}</h2>
              <div className="rg-contenido">
                <Bloques bloques={tuyo} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="det-sec rg-sec" id="fuentes" aria-labelledby="h-fuentes">
        <div className="contenedor">
          <h2 id="h-fuentes">{t.fuentesTitulo}</h2>
          <p className="det-problema" style={{ marginBottom: 20 }}>
            {t.fuentesTexto}
          </p>
          <ul className="rg-fuentes">
            {fuentes.map((f) => (
              <li key={f.id}>
                <strong>
                  {f.nombre}{" "}
                  <span className="rg-marca" data-marca={f.marca}>
                    {f.marca}
                  </span>
                </strong>
                <p>{f.detalle}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="det-sec rg-sec" id="dudas" aria-labelledby="h-dudas">
        <div className="contenedor">
          <h2 id="h-dudas">{t.dudasTitulo}</h2>
          <p className="det-problema" style={{ marginBottom: 16 }}>
            {t.dudasTexto}
          </p>
          <ul className="rg-lista">
            {d.dudas_para_abogado.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="det-sec rg-sec" aria-label={t.todas}>
        <div className="contenedor">
          <div className="rg-vecinas">
            {anterior ? (
              <Link href={ruta(locale, `recursos/rgpd/${anterior.id}`)}>
                <small>{t.anterior}</small>
                <strong>{t.docs[anterior.id as keyof typeof t.docs].corto}</strong>
              </Link>
            ) : (
              <span />
            )}
            {siguiente ? (
              <Link href={ruta(locale, `recursos/rgpd/${siguiente.id}`)}>
                <small>{t.siguiente}</small>
                <strong>{t.docs[siguiente.id as keyof typeof t.docs].corto}</strong>
              </Link>
            ) : null}
          </div>
          <p style={{ marginTop: 20 }}>
            <Link className="btn btn-secundario" href={ruta(locale, "recursos/rgpd")}>
              {t.todas}
              <Icono nombre="flecha" />
            </Link>
          </p>
        </div>
      </section>

      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
