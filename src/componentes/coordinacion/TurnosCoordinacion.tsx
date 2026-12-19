"use client";

// Turnos de hoy, por sede, para el dispatcher: quién trabaja ahora, qué turnos faltan por empezar y cuáles no tienen a nadie. Es solo
// lectura: crear, mover o asignar un turno es del supervisor de la sede o del administrador con segundo factor, y la base lo impone.
// El dispatcher no recibe nombres: cada turno lleva el código de ficha de la persona.
import { useCallback, useMemo, useState } from "react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { coordinacionApi, type TurnosSede } from "@/coordinacion/api";
import { coberturaDe, fichaCorta, turnosDeHoy, type SituacionTurno } from "@/coordinacion/logica";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, horaLocal, lunesDe, sumarDias } from "@/lib/tiempo";
import type { TurnoAbierto } from "@/planificacion/tipos";
import { MarcoCoordinacion, SinModulo, TACTIL } from "./MarcoCoordinacion";

const ROTULO: Record<SituacionTurno, string> = { pendiente: "Por empezar", en_curso: "En curso", terminado: "Terminado" };

export default function TurnosCoordinacion() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, puestos, trabajadores } = useDatosConsola();
  const ahora = useAhora() || 1;
  const [semana, setSemana] = useState<TurnosSede[] | null>(null);
  const [abiertos, setAbiertos] = useState<TurnoAbierto[] | null>(null);
  const [error, setError] = useState("");
  const conModulo = perfil.modulos.includes("cuadrantes");
  const tz = sedes[0]?.zona_horaria ?? "Europe/Madrid";

  const cargar = useCallback(async () => {
    if (!conModulo || perfil.rol !== "dispatcher") return;
    try {
      const lunes = lunesDe(fechaLocal(new Date().toISOString(), tz));
      const desde = new Date();
      const [s, a] = await Promise.all([coordinacionApi.turnosSemana(cliente, lunes, sumarDias(lunes, 6)), coordinacionApi.turnosAbiertos(cliente, desde, new Date(desde.getTime() + 7 * 86_400_000))]);
      setSemana(s); setAbiertos(a); setError("");
    } catch (e) { setError((e as Error).message); setSemana((x) => x ?? []); }
  }, [cliente, conModulo, perfil.rol, tz]);
  useCargaDiferida(cargar);

  const porSede = useMemo(() => sedes.map((s) => {
    const celdas = semana?.find((x) => x.sedeId === s.id)?.celdas ?? [];
    const turnos = turnosDeHoy(celdas, s.id, s.zona_horaria, ahora);
    return { sede: s, turnos, cobertura: coberturaDe(turnos), conCuadrante: semana?.some((x) => x.sedeId === s.id) ?? false };
  }), [sedes, semana, ahora]);
  const total = useMemo(() => porSede.reduce((a, x) => ({ turnos: a.turnos + x.cobertura.total, sinAsignar: a.sinAsignar + x.cobertura.sinAsignar, enCurso: a.enCurso + x.cobertura.enCurso }), { turnos: 0, sinAsignar: 0, enCurso: 0 }), [porSede]);
  const puesto = (id: string | null) => puestos.find((p) => p.id === id)?.nombre ?? "Sin puesto";
  const nombreSede = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "Sede";

  return (
    <MarcoCoordinacion activa="/consola/coordinacion/turnos" titulo="Turnos de hoy" testid="coordinacion-turnos"
      descripcion="Solo lectura. Para asignar o cambiar un turno, avisa al supervisor de la sede o al administrador."
      acciones={<Button variant="outline" className={TACTIL} onClick={() => void cargar()}>Actualizar</Button>}>
      {!conModulo ? <SinModulo nombre="Los cuadrantes de turnos" /> : (
        <>
          {error ? <Alerta tipo="error">{error}</Alerta> : null}
          {semana === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
          {semana !== null ? (
            <>
              <div className="flex flex-wrap gap-3" data-testid="cifras-turnos">
                <Cifra valor={total.turnos} texto="turnos hoy" testIdValor="turnos-hoy" />
                <Cifra valor={total.enCurso} texto="en curso ahora" testIdValor="turnos-en-curso" />
                <Cifra valor={total.sinAsignar} texto="de hoy sin persona" alerta={total.sinAsignar > 0} testIdValor="turnos-sin-persona" />
                <Cifra valor={abiertos?.length ?? "—"} texto="turnos abiertos en 7 días" alerta={(abiertos?.length ?? 0) > 0} testIdValor="turnos-abiertos" />
              </div>
              {porSede.map(({ sede, turnos, cobertura, conCuadrante }) => (
                <Card key={sede.id} data-testid="turnos-sede" aria-label={sede.nombre}>
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2">{sede.nombre}
                      {conCuadrante ? <Badge variant={cobertura.sinAsignar > 0 ? "destructive" : "secondary"}>{cobertura.asignados} de {cobertura.total} con persona</Badge> : <Badge variant="outline">Sin cuadrante esta semana</Badge>}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {turnos.length === 0 ? <p className="text-muted-foreground">{conCuadrante ? "Ningún turno publicado empieza hoy." : "Esta sede no tiene cuadrante publicado esta semana."}</p> : (
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {turnos.map((t) => {
                          const w = t.workerRef ? trabajadores.find((x) => x.worker_ref === t.workerRef) : null;
                          return (
                            <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="turno-hoy" data-situacion={t.situacion} data-sin-persona={t.workerRef === null ? "1" : "0"}>
                              <strong className="tabular-nums">{horaLocal(t.inicio, sede.zona_horaria)}–{horaLocal(t.fin, sede.zona_horaria)}</strong>
                              <span>{puesto(t.puestoId)}</span>
                              <span className={t.workerRef === null ? "font-semibold text-destructive" : "text-muted-foreground"}>{fichaCorta(t.workerRef, w?.nombre)}</span>
                              <span className="flex-1" />
                              <Badge variant={t.situacion === "en_curso" ? "default" : "outline"}>{ROTULO[t.situacion]}</Badge>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
              <Card data-testid="turnos-abiertos-lista">
                <CardHeader><CardTitle>Turnos abiertos de los próximos 7 días</CardTitle></CardHeader>
                <CardContent>
                  {!abiertos || abiertos.length === 0 ? <p className="text-muted-foreground">No hay turnos sin persona en los próximos 7 días.</p> : (
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {abiertos.map((t) => (
                        <li key={t.turno_ref} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="turno-abierto">
                          <strong>{nombreSede(t.sede_id)}</strong>
                          <span className="tabular-nums">{new Date(t.inicio).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: t.zona_horaria })} · {horaLocal(t.inicio, t.zona_horaria)}–{horaLocal(t.fin, t.zona_horaria)}</span>
                          <span className="text-muted-foreground">{t.puesto ?? "Sin puesto"}</span>
                          <span className="flex-1" />
                          {t.reclamos ? <Badge variant="secondary">{t.reclamos} {t.reclamos === 1 ? "petición" : "peticiones"}</Badge> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </>
          ) : null}
        </>
      )}
    </MarcoCoordinacion>
  );
}
