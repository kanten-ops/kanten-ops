"use client";

// Calculadora de precios de ejemplo. Lee las cifras de src/datos/precios.json y calcula en el navegador.
import { useId, useState } from "react";
import { calcular, euros, modalidadDe, type DatosPrecios } from "../lib/precios";

export type TextosCalculadora = {
  plan: string;
  modalidad: string;
  trabajadores: string;
  complementos: string;
  instalacion: string;
  totalPeriodo: string;
  porMes: string;
  porTrabajador: string;
  porTrabajadorSufijo: string;
  unico: string;
  ajuste: string;
  permanencia: string;
  incluida: string;
  periodos: Record<string, string>;
  pagos: Record<string, string>;
  aviso: string;
};

export default function Calculadora({ datos, t }: { datos: DatosPrecios; t: TextosCalculadora }) {
  const de = datos.planes.filter((p) => p.id !== "gratis");
  const [plan, setPlan] = useState(datos.ejemplo.plan);
  const [modalidad, setModalidad] = useState(datos.ejemplo.modalidad);
  const [trabajadores, setTrabajadores] = useState(datos.ejemplo.trabajadores);
  const [complementos, setComplementos] = useState<string[]>([]);
  const [instalacion, setInstalacion] = useState("autoservicio");
  const id = useId();
  const permitidas = datos.modalidades.filter((m) => (m.planes as string[]).includes(plan));
  const mod = permitidas.some((m) => m.id === modalidad) ? modalidad : permitidas[0]!.id;
  const r = calcular(datos, plan, mod, trabajadores, complementos, instalacion);
  const m = modalidadDe(datos, mod);
  const permanencia = m.permanenciaMeses?.[plan] ?? 0;
  const instalaciones = datos.instalacion.filter((i) => i.id !== "presencial");

  return (
    <div className="calculadora">
      <div style={{ display: "grid", gap: 20 }}>
        <div className="campo-rango">
          <label htmlFor={`${id}-p`}>{t.plan}</label>
          <select id={`${id}-p`} value={plan} onChange={(e) => setPlan(e.target.value)}>
            {de.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} ({euros(p.precioTrabajadorMes, 2)})
              </option>
            ))}
          </select>
        </div>
        <div className="campo-rango">
          <label htmlFor={`${id}-m`}>{t.modalidad}</label>
          <select id={`${id}-m`} value={mod} onChange={(e) => setModalidad(e.target.value)}>
            {permitidas.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="campo-rango">
          <label htmlFor={`${id}-t`}>
            {t.trabajadores}
            <output htmlFor={`${id}-t`}>{trabajadores}</output>
          </label>
          <input id={`${id}-t`} type="range" min={1} max={600} step={1} value={trabajadores} onChange={(e) => setTrabajadores(Number(e.target.value))} />
        </div>
        <fieldset className="checks">
          <legend>{t.complementos}</legend>
          {datos.complementos.map((c) => (
            <label className="check" key={c.id}>
              <input
                type="checkbox"
                checked={complementos.includes(c.id)}
                onChange={(e) => setComplementos((l) => (e.target.checked ? [...l, c.id] : l.filter((x) => x !== c.id)))}
              />
              <span>
                {c.nombre} <span style={{ color: "var(--texto-2)" }}>(+{euros(c.precioMes)} por empresa y mes)</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="campo-rango">
          <label htmlFor={`${id}-i`}>{t.instalacion}</label>
          <select id={`${id}-i`} value={mod === "mensual" ? "autoservicio" : instalacion} disabled={mod === "mensual"} onChange={(e) => setInstalacion(e.target.value)}>
            {instalaciones.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="resultado" aria-live="polite">
        <span>{t.totalPeriodo.replace("{periodo}", t.periodos[m.id] ?? "")}</span>
        <span className="total">{euros(r.total, r.total % 1 ? 2 : 0)}</span>
        {r.ajuste > 0 ? <span>{t.ajuste.replace("{importe}", euros(r.ajuste, 2))}</span> : null}
        {m.mesesCubiertos > 1 ? (
          <span>
            {t.porMes} <span className="por">{euros(r.porMes, 2)}</span>
          </span>
        ) : null}
        <span>
          {t.porTrabajador} <span className="por">{euros(r.porTrabajador, 2)}</span> {t.porTrabajadorSufijo}
        </span>
        {r.instalacion > 0 ? (
          <span>
            {t.unico} <span className="por">{euros(r.instalacion)}</span>
          </span>
        ) : null}
        {r.instalacionIncluida ? (
          <span data-testid="instalacion-incluida">
            {t.incluida.replace("{paquete}", datos.instalacion.find((i) => i.id === r.instalacionIncluida!.id)?.nombre.toLowerCase() ?? "").replace("{pago}", t.pagos[m.id] ?? "").replace("{valor}", euros(r.instalacionIncluida.valor))}
          </span>
        ) : null}
        {permanencia > 0 ? <span>{t.permanencia.replace("{meses}", String(permanencia))}</span> : null}
        <span style={{ fontSize: "0.85rem", marginTop: 8 }}>
          {t.aviso}. {datos.iva}.
        </span>
      </div>
    </div>
  );
}
