import Link from "./Enlace";
import { Icono, type NombreIcono } from "./Iconos";
import { mensajes, ruta } from "../lib/i18n";
import { contacto, correo, enlaceCorreo, enlaceLlamada, enlaceWhatsapp, horario } from "../lib/contacto";

// Bloque «Contacta con nosotros». Todo son enlaces normales que el navegador solo abre al pulsarlos: WhatsApp (wa.me con
// un saludo ya escrito), correo (mailto:) y llamada (tel:). No hay peticiones al cargar la página, ni scripts, ni terceros,
// y no se guarda nada. Los datos salen de src/datos/contacto.json. Si ese archivo no trae horario no se muestra ninguna
// hora y se dice solo que se responde el siguiente día hábil.
export type VarianteContacto = "completo" | "linea" | "pie";

export function Respuesta({ idioma }: { idioma: string }) {
  const c = mensajes(idioma).contacto;
  return horario ? (
    <span>
      {c.horarioEtiqueta}: {horario}
    </span>
  ) : (
    <span>{c.respuesta}</span>
  );
}

export function enlacesContacto(idioma: string) {
  const c = mensajes(idioma).contacto;
  const numero = contacto.whatsapp.numero;
  const items: { id: string; icono: NombreIcono; etiqueta: string; detalle: string; href: string; externo?: boolean }[] = [
    { id: "whatsapp", icono: "mensaje", etiqueta: c.whatsapp.replace("{numero}", numero), detalle: c.whatsappAyuda, href: enlaceWhatsapp(c.saludoWhatsapp), externo: true },
  ];
  const ventas = correo(contacto.correos.ventas);
  const soporte = correo(contacto.correos.soporte);
  const info = correo(contacto.correos.info);
  if (ventas) items.push({ id: "ventas", icono: "correo", etiqueta: ventas, detalle: c.ventas, href: enlaceCorreo(ventas, c.asuntoVentas) });
  if (soporte) items.push({ id: "soporte", icono: "correo", etiqueta: soporte, detalle: c.soporte, href: enlaceCorreo(soporte) });
  if (info) items.push({ id: "info", icono: "correo", etiqueta: info, detalle: c.info, href: enlaceCorreo(info) });
  items.push({ id: "llamada", icono: "telefono", etiqueta: c.llamada.replace("{numero}", contacto.telefono.numero), detalle: c.llamadaAyuda, href: enlaceLlamada() });
  return items;
}

export default function BloqueContacto({ idioma, variante = "completo" }: { idioma: string; variante?: VarianteContacto }) {
  const c = mensajes(idioma).contacto;
  const items = enlacesContacto(idioma);
  const agenda = `${ruta(idioma, "demo")}#agendar`;
  const privacidad = ruta(idioma, "legal/privacidad");
  if (variante === "pie") {
    return (
      <div data-contacto="pie">
        <h2>{c.titulo}</h2>
        <ul>
          {items
            .filter((x) => x.id !== "llamada")
            .map((x) => (
              <li key={x.id}>
                <a href={x.href} {...(x.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {x.etiqueta}
                </a>
              </li>
            ))}
          <li>
            <Link href={agenda}>{c.agenda}</Link>
          </li>
        </ul>
        <p className="contacto-respuesta">
          <Respuesta idioma={idioma} />
        </p>
      </div>
    );
  }
  if (variante === "linea") {
    const cortos = items.filter((x) => x.id === "whatsapp" || x.id === "ventas");
    return (
      <p className="contacto-linea" data-contacto="linea">
        <b>{c.titulo}:</b>{" "}
        {cortos.map((x) => (
          <span key={x.id}>
            <a href={x.href} {...(x.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {x.etiqueta}
            </a>
            {" · "}
          </span>
        ))}
        <Link href={agenda}>{c.agenda}</Link>. <Respuesta idioma={idioma} />
      </p>
    );
  }
  return (
    <div className="contacto contacto-completo" data-contacto="completo">
      <h2 className="contacto-titulo">{c.titulo}</h2>
      <p className="contacto-intro">{c.intro}</p>
      <ul className="contacto-lista">
        {items.map((x) => (
          <li key={x.id}>
            <a className="contacto-enlace" href={x.href} {...(x.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})} data-contacto-canal={x.id}>
              <Icono nombre={x.icono} />
              <span>
                <b>{x.etiqueta}</b>
                <small>{x.detalle}</small>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="contacto-respuesta">
        <Respuesta idioma={idioma} /> <Link href={agenda}>{c.agenda}</Link>
      </p>
      <p className="contacto-privacidad">
        {c.privacidad} <Link href={privacidad}>{c.privacidadEnlace}</Link>.
      </p>
    </div>
  );
}

/** Aviso destacado para quien busca otra forma de contratar. Lleva a la agenda. */
export function AvisoOtroModelo({ idioma }: { idioma: string }) {
  const c = mensajes(idioma).contacto.otroModelo;
  return (
    <aside className="otro-modelo" data-prueba="otro-modelo" aria-labelledby="otro-modelo-titulo">
      <Icono nombre="info" />
      <div>
        <h2 id="otro-modelo-titulo">{c.titulo}</h2>
        <p>{c.texto}</p>
      </div>
      <Link className="btn btn-secundario" href={`${ruta(idioma, "demo")}#agendar`}>
        {c.enlace}
        <Icono nombre="flecha" />
      </Link>
    </aside>
  );
}
