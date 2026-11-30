"use client";

// Formulario del programa de pilotos. Valida en el navegador y NO envía nada:
// no tiene action, no hace peticiones de red y no guarda nada en el dispositivo.
import { useRef, useState, type FormEvent } from "react";
import { Icono } from "./Iconos";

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

export default function FormularioPiloto({ t }: { t: TextosFormulario }) {
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [intentado, setIntentado] = useState(false);
  const [exito, setExito] = useState(false);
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
      privacidad: f.get("privacidad") === "si",
    };
  }

  function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); // En esta maqueta no se envía nada.
    const nuevos = validar(leer(ev.currentTarget), t.errores);
    setErrores(nuevos);
    setIntentado(true);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => resumenRef.current?.focus());
      return;
    }
    setExito(true);
    requestAnimationFrame(() => exitoRef.current?.focus());
  }

  function revalidar() {
    if (intentado && formRef.current) setErrores(validar(leer(formRef.current), t.errores));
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
        <button type="submit" className="btn btn-primario">
          {c.enviar}
          <Icono nombre="flecha" />
        </button>
      </div>
      <p className="capa-privacidad">{t.privacidadCapa}</p>
    </form>
  );
}
