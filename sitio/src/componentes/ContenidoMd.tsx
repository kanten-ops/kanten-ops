import type { ReactNode } from "react";
import { trocear, type Bloque } from "../lib/md";

// Dibuja los bloques de src/lib/md.ts con elementos propios del sitio. Todo el texto se escribe como texto de
// React, sin HTML en bruto. Los campos entre corchetes se resaltan y las marcas de fuente V, R y NV se muestran como etiquetas.
export function Texto({ texto }: { texto: string }) {
  return (
    <>
      {trocear(texto).map((t, i) => {
        if (t.t === "b") return <strong key={i}>{t.v}</strong>;
        if (t.t === "i") return <em key={i}>{t.v}</em>;
        if (t.t === "campo") return (
          <span key={i} className="rg-campo">
            [{t.v}]
          </span>
        );
        if (t.t === "marca") return (
          <span key={i} className="rg-marca" data-marca={t.v.startsWith("NV") ? "NV" : t.v.slice(0, 1)}>
            {t.v}
          </span>
        );
        return t.v;
      })}
    </>
  );
}

export function Bloques({ bloques, nivelBase = 3 }: { bloques: Bloque[]; nivelBase?: number }): ReactNode {
  return (
    <>
      {bloques.map((b, i) => {
        switch (b.t) {
          case "h": {
            const n = Math.min(6, Math.max(nivelBase, b.n + nivelBase - 3)) as 3 | 4 | 5 | 6;
            const H = `h${n}` as "h3" | "h4" | "h5" | "h6";
            return (
              <H key={i}>
                <Texto texto={b.texto} />
              </H>
            );
          }
          case "p":
            return (
              <p key={i}>
                <Texto texto={b.texto} />
              </p>
            );
          case "ul":
            return (
              <ul key={i}>
                {b.items.map((x, j) => (
                  <li key={j}>
                    <Texto texto={x} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {b.items.map((x, j) => (
                  <li key={j}>
                    <Texto texto={x} />
                  </li>
                ))}
              </ol>
            );
          case "tabla": {
            const vacia = b.cabecera.every((c) => c === "");
            return (
              <div className="tabla-envoltura rg-tabla" key={i} tabIndex={0} role="region" aria-label="Tabla desplazable">
                <table>
                  {vacia ? null : (
                    <thead>
                      <tr>
                        {b.cabecera.map((c, j) => (
                          <th key={j} scope="col">
                            <Texto texto={c} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {b.filas.map((f, j) => (
                      <tr key={j}>
                        {f.map((c, k) =>
                          k === 0 ? (
                            <th key={k} scope="row">
                              <Texto texto={c} />
                            </th>
                          ) : (
                            <td key={k}>
                              <Texto texto={c} />
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          case "cita":
            return (
              <blockquote key={i} className="rg-cita">
                <Bloques bloques={b.bloques} nivelBase={nivelBase} />
              </blockquote>
            );
          default:
            return <hr key={i} />;
        }
      })}
    </>
  );
}
