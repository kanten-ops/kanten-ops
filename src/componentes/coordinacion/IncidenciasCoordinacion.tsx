"use client";

// Incidencias abiertas para el dispatcher, en tres bloques según de dónde vienen: alertas de rondas, incidencias avisadas desde las
// rondas e incidencias de fichaje y pausas. El dispatcher reconoce y cierra las dos primeras (la base se lo permite) y solo mira las
// de fichaje y pausas, que resuelve el supervisor o el administrador. Una acción nunca borra nada: añade un movimiento al historial.
import { useCallback, useMemo, useState } from "react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { coordinacionApi } from "@/coordinacion/api";
import { fichaCorta, haceCuanto } from "@/coordinacion/logica";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { detalleIncidencia, ROTULO_TIPO } from "@/pausas/textos";
import type { IncidenciaFila as IncidenciaPausa } from "@/pausas/tipos";
import { ROTULO_ALERTA, ROTULO_INCIDENCIA, ROTULO_URGENCIA } from "@/rondas/textos";
import type { Alerta as AlertaRonda, IncidenciaFila as IncidenciaRonda } from "@/rondas/tipos";
import { horaLocal } from "@/lib/tiempo";
import { MarcoCoordinacion, SinModulo, TACTIL } from "./MarcoCoordinacion";

const SEV: Record<string, string> = { critica: "Crítica", alerta: "Alerta", aviso: "Aviso" };

