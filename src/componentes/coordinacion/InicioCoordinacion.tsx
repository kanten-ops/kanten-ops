"use client";

// Inicio del dispatcher: qué pasa ahora en toda la empresa y qué pide atención primero. Se refresca solo cada 30 segundos. Cada cifra
// lleva a la pantalla donde se atiende. Un bloque cuyo módulo no está contratado, o que no se pudo pedir, dice «—» y no cuenta como cero.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCwIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { coordinacionApi } from "@/coordinacion/api";
import { cifraONulo, haceCuanto, resumenCoordinacion, urgentes } from "@/coordinacion/logica";
import { cargarPanel, datosVacios, type DatosPanel, type ErroresPanel } from "@/paneles/datos";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal } from "@/lib/tiempo";
import { ROTULO_TIPO } from "@/pausas/textos";
import { ROTULO_ALERTA } from "@/rondas/textos";
import { MarcoCoordinacion, TACTIL } from "./MarcoCoordinacion";

const ACCESOS = [
  { href: "/consola/coordinacion/turnos", texto: "Turnos de hoy", ayuda: "Quién trabaja hoy en cada sede y qué turnos no tienen a nadie.", modulo: null as string | null },
  { href: "/consola/coordinacion/incidencias", texto: "Incidencias", ayuda: "Alertas e incidencias de rondas y de fichaje, para reconocerlas o cerrarlas.", modulo: null },
  { href: "/consola/coordinacion/rondas", texto: "Rondas y partes", ayuda: "Rondas en curso y visitas de hoy, con la asignación de quien las hace.", modulo: null },
  { href: "/consola/coordinacion/mensajes", texto: "Mensajes", ayuda: "Canales de equipo y mensajes directos con las personas del turno.", modulo: "equipo" },
];

interface Estado { datos: DatosPanel; errores: ErroresPanel; abiertos: Awaited<ReturnType<typeof coordinacionApi.turnosAbiertos>> | null }

