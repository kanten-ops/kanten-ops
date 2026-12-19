"use client";

// Rondas en curso y partes (visitas) de hoy para el dispatcher. Puede asignar a quien haga una ronda o una visita que todavía no ha
// empezado, entre las personas de su sede; no cambia rutas, calendarios ni reglas. Se refresca solo cada 20 segundos.
import { useCallback, useEffect, useMemo, useState } from "react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import type { VisitaFila } from "@/activos/tipos";
import { coordinacionApi } from "@/coordinacion/api";
import { fichaCorta, rondaAsignable } from "@/coordinacion/logica";
import { useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, horaLocal } from "@/lib/tiempo";
import { CLASE_ESTADO, ROTULO_ESTADO } from "@/rondas/textos";
import type { FilaSeguimiento, Seguimiento, Situacion } from "@/rondas/tipos";
import { MarcoCoordinacion, SinModulo, TACTIL } from "./MarcoCoordinacion";

const ORDEN: Situacion[] = ["retrasada", "en_curso", "programada", "incompleta", "omitida", "completada", "cancelada"];
type Objetivo = { tipo: "ronda"; fila: FilaSeguimiento } | { tipo: "visita"; fila: VisitaFila } | null;

export default function RondasCoordinacion() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, trabajadores } = useDatosConsola();
  const conRondas = perfil.modulos.includes("rondas");
  const conVisitas = perfil.modulos.includes("visitas");
  const [seg, setSeg] = useState<Seguimiento | null>(null);
  const [visitas, setVisitas] = useState<VisitaFila[] | null>(null);
  const [error, setError] = useState("");
  const [asignar, setAsignar] = useState<Objetivo>(null);
  const tz = sedes[0]?.zona_horaria ?? "Europe/Madrid";

  const cargar = useCallback(async () => {
    if (perfil.rol !== "dispatcher") return;
    try {
      const hoy = fechaLocal(new Date().toISOString(), tz);
      const [s, v] = await Promise.all([
        conRondas ? coordinacionApi.seguimientoRondas(cliente) : Promise.resolve(null),
        conVisitas ? coordinacionApi.visitasDelDia(cliente, hoy) : Promise.resolve([] as VisitaFila[]),
      ]);
      setSeg(s ?? { evaluado_en: null, ahora: "", rondas: [], resumen: {}, alertas_abiertas: 0 }); setVisitas(v); setError("");
    } catch (e) { setError((e as Error).message); setSeg((x) => x ?? { evaluado_en: null, ahora: "", rondas: [], resumen: {}, alertas_abiertas: 0 }); setVisitas((x) => x ?? []); }
  }, [cliente, perfil.rol, conRondas, conVisitas, tz]);
  useCargaDiferida(cargar);
  useEffect(() => { const t = setInterval(() => void cargar(), 20_000); return () => clearInterval(t); }, [cargar]);

  const rondas = useMemo(() => (seg?.rondas ?? []).filter((r) => r.situacion !== "cancelada").sort((a, b) => ORDEN.indexOf(a.situacion) - ORDEN.indexOf(b.situacion) || a.inicio_previsto.localeCompare(b.inicio_previsto)), [seg]);
  const cuenta = (s: Situacion) => rondas.filter((r) => r.situacion === s).length;
  const nombreSede = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "Sede";

  return (
    <MarcoCoordinacion activa="/consola/coordinacion/rondas" titulo="Rondas y partes" testid="coordinacion-rondas"
      descripcion="Las rondas de vigilancia y las visitas de hoy, con su situación. Asigna a quien las hace mientras no hayan empezado."
      acciones={<Button variant="outline" className={TACTIL} onClick={() => void cargar()}>Actualizar</Button>}>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {seg === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {seg !== null ? (
        <>
          <div className="flex flex-wrap gap-3" data-testid="cifras-rondas">
            <Cifra valor={conRondas ? cuenta("en_curso") : "—"} texto="rondas en curso" testIdValor="n-en-curso" />
            <Cifra valor={conRondas ? cuenta("retrasada") : "—"} texto="rondas retrasadas" alerta={cuenta("retrasada") > 0} testIdValor="n-retrasadas" />
            <Cifra valor={conRondas ? rondas.filter((r) => r.sin_asignar && rondaAsignable(r)).length : "—"} texto="rondas sin asignar" alerta={rondas.some((r) => r.sin_asignar && rondaAsignable(r))} testIdValor="n-sin-asignar" />
            <Cifra valor={conVisitas ? (visitas ?? []).length : "—"} texto="visitas de hoy" testIdValor="n-visitas" />
          </div>

          <Card data-testid="bloque-rondas">
            <CardHeader><CardTitle>Rondas</CardTitle><CardDescription>De las doce horas anteriores a las doce siguientes. Las más urgentes van primero.</CardDescription></CardHeader>
            <CardContent>
              {!conRondas ? <SinModulo nombre="Las rondas" /> : rondas.length === 0 ? <p className="text-muted-foreground" data-testid="sin-rondas">No hay rondas en este periodo.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {rondas.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="ronda" data-situacion={r.situacion}>
                      <Badge variant={CLASE_ESTADO(r.situacion) === "error" ? "destructive" : r.situacion === "en_curso" ? "default" : "outline"}>{ROTULO_ESTADO[r.situacion]}</Badge>
                      <strong>{r.nombre}</strong>
                      <span className="text-[13px] text-muted-foreground tabular-nums">{nombreSede(r.sede_id)} · {horaLocal(r.inicio_previsto, tz)}–{horaLocal(r.fin_previsto, tz)} · {r.puntos_leidos} de {r.puntos_total} puntos</span>
                      <span className={r.sin_asignar ? "font-semibold text-destructive" : "text-muted-foreground"}>{r.sin_asignar ? "Sin asignar" : fichaCorta(r.worker_ref, r.trabajador)}</span>
                      {r.alertas_abiertas > 0 ? <Badge variant="destructive">{r.alertas_abiertas} {r.alertas_abiertas === 1 ? "alerta" : "alertas"}</Badge> : null}
                      <span className="flex-1" />
                      {rondaAsignable(r) ? <Button variant="outline" size="sm" className={TACTIL} onClick={() => setAsignar({ tipo: "ronda", fila: r })} data-testid="asignar-ronda">{r.sin_asignar ? "Asignar" : "Reasignar"}</Button> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card data-testid="bloque-visitas">
            <CardHeader><CardTitle>Partes de visita de hoy</CardTitle><CardDescription>Visitas programadas a inmuebles de clientes, con su avance.</CardDescription></CardHeader>
            <CardContent>
              {!conVisitas ? <SinModulo nombre="Las visitas" /> : (visitas ?? []).length === 0 ? <p className="text-muted-foreground" data-testid="sin-visitas">Hoy no hay visitas programadas.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {(visitas ?? []).map((v) => (
                    <li key={v.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="visita" data-estado={v.estado}>
                      <Badge variant={v.estado === "programada" ? "outline" : "secondary"}>{v.estado.replace(/_/g, " ")}</Badge>
                      <strong>{v.inmueble}</strong>
                      <span className="text-[13px] text-muted-foreground">{v.cliente} · {v.servicio}{v.hora ? ` · ${v.hora.slice(0, 5)}` : ""} · {v.tareas_hechas} de {v.tareas_total} tareas</span>
                      <span className={v.worker_ref ? "text-muted-foreground" : "font-semibold text-destructive"}>{v.worker_ref ? fichaCorta(v.worker_ref, v.nombre) : "Sin asignar"}</span>
                      {v.incidencias > 0 ? <Badge variant="destructive">{v.incidencias} {v.incidencias === 1 ? "incidencia" : "incidencias"}</Badge> : null}
                      <span className="flex-1" />
                      {v.estado === "programada" ? <Button variant="outline" size="sm" className={TACTIL} onClick={() => setAsignar({ tipo: "visita", fila: v })} data-testid="asignar-visita">{v.worker_ref ? "Reasignar" : "Asignar"}</Button> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
      {asignar ? <Asignar objetivo={asignar} onCerrar={() => setAsignar(null)} onHecho={async () => { setAsignar(null); await cargar(); }} trabajadores={trabajadores} /> : null}
    </MarcoCoordinacion>
  );
}

function Asignar({ objetivo, trabajadores, onCerrar, onHecho }: { objetivo: NonNullable<Objetivo>; trabajadores: ReturnType<typeof useDatosConsola>["trabajadores"]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const sedeId = objetivo.fila.sede_id;
  const candidatos = trabajadores.filter((t) => t.sede_id === sedeId && t.estado !== "baja");
  const actual = objetivo.fila.worker_ref ?? "";
  const [worker, setWorker] = useState(actual);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const titulo = objetivo.tipo === "ronda" ? objetivo.fila.nombre : objetivo.fila.inmueble;
  async function guardar() {
    setGuardando(true); setError("");
    try {
      const w = worker === "" ? null : worker;
      if (objetivo.tipo === "ronda") await coordinacionApi.asignarRonda(cliente, objetivo.fila.id, w);
      else await coordinacionApi.asignarVisita(cliente, objetivo.fila.id, w);
      await onHecho();
    } catch (e) { setError((e as Error).message); setGuardando(false); }
  }
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !guardando) onCerrar(); }}>
      <DialogContent data-testid="dialogo-asignar">
        <DialogHeader><DialogTitle>Asignar: {titulo}</DialogTitle><DialogDescription>Solo se puede cambiar mientras no haya empezado. Aparecen las personas de la sede, por su ficha.</DialogDescription></DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="asignar-persona">Persona</Label>
          <NativeSelect id="asignar-persona" value={worker} onChange={(e) => setWorker(e.target.value)} className={TACTIL}>
            <NativeSelectOption value="">Sin asignar</NativeSelectOption>
            {candidatos.map((t) => <NativeSelectOption key={t.id} value={t.worker_ref}>{fichaCorta(t.worker_ref, t.nombre)}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        {error ? <Alerta tipo="error">{error}</Alerta> : null}
        <DialogFooter>
          <Button variant="outline" className={TACTIL} onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button className={TACTIL} onClick={() => void guardar()} disabled={guardando || worker === actual} data-testid="guardar-asignacion">Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
