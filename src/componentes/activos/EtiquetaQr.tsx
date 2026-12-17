import { svgQr, textoQr } from "@/activos/qr";

/** Etiqueta de un elemento: QR más código y nombre. El QR se pinta como SVG, sin red ni librerías de imagen. */
export default function EtiquetaQr({ codigo, nombre, lado = 140, origen = "" }: { codigo: string; nombre?: string; lado?: number; origen?: string }) {
  return (
    <figure style={{ margin: 0, display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 8, background: "#fff", border: "1.5px solid var(--linea)", borderRadius: 10 }} data-testid="etiqueta-qr">
      <span dangerouslySetInnerHTML={{ __html: svgQr(textoQr(codigo, origen), lado) }} />
      <figcaption style={{ textAlign: "center" }}><strong>{codigo}</strong>{nombre ? <><br /><span className="suave" style={{ fontSize: 12 }}>{nombre}</span></> : null}</figcaption>
    </figure>
  );
}
