"use client";

// «Construye tu demo»: el visitante elige actividad, equipo y módulos, y la demo se monta al instante en su
// navegador con datos de ejemplo generados a partir de esa elección (src/lib/probar.ts). No hay servidor, ni
// terceros, ni almacenamiento: todo vive en memoria mientras la página está abierta. El panel recibe fichajes en
// vivo, el visitante puede fichar él mismo, aprobar horas y cubrir huecos, y el precio sale de los mismos datos y
// de la misma función que el configurador de la portada y la página de precios.
import "../app/probar.css";
import { useEffect, useId, useMemo, useReducer, useState, useSyncExternalStore } from "react";
import Link from "./Enlace";
import Informe, { type TextosInforme } from "./Informe";
import { Icono } from "./Iconos";
import { euros } from "../lib/precios";
import { estadoServidor, leerEstado, suscribirEstado } from "../lib/animacion-cliente";
import { totalMensual } from "../lib/calculo";
import type { Mensajes } from "../lib/i18n";
import {
  MAX_PERSONAS, MAX_SEDES, ORDEN_PLANES, PUNTOS_RONDA, acotar, crearEstado, crearInforme, horaTexto, horasTexto, huecosPorCubrir, leerConsulta,
  minutosAprobados, minutosPendientes, nombreDe, nombres, normalizar, planDe, presentes, presentesPorSede, rangoPlan, reducir, salidaTu, sedesConPersonal, turnoDia,
  type Config, type Estado, type Evento, type SectorDatos,
} from "../lib/probar";

type TextosProbar = Mensajes["probar"];
export type ModuloProbar = { id: string; titulo: string; plan: string; frase: string; href: string };
export type PlanProbar = { id: string; nombre: string; precioTrabajadorMes: number; minimoMes: number; trabajadoresMax?: number; centrosMax?: number };
export type SectorProbar = SectorDatos & { titulo: string; corto: string; modulos: string[] };
export type VistaTexto = { id: string; pestana: string; subtitulo: string };
type Props = {
  t: TextosProbar;
  sectores: SectorProbar[];
  modulos: ModuloProbar[];
  planes: PlanProbar[];
  informe: Omit<TextosInforme, "vistas">;
  vistas: VistaTexto[];
  hrefAlta: string;
  hrefPrecios: string;
  hrefHablar: string;
};

const sinSuscripcion = () => () => {};
const PANELES = new Set(["cuadrantes", "rondas", "rentabilidad"]);
const PERSONAS_INICIAL = 12;
const SEDES_INICIAL = 2;

