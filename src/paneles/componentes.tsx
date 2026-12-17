"use client";

// Vista de cada widget del panel. Reciben los datos ya cargados (reales o de ejemplo) y no llaman a la API: así la misma vista sirve
// para el widget activo, para su vista previa atenuada y para la galería. TypeScript obliga a que cada identificador de
// definiciones.ts tenga aquí su vista y su lista de datos.
import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { SedePerfil } from "../lib/tipos";
import { ROTULO_TIPO_CORTO } from "../pausas/textos";
import { CLASE_ESTADO, ROTULO_ESTADO } from "../rondas/textos";
import type { IdWidget } from "./definiciones";
import { contarPor, cumplimientoPausas, estadoTerminales, horasTexto, totalesHoras, ultimosDias, type DatosPanel, type DiaHoras } from "./datos";
import { Badge } from "../componentes/ui/shadcn/badge";
import { Progress } from "../componentes/ui/shadcn/progress";
import { Tabs, TabsList, TabsTrigger } from "../componentes/ui/shadcn/tabs";
import { GraficoAnillo, GraficoBarras } from "../componentes/ui/graficos";

const MapaSedes = dynamic(() => import("./MapaSedes"), { ssr: false, loading: () => <div className="h-[300px] animate-pulse rounded-lg bg-muted" /> });

export interface PropsVista { datos: DatosPanel; sedes: readonly SedePerfil[]; ejemplo?: boolean }

/** De qué parte de los datos vive cada widget: si esa parte falla, el widget lo dice en vez de enseñar ceros. */
export const CLAVES_DATOS: Record<IdWidget, (keyof DatosPanel)[]> = {
  presentes: ["resumen"], fichajes_hoy: ["resumen"], ausencias_hoy: ["ausencias"], incidencias_abiertas: ["incidencias"], alertas: ["alertas"],
  terminales: ["terminales"], horas: ["resumen"], pausas_cumplimiento: ["pausas"], rondas_curso: ["rondas"], mapa_sedes: ["resumen"],
  mi_jornada: ["resumen"], mis_turnos: ["turnos"],
};

function Cifra({ valor, texto, pie }: { valor: ReactNode; texto: string; pie?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-4xl leading-none font-bold tabular-nums" data-testid="cifra">{valor}</div>
      <div className="text-sm text-muted-foreground">{texto}</div>
      {pie ? <div className="mt-1 flex flex-wrap gap-1.5">{pie}</div> : null}
    </div>
  );
}

const Enlace = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">{children}</Link>
);

const etiquetaDia = (f: string) => `${f.slice(8)}/${f.slice(5, 7)}`;

function VistaPresentes({ datos }: PropsVista) {
  const r = datos.resumen;
  if (!r) return null;
  const pct = r.trabajadores > 0 ? Math.round((r.presentes / r.trabajadores) * 100) : 0;
  return (
    <div className="flex flex-col gap-3">
      <Cifra valor={r.presentes} texto={`de ${r.trabajadores} ${r.trabajadores === 1 ? "persona" : "personas"} en plantilla`} />
      <Progress value={pct} aria-label={`${pct} % de la plantilla presente`} />
      {r.truncado ? <p className="text-xs text-muted-foreground">Se cuentan las primeras 400 personas del ámbito.</p> : null}
    </div>
  );
}

function VistaFichajes({ datos }: PropsVista) {
  const f = datos.resumen?.fichajes_hoy;
  if (!f) return null;
  return (
    <div className="flex flex-col gap-3">
      <Cifra valor={f.entradas + f.salidas} texto="fichajes hoy" pie={<><Badge variant="secondary">{f.entradas} entradas</Badge><Badge variant="outline">{f.salidas} salidas</Badge></>} />
    </div>
  );
}

function VistaAusencias({ datos }: PropsVista) {
  const a = datos.ausencias;
  if (!a) return null;
  const por = contarPor(a, (x) => x.categoria).slice(0, 3);
  return <Cifra valor={a.length} texto={a.length === 1 ? "persona ausente hoy" : "personas ausentes hoy"} pie={por.map((p) => <Badge key={p.clave} variant="outline">{p.clave}: {p.n}</Badge>)} />;
}

