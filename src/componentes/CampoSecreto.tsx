"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type InputHTMLAttributes, type MouseEvent } from "react";
import { OBJETO_POR_TIPO, esSalidaReal, etiquetaOjo, tipoDeEntrada, usaMascaraCss, visibleTrasSalir, type TipoSecreto } from "../lib/campo-secreto";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** `contrasena` (por defecto) conserva lo que elija la persona; `codigo` se vuelve a ocultar al salir del campo. */
  tipo?: TipoSecreto;
  /** Palabra del botón del ojo si no es la del tipo: «clave» da «Mostrar clave». */
  objeto?: string;
};

let mascaraCss: boolean | null = null;
const alSuscribir = () => () => {};
const admiteMascara = (): boolean => {
  if (mascaraCss === null) mascaraCss = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("-webkit-text-security", "disc");
  return mascaraCss;
};

/**
 * Campo de contraseña o de código con botón de ojo para ver lo escrito. Es el único sitio donde la aplicación escribe un
 * campo secreto: el mismo `input` cambia de tipo sin volver a crearse, de modo que no pierde el foco, el valor ni el
 * cursor, y conserva `autoComplete`, `name` e `id` para que los gestores de contraseñas y el autocompletado sigan funcionando.
 * El botón no toma el foco al pulsarlo con el ratón o con el dedo, así que quien escribe puede seguir escribiendo.
 */
export default function CampoSecreto({ tipo = "contrasena", objeto, className, disabled, ...resto }: Props) {
  const [visible, setVisible] = useState(false);
  const mascara = useSyncExternalStore(alSuscribir, admiteMascara, () => false);
  const entrada = useRef<HTMLInputElement>(null);
  const cursor = useRef<{ desde: number | null; hasta: number | null } | null>(null);
  const palabra = objeto ?? OBJETO_POR_TIPO[tipo];

  // Cambiar el tipo de un campo con el foco puede mover el cursor en algunos navegadores: se devuelve a donde estaba.
  useLayoutEffect(() => {
    const c = cursor.current;
    cursor.current = null;
    const el = entrada.current;
    if (!c || !el || document.activeElement !== el || c.desde === null || c.hasta === null) return;
    try { el.setSelectionRange(c.desde, c.hasta); } catch { /* algunos tipos no admiten selección */ }
  }, [visible]);

  function alternar(e: MouseEvent<HTMLButtonElement>) {
    const el = entrada.current;
    if (el && document.activeElement === el) cursor.current = { desde: el.selectionStart, hasta: el.selectionEnd };
    setVisible((v) => !v);
    // Pulsado con ratón o dedo: el campo queda listo para seguir escribiendo. Con el teclado el foco se queda en el botón.
    if (e.detail > 0 && el && document.activeElement !== el) el.focus({ preventScroll: true });
  }

  function alSalir(e: FocusEvent<HTMLDivElement>) {
    if (!esSalidaReal((n) => e.currentTarget.contains(n as Node), e.relatedTarget)) return;
    setVisible((v) => visibleTrasSalir(tipo, v));
  }

  return (
    <div className={`secreto${tipo === "codigo" ? " secreto-codigo" : ""}`} onBlur={alSalir}>
      <input
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...resto}
        ref={entrada}
        type={tipoDeEntrada(tipo, visible, mascara)}
        className={[className, usaMascaraCss(tipo, visible, mascara) ? "secreto-oculto" : ""].filter(Boolean).join(" ") || undefined}
        disabled={disabled}
      />
      <button
        type="button"
        className="secreto-ojo"
        aria-label={etiquetaOjo(visible, palabra)}
        aria-pressed={visible}
        disabled={disabled}
        data-testid={resto.id ? `ojo-${resto.id}` : "ojo"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={alternar}
      >
        {visible ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M3 3l18 18" />
            <path d="M10.6 6.1A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.9M6.6 7.6A16.6 16.6 0 0 0 2.5 12S6 18 12 18c1.5 0 2.8-.4 4-.9" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6S2.5 12 2.5 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
