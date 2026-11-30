"use client";

// Formulario del programa de pilotos. Valida en el navegador y no tiene action ni hace peticiones de red.
//   modo "maqueta" (prototipo privado): no envía nada.
//   modo "correo" (modo público): con un contacto configurado (KANTEN_CONTACTO) abre el programa de
//   correo del visitante con un mailto: ya redactado; sin contacto muestra un aviso y el botón queda
//   desactivado. En ningún modo se guarda nada en el sitio ni en el dispositivo.
import { useRef, useState, type FormEvent } from "react";
import { Icono } from "./Iconos";
import { construirCorreo, type TextosCorreo } from "../lib/correo";

export type TextosFormulario = {
  campos: {
    nombre: string; correo: string; empresa: string; sector: string; sectorOpciones: string[]; centros: string; centrosOpciones: string[];
    mensaje: string; origen: string; privacidad: string; enviar: string; seleccionar: string; obligatorio: string;
  };
  errores: Record<"resumen" | "nombre" | "correo" | "correoPersonal" | "empresa" | "sector" | "centros" | "mensaje" | "privacidad", string>;
  formTexto: string;
  privacidadCapa: string;
  exitoTitulo: string;
  exitoTexto: string;
  otraVez: string;
  enlacePrivacidad: string;
  textoEnlacePrivacidad: string;
  correo: TextosCorreo & {
    enviar: string; pendienteTitulo: string; pendienteTexto: string; avisoPrivacidad: string; listoTitulo: string; listoTexto: string;
    abrirCorreo: string; direccion: string; textoMensaje: string; volver: string;
  };
};

type Campo = "nombre" | "correo" | "empresa" | "sector" | "centros" | "mensaje" | "privacidad";
const ORDEN: Campo[] = ["nombre", "correo", "empresa", "sector", "centros", "mensaje", "privacidad"];
// Servicios de correo gratuitos habituales: se pide un correo profesional.
const GRATUITOS = new Set(["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.es", "icloud.com", "live.com", "hotmail.es", "outlook.es", "protonmail.com", "gmx.com", "aol.com"]);
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validar(d: Record<string, string | boolean>, e: TextosFormulario["errores"]) {
  const errores: Partial<Record<Campo, string>> = {};
  const texto = (k: string) => String(d[k] ?? "").trim();
  if (texto("nombre").length < 2) errores.nombre = e.nombre;
  const correo = texto("correo").toLowerCase();
  if (!FORMATO_CORREO.test(correo)) errores.correo = e.correo;
  else if (GRATUITOS.has(correo.split("@")[1] ?? "")) errores.correo = e.correoPersonal;
  if (texto("empresa").length < 2) errores.empresa = e.empresa;
  if (!texto("sector")) errores.sector = e.sector;
  if (!texto("centros")) errores.centros = e.centros;
  if (texto("mensaje").length > 1000) errores.mensaje = e.mensaje;
  if (d.privacidad !== true) errores.privacidad = e.privacidad;
  return errores;
}