function VistaIncidencias({ datos, ejemplo }: PropsVista) {
  const i = datos.incidencias;
  if (!i) return null;
  const por = contarPor(i, (x) => x.tipo).slice(0, 3);
  return (
    <div className="flex flex-col gap-3">
      <Cifra valor={i.length} texto={i.length === 1 ? "incidencia abierta" : "incidencias abiertas"} pie={por.map((p) => <Badge key={p.clave} variant={i.length ? "destructive" : "outline"}>{ROTULO_TIPO_CORTO[p.clave as keyof typeof ROTULO_TIPO_CORTO] ?? p.clave}: {p.n}</Badge>)} />
      {ejemplo ? null : <Enlace href="/consola/incidencias">Ver incidencias del día</Enlace>}
    </div>
  );
}

const ROTULO_SEVERIDAD = { aviso: "Aviso", alerta: "Alerta", critica: "Crítica" } as const;
function VistaAlertas({ datos, ejemplo }: PropsVista) {
  const a = datos.alertas;
  if (!a) return null;
  const por = contarPor(a, (x) => x.severidad);
  return (
    <div className="flex flex-col gap-3">
      <Cifra valor={a.length} texto={a.length === 1 ? "alerta abierta" : "alertas abiertas"} pie={por.map((p) => <Badge key={p.clave} variant={p.clave === "critica" ? "destructive" : "outline"}>{ROTULO_SEVERIDAD[p.clave as keyof typeof ROTULO_SEVERIDAD] ?? p.clave}: {p.n}</Badge>)} />
      {ejemplo ? null : <Enlace href="/consola/rondas">Ver seguimiento de rondas</Enlace>}
    </div>
  );
}

function VistaTerminales({ datos, ejemplo }: PropsVista) {
  const [ahora] = useState(() => Date.now());
  const t = datos.terminales;
  if (!t) return null;
  const e = estadoTerminales(t, ahora);
  return (
    <div className="flex flex-col gap-3">
      <Cifra valor={e.activos} texto={e.activos === 1 ? "dispositivo activo" : "dispositivos activos"} pie={<>
        <Badge variant={e.sinContacto ? "destructive" : "outline"}>{e.sinContacto} sin contacto en 24 h</Badge>
        <Badge variant="outline">{e.revocados} revocados</Badge>
        <Badge variant={e.pendientes ? "secondary" : "outline"}>{e.pendientes} pendientes</Badge>
      </>} />
      {ejemplo ? null : <Enlace href="/consola/acceso">Acceso y dispositivos</Enlace>}
    </div>
  );
}

function VistaHoras({ datos }: PropsVista) {
  const [dias, setDias] = useState<"7" | "30">("7");
  const todas = datos.resumen?.horas_diarias;
  const serie = useMemo(() => ultimosDias(todas ?? [], Number(dias)), [todas, dias]);
  if (!todas) return null;
  const t = totalesHoras(serie);
  const filas = serie.map((d: DiaHoras) => ({ dia: etiquetaDia(d.fecha), planificadas: Math.round(d.planificadas_min / 6) / 10, trabajadas: Math.round(d.trabajadas_min / 6) / 10 }));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={dias} onValueChange={(v) => setDias(v as "7" | "30")}>
          <TabsList><TabsTrigger value="7">7 días</TabsTrigger><TabsTrigger value="30">30 días</TabsTrigger></TabsList>
        </Tabs>
        <div className="text-sm" data-testid="horas-totales">
          <span className="font-semibold">{horasTexto(t.trabajadas)}</span> trabajadas de <span className="font-semibold">{horasTexto(t.planificadas)}</span> planificadas
          {t.porcentaje !== null ? <Badge variant={t.porcentaje < 90 ? "destructive" : "secondary"} className="ml-2">{t.porcentaje} %</Badge> : null}
        </div>
      </div>
      <GraficoBarras datos={filas} claveX="dia" series={[{ clave: "planificadas", etiqueta: "Planificadas (h)" }, { clave: "trabajadas", etiqueta: "Trabajadas (h)" }]}
        descripcion={`Horas planificadas y trabajadas por día, últimos ${dias} días`} altura={230} testId="grafico-horas" />
    </div>
  );
}

function VistaPausas({ datos }: PropsVista) {
  const p = datos.pausas;
  if (!p) return null;
  const c = cumplimientoPausas(p);
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <GraficoAnillo porciones={[{ clave: "sin", etiqueta: "Sin incidencias", valor: c.sinIncidencias }, { clave: "con", etiqueta: "Con incidencias abiertas", valor: c.conIncidencias, color: "var(--chart-4)" }]}
        centro={c.porcentaje === null ? undefined : { valor: `${c.porcentaje} %`, texto: "cumplen" }} descripcion="Personas con y sin incidencias de pausa abiertas" altura={190} vacio="Nadie ha fichado en este periodo." />
      <div className="text-sm text-muted-foreground sm:w-40"><span className="font-semibold text-foreground">{c.nPausas}</span> pausas registradas entre {c.total} {c.total === 1 ? "persona" : "personas"}.</div>
    </div>
  );
}

