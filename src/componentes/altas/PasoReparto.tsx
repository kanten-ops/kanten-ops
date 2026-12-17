"use client";

// Paso «Reparto» de la importación: a qué empresa y sede va cada fila o grupo de filas. Cuatro maneras:
// todas a un destino, según el valor de una columna, por tramos de filas o a partes iguales.
import Aviso from "@/componentes/ui/Aviso";
import type { EmpresaDestino } from "@/altas/cliente-altas";
import type { TablaLeida } from "@/altas/lector";
import { claveValor, valoresDistintos, type BorradorReparto, type ModoReparto } from "@/altas/reparto";
import estilos from "./altas.module.css";

const MODOS: { id: ModoReparto; titulo: string; ayuda: string }[] = [
  { id: "una", titulo: "Todas a un destino", ayuda: "Todas las filas van a la misma sede." },
  { id: "columna", titulo: "Según una columna", ayuda: "Cada valor de la columna (por ejemplo la compañía o una etiqueta) va a un destino." },
  { id: "rangos", titulo: "Por tramos de filas", ayuda: "De la fila 2 a la 500 a un destino, de la 501 a la 900 a otro." },
  { id: "equitativo", titulo: "A partes iguales", ayuda: "Una fila a cada destino, por turnos." },
];

function SelectorDestino({ empresas, valor, onChange, etiqueta, vacio }: { empresas: EmpresaDestino[]; valor: string; onChange: (v: string) => void; etiqueta: string; vacio: string }) {
  return (
    <select aria-label={etiqueta} value={valor} onChange={(e) => onChange(e.target.value)} style={{ width: "auto", minWidth: 220, maxWidth: "100%" }}>
      <option value="">{vacio}</option>
      {empresas.map((e) =>
        e.id === "" ? (
          e.sedes.map((s) => <option key={s.id} value={`|${s.id}`}>{s.nombre}</option>)
        ) : (
          <optgroup key={e.id} label={e.nombre}>
            {e.sedes.length === 0 ? <option disabled>(sin sedes)</option> : e.sedes.map((s) => <option key={s.id} value={`${e.id}|${s.id}`}>{s.nombre}</option>)}
          </optgroup>
        ),
      )}
    </select>
  );
}

export function nombreDeDestino(empresas: readonly EmpresaDestino[], clave: string): string {
  const i = clave.indexOf("/");
  const e = empresas.find((x) => x.id === clave.slice(0, i));
  const s = e?.sedes.find((x) => x.id === clave.slice(i + 1));
  return e && s ? (e.id === "" ? s.nombre : `${e.nombre} · ${s.nombre}`) : clave;
}

