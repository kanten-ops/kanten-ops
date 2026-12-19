"use client";

// Auditoría del grupo: lo que ha pasado en la organización (invitaciones, aceptaciones, bajas, administradores y cada consulta de cifras
// agregadas), de la más reciente a la más antigua y paginada en el servidor. El servidor verifica además toda la cadena de hashes de la
// organización cada vez que se lee y esta pantalla dice el resultado. Es de solo lectura y no lleva datos de personas.
import { useCallback, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { sumarDias } from "@/lib/tiempo";
import { grupoApi } from "@/grupo/api";
import { detalleAuditoria, mensajeGrupo, paginasDe, rangoDePagina, rotuloAccionGrupo, textoVerificacion } from "@/grupo/logica";
import type { AuditoriaGrupo as Datos } from "@/grupo/tipos";
import { TACTIL } from "./comun";

/** Filas por página: el servidor admite hasta 200. */
export const FILAS_POR_PAGINA = 25;
const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

export default function AuditoriaGrupo() {
  const { cliente } = useSesionLista();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [pagina, setPagina] = useState(1);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const invalido = desde !== "" && hasta !== "" && hasta < desde;

  const cargar = useCallback(async (p: number, d: string, h: string) => {
    setCargando(true);
    try {
      const r = await grupoApi.auditoria(cliente, {
        desde: d ? `${d}T00:00:00Z` : null, hasta: h ? `${sumarDias(h, 1)}T00:00:00Z` : null,
        limite: FILAS_POR_PAGINA, desplazamiento: (p - 1) * FILAS_POR_PAGINA,
      });
      setDatos(r); setPagina(p); setError("");
    } catch (e) {
      const x = aErrorApi(e);
      setError(mensajeGrupo(x.codigo, x.detalle, x.message));
    } finally { setCargando(false); }
  }, [cliente]);
  const inicial = useCallback(() => cargar(1, "", ""), [cargar]);
  useCargaDiferida(inicial);

  const paginas = datos ? paginasDe(datos.total, FILAS_POR_PAGINA) : 1;
  const rango = datos ? rangoDePagina(pagina, FILAS_POR_PAGINA, datos.total) : { desde: 0, hasta: 0 };

  return (
    <Card data-testid="auditoria-grupo">
      <CardHeader>
        <CardTitle>Auditoría del grupo</CardTitle>
        <CardDescription>Cada acción de la organización queda en una cadena de hashes que el servidor comprueba al leerla. De solo lectura.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {datos ? (
          datos.verificacion.ok
            ? <Alerta tipo="ok"><span data-testid="auditoria-verificada" className="inline-flex items-center gap-2"><ShieldCheckIcon className="size-4" />{textoVerificacion(datos.verificacion)}</span></Alerta>
            : <Alerta tipo="error"><span data-testid="auditoria-rota" className="inline-flex items-center gap-2"><ShieldAlertIcon className="size-4" />{textoVerificacion(datos.verificacion)}</span></Alerta>
        ) : null}
        <form className="flex flex-wrap items-end gap-3" aria-label="Filtros de la auditoría" onSubmit={(e) => { e.preventDefault(); if (!invalido) void cargar(1, desde, hasta); }}>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ag-desde">Desde</Label><Input id="ag-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={`${TACTIL} w-auto`} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ag-hasta">Hasta</Label><Input id="ag-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={`${TACTIL} w-auto`} aria-invalid={invalido} /></div>
          <Button type="submit" variant="outline" className={TACTIL} disabled={cargando || invalido} data-testid="filtrar-auditoria-grupo">Consultar</Button>
        </form>
        {invalido ? <Alerta tipo="aviso">La fecha final no puede ser anterior a la inicial.</Alerta> : null}
        {error ? <Alerta tipo="error">{error}</Alerta> : null}
        {datos === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
        {datos && datos.filas.length === 0 ? <p className="text-muted-foreground" data-testid="auditoria-vacia">No hay acciones registradas con estos filtros.</p> : null}
        {datos && datos.filas.length > 0 ? (
          <>
            <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Acciones de la organización" data-testid="filas-auditoria-grupo">
              {datos.filas.map((f) => {
                const d = detalleAuditoria(f.accion, f.detalle);
                return (
                  <li key={`${f.seq ?? f.registrado_en}-${f.accion}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border p-3" data-testid="fila-auditoria-grupo">
                    <span className="text-[13px] tabular-nums text-muted-foreground">{f.seq !== null ? `#${f.seq}` : ""}</span>
                    <strong>{rotuloAccionGrupo(f.accion)}</strong>
                    <Badge variant={f.origen === "empresa" ? "secondary" : "outline"}>{f.origen === "empresa" ? "Empresa" : "Grupo"}</Badge>
                    {f.empresa ? <span>{f.empresa}</span> : null}
                    <span className="ml-auto text-[13px] text-muted-foreground">{cuando(f.registrado_en)}</span>
                    {d ? <span className="basis-full text-[13px] text-muted-foreground">{d}</span> : null}
                    {f.hash ? <code className="basis-full break-all text-[11px] text-muted-foreground" title="Huella de esta fila">{f.hash.slice(0, 24)}…</code> : null}
                  </li>
                );
              })}
            </ol>
            <nav className="flex flex-wrap items-center gap-3" aria-label="Páginas de la auditoría">
              <Button variant="outline" className={TACTIL} disabled={cargando || pagina <= 1} onClick={() => void cargar(pagina - 1, desde, hasta)} data-testid="auditoria-anterior"><ChevronLeftIcon /> Anterior</Button>
              <span className="text-[14px] tabular-nums" data-testid="auditoria-rango" role="status">Filas {rango.desde} a {rango.hasta} de {datos.total} · página {pagina} de {paginas}</span>
              <Button variant="outline" className={TACTIL} disabled={cargando || pagina >= paginas} onClick={() => void cargar(pagina + 1, desde, hasta)} data-testid="auditoria-siguiente">Siguiente <ChevronRightIcon /></Button>
            </nav>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