export default function InicioCoordinacion() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const ahora = useAhora() || 1;
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState("");
  const tz = sedes[0]?.zona_horaria ?? "Europe/Madrid";

  const cargar = useCallback(async () => {
    if (perfil.rol !== "dispatcher") return;
    try {
      const hoy = fechaLocal(new Date().toISOString(), tz);
      const desde = new Date();
      const [{ datos, errores }, abiertos] = await Promise.all([
        cargarPanel(cliente, { sede: null, periodo: 7, hoy, rol: perfil.rol, modulos: perfil.modulos }),
        perfil.modulos.includes("cuadrantes") ? coordinacionApi.turnosAbiertos(cliente, desde, new Date(desde.getTime() + 7 * 86_400_000)).catch(() => null) : Promise.resolve(null),
      ]);
      setEstado({ datos, errores, abiertos });
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente, perfil.rol, perfil.modulos, tz]);
  useCargaDiferida(cargar);
  useEffect(() => { const t = setInterval(() => void cargar(), 30_000); return () => clearInterval(t); }, [cargar]);

  const datos = estado?.datos ?? datosVacios();
  const r = useMemo(() => resumenCoordinacion(datos, estado?.abiertos ?? null, ahora), [datos, estado, ahora]);
  const urgentesAhora = useMemo(() => urgentes(datos.alertas, datos.incidencias), [datos]);
  const nombreSede = (id: string | null) => sedes.find((s) => s.id === id)?.nombre ?? "Toda la empresa";
  const tarjeta = (href: string, valor: number | null, texto: string, alerta: boolean, testId: string) => (
    <Link href={href} className="flex min-w-[140px] flex-1 rounded-xl outline-offset-2" data-testid={testId} aria-label={`${texto}: ${valor === null ? "sin datos" : valor}`}>
      <Card className={`min-h-[84px] w-full justify-center gap-0 px-4 py-3 transition-colors hover:bg-accent ${alerta ? "border-destructive/60" : ""}`} data-alerta={alerta ? "1" : "0"}>
        <strong className="text-2xl leading-tight tabular-nums">{cifraONulo(valor)}</strong>
        <span className="text-xs text-muted-foreground">{texto}</span>
      </Card>
    </Link>
  );

  return (
    <MarcoCoordinacion activa="/consola/coordinacion" titulo="Coordinación" testid="coordinacion-inicio"
      descripcion="Lo que pasa ahora en toda la empresa y lo que necesita que alguien actúe. Ves fichas, no nombres: el dispatcher no recibe nombres de personas."
      acciones={<Button variant="outline" className={TACTIL} onClick={() => void cargar()} data-testid="actualizar-coordinacion"><RefreshCwIcon /> Actualizar</Button>}>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {estado === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {estado ? (
        <>
          <section aria-label="Cifras del día" className="flex flex-wrap gap-3" data-testid="cifras-coordinacion">
            {tarjeta("/consola/coordinacion/turnos", r.presentes, "presentes ahora", false, "cifra-presentes")}
            {tarjeta("/consola/coordinacion/turnos", r.turnosSinCubrir, "turnos sin cubrir", (r.turnosSinCubrir ?? 0) > 0, "cifra-sin-cubrir")}
            {tarjeta("/consola/coordinacion/incidencias", r.incidencias, "incidencias abiertas", (r.incidencias ?? 0) > 0, "cifra-incidencias")}
            {tarjeta("/consola/coordinacion/incidencias", r.alertas, "alertas de rondas", r.alertasCriticas > 0, "cifra-alertas")}
            {tarjeta("/consola/coordinacion/rondas", r.rondasEnCurso, "rondas en curso", false, "cifra-rondas-curso")}
            {tarjeta("/consola/coordinacion/rondas", r.rondasRetrasadas, "rondas retrasadas", (r.rondasRetrasadas ?? 0) > 0, "cifra-rondas-retrasadas")}
          </section>
          {Object.keys(estado.errores).length > 0 ? <Alerta tipo="aviso">Algunas cifras no se pudieron cargar y aparecen con «—». Pulsa Actualizar para volver a pedirlas.</Alerta> : null}
          {r.entradasHoy !== null ? <p className="text-muted-foreground" data-testid="fichajes-hoy">Fichajes de hoy: {r.entradasHoy} {r.entradasHoy === 1 ? "entrada" : "entradas"} y {r.salidasHoy} {r.salidasHoy === 1 ? "salida" : "salidas"}.</p> : null}

          <Card data-testid="urgentes">
            <CardHeader>
              <CardTitle>Atiende primero</CardTitle>
              <CardDescription>Alertas de rondas, de más grave a menos, y después incidencias de fichaje. Lo más reciente va delante dentro de cada grado.</CardDescription>
            </CardHeader>
            <CardContent>
              {urgentesAhora.length === 0 ? <p className="text-muted-foreground" data-testid="sin-urgentes">No hay nada abierto. Todo en orden por ahora.</p> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {urgentesAhora.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid="urgente" data-clase={u.clase}>
                      <Badge variant={u.severidad === "critica" ? "destructive" : "outline"}>{u.clase === "alerta" ? (u.severidad === "critica" ? "Crítica" : u.severidad === "alerta" ? "Alerta" : "Aviso") : "Incidencia"}</Badge>
                      <strong>{u.clase === "alerta" ? ROTULO_ALERTA[u.tipo] ?? u.tipo : (ROTULO_TIPO as Record<string, string>)[u.tipo] ?? u.tipo}</strong>
                      <span className="text-[13px] text-muted-foreground">{nombreSede(u.sedeId)} · {haceCuanto(u.instante, ahora)}</span>
                      <span className="flex-1" />
                      <Button asChild variant="outline" size="sm" className={TACTIL}><Link href="/consola/coordinacion/incidencias">Atender</Link></Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <nav aria-label="Accesos" className="grid gap-3 sm:grid-cols-2">
            {ACCESOS.filter((a) => !a.modulo || perfil.modulos.includes(a.modulo)).map(({ href, texto: t, ayuda: d }) => (
              <Link key={href} href={href} className="rounded-xl border bg-card p-4 transition-colors hover:bg-accent" data-testid="acceso-coordinacion">
                <strong className="block text-[15px]">{t}</strong><span className="text-[13px] text-muted-foreground">{d}</span>
              </Link>
            ))}
          </nav>
        </>
      ) : null}
    </MarcoCoordinacion>
  );
}
