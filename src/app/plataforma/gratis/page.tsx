"use client";

// Panel de plataforma del plan Gratis: empresas activas y durmientes, conversión a plan de pago, tamaño y coste aproximados por
// empresa, alertas y política editable. Solo lo ve el superadministrador con segundo factor (la base lo impone también): ninguna
// empresa llega a esta pantalla ni a sus datos.
import { useCallback, useEffect, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";

interface Politica {
  dias_inactividad: number; dias_aviso: number; limite_empresas: number; modo_limite: "lista_espera" | "prueba"; prueba_dias: number;
  preguntas_ia_trabajador_mes: number; exigir_identificador_fiscal: boolean; alerta_db_pct: number; alerta_gratis_pct: number;
  db_incluida_mb: number; coste_db_gb_mes_eur: number; coste_almacen_gb_mes_eur: number;
}
interface Panel {
  politica: Politica;
  resumen: { activas: number; prueba: number; durmientes: number; lista_espera: number; de_pago: number; limite: number };
  conversion: { mes: string; altas_gratis: number; convertidas: number }[];
  base: { bytes: number; incluidos: number; pct: number; medido_el: string | null };
  empresas: { tenant_id: string; nombre: string; plan: string; estado_gratis: string; motivo: string | null; ultima_actividad: string | null; trabajadores: number; bytes_aprox: number; fotos_bytes: number; coste_estimado_eur_mes: number }[];
  alertas: { id: string; tipo: "db_tamano" | "gratis_limite"; creada_en: string; detalle: Record<string, number> }[];
}

const mb = (b: number) => `${(b / 1048576).toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB`;
const eur = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const dia = (s: string | null) => (s ? new Date(s).toLocaleDateString("es-ES") : "—");
const ESTADOS: Record<string, string> = { activa: "Activa", durmiente: "Durmiente", lista_espera: "En lista de espera", prueba: "En prueba" };
const CAMPOS: { k: keyof Politica; etiqueta: string; ayuda?: string; paso?: number }[] = [
  { k: "limite_empresas", etiqueta: "Límite de empresas Gratis activas" },
  { k: "dias_inactividad", etiqueta: "Días sin actividad para pasar a durmiente" },
  { k: "dias_aviso", etiqueta: "Días de aviso antes de dormir" },
  { k: "prueba_dias", etiqueta: "Días de prueba (si el modo es prueba)" },
  { k: "preguntas_ia_trabajador_mes", etiqueta: "Preguntas al asistente por trabajador y mes" },
  { k: "alerta_db_pct", etiqueta: "Alerta de base de datos (% de lo incluido)" },
  { k: "alerta_gratis_pct", etiqueta: "Alerta de empresas Gratis (% del límite)" },
  { k: "db_incluida_mb", etiqueta: "Base de datos incluida en el plan de Supabase (MB)", ayuda: "Importe provisional: se ajusta al contrato real." },
  { k: "coste_db_gb_mes_eur", etiqueta: "Coste de base de datos (€ por GB y mes)", ayuda: "Provisional, solo para estimar.", paso: 0.001 },
  { k: "coste_almacen_gb_mes_eur", etiqueta: "Coste de almacenamiento de fotos (€ por GB y mes)", ayuda: "Provisional, solo para estimar.", paso: 0.001 },
];

export default function PanelGratis() {
  const { cliente } = useSesionLista();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<Politica | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const p = await llamar<Panel>(cliente, "plataforma_gratis_panel");
      setPanel(p);
      setBorrador(p.politica);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar el panel.");
    }
  }, [cliente]);
  useEffect(() => {
    // La carga inicial es una consulta al servidor; el estado se escribe al volver.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function guardar() {
    if (!borrador) return;
    setGuardando(true);
    setError(null);
    setAviso(null);
    try {
      await llamar(cliente, "plataforma_gratis_politica_guardar", { p: borrador });
      setAviso("Política guardada. Se aplica desde la próxima evaluación diaria y a las altas nuevas.");
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    }
    setGuardando(false);
  }
  async function atender(id: string) {
    try {
      await llamar(cliente, "plataforma_alerta_atender", { p_id: id });
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo atender la alerta.");
    }
  }

  if (error && !panel) return <Aviso tipo="error">{error}</Aviso>;
  if (!panel || !borrador) return <p role="status" className="suave">Cargando…</p>;
  const r = panel.resumen;
  const pctGratis = r.limite ? Math.round(((r.activas + r.prueba) / r.limite) * 100) : 100;

  return (
    <>
      <div className="cabecera-pagina"><h1>Plan Gratis: panel de plataforma</h1></div>
      <p className="suave">Solo lo ve la plataforma. Los tamaños y costes son estimaciones: el tamaño de cada empresa se reparte por su número de filas y los costes unitarios son provisionales.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="info">{aviso}</Aviso> : null}

      {panel.alertas.length ? (
        <section className="tarjeta pila" aria-labelledby="g-alertas" data-testid="alertas">
          <h2 id="g-alertas">Alertas abiertas</h2>
          {panel.alertas.map((a) => (
            <div key={a.id} className="fila-envuelta" role="alert">
              <span className="insignia aviso">{a.tipo === "db_tamano" ? "Base de datos" : "Empresas Gratis"}</span>
              <span>
                {a.tipo === "db_tamano"
                  ? `La base de datos usa el ${a.detalle.pct} % de lo incluido (umbral ${a.detalle.umbral_pct} %).`
                  : `Hay ${a.detalle.activas} empresas Gratis de un límite de ${a.detalle.limite} (${a.detalle.pct} %, umbral ${a.detalle.umbral_pct} %).`}
              </span>
              <span className="espacio" />
              <button className="btn btn-s" onClick={() => void atender(a.id)}>Marcar como atendida</button>
            </div>
          ))}
        </section>
      ) : null}

      <section className="tarjeta pila" aria-labelledby="g-resumen">
        <h2 id="g-resumen">Empresas</h2>
        <div className="rejilla-formulario" data-testid="resumen-gratis">
          <div><span className="etiqueta">Gratis activas</span><div className="negrita" data-testid="n-activas">{r.activas}</div></div>
          <div><span className="etiqueta">En prueba</span><div className="negrita">{r.prueba}</div></div>
          <div><span className="etiqueta">Durmientes</span><div className="negrita" data-testid="n-durmientes">{r.durmientes}</div></div>
          <div><span className="etiqueta">En lista de espera</span><div className="negrita">{r.lista_espera}</div></div>
          <div><span className="etiqueta">De pago</span><div className="negrita">{r.de_pago}</div></div>
          <div><span className="etiqueta">Uso del límite</span><div className="negrita">{pctGratis} % de {r.limite}</div></div>
        </div>
        <p className="pequeno suave">
          Base de datos: {mb(panel.base.bytes)} de {mb(panel.base.incluidos)} incluidos ({panel.base.pct} %). Última medición por empresa: {dia(panel.base.medido_el)}.
        </p>
      </section>

      <section className="tarjeta pila" aria-labelledby="g-conv">
        <h2 id="g-conv">Conversión de Gratis a plan de pago</h2>
        {panel.conversion.length ? (
          <table className="tabla" data-testid="tabla-conversion">
            <thead><tr><th scope="col">Mes</th><th scope="col">Altas en Gratis</th><th scope="col">Pasan a pago</th></tr></thead>
            <tbody>{panel.conversion.map((c) => <tr key={c.mes}><td>{c.mes}</td><td>{c.altas_gratis}</td><td>{c.convertidas}</td></tr>)}</tbody>
          </table>
        ) : <p className="suave">Aún no hay movimientos de plan.</p>}
      </section>

      <section className="tarjeta pila" aria-labelledby="g-emp">
        <h2 id="g-emp">Empresas Gratis por tamaño</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="tabla" data-testid="tabla-empresas">
            <thead><tr>
              <th scope="col">Empresa</th><th scope="col">Estado</th><th scope="col">Última actividad</th><th scope="col">Trabajadores</th>
              <th scope="col">Tamaño aprox.</th><th scope="col">Fotos</th><th scope="col">Coste est. al mes</th>
            </tr></thead>
            <tbody>
              {panel.empresas.map((e) => (
                <tr key={e.tenant_id}>
                  <td>{e.nombre}</td>
                  <td>{ESTADOS[e.estado_gratis] ?? e.estado_gratis}{e.motivo === "identificador_duplicado" ? " (identificador repetido)" : ""}</td>
                  <td>{dia(e.ultima_actividad)}</td><td>{e.trabajadores}</td><td>{mb(e.bytes_aprox)}</td><td>{mb(e.fotos_bytes)}</td><td>{eur(e.coste_estimado_eur_mes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta pila" aria-labelledby="g-pol">
        <h2 id="g-pol">Política del plan Gratis</h2>
        <p className="suave">Son datos, no código: cambian aquí sin tocar nada más. Un archivo de actividad nunca borra el libro de fichajes.</p>
        <div className="rejilla-formulario">
          {CAMPOS.map((c) => (
            <div className="campo" key={c.k}>
              <label htmlFor={`pol-${c.k}`}>{c.etiqueta}</label>
              <input id={`pol-${c.k}`} type="number" min={0} step={c.paso ?? 1} value={Number(borrador[c.k])}
                onChange={(e) => setBorrador({ ...borrador, [c.k]: Number(e.target.value) })} />
              {c.ayuda ? <span className="ayuda">{c.ayuda}</span> : null}
            </div>
          ))}
          <div className="campo">
            <label htmlFor="pol-modo">Con el límite lleno, un alta nueva va a</label>
            <select id="pol-modo" value={borrador.modo_limite} onChange={(e) => setBorrador({ ...borrador, modo_limite: e.target.value as Politica["modo_limite"] })}>
              <option value="lista_espera">Lista de espera</option>
              <option value="prueba">Prueba temporal</option>
            </select>
          </div>
          <label className="fila" style={{ gap: 8 }}>
            <input type="checkbox" checked={borrador.exigir_identificador_fiscal} onChange={(e) => setBorrador({ ...borrador, exigir_identificador_fiscal: e.target.checked })} />
            <span>Exigir identificador fiscal en el alta</span>
          </label>
        </div>
        <div className="fila"><button className="btn btn-primario" disabled={guardando} onClick={() => void guardar()}>Guardar política</button></div>
      </section>
    </>
  );
}
