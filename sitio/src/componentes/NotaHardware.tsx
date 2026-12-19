import { Icono } from "./Iconos";
import datos from "../datos/hardware.json";
import { mensajes } from "../lib/i18n";
import { textoNotaPrecios } from "../lib/hardware";

// Nota de precios de hardware. Es un único texto (messages/es.json, hardware.notaPrecios) con la fecha de referencia
// de src/datos/hardware.json (fechaPrecios): se cambia en un solo sitio y sale igual en cada página que muestra
// precios de hardware. El atributo data-nota-hardware lo comprueban las pruebas.
export function textoNota(idioma: string): { titulo: string; texto: string } {
  const t = mensajes(idioma).hardware;
  return { titulo: t.notaTitulo, texto: textoNotaPrecios(t.notaPrecios, datos) };
}

export default function NotaHardware({ idioma, clase = "" }: { idioma: string; clase?: string }) {
  const { titulo, texto } = textoNota(idioma);
  return (
    <aside className={`nota-hw ${clase}`.trim()} data-nota-hardware="" aria-label={titulo}>
      <Icono nombre="info" aria-hidden="true" />
      <p>
        <b>{titulo}.</b> {texto}
      </p>
    </aside>
  );
}
