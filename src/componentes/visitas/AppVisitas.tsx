"use client";

// Ruta del día del trabajador: sus visitas ordenadas por cercanía (o por hora), con la distancia de cada tramo.
// Los datos se bajan al teléfono (copia cifrada) para consultarlos sin red.
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { useBandeja } from "@/componentes/activos/ProveedorBandeja";
import { estilos } from "@/componentes/activos/comun";
import { aErrorApi, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLarga, fechaHora } from "@/activos/formato";
import type { MiVisita } from "@/activos/tipos";
import { obtenerPosicion } from "@/visitas/posicion";
import { ordenarPorCercania, ordenarPorHora, textoDistancia, type Punto } from "@/visitas/ruta";

const hoyIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
const mas = (f: string, n: number) => { const d = new Date(`${f}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ETIQUETA: Record<string, string> = { programada: "Pendiente", en_curso: "En curso", cerrada: "Cerrada", cancelada: "Cancelada" };

export default function AppVisitas() {
  const { perfil, cliente } = useSesionLista();
  const bandeja = useBandeja();
  const [fecha, setFecha] = useState(hoyIso());
  const [visitas, setVisitas] = useState<MiVisita[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiaDe, setCopiaDe] = useState<number | null>(null);
  const [modo, setModo] = useState<"cercania" | "hora">("cercania");
  const [origen, setOrigen] = useState<Punto | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const { lista, leerCache, guardarCache, version } = bandeja;

  const cargar = useCallback(async () => {
    if (!lista) return;
    try {
      // Se baja la semana entera para tenerla sin red: el día pedido se pinta y el resto queda en la copia.
      const semana = await llamar<MiVisita[]>(cliente, "act_mis_visitas", { p_desde: mas(hoyIso(), -1), p_hasta: mas(hoyIso(), 7) });
      for (let i = -1; i <= 7; i++) await guardarCache(`ruta-${mas(hoyIso(), i)}`, semana.filter((x) => x.fecha === mas(hoyIso(), i)));
      const dia = semana.filter((x) => x.fecha === fecha);
      if (fecha < mas(hoyIso(), -1) || fecha > mas(hoyIso(), 7)) setVisitas(await llamar<MiVisita[]>(cliente, "act_mis_visitas", { p_desde: fecha, p_hasta: fecha })); else setVisitas(dia);
      setCopiaDe(null); setError(null);
    } catch (e) {
      const err = aErrorApi(e);
      const c = await leerCache<MiVisita[]>(`ruta-${fecha}`);
      if (c) { setVisitas(c.valor); setCopiaDe(c.guardado); setError(null); }
      else { setVisitas([]); setError(err.sinRed ? "Sin conexión y sin copia de este día en el móvil." : err.message); }
    }
  }, [cliente, fecha, lista, leerCache, guardarCache]);
  useCargaDiferida(useCallback(() => { void version; return cargar(); }, [cargar, version]));

  async function usarMiUbicacion() {
    setLocalizando(true);
    const p = await obtenerPosicion(8000, 60_000);
    setLocalizando(false);
    if (p) setOrigen({ latitud: p.latitud, longitud: p.longitud }); else setError("No se pudo obtener tu ubicación: se ordena desde la primera visita.");
  }

  const ordenadas = useMemo(() => {
    const vs = (visitas ?? []).filter((x) => x.estado !== "cancelada");
    const paradas = vs.map((x) => ({ id: x.id, hora: x.hora, punto: x.inmueble.latitud !== null && x.inmueble.longitud !== null ? { latitud: x.inmueble.latitud, longitud: x.inmueble.longitud } : null }));
    if (modo === "hora") { const o = ordenarPorHora(paradas); return { lista: o.map((i) => vs.find((x) => x.id === i)!), tramos: null as (number | null)[] | null, total: 0 }; }
    const r = ordenarPorCercania(paradas, origen);
    return { lista: r.orden.map((i) => vs.find((x) => x.id === i)!), tramos: r.tramosM, total: r.totalM };
  }, [visitas, modo, origen]);

  if (!perfil.modulos.includes("visitas")) return <Aviso tipo="info">Las visitas no están contratadas en tu empresa.</Aviso>;
  const hechas = ordenadas.lista.filter((x) => x.estado === "cerrada").length;

  return (
    <div className="pila" data-testid="app-visitas">
      <div className="cabecera-pagina"><h1 style={{ margin: 0 }}>Mis visitas</h1></div>
      <div className="fila" style={{ justifyContent: "space-between" }}>
        <button className="btn btn-s" onClick={() => { setVisitas(null); setFecha(mas(fecha, -1)); }} aria-label="Día anterior">←</button>
        <strong>{fecha === hoyIso() ? "Hoy · " : ""}{fechaLarga(fecha)}</strong>
        <button className="btn btn-s" onClick={() => { setVisitas(null); setFecha(mas(fecha, 1)); }} aria-label="Día siguiente">→</button>
      </div>
      {copiaDe ? <Aviso tipo="aviso">Sin conexión: ruta guardada en el móvil el {fechaHora(new Date(copiaDe).toISOString())}.</Aviso> : null}
      {error ? <Aviso tipo="aviso">{error}</Aviso> : null}
      <div className="fila-envuelta">
        <button className="btn btn-s" aria-pressed={modo === "cercania"} onClick={() => setModo("cercania")} style={modo === "cercania" ? { background: "var(--acento-suave)" } : undefined}>Por cercanía</button>
        <button className="btn btn-s" aria-pressed={modo === "hora"} onClick={() => setModo("hora")} style={modo === "hora" ? { background: "var(--acento-suave)" } : undefined}>Por hora</button>
        {modo === "cercania" ? <button className="btn btn-s" onClick={() => void usarMiUbicacion()} disabled={localizando}>{origen ? "Actualizar mi ubicación" : localizando ? "Localizando…" : "Ordenar desde mi ubicación"}</button> : null}
      </div>
      {visitas === null ? <p role="status" className="suave">Cargando…</p> : ordenadas.lista.length === 0 ? <div className="vacio">No tienes visitas este día.</div> : (
        <>
          <p className="suave" data-testid="resumen-ruta">{hechas} de {ordenadas.lista.length} hechas{ordenadas.total > 0 ? ` · ${textoDistancia(ordenadas.total)} en total` : ""}</p>
          <ol className="lista-recibos" style={{ listStyle: "none" }}>
            {ordenadas.lista.map((x, i) => (
              <li key={x.id}>
                {ordenadas.tramos && ordenadas.tramos[i] !== null && ordenadas.tramos[i] !== undefined ? <div className="suave" style={{ fontSize: 12, margin: "2px 0 4px 6px" }}>↓ {textoDistancia(ordenadas.tramos[i]!)}{i === 0 && origen ? " desde tu ubicación" : ""}</div> : null}
                <Link href={`/app/visitas/ejecutar?id=${x.id}`} className={`${estilos.item} ${estilos.itemLink}`} data-alerta="0">
                  <div>
                    <strong>{i + 1}. {x.inmueble.nombre}</strong>
                    <div className="suave">{x.hora ? `${x.hora.slice(0, 5)} · ` : ""}{x.servicio} · {x.cliente}</div>
                    {x.inmueble.direccion ? <div className="suave" style={{ fontSize: 12 }}>{x.inmueble.direccion}</div> : null}
                    <div className="suave" style={{ fontSize: 12 }}>{x.tareas.filter((t) => t.hecha).length}/{x.tareas.length} tareas · {x.fotos.filter((f) => !f.descartada).length} fotos</div>
                  </div>
                  <span className={`insignia ${x.estado === "cerrada" ? "" : x.estado === "en_curso" ? "info" : "neutra"}`}>{ETIQUETA[x.estado]}</span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
