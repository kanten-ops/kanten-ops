"use client";

// Panel en vivo. Se monta con piezas que ya existen: el registro de widgets (definiciones.ts), las vistas (componentes.tsx), los
// datos (datos.ts) y los componentes de shadcn/ui. Sirve a la consola (administración, supervisión, dispatcher) y a la app del
// trabajador (operario) con el mismo código: lo que cambia es qué widgets declaran verlo cada rol.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EyeOffIcon, MoonIcon, RefreshCwIcon, SunIcon } from "lucide-react";
import { leer, llamar } from "../lib/api";
import { useCargaDiferida } from "../lib/efectos";
import { useSesionLista } from "../lib/sesion";
import { useTema } from "../lib/tema";
import { fechaLocal } from "../lib/tiempo";
import { cn } from "../lib/utils";
import { Alert, AlertDescription } from "../componentes/ui/shadcn/alert";
import { Badge } from "../componentes/ui/shadcn/badge";
import { Button } from "../componentes/ui/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "../componentes/ui/shadcn/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../componentes/ui/shadcn/select";
import { Skeleton } from "../componentes/ui/shadcn/skeleton";
import { ToggleGroup, ToggleGroupItem } from "../componentes/ui/shadcn/toggle-group";
import { COLUMNAS, PLANTILLAS, ocultosDePlantilla, plantillaPorId, widgetsVisibles, type DefWidget, type EstadoWidget } from "./definiciones";
import { cargarPanel, datosVacios, type DatosPanel, type ErroresPanel, type Periodo } from "./datos";
import { DATOS_EJEMPLO } from "./ejemplo";
import { CLAVES_DATOS, VISTAS } from "./componentes";

interface ConfigPanel { plantilla: string; ocultos: string[] }

