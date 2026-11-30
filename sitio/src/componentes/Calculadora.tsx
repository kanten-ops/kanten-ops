"use client";

// Calculadora de precios de ejemplo. Lee las cifras de src/datos/precios.json y calcula en el navegador.
import { useId, useState } from "react";
import { calcular, euros, type DatosPrecios } from "../lib/precios";

export type TextosCalculadora = {
  centros: string;
  trabajadores: string;
  modulos: string;
  totalMes: string;
  porTrabajador: string;
  porTrabajadorSufijo: string;
  aviso: string;
};

export default function Calculadora({ datos, t }: { datos: DatosPrecios; t: TextosCalculadora }) {
  const [centros, setCentros] = useState(datos.ejemplo.centros);
  const [trabajadores, setTrabajadores] = useState(datos.ejemplo.trabajadores);
  const [modulos, setModulos] = useState<string[]>(datos.ejemplo.modulos);
  const id = useId();
  const r = calcular(datos, centros, trabajadores, modulos);

  return (
    <div className="calculadora">
      <div style={{ display: "grid", gap: 20 }}>
        <div className="campo-rango">
          <label htmlFor={`${id}-c`}>
            {t.centros}
            <output htmlFor={`${id}-c`}>{centros}</output>
          </label>
          <input id={`${id}-c`} type="range" min={1} max={80} value={centros} onChange={(e) => setCentros(Number(e.target.value))} />
        </div>
        <div className="campo-rango">
          <label htmlFor={`${id}-t`}>
            {t.trabajadores}
            <output htmlFor={`${id}-t`}>{trabajadores}</output>
          </label>
          <input id={`${id}-t`} type="range" min={1} max={600} step={1} value={trabajadores} onChange={(e) => setTrabajadores(Number(e.target.value))} />
        </div>
        <fieldset className="checks">
          <legend>{t.modulos}</legend>
          {datos.modulos.map((m) => (
            <label className="check" key={m.id}>
              <input
                type="checkbox"
                checked={modulos.includes(m.id)}
                onChange={(e) => setModulos((l) => (e.target.checked ? [...l, m.id] : l.filter((x) => x !== m.id)))}
              />
              <span>
                {m.nombre} <span style={{ color: "var(--texto-2)" }}>(+{euros(m.precioCentroMes)})</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="resultado" aria-live="polite">
        <span>{t.totalMes}</span>
        <span className="total">{euros(r.total)}</span>
        <span>
          {t.porTrabajador} <span className="por">{euros(r.porTrabajador, 2)}</span> {t.porTrabajadorSufijo}
        </span>
        <span style={{ fontSize: "0.85rem", marginTop: 8 }}>
          {t.aviso}. {datos.iva}.
        </span>
      </div>
    </div>
  );
}
