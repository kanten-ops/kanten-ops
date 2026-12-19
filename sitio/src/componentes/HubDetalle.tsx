import Link from "./Enlace";
import { CabezaPagina, LlamadaDemo } from "./Bloques";
import { mensajes, ruta } from "../lib/i18n";
import { carpetas, ids, pagina, type PaginaDetalle } from "../lib/paginas";

// Índice de las páginas de detalle de un tipo (captura o servicio): una tarjeta por página.
export function metaHub(idioma: string, tipo: "captura" | "servicio") {
  const h = mensajes(idioma).detalle.hub[tipo];
  return { title: h.titulo, description: h.descripcion };
}

export default function HubDetalle({ idioma, tipo }: { idioma: string; tipo: "captura" | "servicio" }) {
  const m = mensajes(idioma);
  const h = m.detalle.hub[tipo];
  const paginas = ids(tipo)
    .map((id) => pagina(tipo, id))
    .filter((p): p is PaginaDetalle => Boolean(p));
  return (
    <>
      <CabezaPagina idioma={idioma} etiqueta={h.etiqueta} titulo={h.h1} intro={h.intro} migas={[{ texto: h.titulo }]} />
      <section className="seccion" aria-label={h.titulo}>
        <div className="contenedor">
          <div className="det-rel" style={{ gap: 28 }}>
            {paginas.map((p) => (
              <Link key={p.id} href={ruta(idioma, `${carpetas[tipo]}/${p.id}`)}>
                <strong>{p.titulo}</strong>
                <span>{p.promesa}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <LlamadaDemo idioma={idioma} />
    </>
  );
}