export default function PasoReparto({
  tabla, empresas, borrador, onCambio, problemas, cuentas,
}: {
  tabla: TablaLeida;
  empresas: EmpresaDestino[];
  borrador: BorradorReparto;
  onCambio: (b: BorradorReparto) => void;
  problemas: string[];
  cuentas: { porDestino: Map<string, number>; sinDestino: number };
}) {
  const set = (p: Partial<BorradorReparto>) => onCambio({ ...borrador, ...p });
  const valores = borrador.modo === "columna" ? valoresDistintos(tabla, borrador.columna, 100) : [];
  const distintosTotal = borrador.modo === "columna" ? valoresDistintos(tabla, borrador.columna, 100000).length : 0;
  const filasTotal = tabla.filas.length;
  const hayDestinos = empresas.some((e) => e.sedes.length > 0);

  return (
    <div className="pila" data-testid="paso-reparto">
      {!hayDestinos ? <Aviso tipo="aviso">No hay ninguna sede a la que repartir. Crea las sedes antes de importar.</Aviso> : null}
      <fieldset className={estilos.modos}>
        <legend className="solo-lector">Cómo se reparten las filas</legend>
        {MODOS.map((m) => (
          <label key={m.id} className={estilos.modo} data-activo={borrador.modo === m.id}>
            <input type="radio" name="modo-reparto" value={m.id} checked={borrador.modo === m.id} onChange={() => set({ modo: m.id })} data-testid={`modo-${m.id}`} />
            <span><strong>{m.titulo}</strong><span className="suave pequeno" style={{ display: "block" }}>{m.ayuda}</span></span>
          </label>
        ))}
      </fieldset>

      {borrador.modo === "una" ? (
        <div className="campo">
          <label>Destino</label>
          <SelectorDestino empresas={empresas} valor={borrador.una} onChange={(v) => set({ una: v })} etiqueta="Destino de todas las filas" vacio="Elige una sede…" />
        </div>
      ) : null}

      {borrador.modo === "columna" ? (
        <div className="pila">
          <div className="campo">
            <label htmlFor="col-reparto">Columna que decide el destino</label>
            <select id="col-reparto" value={borrador.columna} onChange={(e) => set({ columna: Number(e.target.value), porValor: {} })} style={{ width: "auto" }}>
              {tabla.cabeceras.map((c, i) => <option key={i} value={i}>{c || `Columna ${i + 1}`}</option>)}
            </select>
          </div>
          <div className={estilos.envoltorio}>
            <table className="tabla" data-testid="tabla-valores">
              <thead><tr><th>Valor</th><th>Filas</th><th>Va a…</th></tr></thead>
              <tbody>
                {valores.map((v) => (
                  <tr key={v.clave}>
                    <td>{v.texto}</td>
                    <td>{v.n}</td>
                    <td><SelectorDestino empresas={empresas} valor={borrador.porValor[v.clave] ?? ""} onChange={(d) => set({ porValor: { ...borrador.porValor, [claveValor(v.texto)]: d } })} etiqueta={`Destino de «${v.texto}»`} vacio="No importar" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {distintosTotal > valores.length ? <p className="suave pequeno">Hay {distintosTotal} valores distintos; se muestran los {valores.length} más frecuentes. Los demás van al destino «Los demás».</p> : null}
          <div className="campo">
            <label>Los demás valores</label>
            <SelectorDestino empresas={empresas} valor={borrador.resto} onChange={(v) => set({ resto: v })} etiqueta="Destino de los demás valores" vacio="No importar" />
          </div>
        </div>
      ) : null}

      {borrador.modo === "rangos" ? (
        <div className="pila">
          {borrador.rangos.map((r, i) => (
            <div key={i} className="fila-envuelta" data-testid="rango">
              <label className="fila">Desde la fila <input type="number" min={2} max={filasTotal + 1} value={r.desde} onChange={(e) => set({ rangos: borrador.rangos.map((x, k) => (k === i ? { ...x, desde: e.target.value } : x)) })} style={{ width: 90 }} aria-label={`Tramo ${i + 1}: desde`} /></label>
              <label className="fila">hasta <input type="number" min={2} max={filasTotal + 1} value={r.hasta} onChange={(e) => set({ rangos: borrador.rangos.map((x, k) => (k === i ? { ...x, hasta: e.target.value } : x)) })} style={{ width: 90 }} aria-label={`Tramo ${i + 1}: hasta`} /></label>
              <SelectorDestino empresas={empresas} valor={r.destino} onChange={(d) => set({ rangos: borrador.rangos.map((x, k) => (k === i ? { ...x, destino: d } : x)) })} etiqueta={`Destino del tramo ${i + 1}`} vacio="No importar" />
              {borrador.rangos.length > 1 ? <button className="btn btn-s" onClick={() => set({ rangos: borrador.rangos.filter((_, k) => k !== i) })}>Quitar</button> : null}
            </div>
          ))}
          <div><button className="btn btn-s" onClick={() => set({ rangos: [...borrador.rangos, { desde: "", hasta: "", destino: "" }] })}>Añadir tramo</button></div>
          <p className="suave pequeno">La fila 1 es la cabecera: los datos empiezan en la 2 y terminan en la {filasTotal + 1}.</p>
          <div className="campo">
            <label>Las filas fuera de los tramos</label>
            <SelectorDestino empresas={empresas} valor={borrador.resto} onChange={(v) => set({ resto: v })} etiqueta="Destino de las filas fuera de los tramos" vacio="No importar" />
          </div>
        </div>
      ) : null}

      {borrador.modo === "equitativo" ? (
        <div className="pila">
          {borrador.equitativo.map((d, i) => (
            <div key={i} className="fila-envuelta">
              <SelectorDestino empresas={empresas} valor={d} onChange={(v) => set({ equitativo: borrador.equitativo.map((x, k) => (k === i ? v : x)) })} etiqueta={`Destino ${i + 1}`} vacio="Elige una sede…" />
              {borrador.equitativo.length > 1 ? <button className="btn btn-s" onClick={() => set({ equitativo: borrador.equitativo.filter((_, k) => k !== i) })}>Quitar</button> : null}
            </div>
          ))}
          <div><button className="btn btn-s" onClick={() => set({ equitativo: [...borrador.equitativo, ""] })}>Añadir destino</button></div>
        </div>
      ) : null}

      {problemas.map((p) => <Aviso key={p} tipo="aviso">{p}</Aviso>)}

      <div className={estilos.cifras} data-testid="cuentas-reparto">
        {[...cuentas.porDestino.entries()].map(([k, n]) => (
          <div key={k} className={estilos.cifra} data-tipo="ok"><span>{nombreDeDestino(empresas, k)}</span><strong data-destino={k}>{n}</strong></div>
        ))}
        <div className={estilos.cifra} data-tipo={cuentas.sinDestino > 0 ? "aviso" : undefined}><span>Sin destino (no se importan)</span><strong data-testid="n-sin-destino">{cuentas.sinDestino}</strong></div>
      </div>
    </div>
  );
}