export default function Probar({ t, sectores, modulos, planes, informe, vistas, hrefAlta, hrefPrecios, hrefHablar }: Props) {
  const id = useId();
  const alternables = useMemo(() => modulos.filter((m) => rangoPlan(m.plan) > 0).map((m) => m.id), [modulos]);
  const planDeModulo = (m: string) => modulos.find((x) => x.id === m)?.plan ?? "Esencial";
  const modulosDe = (sectorId: string) => (sectores.find((s) => s.id === sectorId)?.modulos ?? []).filter((m) => alternables.includes(m));

  const [sector, setSector] = useState(sectores[0]!.id);
  const [personas, setPersonas] = useState(PERSONAS_INICIAL);
  const [sedes, setSedes] = useState(SEDES_INICIAL);
  const [marcados, setMarcados] = useState<string[]>(() => modulosDe(sectores[0]!.id));

  // La dirección puede traer ?modulo=, ?plan=, ?sector=, ?personas= y ?sedes=. Se lee en el navegador una sola vez y no se guarda nada.
  const busqueda = useSyncExternalStore(sinSuscripcion, () => window.location.search, () => "");
  const [leida, setLeida] = useState("");
  if (busqueda !== leida) {
    setLeida(busqueda);
    if (busqueda) {
      const q = leerConsulta(busqueda);
      const sec = sectores.find((s) => s.id === q.sector)?.id ?? sectores[0]!.id;
      let marc = modulosDe(sec);
      let n = q.personas ?? PERSONAS_INICIAL;
      let c = q.sedes ?? SEDES_INICIAL;
      if (q.plan === "gratis") {
        n = Math.min(n, planes.find((p) => p.id === "gratis")?.trabajadoresMax ?? 5);
        c = 1;
        marc = [];
      } else if (q.plan && (ORDEN_PLANES as readonly string[]).includes(q.plan)) {
        const r = ORDEN_PLANES.indexOf(q.plan as (typeof ORDEN_PLANES)[number]);
        marc = r === 0 ? [] : alternables.filter((m) => rangoPlan(planDeModulo(m)) <= r && (rangoPlan(planDeModulo(m)) === r || marc.includes(m)));
      }
      if (q.modulo && alternables.includes(q.modulo) && !marc.includes(q.modulo)) marc = [...marc, q.modulo];
      setSector(sec);
      setPersonas(acotar(n, 1, MAX_PERSONAS));
      setSedes(acotar(c, 1, MAX_SEDES));
      setMarcados(marc);
    }
  }

  const cfg = useMemo(() => normalizar({ sector, personas, sedes }), [sector, personas, sedes]);
  const datos = sectores.find((s) => s.id === sector) ?? sectores[0]!;
  const planId = planDe(marcados, planDeModulo);
  const plan = planes.find((p) => p.id === planId)!;
  const nivel = ORDEN_PLANES.indexOf(planId);
  const gratis = planes.find((p) => p.id === "gratis");
  const esGratis = planId === "esencial" && cfg.personas <= (gratis?.trabajadoresMax ?? 5) && cfg.sedes <= (gratis?.centrosMax ?? 1);
  const total = totalMensual(plan, cfg.personas);
  const ajuste = total - plan.precioTrabajadorMes * cfg.personas;
  const planEnlace = esGratis ? "gratis" : planId;
  const hrefActivar = `${hrefAlta}?plan=${planEnlace}${esGratis ? "" : "&modalidad=mensual"}&trabajadores=${cfg.personas}&sedes=${cfg.sedes}&modulos=${[...modulos.filter((m) => rangoPlan(m.plan) === 0).map((m) => m.id), ...marcados].join(",")}`;

  const elegirSector = (s: SectorProbar) => {
    setSector(s.id);
    setMarcados(modulosDe(s.id));
  };
  const alternar = (m: string) => setMarcados((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]));

  const resumen = (vivo: boolean) => (
    <div className="pr-resumen banda" role="group" aria-label={t.resumenAria}>
      <div className="pr-resumen-plan" aria-live={vivo ? "polite" : undefined}>
        <span className="pr-etiqueta">{t.planEtiqueta}</span>
        <b>{esGratis ? t.gratis : plan.nombre}</b>
        <small>{esGratis ? t.gratisTexto : `${euros(plan.precioTrabajadorMes, 2)} ${t.porTrabajador}`}</small>
      </div>
      <div className="pr-resumen-total" aria-live={vivo ? "polite" : undefined}>
        <span className="pr-etiqueta">{t.totalEtiqueta}</span>
        <b>{esGratis ? "0 €" : euros(total, 2)}</b>
        {!esGratis && ajuste > 0.001 ? <small>{t.minimo.replace("{minimo}", euros(plan.minimoMes, 0))}</small> : null}
      </div>
      <div className="pr-resumen-acciones">
        <a className="btn btn-primario" href={hrefActivar}>
          {t.activar}
          <Icono nombre="flecha" />
        </a>
        <Link className="pr-discreto" href={hrefHablar}>
          {t.hablar}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="pr">
      <div className="pr-controles">
        <fieldset className="pr-paso">
          <legend>
            <span className="pr-n" aria-hidden="true">1</span>
            {t.actividadTitulo}
          </legend>
          <div className="pr-sectores" role="group" aria-label={t.actividadAria}>
            {sectores.map((s) => (
              <button key={s.id} type="button" className="pr-sector" aria-pressed={sector === s.id} onClick={() => elegirSector(s)}>
                {s.titulo}
              </button>
            ))}
          </div>
          <p className="pr-sector-texto" aria-live="polite">
            {datos.corto}
          </p>
        </fieldset>

        <fieldset className="pr-paso">
          <legend>
            <span className="pr-n" aria-hidden="true">2</span>
            {t.equipoTitulo}
          </legend>
          <div className="pr-rangos">
            <div className="campo-rango">
              <label htmlFor={`${id}-n`}>
                {t.personas}: <output htmlFor={`${id}-n`}>{personas}</output>
              </label>
              <input id={`${id}-n`} type="range" min={1} max={MAX_PERSONAS} value={personas} onChange={(e) => setPersonas(Number(e.target.value))} />
            </div>
            <div className="campo-rango">
              <label htmlFor={`${id}-s`}>
                {t.sedes}: <output htmlFor={`${id}-s`}>{Math.min(sedes, personas)}</output>
              </label>
              <input id={`${id}-s`} type="range" min={1} max={MAX_SEDES} value={Math.min(sedes, personas)} onChange={(e) => setSedes(Number(e.target.value))} />
            </div>
          </div>
        </fieldset>

        <fieldset className="pr-paso">
          <legend>
            <span className="pr-n" aria-hidden="true">3</span>
            {t.modulosTitulo}
          </legend>
          <p className="pr-ayuda">{t.modulosTexto}</p>
          <ul className="pr-modulos" aria-label={t.modulosAria}>
            {modulos.map((m) => {
              const fija = rangoPlan(m.plan) === 0;
              const marcado = marcados.includes(m.id);
              const cubierto = !fija && !marcado && rangoPlan(m.plan) <= nivel;
              const estado = fija ? "base" : marcado ? "activo" : cubierto ? "incluido" : "libre";
              return (
                <li key={m.id} className="pr-modulo" data-estado={estado}>
                  {fija ? null : <input type="checkbox" className="pr-modulo-input" checked={marcado} onChange={() => alternar(m.id)} aria-label={m.titulo} aria-describedby={`${id}-${m.id}-f`} />}
                  <div className="pr-modulo-cabeza">
                    <h3>{m.titulo}</h3>
                    <span className="pr-insignia" aria-hidden={fija ? undefined : "true"}>
                      {t[estado]}
                    </span>
                  </div>
                  <p id={`${id}-${m.id}-f`}>{m.frase}</p>
                  <div className="pr-modulo-pie">
                    <span>{fija ? t.baseTexto : t.desdePlan.replace("{plan}", m.plan)}</span>
                    <a className="pr-info" href={m.href}>
                      {t.comoFunciona}
                      <span className="sr-only">: {m.titulo}</span>
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </div>

      {resumen(true)}
      <div className="pr-precio-nota">
        <p className="nota">{t.precioNota}</p>
        <Link href={hrefPrecios}>{t.verPrecios}</Link>
      </div>

      <Demo key={`${cfg.sector}|${cfg.personas}|${cfg.sedes}`} cfg={cfg} datos={datos} marcados={marcados} planId={planId} t={t} modulos={modulos} informe={informe} vistas={vistas} />

      <div className="pr-cierre">
        <h2>{t.cierreTitulo}</h2>
        <p>{t.cierreTexto}</p>
        {resumen(false)}
      </div>
    </div>
  );
}

function Demo({ cfg, datos, marcados, planId, t, modulos, informe, vistas }: { cfg: Config; datos: SectorProbar; marcados: string[]; planId: string; t: TextosProbar; modulos: ModuloProbar[]; informe: Props["informe"]; vistas: VistaTexto[] }) {
  const id = useId();
  const [e, despachar] = useReducer(reducir, cfg, crearEstado);
  const orden = useMemo(() => nombres(e.cfg), [e.cfg]);
  const nombre = (i: number) => nombreDe(i, orden, t.tu);
  const metodos = useMemo(() => (planId === "completo" ? ["qr", "pin", "llave", "nfc"] : ["qr", "pin", "llave"]), [planId]);
  // En vivo salvo que la persona prefiera menos movimiento: entonces solo avanza cuando ella lo pide, con el botón
  // de la demo o con «Reanudar animaciones». El botón global «Pausar animaciones» la detiene.
  const global = useSyncExternalStore(suscribirEstado, leerEstado, estadoServidor);
  // La elección manual vale mientras no cambie el estado global: al pausar o reanudar todas, se descarta.
  const [manual, setManual] = useState<{ v: boolean; g: string } | null>(null);
  const vivo = (manual && manual.g === global ? manual.v : null) ?? global === "marcha";
  const [sede, setSede] = useState(0);
  const [metodo, setMetodo] = useState("qr");
  const [aviso, setAviso] = useState("");
  const [base] = useState(e.siguiente);

  useEffect(() => {
    if (!vivo) return;
    const tic = setInterval(() => despachar({ tipo: "tick", metodos }), 2600);
    return () => clearInterval(tic);
  }, [vivo, metodos]);

  const yo = e.personas[0]!;
  const metodoOk = metodos.includes(metodo) ? metodo : "qr";
  const sedeNombre = (i: number) => datos.sedes[i] ?? `${i + 1}`;
  const fichar = () => {
    if (yo.dentro) {
      const s = salidaTu(e);
      setAviso(t.avisoSalida.replace("{hora}", horaTexto(s.hora)).replace("{horas}", horasTexto(s.minutos)));
    } else {
      setAviso(t.avisoEntrada.replace("{hora}", horaTexto(e.hora)).replace("{sede}", sedeNombre(sede)));
    }
    despachar({ tipo: "fichar", sede, metodo: metodoOk });
  };

  const aprobadas = minutosAprobados(e);
  const pendientes = minutosPendientes(e);
  const vistasInforme = useMemo(() => {
    const v = crearInforme(e.cfg, datos, aprobadas);
    return v.map((x, k) => ({ ...x, pestana: vistas[k]?.pestana ?? x.id, subtitulo: vistas[k]?.subtitulo ?? "" }));
  }, [e.cfg, datos, aprobadas, vistas]);

  const tiene = (m: string) => marcados.includes(m);
  const adicionales = [...modulos.filter((m) => !PANELES.has(m.id) && (tiene(m.id) || rangoPlan(m.plan) === 0))].filter((m) => m.id !== "fichaje");
  const porSede = presentesPorSede(e);
  const sedesLista = Array.from({ length: e.cfg.sedes }, (_, i) => i);
  const recientes = [...e.eventos].reverse().slice(0, 8);
  const huecos = huecosPorCubrir(e);
  const hechos = e.ronda.filter(Boolean).length;
  const filasCuadrante = e.personas.slice(0, Math.min(6, e.personas.length));

  return (
    <section className="pr-demo" aria-labelledby={`${id}-titulo`}>
      <div className="pr-demo-cabeza">
        <h2 id={`${id}-titulo`}>{t.demoTitulo}</h2>
        <p className="rotulo-maqueta">{t.rotulo}</p>
      </div>
      <p className="sr-only" role="status">
        {aviso}
      </p>

      <div className="pr-rejilla">
        {/* Panel del día */}
        <article className="pr-tarjeta pr-ancha" aria-labelledby={`${id}-panel`}>
          <header className="pr-tarjeta-cabeza">
            <h3 id={`${id}-panel`}>{t.panelTitulo}</h3>
            <div className="pr-acciones-panel">
              <span className="pr-vivo" data-on={vivo ? "1" : "0"}>
                <i aria-hidden="true" />
                {vivo ? t.vivo : t.pausado}
              </span>
              <button type="button" className="pr-boton" onClick={() => setManual({ v: !vivo, g: global })}>
                {vivo ? t.pausar : t.reanudar}
              </button>
              <button type="button" className="pr-boton" onClick={() => despachar({ tipo: "tick", metodos })} disabled={e.personas.length < 2}>
                {t.simular}
              </button>
            </div>
          </header>
          <dl className="pr-kpis">
            <div>
              <dt>{t.kpiPresentes}</dt>
              <dd>
                {presentes(e)} <small>/ {e.personas.length}</small>
              </dd>
            </div>
            <div>
              <dt>{t.kpiFichajes}</dt>
              <dd>{e.fichajes}</dd>
            </div>
            <div>
              <dt>{t.kpiSedes}</dt>
              <dd>
                {sedesConPersonal(e)} <small>/ {e.cfg.sedes}</small>
              </dd>
            </div>
            <div>
              <dt>{t.reloj}</dt>
              <dd className="mono">{horaTexto(e.hora)}</dd>
            </div>
          </dl>
          <div className="pr-doble">
            <div>
              <h4>{t.feedTitulo}</h4>
              {recientes.length ? (
                <ul className="pr-feed">
                  {recientes.map((ev, k) => (
                    <FilaEvento key={ev.id} ev={ev} nuevo={k === 0 && ev.id >= base} t={t} nombre={nombre(ev.persona)} sede={sedeNombre(ev.sede)} punto={datos.puntos[ev.punto] ?? ""} />
                  ))}
                </ul>
              ) : (
                <p className="pr-vacio">{t.feedVacio}</p>
              )}
            </div>
            <div>
              <h4>{t.sedesTitulo}</h4>
              <table className="pr-sedes">
                <caption className="sr-only">{t.sedesTitulo}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.sedeCol}</th>
                    <th scope="col">{t.presentesCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {sedesLista.map((i) => (
                    <tr key={i}>
                      <th scope="row">{sedeNombre(i)}</th>
                      <td>
                        <span className="pr-barra" aria-hidden="true">
                          <i style={{ transform: `scaleX(${porSede[i]!.total ? porSede[i]!.dentro / porSede[i]!.total : 0})` }} />
                        </span>
                        <b>{porSede[i]!.dentro}</b> <small>/ {porSede[i]!.total}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </article>

        {/* Fichar y ronda, apilados junto a las horas */}
        <div className="pr-columna">
        <article className="pr-tarjeta" aria-labelledby={`${id}-ficha`}>
          <h3 id={`${id}-ficha`}>{t.ficharTitulo}</h3>
          <p className="pr-ayuda">{t.ficharTexto}</p>
          <div className="pr-campos">
            <div className="pr-campo">
              <label htmlFor={`${id}-sede`}>{t.sedeCampo}</label>
              <select id={`${id}-sede`} value={Math.min(sede, e.cfg.sedes - 1)} onChange={(ev) => setSede(Number(ev.target.value))} disabled={yo.dentro}>
                {sedesLista.map((i) => (
                  <option key={i} value={i}>
                    {sedeNombre(i)}
                  </option>
                ))}
              </select>
            </div>
            <div className="pr-campo">
              <label htmlFor={`${id}-metodo`}>{t.metodoCampo}</label>
              <select id={`${id}-metodo`} value={metodoOk} onChange={(ev) => setMetodo(ev.target.value)}>
                {metodos.map((m) => (
                  <option key={m} value={m}>
                    {(t.metodos as Record<string, string>)[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button type="button" className="btn btn-primario pr-fichar" data-estado={yo.dentro ? "salida" : "entrada"} onClick={fichar}>
            {yo.dentro ? t.fichaSalida : t.fichaEntrada}
          </button>
          <p className="nota">{t.relojNota}</p>
        </article>

        {/* Ronda */}
        {tiene("rondas") ? (
          <article className="pr-tarjeta" aria-labelledby={`${id}-ronda`}>
            <h3 id={`${id}-ronda`}>{t.rondaTitulo}</h3>
            <p className="pr-ayuda">{t.rondaTexto}</p>
            <progress className="pr-progreso" value={hechos} max={PUNTOS_RONDA} aria-label={t.rondaTitulo} />
            <p className="pr-contador" aria-live="polite">
              {hechos === PUNTOS_RONDA ? <b>{t.rondaCompleta}</b> : t.progreso.replace("{hechos}", String(hechos)).replace("{total}", String(PUNTOS_RONDA))}
            </p>
            <ul className="pr-ronda">
              {datos.puntos.slice(0, PUNTOS_RONDA).map((p, i) => (
                <li key={p} data-hecho={e.ronda[i] ? "1" : "0"}>
                  <span>{p}</span>
                  {e.ronda[i] ? (
                    <span className="pr-aprobada">
                      <Icono nombre="check" aria-hidden="true" />
                      {t.hecho}
                    </span>
                  ) : (
                    <button type="button" className="pr-boton" onClick={() => despachar({ tipo: "punto", indice: i })} aria-label={t.marcarDe.replace("{punto}", p)}>
                      {t.marcar}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </article>
        ) : null}
        </div>

        {/* Horas por aprobar */}
        <article className="pr-tarjeta" aria-labelledby={`${id}-horas`}>
          <h3 id={`${id}-horas`}>{t.horasTitulo}</h3>
          <p className="pr-ayuda">{t.horasTexto}</p>
          <dl className="pr-horas-kpis">
            <div>
              <dt>{t.pendientes}</dt>
              <dd>
                {horasTexto(pendientes)} <small>{t.unidadHoras}</small>
              </dd>
            </div>
            <div>
              <dt>{t.aprobadas}</dt>
              <dd className="ok">
                {horasTexto(aprobadas)} <small>{t.unidadHoras}</small>
              </dd>
            </div>
          </dl>
          <ul className="pr-horas">
            {e.pendientes.map((x) => (
              <li key={x.id} data-aprobada={x.aprobada ? "1" : "0"}>
                <span className="pr-horas-quien">
                  <b>{nombre(x.persona)}</b>
                  <small>{x.hoy ? t.hoy : t.ayer}</small>
                </span>
                <span className="mono pr-horas-h">
                  {horasTexto(x.minutos)} {t.unidadHoras}
                </span>
                <span className={`pildora${x.incidencia ? " ambar" : ""} pr-horas-estado`}>{x.incidencia ? t.incidencia : t.completa}</span>
                {x.aprobada ? (
                  <span className="pr-aprobada">
                    <Icono nombre="check" aria-hidden="true" />
                    {t.aprobada}
                  </span>
                ) : (
                  <button type="button" className="pr-boton" onClick={() => despachar({ tipo: "aprobar", id: x.id })} aria-label={t.aprobarDe.replace("{nombre}", nombre(x.persona))}>
                    {t.aprobar}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {e.pendientes.every((x) => x.aprobada) ? <p className="pr-vacio">{t.horasVacio}</p> : null}
          <button type="button" className="pr-boton pr-todas" onClick={() => despachar({ tipo: "aprobarTodas" })} disabled={e.pendientes.every((x) => x.aprobada)}>
            {t.aprobarTodas}
          </button>
        </article>

        {/* Cuadrante */}
        {tiene("cuadrantes") ? (
          <article className="pr-tarjeta pr-ancha" aria-labelledby={`${id}-cuad`}>
            <header className="pr-tarjeta-cabeza">
              <h3 id={`${id}-cuad`}>{t.cuadranteTitulo}</h3>
              <p className="pr-contador" aria-live="polite">
                {t.huecosPorCubrir}: <b>{huecos}</b>
              </p>
            </header>
            <p className="pr-ayuda">
              {t.cuadranteTexto} <span className="pr-leyenda">{t.leyenda}.</span>
            </p>
            <div className="pr-tabla" role="region" aria-label={t.cuadranteTitulo} tabIndex={0}>
              <table className="pr-cuadrante">
                <thead>
                  <tr>
                    <th scope="col" className="sr-only">
                      {t.personas}
                    </th>
                    {t.dias.map((d, k) => (
                      <th scope="col" key={d + k}>
                        <span aria-hidden="true">{d}</span>
                        <span className="sr-only">{t.diasAria[k]}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filasCuadrante.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{nombre(p.id)}</th>
                      {t.dias.map((d, k) => {
                        const tn = turnoDia(p, k);
                        return (
                          <td key={d + k} data-turno={tn === null ? "l" : tn}>
                            <span aria-hidden="true">{tn === null ? t.libre : t.turnos[tn]}</span>
                            <span className="sr-only">{tn === null ? t.libreAria : t.turnosAria[tn]}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="pr-fila-huecos">
                    <th scope="row">{t.filaHuecos}</th>
                    {t.dias.map((d, k) => {
                      const i = e.huecos.findIndex((h) => h.dia === k);
                      const h = e.huecos[i];
                      if (!h) return <td key={d + k} />;
                      return (
                        <td key={d + k} data-turno="h" data-cubierto={h.cubierto ? "1" : "0"}>
                          {h.cubierto ? (
                            <span className="pr-cubierto">
                              <Icono nombre="check" aria-hidden="true" />
                              <span className="sr-only">{t.cubierto}</span>
                            </span>
                          ) : (
                            <button type="button" onClick={() => despachar({ tipo: "cubrir", indice: i })} aria-label={t.cubrirDe.replace("{dia}", t.diasAria[k] ?? "").replace("{turno}", t.turnosAria[h.turno] ?? "")}>
                              {t.turnos[h.turno]}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        ) : null}

        {/* Informe de rentabilidad */}
        {tiene("rentabilidad") ? (
          <article className="pr-tarjeta pr-ancha" aria-labelledby={`${id}-inf`}>
            <h3 id={`${id}-inf`}>{t.informeTitulo}</h3>
            <p className="pr-ayuda">{t.informeTexto}</p>
            <Informe t={{ ...informe, vistas: vistasInforme }} />
          </article>
        ) : null}
      </div>

      {adicionales.length ? (
        <div className="pr-tambien">
          <h3>{t.tambienTitulo}</h3>
          <p className="pr-ayuda">{t.tambienTexto}</p>
          <ul>
            {adicionales.map((m) => (
              <li key={m.id}>
                <Link href={m.href}>{m.titulo}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function FilaEvento({ ev, nuevo, t, nombre, sede, punto }: { ev: Evento; nuevo: boolean; t: TextosProbar; nombre: string; sede: string; punto: string }) {
  const etiqueta = ev.tipo === "entrada" ? t.entrada : ev.tipo === "salida" ? t.salida : t.punto;
  return (
    <li className="pr-fila" data-nuevo={nuevo ? "1" : "0"} data-tipo={ev.tipo}>
      <time className="mono">{horaTexto(ev.hora)}</time>
      <span className="pr-fila-quien">
        <b>{nombre}</b>
        <small>{ev.tipo === "punto" ? punto : sede}</small>
      </span>
      <span className="pr-fila-tipo">{etiqueta}</span>
      <small className="pr-fila-metodo">{(t.metodos as Record<string, string>)[ev.metodo]}</small>
    </li>
  );
}

export type { Estado };
