import { PUBLICO, urlSitioPublico } from "../lib/modo";

// Datos estructurados (JSON-LD) en modo público. Solo lo que existe de verdad: migas de pan, las
// preguntas frecuentes de la página y los precios publicados. Sin valoraciones, reseñas ni clientes.
export function JsonLd({ datos }: { datos: Record<string, unknown> | null }) {
  if (!PUBLICO || !datos) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...datos }).replace(/</g, "\\u003c") }} />;
}

export const base = () => (PUBLICO ? urlSitioPublico() : "");

export function migasLd(idioma: string, inicio: string, migas: { texto: string; ruta?: string }[]) {
  const b = base();
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ texto: inicio, ruta: `/${idioma}/` }, ...migas].map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.texto, ...(m.ruta ? { item: `${b}${m.ruta}` } : {}) })),
  };
}

export function faqLd(preguntas: { p: string; r: string }[]) {
  return { "@type": "FAQPage", mainEntity: preguntas.map((x) => ({ "@type": "Question", name: x.p, acceptedAnswer: { "@type": "Answer", text: x.r } })) };
}

export function preciosLd(nombre: string, url: string, planes: { nombre: string; precio: number }[]) {
  return {
    "@type": "SoftwareApplication",
    name: nombre,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, iOS, Android",
    url,
    offers: planes.map((p) => ({
      "@type": "Offer",
      name: p.nombre,
      price: p.precio.toFixed(2),
      priceCurrency: "EUR",
      priceSpecification: { "@type": "UnitPriceSpecification", price: p.precio.toFixed(2), priceCurrency: "EUR", unitText: "trabajador activo por mes", valueAddedTaxIncluded: false },
    })),
  };
}
