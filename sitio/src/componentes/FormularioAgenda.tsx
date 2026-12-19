"use client";

// «Agendar una conversación». Formulario sin servidor: valida en el navegador y, al enviar, prepara el mensaje con lo
// que has escrito y abre tu aplicación de correo (mailto: a ventas) o de WhatsApp (wa.me). No hace peticiones, no
// tiene action y no guarda nada ni en el sitio ni en el dispositivo: lo escrito se pierde al recargar la página.
import { useRef, useState, type FormEvent } from "react";
import { Icono } from "./Iconos";
import { construirMensaje, validarAgenda, type Canal, type DatosAgenda, type TextosAgenda } from "../lib/agenda";
import { enlaceAgenda } from "../lib/contacto";

export type TextosFormularioAgenda = {
  titulo: string;
  intro: string;
  campos: { nombre: string; empresa: string; interes: string; canal: string; franjas: string; fecha: string; hora: string; franja: string; seleccionar: string; obligatorio: string };
  intereses: Record<string, string>;
  canales: Record<Canal, string>;
  zonaHoraria: string;
  botonCorreo: string;
  botonWhatsapp: string;
  aviso: string;
  errores: { resumen: string; nombre: string; interes: string; franjas: string };
  listoTitulo: string;
  listoTexto: string;
  abrir: string;
  textoMensaje: string;
  volver: string;
  privacidad: string;
  textoEnlacePrivacidad: string;
  enlacePrivacidad: string;
  mensaje: Omit<TextosAgenda, "canales" | "intereses">;
};

const FRANJAS = [0, 1, 2];