export default function FormularioPiloto({ t, modo = "maqueta", contacto = null }: { t: TextosFormulario; modo?: "maqueta" | "correo"; contacto?: string | null }) {
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [intentado, setIntentado] = useState(false);
  const [exito, setExito] = useState(false);
  const [correo, setCorreo] = useState<{ href: string; cuerpo: string } | null>(null);
  const sinCanal = modo === "correo" && !contacto;
  const resumenRef = useRef<HTMLDivElement>(null);
  const exitoRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function leer(form: HTMLFormElement) {
    const f = new FormData(form);
    return {
      nombre: String(f.get("nombre") ?? ""),
      correo: String(f.get("correo") ?? ""),
      empresa: String(f.get("empresa") ?? ""),
      sector: String(f.get("sector") ?? ""),
      centros: String(f.get("centros") ?? ""),
      mensaje: String(f.get("mensaje") ?? ""),
      origen: String(f.get("origen") ?? ""),
      privacidad: f.get("privacidad") === "si",
    };
  }

  function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); // El formulario nunca envía nada por red.
    if (sinCanal) return;
    const datos = leer(ev.currentTarget);
    const nuevos = validar(datos, t.errores);
    setErrores(nuevos);
    setIntentado(true);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => resumenRef.current?.focus());
      return;
    }
    if (modo === "correo" && contacto) {
      const { href, cuerpo } = construirCorreo(contacto, datos, t.correo);
      setCorreo({ href, cuerpo });
      setExito(true);
      requestAnimationFrame(() => exitoRef.current?.focus());
      window.location.assign(href); // abre el programa de correo del visitante
      return;
    }
    setExito(true);
    requestAnimationFrame(() => exitoRef.current?.focus());
  }

  function revalidar() {
    if (intentado && formRef.current) setErrores(validar(leer(formRef.current), t.errores));
  }

  if (exito && correo && contacto) {
    return (
      <div className="exito" ref={exitoRef} tabIndex={-1} role="status" data-prueba="correo-listo">
        <Icono nombre="check" />
        <h3>{t.correo.listoTitulo}</h3>
        <p>{t.correo.listoTexto}</p>
        <p>
          {t.correo.direccion}: <strong data-prueba="direccion-contacto">{contacto}</strong>
        </p>
        <div className="campo">
          <label htmlFor="texto-correo">{t.correo.textoMensaje}</label>
          <textarea id="texto-correo" readOnly rows={8} value={correo.cuerpo} />
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <a className="btn btn-primario" href={correo.href} data-prueba="enlace-mailto">
            {t.correo.abrirCorreo}
          </a>
          <button
            type="button"
            className="btn btn-secundario"
            onClick={() => {
              setExito(false);
              setCorreo(null);
              setIntentado(false);
              setErrores({});
            }}
          >
            {t.correo.volver}
          </button>
        </div>
        <p className="ayuda" style={{ margin: 0, color: "var(--texto-2)" }}>
          {t.correo.avisoPrivacidad}
        </p>
      </div>
    );
  }

  if (exito) {
    return (
      <div className="exito" ref={exitoRef} tabIndex={-1} role="status" data-prueba="exito">
        <Icono nombre="check" />
        <h3>{t.exitoTitulo}</h3>
        <p>{t.exitoTexto}</p>
        <div>
          <button
            type="button"
            className="btn btn-secundario"
            onClick={() => {
              setExito(false);
              setIntentado(false);
              setErrores({});
            }}
          >
            {t.otraVez}
          </button>
        </div>
      </div>
    );
  }

  const c = t.campos;
  const lista = ORDEN.filter((k) => errores[k]);
  const props = (k: Campo) => ({
    id: `campo-${k}`,
    name: k,
    "aria-invalid": errores[k] ? true : undefined,
    "aria-describedby": errores[k] ? `error-${k}` : undefined,
  });
  const error = (k: Campo) =>
    errores[k] ? (
      <p className="error" id={`error-${k}`}>
        <Icono nombre="aviso" width={16} height={16} />
        {errores[k]}
      </p>
    ) : null;
  const req = (
    <span className="req" aria-hidden="true">
      {" *"}
    </span>
  );
  const reqSr = <span className="sr-only">{` (${c.obligatorio})`}</span>;

  return (
    <form className="formulario" noValidate onSubmit={alEnviar} onChange={revalidar} ref={formRef} aria-describedby="form-texto" data-prueba="formulario">
      <p id="form-texto" className="ayuda" style={{ margin: 0, color: "var(--texto-2)" }}>
        {t.formTexto}
      </p>
      {sinCanal ? (
        <div className="banda-borrador" role="note" data-prueba="contacto-pendiente" style={{ marginBottom: 0 }}>
          <Icono nombre="aviso" />
          <div>
            <strong>{t.correo.pendienteTitulo}</strong>
            <br />
            <span style={{ fontWeight: 400 }}>{t.correo.pendienteTexto}</span>
          </div>
        </div>
      ) : null}
      {lista.length > 0 ? (
        <div className="resumen-errores" tabIndex={-1} ref={resumenRef} role="alert" data-prueba="resumen-errores">
          <h3>{t.errores.resumen}</h3>
          <ul>
            {lista.map((k) => (
              <li key={k}>
                <a href={`#campo-${k}`}>{errores[k]}</a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="fila-2">
        <div className="campo">
          <label htmlFor="campo-nombre">
            {c.nombre}
            {req}
            {reqSr}
          </label>
          <input type="text" autoComplete="name" required {...props("nombre")} />
          {error("nombre")}
        </div>
        <div className="campo">
          <label htmlFor="campo-correo">
            {c.correo}
            {req}
            {reqSr}
          </label>
          <input type="email" autoComplete="email" inputMode="email" required {...props("correo")} />
          {error("correo")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor="campo-empresa">
          {c.empresa}
          {req}
          {reqSr}
        </label>
        <input type="text" autoComplete="organization" required {...props("empresa")} />
        {error("empresa")}
      </div>
      <div className="fila-2">
        <div className="campo">
          <label htmlFor="campo-sector">
            {c.sector}
            {req}
            {reqSr}
          </label>
          <select required defaultValue="" {...props("sector")}>
            <option value="" disabled>
              {c.seleccionar}
            </option>
            {c.sectorOpciones.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          {error("sector")}
        </div>
        <div className="campo">
          <label htmlFor="campo-centros">
            {c.centros}
            {req}
            {reqSr}
          </label>
          <select required defaultValue="" {...props("centros")}>
            <option value="" disabled>
              {c.seleccionar}
            </option>
            {c.centrosOpciones.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          {error("centros")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor="campo-mensaje">{c.mensaje}</label>
        <textarea maxLength={1200} {...props("mensaje")} />
        {error("mensaje")}
      </div>
      <div className="campo">
        <label htmlFor="campo-origen">{c.origen}</label>
        <input type="text" id="campo-origen" name="origen" />
      </div>
      <div className="campo">
        <div className="campo-check">
          <input type="checkbox" value="si" required {...props("privacidad")} />
          <label htmlFor="campo-privacidad" style={{ fontWeight: 400 }}>
            {c.privacidad}
            {req}
            {reqSr}
          </label>
        </div>
        {error("privacidad")}
        <p className="ayuda">
          <a href={t.enlacePrivacidad}>{t.textoEnlacePrivacidad}</a>
        </p>
      </div>
      <div>
        <button type="submit" className="btn btn-primario" disabled={sinCanal}>
          {modo === "correo" ? t.correo.enviar : c.enviar}
          <Icono nombre="flecha" />
        </button>
      </div>
      {modo === "correo" ? (
        <p className="capa-privacidad" data-prueba="aviso-privacidad-correo">
          {t.correo.avisoPrivacidad}
        </p>
      ) : null}
      <p className="capa-privacidad">{t.privacidadCapa}</p>
    </form>
  );
}