function VistaRondas({ datos, ejemplo }: PropsVista) {
  const r = datos.rondas;
  if (!r) return null;
  const lista = r.rondas.filter((x) => x.situacion === "en_curso" || x.situacion === "retrasada").slice(0, 5);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(r.resumen).map(([k, n]) => <Badge key={k} variant="outline">{ROTULO_ESTADO[k as keyof typeof ROTULO_ESTADO] ?? k}: {n}</Badge>)}
      </div>
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">No hay rondas en curso ni retrasadas.</p> : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lista.map((x) => (
            <li key={x.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <span className="font-semibold">{x.nombre}</span>
              <span className="text-muted-foreground">{x.puntos_leidos}/{x.puntos_total} puntos</span>
              <Badge variant={CLASE_ESTADO(x.situacion) === "error" ? "destructive" : "secondary"} className="ml-auto">{ROTULO_ESTADO[x.situacion]}</Badge>
            </li>
          ))}
        </ul>
      )}
      {ejemplo ? null : <Enlace href="/consola/rondas">Abrir seguimiento</Enlace>}
    </div>
  );
}

function VistaMapa({ datos, sedes }: PropsVista) {
  const por = new Map((datos.resumen?.presentes_por_sede ?? []).map((x) => [x.sede_id, x.n]));
  const conPosicion = sedes.filter((s) => s.latitud !== null && s.longitud !== null).map((s) => ({ id: s.id, nombre: s.nombre, lat: s.latitud!, lon: s.longitud!, presentes: por.get(s.id) ?? 0 }));
  const sinPosicion = sedes.filter((s) => s.latitud === null || s.longitud === null);
  return (
    <div className="flex flex-col gap-3">
      {conPosicion.length > 0 ? <MapaSedes sedes={conPosicion} /> : <div className="flex h-24 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Ninguna sede tiene todavía su posición. Se indica en Sedes y zonas.</div>}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-sm" data-testid="lista-sedes">
        {sedes.map((s) => <li key={s.id}><Badge variant={por.get(s.id) ? "secondary" : "outline"}>{s.nombre}: {por.get(s.id) ?? 0} presentes</Badge></li>)}
      </ul>
      {sinPosicion.length > 0 ? <p className="text-xs text-muted-foreground">Sin posición en el mapa: {sinPosicion.map((s) => s.nombre).join(", ")}.</p> : null}
    </div>
  );
}

function VistaMiJornada({ datos }: PropsVista) {
  const r = datos.resumen;
  if (!r) return null;
  const abierta = r.presentes > 0;
  return <Cifra valor={<Badge variant={abierta ? "default" : "outline"} className="text-base">{abierta ? "Jornada abierta" : "Sin jornada abierta"}</Badge>} texto={`${r.fichajes_hoy.entradas} entradas y ${r.fichajes_hoy.salidas} salidas hoy`} />;
}

function VistaMisTurnos({ datos }: PropsVista) {
  const t = datos.turnos;
  if (!t) return null;
  const sig = [...t].sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 3);
  if (sig.length === 0) return <p className="text-sm text-muted-foreground">No tienes turnos asignados en los próximos 14 días.</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {sig.map((x) => {
        const f = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: x.zona_horaria });
        const h = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: x.zona_horaria });
        return <li key={x.turno_ref} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><span className="font-semibold">{f.format(new Date(x.inicio))} a {h.format(new Date(x.fin))}</span><span className="ml-auto text-muted-foreground">{x.sede}</span></li>;
      })}
    </ul>
  );
}

export const VISTAS: Record<IdWidget, (p: PropsVista) => ReactNode> = {
  presentes: VistaPresentes, fichajes_hoy: VistaFichajes, ausencias_hoy: VistaAusencias, incidencias_abiertas: VistaIncidencias, alertas: VistaAlertas,
  terminales: VistaTerminales, horas: VistaHoras, pausas_cumplimiento: VistaPausas, rondas_curso: VistaRondas, mapa_sedes: VistaMapa,
  mi_jornada: VistaMiJornada, mis_turnos: VistaMisTurnos,
};