/** Tarjeta de un widget: activo con datos reales, o vista previa atenuada con la marca «Ejemplo» y su botón Activar. */
export function TarjetaWidget({ def, estado, datos, errores, cargando, sedes, esAdmin, rol, alActivar, alOcultar }: {
  def: DefWidget; estado: EstadoWidget; datos: DatosPanel; errores: ErroresPanel; cargando: boolean; sedes: ReturnType<typeof useSesionLista>["perfil"]["sedes"];
  esAdmin: boolean; rol: string; alActivar?: () => void; alOcultar?: () => void;
}) {
  const Vista = VISTAS[def.id];
  const activo = estado.tipo === "activo";
  const error = CLAVES_DATOS[def.id].map((k) => errores[k]).find(Boolean);
  const sinDatos = CLAVES_DATOS[def.id].some((k) => datos[k] === null);
  return (
    <Card className={cn("gap-3 py-4", COLUMNAS[def.tamano], !activo && "overflow-hidden")} data-testid={`widget-${def.id}`} data-estado={estado.tipo}>
      <CardHeader className="px-4">
        <CardTitle className="text-sm font-semibold">{def.nombre}</CardTitle>
        <CardDescription className="text-xs">{def.descripcion}</CardDescription>
        {activo && esAdmin && alOcultar ? (
          <CardAction><Button variant="ghost" size="icon-xs" onClick={alOcultar} aria-label={`Ocultar ${def.nombre}`} title="Ocultar este widget" data-testid={`ocultar-${def.id}`}><EyeOffIcon /></Button></CardAction>
        ) : null}
        {!activo ? <CardAction><Badge variant="outline">Ejemplo</Badge></CardAction> : null}
      </CardHeader>
      <CardContent className="px-4">
        {activo ? (
          error ? <Alert variant="destructive"><AlertDescription>No se pudo cargar: {error}</AlertDescription></Alert>
            : cargando && sinDatos ? <div className="flex flex-col gap-2"><Skeleton className="h-9 w-24" /><Skeleton className="h-4 w-40" /></div>
            : sinDatos ? null : <Vista datos={datos} sedes={sedes} />
        ) : (
          <div className="grid min-h-[200px]">
            <div inert aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 opacity-40 saturate-50 select-none" data-testid={`widget-${def.id}-vista-previa`}>
              <Vista datos={DATOS_EJEMPLO} sedes={sedes} ejemplo />
            </div>
            <div className="col-start-1 row-start-1 flex flex-col items-center justify-center gap-2 rounded-lg bg-background/85 p-4 text-center" data-testid={`widget-${def.id}-activar`}>
              <p className="text-sm font-medium">
                {estado.tipo === "sin_modulo" ? <><strong>{def.nombre}</strong> necesita un módulo que no está contratado.</> : <>Este widget está desactivado.</>}
              </p>
              <p className="text-xs text-muted-foreground">Los números son un ejemplo, no son datos de tu empresa.</p>
              {estado.tipo === "sin_modulo" ? (
                rol === "admin_tenant" ? <Button asChild size="sm" data-testid={`activar-${def.id}`}><Link href="/facturacion">Activar en Facturación</Link></Button>
                  : <p className="text-xs">Pídele al administrador que lo active.</p>
              ) : esAdmin && alActivar ? <Button size="sm" onClick={alActivar} data-testid={`activar-${def.id}`}>Activar</Button>
                : <p className="text-xs">Lo activa el administrador.</p>}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Panel({ contexto }: { contexto: "consola" | "app" }) {
  const { perfil, cliente } = useSesionLista();
  const [tema, , alternarTema] = useTema();
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const gestion = perfil.rol !== "operario";
  const [sede, setSede] = useState<string>("todas");
  const [periodo, setPeriodo] = useState<Periodo>(7);
  const [config, setConfig] = useState<ConfigPanel>({ plantilla: "general", ocultos: [] });
  const [{ datos, errores, cargando, actualizado }, setEstado] = useState({ datos: datosVacios(), errores: {} as ErroresPanel, cargando: true, actualizado: null as Date | null });
  const [errorConfig, setErrorConfig] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    const tz = perfil.sedes[0]?.zona_horaria ?? "Europe/Madrid";
    const hoy = fechaLocal(new Date().toISOString(), tz);
    const [r, filas] = await Promise.all([
      cargarPanel(cliente, { sede: sede === "todas" ? null : sede, periodo, hoy, rol: perfil.rol, modulos: perfil.modulos }),
      leer<ConfigPanel>(cliente.from("panel_config").select("plantilla,ocultos")).catch(() => [] as ConfigPanel[]),
    ]);
    if (filas[0]) setConfig({ plantilla: filas[0].plantilla, ocultos: filas[0].ocultos });
    setEstado({ datos: r.datos, errores: r.errores, cargando: false, actualizado: new Date() });
  }, [cliente, perfil.sedes, perfil.rol, perfil.modulos, sede, periodo]);
  useCargaDiferida(recargar);
  // En vivo: se vuelve a pedir cada minuto mientras la pestaña está a la vista.
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void recargar(); }, 60_000);
    return () => clearInterval(t);
  }, [recargar]);

  const guardar = useCallback(async (plantilla: string, ocultos: string[]) => {
    setErrorConfig(null);
    const antes = config;
    setConfig({ plantilla, ocultos });
    try { await llamar(cliente, "panel_guardar_config", { p_plantilla: plantilla, p_ocultos: ocultos }); }
    catch (e) { setConfig(antes); setErrorConfig((e as Error).message); }
  }, [cliente, config]);

  const visibles = useMemo(() => widgetsVisibles({ rol: perfil.rol, modulos: perfil.modulos, ocultos: config.ocultos, plantilla: config.plantilla }), [perfil.rol, perfil.modulos, config]);
  const sedesAmbito = useMemo(() => (sede === "todas" ? perfil.sedes : perfil.sedes.filter((s) => s.id === sede)), [perfil.sedes, sede]);

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="panel">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">{gestion ? "Panel en vivo" : "Mi panel"}</h1>
        {gestion && perfil.sedes.length > 1 ? (
          <Select value={sede} onValueChange={setSede}>
            <SelectTrigger size="sm" className="w-[190px]" aria-label="Filtrar por sede" data-testid="filtro-sede"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="todas">Todas las sedes</SelectItem>{perfil.sedes.map((s) => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}</SelectContent>
          </Select>
        ) : null}
        {gestion ? (
          <ToggleGroup type="single" variant="outline" size="sm" value={String(periodo)} onValueChange={(v) => { if (v) setPeriodo(Number(v) as Periodo); }} aria-label="Periodo" data-testid="filtro-periodo">
            <ToggleGroupItem value="7">7 días</ToggleGroupItem>
            <ToggleGroupItem value="30">30 días</ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        {esAdmin ? (
          <Select value={config.plantilla} onValueChange={(v) => void guardar(v, ocultosDePlantilla(v))}>
            <SelectTrigger size="sm" className="w-[220px]" aria-label="Plantilla de panel" data-testid="selector-plantilla"><SelectValue /></SelectTrigger>
            <SelectContent>{PLANTILLAS.map((p) => <SelectItem key={p.id} value={p.id}>Plantilla: {p.nombre}</SelectItem>)}</SelectContent>
          </Select>
        ) : <Badge variant="outline" data-testid="plantilla-actual">{plantillaPorId(config.plantilla).nombre}</Badge>}
        <Button variant="outline" size="icon-sm" onClick={alternarTema} aria-label={tema === "oscuro" ? "Cambiar al tema claro" : "Cambiar al tema oscuro"} data-testid="alternar-tema">{tema === "oscuro" ? <SunIcon /> : <MoonIcon />}</Button>
        <Button variant="outline" size="sm" onClick={() => void recargar()} data-testid="actualizar"><RefreshCwIcon /> Actualizar</Button>
      </div>
      <p className="text-xs text-muted-foreground" role="status" data-testid="actualizado">
        {actualizado ? `Actualizado a las ${actualizado.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}. Se renueva solo cada minuto.` : "Cargando…"}
        {esAdmin ? ` ${plantillaPorId(config.plantilla).descripcion}` : ""}
      </p>
      {errorConfig ? <Alert variant="destructive"><AlertDescription>No se pudo guardar el panel: {errorConfig}</AlertDescription></Alert> : null}
      <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", contexto === "consola" ? "xl:grid-cols-4" : "")} data-testid="rejilla-panel">
        {visibles.map(({ def, estado }) => (
          <TarjetaWidget key={def.id} def={def} estado={estado} datos={datos} errores={errores} cargando={cargando} sedes={sedesAmbito} esAdmin={esAdmin} rol={perfil.rol}
            alActivar={() => void guardar(config.plantilla, config.ocultos.filter((o) => o !== def.id))}
            alOcultar={() => void guardar(config.plantilla, [...config.ocultos, def.id])} />
        ))}
      </div>
    </div>
  );
}