export default function FormularioAgenda({ t, ventas, whatsapp }: { t: TextosFormularioAgenda; ventas: string | null; whatsapp: { numero: string; internacional: string } }) {
  const [errores, setErrores] = useState<Partial<Record<"nombre" | "interes" | "franjas", true>>>({});
  const [listo, setListo] = useState<{ href: string; texto: string; destino: "correo" | "whatsapp" } | null>(null);
  const resumenRef = useRef<HTMLDivElement>(null);
  const listoRef = useRef<HTMLDivElement>(null);
  const textos: TextosAgenda = { ...t.mensaje, canales: t.canales, intereses: t.intereses };

  function leer(form: HTMLFormElement): DatosAgenda {
    const f = new FormData(form);
    const v = (k: string) => String(f.get(k) ?? "");
    return {
      nombre: v("nombre"),
      empresa: v("empresa"),
      interes: v("interes"),
      canal: (["videollamada", "llamada", "whatsapp"].includes(v("canal")) ? v("canal") : "videollamada") as Canal,
      franjas: FRANJAS.map((k) => ({ fecha: v(`fecha-${k}`), hora: v(`hora-${k}`) })),
    };
  }

  function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); // El formulario nunca envía nada por red.
    const submitter = (ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const destino: "correo" | "whatsapp" = submitter?.value === "whatsapp" ? "whatsapp" : "correo";
    const datos = leer(ev.currentTarget);
    const nuevos = validarAgenda(datos);
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => resumenRef.current?.focus());
      return;
    }
    if (destino === "correo" && !ventas) return;
    const { href, texto } = enlaceAgenda(destino, construirMensaje(datos, textos), ventas ?? "", { whatsapp });
    setListo({ href, texto, destino });
    requestAnimationFrame(() => listoRef.current?.focus());
    if (destino === "correo") window.location.assign(href); // abre el programa de correo
    else window.open(href, "_blank", "noopener,noreferrer"); // abre WhatsApp
  }

  if (listo) {
    return (
      <div className="exito" ref={listoRef} tabIndex={-1} role="status" data-prueba="agenda-lista">
        <Icono nombre="check" />
        <h3>{t.listoTitulo}</h3>
        <p>{t.listoTexto}</p>
        <div className="campo">
          <label htmlFor="agenda-texto">{t.textoMensaje}</label>
          <textarea id="agenda-texto" readOnly rows={10} value={listo.texto} />
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <a className="btn btn-primario" href={listo.href} data-prueba="agenda-enlace" {...(listo.destino === "whatsapp" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {t.abrir}
          </a>
          <button type="button" className="btn btn-secundario" onClick={() => { setListo(null); setErrores({}); }}>
            {t.volver}
          </button>
        </div>
      </div>
    );
  }

  const c = t.campos;
  const lista = (["nombre", "interes", "franjas"] as const).filter((k) => errores[k]);
  const props = (k: "nombre" | "interes") => ({ id: `agenda-${k}`, name: k, "aria-invalid": errores[k] ? true : undefined, "aria-describedby": errores[k] ? `agenda-error-${k}` : undefined });
  const error = (k: "nombre" | "interes" | "franjas") =>
    errores[k] ? (
      <p className="error" id={`agenda-error-${k}`}>
        <Icono nombre="aviso" width={16} height={16} />
        {t.errores[k]}
      </p>
    ) : null;
  const req = <span className="req" aria-hidden="true">{" *"}</span>;
  const reqSr = <span className="sr-only">{` (${c.obligatorio})`}</span>;

  return (
    <form className="formulario" noValidate onSubmit={alEnviar} aria-describedby="agenda-aviso" data-prueba="formulario-agenda">
      <p id="agenda-aviso" className="ayuda" style={{ margin: 0, color: "var(--texto-2)" }}>
        {t.aviso}
      </p>
      {lista.length > 0 ? (
        <div className="resumen-errores" tabIndex={-1} ref={resumenRef} role="alert" data-prueba="agenda-errores">
          <h3>{t.errores.resumen}</h3>
          <ul>
            {lista.map((k) => (
              <li key={k}>
                <a href={k === "franjas" ? "#agenda-fecha-0" : `#agenda-${k}`}>{t.errores[k]}</a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="fila-2">
        <div className="campo">
          <label htmlFor="agenda-nombre">
            {c.nombre}
            {req}
            {reqSr}
          </label>
          <input type="text" autoComplete="name" {...props("nombre")} />
          {error("nombre")}
        </div>
        <div className="campo">
          <label htmlFor="agenda-empresa">{c.empresa}</label>
          <input type="text" autoComplete="organization" id="agenda-empresa" name="empresa" />
        </div>
      </div>
      <div className="fila-2">
        <div className="campo">
          <label htmlFor="agenda-interes">
            {c.interes}
            {req}
            {reqSr}
          </label>
          <select defaultValue="" {...props("interes")}>
            <option value="" disabled>
              {c.seleccionar}
            </option>
            {Object.entries(t.intereses).map(([id, texto]) => (
              <option key={id} value={id}>
                {texto}
              </option>
            ))}
          </select>
          {error("interes")}
        </div>
        <div className="campo">
          <label htmlFor="agenda-canal">{c.canal}</label>
          <select id="agenda-canal" name="canal" defaultValue="videollamada">
            {(Object.entries(t.canales) as [Canal, string][]).map(([id, texto]) => (
              <option key={id} value={id}>
                {texto}
              </option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="agenda-franjas">
        <legend>
          {c.franjas}
          {req}
          {reqSr}
        </legend>
        <p className="ayuda">{t.zonaHoraria}</p>
        {FRANJAS.map((k) => (
          <div className="fila-2 agenda-franja" key={k}>
            <div className="campo">
              <label htmlFor={`agenda-fecha-${k}`}>{`${c.franja} ${k + 1}: ${c.fecha}`}</label>
              <input type="date" id={`agenda-fecha-${k}`} name={`fecha-${k}`} aria-invalid={k === 0 && errores.franjas ? true : undefined} aria-describedby={k === 0 && errores.franjas ? "agenda-error-franjas" : undefined} />
            </div>
            <div className="campo">
              <label htmlFor={`agenda-hora-${k}`}>{`${c.franja} ${k + 1}: ${c.hora}`}</label>
              <input type="time" id={`agenda-hora-${k}`} name={`hora-${k}`} />
            </div>
          </div>
        ))}
        {error("franjas")}
      </fieldset>
      <div className="agenda-botones">
        <button type="submit" name="destino" value="correo" className="btn btn-primario" disabled={!ventas}>
          <Icono nombre="correo" />
          {t.botonCorreo}
        </button>
        <button type="submit" name="destino" value="whatsapp" className="btn btn-secundario">
          <Icono nombre="mensaje" />
          {t.botonWhatsapp}
        </button>
      </div>
      <p className="capa-privacidad">
        {t.privacidad} <a href={t.enlacePrivacidad}>{t.textoEnlacePrivacidad}</a>.
      </p>
    </form>
  );
}