export default function IncidenciasCoordinacion() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const ahora = useAhora() || 1;
  const conRondas = perfil.modulos.includes("rondas");
  const conPausas = perfil.modulos.includes("pausas");
  const [alertas, setAlertas] = useState<AlertaRonda[] | null>(null);
  const [partes, setPartes] = useState<IncidenciaRonda[] | null>(null);
  const [pausas, setPausas] = useState<IncidenciaPausa[] | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (perfil.rol !== "dispatcher") return;
    try {
      const [a, p, i] = await Promise.all([
        conRondas ? coordinacionApi.alertasRondas(cliente) : Promise.resolve([] as AlertaRonda[]),
        conRondas ? coordinacionApi.incidenciasRondas(cliente) : Promise.resolve([] as IncidenciaRonda[]),
        conPausas ? coordinacionApi.incidenciasPausas(cliente) : Promise.resolve([] as IncidenciaPausa[]),
      ]);
      setAlertas(a); setPartes(p); setPausas(i); setError("");
    } catch (e) { setError((e as Error).message); setAlertas((x) => x ?? []); setPartes((x) => x ?? []); setPausas((x) => x ?? []); }
  }, [cliente, perfil.rol, conRondas, conPausas]);
  useCargaDiferida(cargar);

  async function hacer(clave: string, f: () => Promise<unknown>) {
    setOcupado(clave); setError("");
    try { await f(); await cargar(); } catch (e) { setError((e as Error).message); } finally { setOcupado(null); }
  }
  const nombreSede = (id: string | null) => sedes.find((s) => s.id === id)?.nombre ?? "Toda la empresa";
  const tz = sedes[0]?.zona_horaria ?? "Europe/Madrid";
  const cuenta = useMemo(() => ({ alertas: (alertas ?? []).filter((a) => a.estado === "abierta").length, partes: (partes ?? []).filter((p) => p.estado === "abierta").length, pausas: (pausas ?? []).length }), [alertas, partes, pausas]);

  return (
    <MarcoCoordinacion activa="/consola/coordinacion/incidencias" titulo="Incidencias" testid="coordinacion-incidencias"
      descripcion="Lo abierto ahora, de la fuente que sea. Reconocer una alerta o una incidencia avisa de que alguien se ocupa; cerrarla la da por atendida."
      acciones={<Button variant="outline" className={TACTIL} onClick={() => void cargar()}>Actualizar</Button>}>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {alertas === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {alertas !== null ? (
        <>
          <div className="flex flex-wrap gap-3" data-testid="cifras-incidencias">
            <Cifra valor={conRondas ? cuenta.alertas : "—"} texto="alertas de rondas abiertas" alerta={cuenta.alertas > 0} testIdValor="n-alertas" />
            <Cifra valor={conRondas ? cuenta.partes : "—"} texto="incidencias de rondas sin atender" alerta={cuenta.partes > 0} testIdValor="n-partes" />
            <Cifra valor={conPausas ? cuenta.pausas : "—"} texto="incidencias de fichaje abiertas" alerta={cuenta.pausas > 0} testIdValor="n-pausas" />
          </div>

          <Card data-testid="bloque-alertas">
            <CardHeader><CardTitle>Alertas de rondas</CardTitle><CardDescription>Rondas no iniciadas, puntos sin leer y lecturas dudosas.</CardDescription></CardHeader>
            <CardContent>
              {!conRondas ? <SinModulo nombre="Las rondas" /> : alertas.length === 0 ? <p className="text-muted-foreground" data-testid="sin-alertas">No hay alertas abiertas.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {alertas.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="alerta-ronda" data-estado={a.estado} data-severidad={a.severidad}>
                      <Badge variant={a.severidad === "critica" ? "destructive" : "outline"}>{SEV[a.severidad] ?? a.severidad}</Badge>
                      <strong>{ROTULO_ALERTA[a.tipo] ?? a.tipo}</strong>
                      <span className="text-[13px] text-muted-foreground">{nombreSede(a.sede_id)} · {haceCuanto(a.creada_en, ahora)}{a.worker_ref ? ` · ${fichaCorta(a.worker_ref)}` : ""}</span>
                      <span className="flex-1" />
                      {a.estado === "abierta" ? <Button variant="outline" size="sm" className={TACTIL} disabled={ocupado !== null} onClick={() => void hacer(`a${a.id}r`, () => coordinacionApi.gestionarAlerta(cliente, a.id, "reconocer"))} data-testid="reconocer-alerta">Reconocer</Button> : <Badge variant="secondary">Reconocida</Badge>}
                      <Button size="sm" className={TACTIL} disabled={ocupado !== null} onClick={() => void hacer(`a${a.id}c`, () => coordinacionApi.gestionarAlerta(cliente, a.id, "cerrar"))} data-testid="cerrar-alerta">Cerrar</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card data-testid="bloque-partes">
            <CardHeader><CardTitle>Incidencias avisadas desde las rondas</CardTitle><CardDescription>Anomalías, daños o accesos que alguien declaró durante una ronda.</CardDescription></CardHeader>
            <CardContent>
              {!conRondas ? <SinModulo nombre="Las rondas" /> : (partes ?? []).length === 0 ? <p className="text-muted-foreground" data-testid="sin-partes">No hay incidencias sin atender.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {(partes ?? []).map((p) => (
                    <li key={p.id} className="flex flex-col gap-1.5 rounded-lg border p-3" data-testid="parte-ronda" data-estado={p.estado} data-urgencia={p.urgencia}>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={p.urgencia === "critica" || p.urgencia === "alta" ? "destructive" : "outline"}>{ROTULO_URGENCIA[p.urgencia]}</Badge>
                        <strong>{ROTULO_INCIDENCIA[p.tipo]}</strong>
                        <span className="text-[13px] text-muted-foreground">{nombreSede(p.sede_id)} · {haceCuanto(p.declarada_en, ahora)}</span>
                        <span className="flex-1" />
                        {p.estado === "abierta" ? <Button variant="outline" size="sm" className={TACTIL} disabled={ocupado !== null} onClick={() => void hacer(`p${p.id}r`, () => coordinacionApi.estadoIncidenciaRonda(cliente, p.id, "reconocida", null))} data-testid="reconocer-parte">Reconocer</Button> : <Badge variant="secondary">Reconocida</Badge>}
                        <Button size="sm" className={TACTIL} disabled={ocupado !== null} onClick={() => void hacer(`p${p.id}x`, () => coordinacionApi.estadoIncidenciaRonda(cliente, p.id, "resuelta", null))} data-testid="resolver-parte">Resolver</Button>
                      </div>
                      <p className="text-[14px]">{p.descripcion}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card data-testid="bloque-pausas">
            <CardHeader><CardTitle>Incidencias de fichaje y pausas</CardTitle><CardDescription>Solo lectura: las justifica o resuelve el supervisor o el administrador.</CardDescription></CardHeader>
            <CardContent>
              {!conPausas ? <SinModulo nombre="El módulo de pausas e incidencias" /> : (pausas ?? []).length === 0 ? <p className="text-muted-foreground" data-testid="sin-pausas">No hay incidencias de fichaje abiertas.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {(pausas ?? []).map((i) => (
                    <li key={i.id} className="flex flex-col gap-0.5 rounded-lg border p-3" data-testid="incidencia-fichaje" data-tipo={i.tipo}>
                      <div className="flex flex-wrap items-center gap-2"><Badge variant="destructive">Abierta</Badge><strong>{ROTULO_TIPO[i.tipo]}</strong><span className="text-[13px] text-muted-foreground">{nombreSede(i.sede_id)} · {fichaCorta(i.worker_ref)} · {haceCuanto(i.detectada_en, ahora)}</span></div>
                      <span className="text-[14px] text-muted-foreground">{detalleIncidencia(i.tipo, i.detalle, (iso) => horaLocal(iso, tz))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </MarcoCoordinacion>
  );
}
