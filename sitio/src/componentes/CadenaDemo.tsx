"use client";

// Demostración del encadenado de huellas. Las huellas son SHA-256 reales, calculadas al compilar
// (src/lib/cadena.ts) sobre los cuatro eventos ficticios del día, en dos versiones: el registro tal
// cual y el registro con la hora de la ronda cambiada. Aquí solo se alterna entre las dos.
import { useState } from "react";

export type FilaCadena = { tipo: string; hora: string; lugar: string; anterior: string; propia: string };
export type TextosCadena = {
  titulo: string;
  columnas: { hora: string; evento: string; anterior: string; propia: string };
  alterar: string;
  restaurar: string;
  bien: string;
  mal: string;
  cambio: string;
  noEncaja: string;
};

export default function CadenaDemo({ original, alterada, t }: { original: FilaCadena[]; alterada: FilaCadena[]; t: TextosCadena }) {
  const [rota, setRota] = useState(false);
  const filas = rota ? alterada : original;
  return (
    <div className="cadena" data-rota={rota ? "1" : "0"}>
      <table className="cadena-tabla">
        <caption className="sr-only">{t.titulo}</caption>
        <thead>
          <tr>
            <th scope="col">{t.columnas.hora}</th>
            <th scope="col">{t.columnas.evento}</th>
            <th scope="col">{t.columnas.anterior}</th>
            <th scope="col">{t.columnas.propia}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f, n) => {
            const o = original[n];
            const cambia = rota && o !== undefined && f.propia !== o.propia;
            // Un evento deja de encajar cuando la huella anterior que guarda ya no es la del evento previo.
            const previa = n > 0 ? filas[n - 1]?.propia : undefined;
            const suelto = rota && previa !== undefined && f.anterior !== previa;
            return (
              <tr key={f.tipo} data-estado={cambia ? "cambia" : suelto ? "suelto" : "bien"}>
                <td className="mono">{f.hora}</td>
                <th scope="row">
                  {f.tipo}
                  <small>{f.lugar}</small>
                </th>
                <td className="mono">
                  <code>{f.anterior}</code>
                  {suelto ? <span className="marca">{t.noEncaja}</span> : null}
                </td>
                <td className="mono">
                  <code>{f.propia}</code>
                  {cambia ? <span className="marca">{t.cambio}</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="cadena-pie">
        <p className="cadena-veredicto" role="status">
          {rota ? t.mal : t.bien}
        </p>
        <button type="button" className="btn btn-secundario" aria-pressed={rota} onClick={() => setRota((r) => !r)}>
          {rota ? t.restaurar : t.alterar}
        </button>
      </div>
    </div>
  );
}
