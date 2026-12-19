"use client";

// Calculadora de hardware para una instalación en varias sedes. Todo ocurre en el navegador con las cifras de
// src/datos/hardware.json: no guarda nada, no envía nada y no carga recursos de terceros.
import { useId, useState } from "react";
import { calcularHardware, normalizar, type DatosHardware, type EntradaHardware, type Modalidad } from "../lib/hardware";
import { euros } from "../lib/precios";

export type TextosCalculadoraHardware = {
  titulo: string;
  sedes: string;
  puntos: string;
  tarjetas: string;
  placa: string;
  equipo: string;
  equipoNinguno: string;
  equiposPorSede: string;
  modalidad: string;
  modalidades: Record<Modalidad, string>;
  instalacion: string;
  instalaciones: Record<"autoservicio" | "presencial", string>;
  puntual: string;
  cuota: string;
  sinCuota: string;
  permanencia: string;
  desglose: string;
  concepto: string;
  cantidad: string;
  unitario: string;
  total: string;
  alMes: string;
  comparacionTitulo: string;
  comparacionCompra: string;
  comparacionAlquiler: string;
  bonificacion: string;
  presupuesto: string;
};

const aEntrada = (e: EntradaHardware): Record<keyof EntradaHardware, string> => ({
  sedes: String(e.sedes), puntosPorSede: String(e.puntosPorSede), tarjetas: String(e.tarjetas), placa: e.placa,
  equipo: e.equipo, equiposPorSede: String(e.equiposPorSede), modalidad: e.modalidad, instalacion: e.instalacion,
});

export default function CalculadoraHardware({ datos, ejemplo, t, hrefPresupuesto, iva, nota }: { datos: DatosHardware; ejemplo: EntradaHardware; t: TextosCalculadoraHardware; hrefPresupuesto: string; iva: string; nota: { titulo: string; texto: string } }) {
  const id = useId();
  const [v, setV] = useState(aEntrada(ejemplo));
  const poner = (k: keyof EntradaHardware) => (e: { target: { value: string } }) => setV((a) => ({ ...a, [k]: e.target.value }));
  const e = normalizar(datos, v as unknown as Partial<EntradaHardware>);
  const r = calcularHardware(datos, e);
  const conEquipo = e.equipo !== "ninguno" && e.equiposPorSede > 0;
  const comprando = calcularHardware(datos, { ...e, modalidad: "compra" });
  const alquilando = calcularHardware(datos, { ...e, modalidad: e.modalidad === "compra" ? "alquiler24" : e.modalidad });
  const placas = datos.articulos.filter((a) => a.tipo === "placa");
  const equipos = datos.articulos.filter((a) => a.tipo === "equipo");
  const num = (k: keyof EntradaHardware, etiqueta: string, max: number, min = 0, desactivado = false) => (
    <div className="hw-campo">
      <label htmlFor={`${id}-${k}`}>{etiqueta}</label>
      <input id={`${id}-${k}`} type="number" inputMode="numeric" min={min} max={max} step={1} value={v[k]} disabled={desactivado} onChange={poner(k)} />
    </div>
  );
  return (
    <div className="hw-calc">
      <div className="hw-entradas">
        <h3>{t.titulo}</h3>
        <div className="hw-rejilla">
          {num("sedes", t.sedes, datos.limites.sedes, 1)}
          {num("puntosPorSede", t.puntos, datos.limites.puntosPorSede)}
          {num("tarjetas", t.tarjetas, datos.limites.tarjetas)}
          <div className="hw-campo">
            <label htmlFor={`${id}-placa`}>{t.placa}</label>
            <select id={`${id}-placa`} value={e.placa} onChange={poner("placa")}>
              {placas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({euros(p.venta, 2)})
                </option>
              ))}
            </select>
          </div>
          <div className="hw-campo">
            <label htmlFor={`${id}-equipo`}>{t.equipo}</label>
            <select id={`${id}-equipo`} value={e.equipo} onChange={poner("equipo")}>
              <option value="ninguno">{t.equipoNinguno}</option>
              {equipos.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.nombre}
                </option>
              ))}
            </select>
          </div>
          {num("equiposPorSede", t.equiposPorSede, datos.limites.equiposPorSede, 0, e.equipo === "ninguno")}
          <div className="hw-campo">
            <label htmlFor={`${id}-modalidad`}>{t.modalidad}</label>
            <select id={`${id}-modalidad`} value={e.modalidad} disabled={!conEquipo} onChange={poner("modalidad")}>
              {(["compra", "alquiler24", "alquiler36"] as Modalidad[]).map((m) => (
                <option key={m} value={m}>
                  {t.modalidades[m]}
                </option>
              ))}
            </select>
          </div>
          <div className="hw-campo">
            <label htmlFor={`${id}-instalacion`}>{t.instalacion}</label>
            <select id={`${id}-instalacion`} value={e.instalacion} onChange={poner("instalacion")}>
              {(["autoservicio", "presencial"] as const).map((m) => (
                <option key={m} value={m}>
                  {t.instalaciones[m]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="resultado hw-resultado" aria-live="polite">
        <span>{t.puntual}</span>
        <span className="total" data-prueba="hw-puntual">
          {euros(r.puntual, r.puntual % 1 ? 2 : 0)}
        </span>
        <span>
          {t.cuota}{" "}
          <span className="por" data-prueba="hw-cuota">
            {r.cuotaMes > 0 ? euros(r.cuotaMes, 2) : t.sinCuota}
          </span>
        </span>
        {r.permanencia > 0 ? <span>{t.permanencia.replace("{meses}", String(r.permanencia))}</span> : null}
        {r.descuentoInstalacion > 0 ? <span>{t.bonificacion.replace("{pct}", String(Math.round(r.descuentoInstalacion * 100)))}</span> : null}
        {conEquipo ? (
          <span className="hw-comp">
            <b>{t.comparacionTitulo}</b>
            <br />
            {t.comparacionCompra} <span className="por">{euros(comprando.coste36, 2)}</span>
            <br />
            {t.comparacionAlquiler} <span className="por">{euros(alquilando.coste36, 2)}</span>
          </span>
        ) : null}
        <span style={{ fontSize: "0.85rem", marginTop: 8 }}>{iva}.</span>
        <aside className="nota-hw nota-hw-calc" data-nota-hardware="" aria-label={nota.titulo}>
          <p>
            <b>{nota.titulo}.</b> {nota.texto}
          </p>
        </aside>
        <a className="btn btn-primario hw-presupuesto" href={hrefPresupuesto}>
          {t.presupuesto}
        </a>
      </div>

      <div className="hw-desglose">
        <h3>{t.desglose}</h3>
        <div className="tabla-envoltura" tabIndex={0} role="region" aria-label={t.desglose}>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.concepto}</th>
                <th scope="col">{t.cantidad}</th>
                <th scope="col">{t.unitario}</th>
                <th scope="col">{t.total}</th>
              </tr>
            </thead>
            <tbody>
              {r.lineas.map((l) => (
                <tr key={l.id}>
                  <th scope="row">{l.nombre}</th>
                  <td>{l.cantidad}</td>
                  <td>{euros(l.unitario, 2)}</td>
                  <td>
                    {euros(l.total, 2)}
                    {l.recurrente ? <small> {t.alMes}</small> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
