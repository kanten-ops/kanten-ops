"use client";

import { useCallback, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CeldaRejilla, type ExtraCelda } from "@/componentes/planificacion/CeldaRejilla";
import DialogoCopiarSemana from "@/componentes/planificacion/DialogoCopiarSemana";
import DialogoHuecos from "@/componentes/planificacion/DialogoHuecos";
import DialogoPrevision from "@/componentes/planificacion/DialogoPrevision";
import DialogoReglas from "@/componentes/planificacion/DialogoReglas";
import LineaTiempo, { type FilaLinea, type Movimiento } from "@/componentes/planificacion/LineaTiempo";
import DialogoNecesidades from "@/componentes/planificacion/DialogoNecesidades";
import DialogoPlantillas from "@/componentes/planificacion/DialogoPlantillas";
import DialogoPropuesta from "@/componentes/planificacion/DialogoPropuesta";
import DialogoPublicar from "@/componentes/planificacion/DialogoPublicar";
import DialogoTurno, { type ValoresTurno } from "@/componentes/planificacion/DialogoTurno";
import PanelPendientes from "@/componentes/planificacion/PanelPendientes";
import css from "@/componentes/planificacion/planificacion.module.css";
import { IcoAviso, IcoCandado, IcoFlechaDer, IcoFlechaIzq } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { montarRejilla, SIN_ASIGNAR } from "@/lib/rejilla";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal, lunesDe, moverADia, rangoSemana, sumarDias } from "@/lib/tiempo";
import type { Celda, CuadranteFila, Rejilla } from "@/lib/tipos";
import { calcularCobertura, resumenPorDia } from "@/planificacion/cobertura";
import { alertasDistintas, alertasPorTurno, ETIQUETA_REGLA } from "@/planificacion/alertas";
import type { AlertaLegal, CeldaExtra, CeldaTarea, NecesidadFila, PlantillaSemana, PlantillaTurno, Proyecto } from "@/planificacion/tipos";

interface AvisosCola { encolados: number; sin_correo: number; desactivado: boolean }
const textoAvisos = (a?: AvisosCola): string => !a || a.desactivado ? "" :
  ` ${a.encolados} aviso${a.encolados === 1 ? "" : "s"} en la cola${a.sin_correo > 0 ? `, ${a.sin_correo} persona${a.sin_correo === 1 ? "" : "s"} sin correo` : ""}.`;

interface EdicionTurno { celda: Celda | null; clave: string; fecha: string }

