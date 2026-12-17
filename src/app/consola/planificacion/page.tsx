"use client";

import { useCallback, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CeldaRejilla } from "@/componentes/planificacion/CeldaRejilla";
import DialogoPublicar from "@/componentes/planificacion/DialogoPublicar";
import DialogoTurno, { type ValoresTurno } from "@/componentes/planificacion/DialogoTurno";
import { IcoCandado, IcoFlechaDer, IcoFlechaIzq } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { montarRejilla, SIN_ASIGNAR } from "@/lib/rejilla";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, lunesDe, moverADia, rangoSemana, sumarDias } from "@/lib/tiempo";
import type { Celda, CuadranteFila, Rejilla } from "@/lib/tipos";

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
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, [cliente, datos.sedeId, desde]);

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
    if (edicion.celda) {
      await llamar(cliente, "editar_turno", { p_celda: edicion.celda.id, p_worker_ref: v.workerRef, p_inicio: v.inicio, p_fin: v.fin, p_puesto: v.puestoId, p_descanso_min: v.descansoMin, p_nota: v.nota });
    } else {
      const cuadrante = await asegurarCuadrante();
      await llamar(cliente, "poner_turno", { p_cuadrante: cuadrante, p_worker_ref: v.workerRef, p_inicio: v.inicio, p_fin: v.fin, p_puesto: v.puestoId, p_descanso_min: v.descansoMin, p_nota: v.nota });
    }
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

  async function publicar() {
    if (!rejilla) return;
    const r = await llamar<{ numero: number; hash: string }>(cliente, "publicar", { p_cuadrante: rejilla.cuadrante.id });
    setPublicando(false);
    setAviso(`Semana publicada: versión ${r.numero}, huella ${r.hash.slice(0, 12)}…`);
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

  if (datos.cargando) return <p role="status" className="suave">Cargando…</p>;
  if (!sede) return <Aviso tipo="info">Todavía no hay ninguna sede. {datos.esAdmin ? "Crea una en «Sedes y zonas»." : "Pide a un administrador que cree una."}</Aviso>;

  const hoy = fechaLocal(new Date().toISOString(), tz);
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
          <button className="btn btn-icono" aria-label="Semana anterior" onClick={() => setDesde(sumarDias(desde, -7))}><IcoFlechaIzq /></button>
          <strong data-testid="rango-semana" style={{ minWidth: 168, textAlign: "center" }}>{rangoSemana(desde)}</strong>
          <button className="btn btn-icono" aria-label="Semana siguiente" onClick={() => setDesde(sumarDias(desde, 7))}><IcoFlechaDer /></button>
          <button className="btn" onClick={() => setDesde(lunesDe(hoy))}>Hoy</button>
        </div>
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

      <DndContext sensors={sensores} onDragEnd={(e) => void alSoltar(e)}>
        <div className="rejilla-marco" aria-busy={cargando}>
          <div className="rejilla" role="grid" aria-label={`Planificación de ${sede.nombre}, semana ${rangoSemana(desde)}`}>
            <div className="rg-cab" role="columnheader">Personas</div>
            {montaje.dias.map((d) => (
              <div key={d} className={`rg-cab${d === hoy ? " hoy" : ""}`} role="columnheader">{diaCorto(d)} {diaMes(d)}</div>
            ))}

            <div className="rg-persona sin" role="rowheader"><strong>Sin asignar</strong><span className="pequeno suave">Turnos sin persona</span></div>
            {montaje.dias.map((d) => (
              <CeldaRejilla key={`sin-${d}`} clave={SIN_ASIGNAR} fecha={d} sin celdas={montaje.sinAsignar.celdas[d]!} ausencias={[]} puestos={datos.puestos} tz={tz}
                nombrePersona="Sin asignar" editable={puedeEditar} onAbrir={(c) => setEdicion({ celda: c, clave: SIN_ASIGNAR, fecha: d })} onNuevo={(clave, fecha) => setEdicion({ celda: null, clave, fecha })} />
            ))}

            {montaje.filas.map((f) => (
              <FilaPersona key={f.clave} fila={f} montaje={montaje} puestos={datos.puestos} tz={tz} editable={puedeEditar} nombre={nombreDe(f.clave)}
                onAbrir={(c, d) => setEdicion({ celda: c, clave: f.clave, fecha: d })} onNuevo={(clave, fecha) => setEdicion({ celda: null, clave, fecha })} />
            ))}

            <div className="rg-pie">Horas planificadas</div>
            {montaje.totales.map((t, i) => (
              <div key={montaje.dias[i]} className="rg-pie" data-testid="total-dia">{t.personas} pers. · {formatearDuracion(t.minutos)}</div>
            ))}
          </div>
        </div>
      </DndContext>
      {montaje.filas.length === 0 ? <div className="vacio">No hay personas en esta sede{filtros.equipoId || filtros.texto || filtros.puestoId ? " con ese filtro" : ""}.</div> : null}

      {edicion ? (
        <DialogoTurno
          tz={tz}
          celda={edicion.celda}
          inicial={{ workerRef: edicion.clave === SIN_ASIGNAR ? null : edicion.clave, fecha: edicion.fecha }}
          trabajadores={trabajadoresSede.filter((t) => t.estado !== "baja")}
          puestos={puestosActivos}
          dias={montaje.dias}
          onGuardar={guardarTurno}
          onBorrar={edicion.celda ? borrarTurno : null}
          onCerrar={() => setEdicion(null)}
        />
      ) : null}
      {publicando && rejilla ? <DialogoPublicar rejilla={rejilla} trabajadores={trabajadoresSede} onPublicar={publicar} onCerrar={() => setPublicando(false)} /> : null}
    </>
  );
}

function FilaPersona({ fila, montaje, puestos, tz, editable, nombre, onAbrir, onNuevo }: {
  fila: ReturnType<typeof montarRejilla>["filas"][number];
  montaje: ReturnType<typeof montarRejilla>;
  puestos: ReturnType<typeof useDatosConsola>["puestos"];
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
        <CeldaRejilla key={`${fila.clave}-${d}`} clave={fila.clave} fecha={d} sin={false} celdas={fila.celdas[d]!} ausencias={fila.ausencias[d]!} puestos={puestos} tz={tz}
          nombrePersona={nombre} editable={editable} onAbrir={(c) => onAbrir(c, d)} onNuevo={onNuevo} />
      ))}
    </>
  );
}