export default function Planificacion() {
  const { perfil, cliente } = useSesionLista();
  const datos = useDatosConsola();
  const sede = datos.sedes.find((s) => s.id === datos.sedeId) ?? null;
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  // Semana de partida: la de hoy. «Hoy» la recalcula con la zona horaria de la sede.
  const [desde, setDesde] = useState<string>(() => lunesDe(fechaLocal(new Date().toISOString(), "Europe/Madrid")));
  const [rejilla, setRejilla] = useState<Rejilla | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [edicion, setEdicion] = useState<EdicionTurno | null>(null);
  const [publicando, setPublicando] = useState(false);
  const [filtros, setFiltros] = useState({ equipoId: "", puestoId: "", texto: "" });
  const [dialogo, setDialogo] = useState<"copiar" | "plantillas" | "necesidades" | "propuesta" | "huecos" | "prevision" | "reglas" | null>(null);
  const [vista, setVista] = useState<"rejilla" | "linea">("rejilla");
  const [alertas, setAlertas] = useState<AlertaLegal[]>([]);
  const [verAlertas, setVerAlertas] = useState(true);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [plantillasTurno, setPlantillasTurno] = useState<PlantillaTurno[]>([]);
  const [plantillasSemana, setPlantillasSemana] = useState<PlantillaSemana[]>([]);
  const [necesidades, setNecesidades] = useState<NecesidadFila[]>([]);
  const [extrasCelda, setExtrasCelda] = useState<Record<string, ExtraCelda>>({});
  const [tareasCelda, setTareasCelda] = useState<Record<string, string[]>>({});
  const [proyectoCelda, setProyectoCelda] = useState<Record<string, string | null>>({});
  const [version, setVersion] = useState(0);


  const moduloActivo = perfil.modulos.includes("cuadrantes");
  const sedePropia = perfil.rol === "admin_tenant" || (perfil.rol === "supervisor" && perfil.sedes.some((s) => s.id === datos.sedeId));
  const puedeEditar = moduloActivo && sedePropia && datos.puedeGestionar;

  const cargar = useCallback(async () => {
    if (!datos.sedeId) return;
    try {
      const filas = await leer<CuadranteFila>(cliente.from("cuadrantes").select("*").eq("sede_id", datos.sedeId).eq("desde", desde).eq("hasta", sumarDias(desde, 6)));
      const id = filas[0]?.id;
      const r = id ? await llamar<Rejilla>(cliente, "rejilla", { p_cuadrante: id }) : null;
      setRejilla(r);
      // Avisos de Estatuto y de convenio del borrador; si falla (p. ej. sin permiso) la rejilla sigue funcionando.
      let al: AlertaLegal[] = [];
      if (r && datos.puedeGestionar && perfil.modulos.includes("cuadrantes")) {
        try { al = await llamar<AlertaLegal[]>(cliente, "alertas_cuadrante", { p_sede: datos.sedeId, p_lunes: desde }); } catch { al = []; }
      }
      setAlertas(al);
      const [pr, pt, ps, nc, ex, ta] = await Promise.all([
        leer<Proyecto>(cliente.from("proyectos").select("*").order("nombre")),
        leer<PlantillaTurno>(cliente.from("plantillas_turno").select("*").order("nombre")),
        leer<PlantillaSemana>(cliente.from("plantillas_semana").select("*").order("nombre")),
        leer<NecesidadFila>(cliente.from("necesidades").select("*")),
        r ? leer<CeldaExtra>(cliente.from("celda_extras").select("*").in("celda_id", r.celdas.map((c) => c.id))) : Promise.resolve([] as CeldaExtra[]),
        r ? leer<CeldaTarea>(cliente.from("celda_tareas").select("*").in("celda_id", r.celdas.map((c) => c.id)).order("orden")) : Promise.resolve([] as CeldaTarea[]),
      ]);
      setProyectos(pr); setPlantillasTurno(pt); setPlantillasSemana(ps); setNecesidades(nc);
      const tareas: Record<string, string[]> = {};
      for (const t of ta) (tareas[t.celda_id] ??= []).push(t.texto);
      const proy: Record<string, string | null> = {};
      for (const e of ex) proy[e.celda_id] = e.proyecto_id;
      setTareasCelda(tareas);
      setProyectoCelda(proy);
      const porTurno = alertasPorTurno(al);
      setExtrasCelda(Object.fromEntries((r?.celdas ?? []).map((c) => [c.id, { proyecto: pr.find((x) => x.id === proy[c.id])?.nombre ?? null, tareas: tareas[c.id]?.length ?? 0, alertas: porTurno[c.id] }])));
      setVersion((v) => v + 1);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, [cliente, datos.sedeId, datos.puedeGestionar, perfil.modulos, desde]);

  useCargaDiferida(cargar);

  const trabajadoresSede = useMemo(() => datos.trabajadores.filter((t) => t.sede_id === datos.sedeId), [datos.trabajadores, datos.sedeId]);
  const montaje = useMemo(() => montarRejilla({
    desde, tz, celdas: rejilla?.celdas ?? [], ausencias: rejilla?.ausencias ?? [], trabajadores: trabajadoresSede, miembros: datos.miembros,
    filtros: { equipoId: filtros.equipoId || null, puestoId: filtros.puestoId || null, texto: filtros.texto },
  }), [desde, tz, rejilla, trabajadoresSede, datos.miembros, filtros]);

  const nombreDe = useCallback((ref: string | null) => ref === null ? "Sin asignar" : trabajadoresSede.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}`, [trabajadoresSede]);
  const puestosActivos = datos.puestos.filter((p) => p.activo);
  const equiposSede = datos.equipos.filter((e) => e.sede_id === datos.sedeId);

  async function asegurarCuadrante(): Promise<string> {
    if (rejilla) return rejilla.cuadrante.id;
    return llamar<string>(cliente, "asegurar_cuadrante", { p_sede: datos.sedeId, p_desde: desde, p_hasta: sumarDias(desde, 6) });
  }

  async function guardarTurno(v: ValoresTurno) {
    if (!edicion) return;
    let celdaId: string;
    if (edicion.celda) {
      celdaId = edicion.celda.id;
      await llamar(cliente, "editar_turno", { p_celda: celdaId, p_worker_ref: v.workerRef, p_inicio: v.inicio, p_fin: v.fin, p_puesto: v.puestoId, p_descanso_min: v.descansoMin, p_nota: v.nota });
    } else {
      const cuadrante = await asegurarCuadrante();
      celdaId = await llamar<string>(cliente, "poner_turno", { p_cuadrante: cuadrante, p_worker_ref: v.workerRef, p_inicio: v.inicio, p_fin: v.fin, p_puesto: v.puestoId, p_descanso_min: v.descansoMin, p_nota: v.nota });
    }
    await llamar(cliente, "guardar_extras_turno", { p_celda: celdaId, p_proyecto: v.proyectoId, p_tareas: v.tareas });
    setAviso("");
    await cargar();
    setEdicion(null);
  }

  async function borrarTurno() {
    if (!edicion?.celda) return;
    await llamar(cliente, "quitar_turno", { p_celda: edicion.celda.id });
    await cargar();
    setEdicion(null);
  }

  async function publicar(dias: string[] | null) {
    if (!rejilla) return;
    const r = dias
      ? await llamar<{ numero: number; hash: string; sin_publicar_fuera: number; avisos_cola?: AvisosCola }>(cliente, "publicar_dias", { p_cuadrante: rejilla.cuadrante.id, p_dias: dias })
      : await llamar<{ numero: number; hash: string; avisos_cola?: AvisosCola }>(cliente, "publicar", { p_cuadrante: rejilla.cuadrante.id });
    setPublicando(false);
    setAviso(`${dias ? `${dias.length} ${dias.length === 1 ? "día publicado" : "días publicados"}` : "Semana publicada"}: versión ${r.numero}, huella ${r.hash.slice(0, 12)}…${textoAvisos(r.avisos_cola)}`);
    await cargar();
  }

  async function tras(texto: string) {
    setAviso(texto);
    await cargar();
  }

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Espacio levanta y suelta un turno con teclado; Intro lo abre para editarlo.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] } }),
  );

  async function alSoltar(e: DragEndEvent) {
    if (!e.over || !puedeEditar) return;
    const celda = e.active.data.current?.celda as Celda | undefined;
    const [, clave, fecha] = String(e.over.id).split(":") as [string, string, string];
    if (!celda || !fecha) return;
    const workerRef = clave === SIN_ASIGNAR ? null : clave;
    if (workerRef === celda.worker_ref && fecha === fechaLocal(celda.inicio, tz)) return;
    const inicio = moverADia(celda.inicio, tz, fecha);
    const fin = new Date(Date.parse(inicio) + (Date.parse(celda.fin) - Date.parse(celda.inicio))).toISOString();
    try {
      await llamar(cliente, "editar_turno", { p_celda: celda.id, p_worker_ref: workerRef, p_inicio: inicio, p_fin: fin, p_puesto: celda.puesto_id, p_descanso_min: celda.descanso_min, p_nota: celda.nota });
      setError("");
      await cargar();
    } catch (x) {
      setError(`No se pudo mover el turno: ${(x as Error).message}`);
    }
  }

  async function moverDesdeLinea(m: Movimiento) {
    const workerRef = m.claveDestino === SIN_ASIGNAR ? null : m.claveDestino;
    await llamar(cliente, "editar_turno", { p_celda: m.celda.id, p_worker_ref: workerRef, p_inicio: m.inicio, p_fin: m.fin, p_puesto: m.celda.puesto_id, p_descanso_min: m.celda.descanso_min, p_nota: m.celda.nota });
    setError("");
    await cargar();
  }

  const comprobarTurno = useCallback(
    (v: { workerRef: string; inicio: string; fin: string; descansoMin: number; excluir: string | null }) =>
      llamar<AlertaLegal[]>(cliente, "alertas_turno", { p_sede: datos.sedeId, p_worker_ref: v.workerRef, p_inicio: v.inicio, p_fin: v.fin, p_descanso_min: v.descansoMin, p_excluir: v.excluir }),
    [cliente, datos.sedeId],
  );

  if (datos.cargando) return <p role="status" className="suave">Cargando…</p>;
  if (!sede) return <Aviso tipo="info">Todavía no hay ninguna sede. {datos.esAdmin ? "Crea una en «Sedes y zonas»." : "Pide a un administrador que cree una."}</Aviso>;

  const hoy = fechaLocal(new Date().toISOString(), tz);
  const necesidadesSede = necesidades.filter((n) => n.sede_id === datos.sedeId);
  const cobertura = calcularCobertura({ necesidades: necesidadesSede, celdas: rejilla?.celdas ?? [], dias: montaje.dias, tz });
  const resumenCob = resumenPorDia(cobertura, montaje.dias);
  const celdasTotal = rejilla?.celdas.length ?? 0;

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Planificación</h1>
        <span className="insignia neutra" data-testid="sede-nombre">{sede.nombre}</span>
        <div className="estado-semana" data-testid="estado-semana">
          {rejilla?.version ? (
            <span className={`insignia${rejilla.sin_publicar ? " aviso" : ""}`}>
              <IcoCandado width={14} height={14} /> {rejilla.sin_publicar ? `Cambios sin publicar · última versión ${rejilla.version.numero}` : `Publicado · versión ${rejilla.version.numero}`}
            </span>
          ) : <span className="insignia neutra">{celdasTotal > 0 ? "Borrador sin publicar" : "Semana sin turnos"}</span>}
          {rejilla?.version ? <span className="pequeno suave" title={rejilla.version.hash} data-testid="hash-version">Huella {rejilla.version.hash.slice(0, 12)}…</span> : null}
        </div>
        <div className="espacio" />
        <div className="fila">
          <button className="btn btn-icono" aria-label="Semana anterior" onClick={() => { setAviso(""); setDesde(sumarDias(desde, -7)); }}><IcoFlechaIzq /></button>
          <strong data-testid="rango-semana" style={{ minWidth: 168, textAlign: "center" }}>{rangoSemana(desde)}</strong>
          <button className="btn btn-icono" aria-label="Semana siguiente" onClick={() => { setAviso(""); setDesde(sumarDias(desde, 7)); }}><IcoFlechaDer /></button>
          <button className="btn" onClick={() => { setAviso(""); setDesde(lunesDe(hoy)); }}>Hoy</button>
        </div>
        {puedeEditar ? (
          <>
            <button className="btn" onClick={() => setDialogo("copiar")}>Copiar semana</button>
            <button className="btn" onClick={() => setDialogo("plantillas")}>Plantillas</button>
            <button className="btn" onClick={() => setDialogo("propuesta")} disabled={!rejilla && necesidadesSede.length === 0}>Proponer cuadrante</button>
            <button className="btn" onClick={() => setDialogo("huecos")} disabled={!rejilla} data-testid="abrir-huecos">Huecos por cubrir</button>
            <button className="btn" onClick={() => setDialogo("prevision")}>Previsión</button>
          </>
        ) : null}
        {datos.puedeGestionar && moduloActivo ? <button className="btn" onClick={() => setDialogo("reglas")}>Reglas de descanso</button> : null}
        <button className="btn" onClick={() => setDialogo("necesidades")}>Necesidades</button>
        {puedeEditar ? (
          <button className="btn btn-primario" onClick={() => setPublicando(true)} disabled={!rejilla || (!rejilla.sin_publicar && rejilla.version !== null) || celdasTotal === 0 && rejilla.retirados === 0}>
            Publicar semana
          </button>
        ) : null}
      </div>

      {!moduloActivo ? <Aviso tipo="info">El módulo de cuadrantes no está contratado: se puede consultar lo ya guardado, pero no planificar.</Aviso> : null}
      {moduloActivo && !puedeEditar ? <Aviso tipo="info">Solo lectura. {perfil.rol === "admin_tenant" ? "Activa tu segundo factor para planificar." : "Planifican el administrador y el supervisor de la sede."}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {rejilla && rejilla.avisos.length > 0 ? (
        <Aviso tipo="aviso">El borrador tiene {rejilla.avisos.reduce((n, a) => n + a.infracciones.length, 0)} aviso(s) de descanso. Se detallan al publicar.</Aviso>
      ) : null}

      {alertas.length > 0 ? (
        <section className={css.alertas} aria-label="Avisos de Estatuto y de convenio" data-testid="panel-alertas">
          <div className={css.alertasCab}>
            <IcoAviso width={18} height={18} aria-hidden="true" />
            <strong>{alertasDistintas(alertas).length} aviso{alertasDistintas(alertas).length === 1 ? "" : "s"} de Estatuto y de convenio en el borrador</strong>
            <span className="pequeno suave">Orientativos: no impiden guardar ni publicar.</span>
            <div className="espacio" />
            <button type="button" className="btn btn-s" aria-expanded={verAlertas} onClick={() => setVerAlertas(!verAlertas)}>{verAlertas ? "Ocultar" : "Ver"}</button>
          </div>
          {verAlertas ? (
            <ul className={css.alertasLista}>
              {alertasDistintas(alertas).map((a, i) => (
                <li key={`${a.worker_ref}-${a.regla}-${a.turno_ref ?? a.dia}-${i}`} data-testid="alerta">
                  <span className={css.alertasMarca}>{ETIQUETA_REGLA[a.regla]}</span>
                  <strong>{a.nombre ?? nombreDe(a.worker_ref)}</strong>
                  <span>{a.texto}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <div className="pestanas" role="group" aria-label="Vista de la planificación">
        <button type="button" className={`btn btn-s${vista === "rejilla" ? " btn-primario" : ""}`} aria-pressed={vista === "rejilla"} onClick={() => setVista("rejilla")}>Rejilla</button>
        <button type="button" className={`btn btn-s${vista === "linea" ? " btn-primario" : ""}`} aria-pressed={vista === "linea"} onClick={() => setVista("linea")} data-testid="vista-linea">Línea de tiempo</button>
      </div>

      <div className="filtros">
        <div className="campo">
          <label htmlFor="f-equipo">Equipo</label>
          <select id="f-equipo" value={filtros.equipoId} onChange={(e) => setFiltros({ ...filtros, equipoId: e.target.value })}>
            <option value="">Todos</option>
            {equiposSede.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-puesto">Puesto</label>
          <select id="f-puesto" value={filtros.puestoId} onChange={(e) => setFiltros({ ...filtros, puestoId: e.target.value })}>
            <option value="">Todos</option>
            {datos.puestos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-texto">Buscar persona</label>
          <input id="f-texto" type="search" value={filtros.texto} onChange={(e) => setFiltros({ ...filtros, texto: e.target.value })} />
        </div>
        {montaje.ocultos > 0 ? <span className="pequeno suave" role="status">{montaje.ocultos} turno(s) fuera de la vista por el filtro</span> : null}
      </div>

      {vista === "linea" ? (
        <LineaTiempo desde={desde} tz={tz} puestos={datos.puestos} extras={extrasCelda} alertas={alertasPorTurno(alertas)} editable={puedeEditar}
          filas={[montaje.sinAsignar, ...montaje.filas].map((f): FilaLinea => ({
            clave: f.clave, nombre: nombreDe(f.clave === SIN_ASIGNAR ? null : f.clave), sin: f.clave === SIN_ASIGNAR,
            celdas: Object.values(f.celdas).flat(), ausencias: [...new Map(Object.values(f.ausencias).flat().map((a) => [a.id, a])).values()],
            detalle: f.clave === SIN_ASIGNAR ? "Turnos sin persona" : `${formatearDuracion(f.minutos)} esta semana`,
          }))}
          onAbrir={(c, clave) => setEdicion({ celda: c, clave, fecha: fechaLocal(c.inicio, tz) })}
          onNuevo={(clave, fecha) => setEdicion({ celda: null, clave, fecha })}
          onMover={moverDesdeLinea} />
      ) : (
      <DndContext sensors={sensores} onDragEnd={(e) => void alSoltar(e)}>
        <div className="rejilla-marco" aria-busy={cargando}>
          <div className="rejilla" role="grid" aria-label={`Planificación de ${sede.nombre}, semana ${rangoSemana(desde)}`}>
            <div className="rg-cab" role="columnheader">Personas</div>
            {montaje.dias.map((d) => (
              <div key={d} className={`rg-cab${d === hoy ? " hoy" : ""}`} role="columnheader">{diaCorto(d)} {diaMes(d)}</div>
            ))}

            <div className="rg-persona sin" role="rowheader"><strong>Sin asignar</strong><span className="pequeno suave">Turnos sin persona</span></div>
            {montaje.dias.map((d) => (
              <CeldaRejilla key={`sin-${d}`} clave={SIN_ASIGNAR} fecha={d} sin celdas={montaje.sinAsignar.celdas[d]!} ausencias={[]} puestos={datos.puestos} extras={extrasCelda} tz={tz}
                nombrePersona="Sin asignar" editable={puedeEditar} onAbrir={(c) => setEdicion({ celda: c, clave: SIN_ASIGNAR, fecha: d })} onNuevo={(clave, fecha) => setEdicion({ celda: null, clave, fecha })} />
            ))}

            {necesidadesSede.length > 0 ? (
              <>
                <div className={`rg-persona ${css.filaNecesidades}`} role="rowheader"><strong>Necesidades</strong><span className="pequeno suave">Previsto frente a planificado</span></div>
                {montaje.dias.map((d) => {
                  const r = resumenCob[d]!;
                  const detalle = cobertura.filter((f) => f.fecha === d).map((f) => `${horaLocal(f.inicio, tz)}–${horaLocal(f.fin, tz)}: previstas ${f.previsto}, mínimo ${f.minimo}${f.exceso ? `, hasta ${f.maximo}` : ""}`).join("\n");
                  return (
                    <div key={`nec-${d}`} className={`rg-celda ${css.filaNecesidades}`} role="gridcell" data-testid="necesidad-dia" data-fecha={d} title={detalle}>
                      {!r.hay ? <span className="suave pequeno">—</span> : r.deficit > 0 ? (
                        <span className={`${css.cobertura} ${css.cobFalta}`}>Faltan {r.deficit}</span>
                      ) : r.exceso > 0 ? (
                        <span className={`${css.cobertura} ${css.cobSobra}`}>Sobran {r.exceso}</span>
                      ) : <span className={`${css.cobertura} ${css.cobOk}`}>Cubierto ({r.previsto})</span>}
                    </div>
                  );
                })}
              </>
            ) : null}

            {montaje.filas.map((f) => (
              <FilaPersona key={f.clave} fila={f} montaje={montaje} puestos={datos.puestos} extras={extrasCelda} tz={tz} editable={puedeEditar} nombre={nombreDe(f.clave)}
                onAbrir={(c, d) => setEdicion({ celda: c, clave: f.clave, fecha: d })} onNuevo={(clave, fecha) => setEdicion({ celda: null, clave, fecha })} />
            ))}

            <div className="rg-pie">Horas planificadas</div>
            {montaje.totales.map((t, i) => (
              <div key={montaje.dias[i]} className="rg-pie" data-testid="total-dia">{t.personas} pers. · {formatearDuracion(t.minutos)}</div>
            ))}
          </div>
        </div>
      </DndContext>
      )}
      {montaje.filas.length === 0 ? <div className="vacio">No hay personas en esta sede{filtros.equipoId || filtros.texto || filtros.puestoId ? " con ese filtro" : ""}.</div> : null}

      {edicion ? (
        <DialogoTurno
          tz={tz}
          celda={edicion.celda}
          inicial={{ workerRef: edicion.clave === SIN_ASIGNAR ? null : edicion.clave, fecha: edicion.fecha }}
          trabajadores={trabajadoresSede.filter((t) => t.estado !== "baja")}
          puestos={puestosActivos}
          dias={montaje.dias}
          proyectos={proyectos}
          plantillas={plantillasTurno}
          extras={{ proyectoId: edicion.celda ? (proyectoCelda[edicion.celda.id] ?? null) : null, tareas: edicion.celda ? (tareasCelda[edicion.celda.id] ?? []) : [] }}
          comprobar={datos.puedeGestionar && moduloActivo ? comprobarTurno : undefined}
          onGuardar={guardarTurno}
          onBorrar={edicion.celda ? borrarTurno : null}
          onCerrar={() => setEdicion(null)}
        />
      ) : null}
      {publicando && rejilla ? <DialogoPublicar rejilla={rejilla} trabajadores={trabajadoresSede} dias={montaje.dias} onPublicar={publicar} onCerrar={() => setPublicando(false)} /> : null}
      {dialogo === "copiar" && datos.sedeId ? <DialogoCopiarSemana sedeId={datos.sedeId} desde={desde} trabajadores={trabajadoresSede} onHecho={tras} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "plantillas" && datos.sedeId ? <DialogoPlantillas sedeId={datos.sedeId} desde={desde} cuadranteId={rejilla?.cuadrante.id ?? null} plantillas={plantillasSemana} trabajadores={trabajadoresSede} onHecho={tras} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "necesidades" && datos.sedeId ? <DialogoNecesidades sedeId={datos.sedeId} necesidades={necesidades} puestos={datos.puestos} editable={puedeEditar} onCambio={cargar} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "propuesta" && datos.sedeId ? <DialogoPropuestaEnvoltorio asegurar={asegurarCuadrante} tz={tz} puestos={datos.puestos} onHecho={tras} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "huecos" && rejilla ? <DialogoHuecos cuadranteId={rejilla.cuadrante.id} puestos={datos.puestos} onHecho={tras} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "prevision" && datos.sedeId ? <DialogoPrevision sedeId={datos.sedeId} lunes={desde} editable={puedeEditar} onHecho={async (t) => { setDialogo(null); await tras(t); }} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo === "reglas" ? <DialogoReglas editable={perfil.rol === "admin_tenant" && perfil.mfa} onCambio={cargar} onCerrar={() => setDialogo(null)} /> : null}
      {datos.sedeId ? <PanelPendientes sedeId={datos.sedeId} puedeDecidir={puedeEditar} onCambio={cargar} version={version} /> : null}
    </>
  );
}

function FilaPersona({ fila, montaje, puestos, extras, tz, editable, nombre, onAbrir, onNuevo }: {
  fila: ReturnType<typeof montarRejilla>["filas"][number];
  montaje: ReturnType<typeof montarRejilla>;
  puestos: ReturnType<typeof useDatosConsola>["puestos"];
  extras: Record<string, ExtraCelda>;
  tz: string;
  editable: boolean;
  nombre: string;
  onAbrir: (c: Celda, dia: string) => void;
  onNuevo: (clave: string, fecha: string) => void;
}) {
  return (
    <>
      <div className="rg-persona" role="rowheader" data-testid="fila-persona">
        <strong>{nombre}</strong>
        <span className="pequeno suave">{formatearDuracion(fila.minutos)} esta semana</span>
      </div>
      {montaje.dias.map((d) => (
        <CeldaRejilla key={`${fila.clave}-${d}`} clave={fila.clave} fecha={d} sin={false} celdas={fila.celdas[d]!} ausencias={fila.ausencias[d]!} puestos={puestos} extras={extras} tz={tz}
          nombrePersona={nombre} editable={editable} onAbrir={(c) => onAbrir(c, d)} onNuevo={onNuevo} />
      ))}
    </>
  );
}

/** Abre el cuadrante de la semana (lo crea si todavía no existe) y luego muestra el diálogo de la propuesta. */
function DialogoPropuestaEnvoltorio({ asegurar, tz, puestos, onHecho, onCerrar }: { asegurar: () => Promise<string>; tz: string; puestos: ReturnType<typeof useDatosConsola>["puestos"]; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");
  useCargaDiferida(useCallback(async () => {
    try { setId(await asegurar()); } catch (e) { setError((e as Error).message); }
    // asegurar cambia en cada render; solo interesa resolverlo una vez al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!id) return null;
  return <DialogoPropuesta cuadranteId={id} tz={tz} puestos={puestos} onHecho={onHecho} onCerrar={onCerrar} />;
}
