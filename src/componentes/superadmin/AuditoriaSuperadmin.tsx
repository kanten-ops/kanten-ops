"use client";

// Registro de auditoría de la plataforma: altas de empresas, cambios de módulos y accesos de soporte, con el autor seudonimizado.
// Es de solo lectura y no muestra datos de negocio de ninguna empresa: cada fila dice qué se hizo, sobre qué objeto y cuándo.
import { useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Alerta from "@/componentes/ui/Alerta";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, sumarDias } from "@/lib/tiempo";
import { cuando, hayMasFilas, mensajePlataforma, rotuloAccion } from "@/superadmin/logica";
import { superadminApi } from "@/superadmin/api";
import type { EmpresaBasica, FilaAuditoria } from "@/superadmin/tipos";
import { TACTIL } from "./comun";

/** Filas que se piden cada vez al servidor (admite hasta 500). La tabla las pagina de 25 en 25 en pantalla. */
const LOTE = 100;
const ORIGEN: Record<FilaAuditoria["origen"], string> = { plataforma: "Plataforma", soporte: "Soporte", empresa: "Empresa" };

export default function AuditoriaSuperadmin() {
  const { cliente } = useSesionLista();
  const [hoy] = useState(() => fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [desde, setDesde] = useState(() => sumarDias(hoy, -6));
  const [hasta, setHasta] = useState(hoy);
  const [tenant, setTenant] = useState("");
  const [empresas, setEmpresas] = useState<EmpresaBasica[]>([]);
  const [filas, setFilas] = useState<FilaAuditoria[] | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [filtro, setFiltro] = useState({ tenant: "", desde: "", hasta: "" });
  const [error, setError] = useState("");
  const invalido = hasta < desde;

  const pedir = useCallback((o: { tenant: string; desde: string; hasta: string }, desplazamiento: number) =>
    superadminApi.auditoria(cliente, { tenant: o.tenant || null, desde: `${o.desde}T00:00:00Z`, hasta: `${sumarDias(o.hasta, 1)}T00:00:00Z`, limite: LOTE, desplazamiento }), [cliente]);

  const cargar = useCallback(async (o: { tenant: string; desde: string; hasta: string }) => {
    if (o.hasta < o.desde) return;
    try {
      const [r, e] = await Promise.all([pedir(o, 0), superadminApi.empresas(cliente).catch(() => [] as EmpresaBasica[])]);
      setEmpresas(e); setFilas(r); setHayMas(hayMasFilas(r.length, LOTE)); setFiltro(o);
      setError("");
    } catch (x) { const err = aErrorApi(x); setError(mensajePlataforma(err.codigo, err.detalle, err.message)); setFilas((f) => f ?? []); }
  }, [cliente, pedir]);
  async function masFilas() {
    if (!filas) return;
    setCargandoMas(true);
    try {
      const r = await pedir(filtro, filas.length);
      setFilas([...filas, ...r]); setHayMas(hayMasFilas(r.length, LOTE));
    } catch (x) { const err = aErrorApi(x); setError(mensajePlataforma(err.codigo, err.detalle, err.message)); } finally { setCargandoMas(false); }
  }
  const inicial = useCallback(() => cargar({ tenant: "", desde: sumarDias(hoy, -6), hasta: hoy }), [cargar, hoy]);
  useCargaDiferida(inicial);

  const columnas: ColumnDef<FilaAuditoria>[] = useMemo(() => [
    { id: "cuando", accessorFn: (f) => f.cuando, header: "Cuándo", cell: ({ row }) => cuando(row.original.cuando) },
    { id: "origen", accessorFn: (f) => ORIGEN[f.origen], header: "Origen", cell: ({ row }) => <Badge variant={row.original.origen === "soporte" ? "default" : "outline"}>{ORIGEN[row.original.origen]}</Badge> },
    { id: "empresa", accessorFn: (f) => f.empresa ?? "—", header: "Empresa" },
    { id: "accion", accessorFn: (f) => rotuloAccion(f.accion), header: "Acción" },
    { id: "objeto", accessorFn: (f) => f.objeto ?? "—", header: "Objeto", cell: ({ row }) => <code className="text-[12px]">{row.original.objeto ?? "—"}</code> },
    { id: "actor", accessorFn: (f) => f.actor ?? "—", header: "Autor (seudónimo)", cell: ({ row }) => <code className="text-[12px]">{row.original.actor ? row.original.actor.slice(0, 8) : "—"}</code> },
  ], []);

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="plataforma-auditoria">
      <h1 className="text-[22px] font-bold">Registro de auditoría</h1>
      <p className="max-w-[75ch] text-muted-foreground">Lo que ha hecho la plataforma y el soporte sobre las empresas: altas, módulos y accesos. Solo lectura; el autor sale seudonimizado.</p>
      <form className="flex flex-wrap items-end gap-3" aria-label="Filtros de auditoría" onSubmit={(e) => { e.preventDefault(); void cargar({ tenant, desde, hasta }); }}>
        <div className="flex flex-col gap-1.5"><Label htmlFor="au-desde">Desde</Label><Input id="au-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={`${TACTIL} w-auto`} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="au-hasta">Hasta</Label><Input id="au-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={`${TACTIL} w-auto`} aria-invalid={invalido} /></div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="au-empresa">Empresa</Label>
          <NativeSelect id="au-empresa" value={tenant} onChange={(e) => setTenant(e.target.value)} className={TACTIL}>
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {empresas.map((e) => <NativeSelectOption key={e.id} value={e.id}>{e.nombre}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline" className={TACTIL} disabled={invalido} data-testid="filtrar-auditoria">Consultar</Button>
      </form>
      {invalido ? <Alerta tipo="aviso">La fecha final no puede ser anterior a la inicial.</Alerta> : null}
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {filas === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {filas ? (
        <>
        <TablaDatos<FilaAuditoria> columnas={columnas} datos={filas} idFila={(f) => String(f.id)} etiqueta="Registro de auditoría de la plataforma" nombreArchivo="auditoria-plataforma" testId="tabla-auditoria" marcaBusqueda="Buscar en el registro…" tamanoPagina={25} opcionesPagina={[25, 50, 100]} vacio="No hay acciones registradas con estos filtros." />
        {hayMas ? <div><Button variant="outline" className={TACTIL} onClick={() => void masFilas()} disabled={cargandoMas} data-testid="mas-auditoria">Cargar más filas</Button></div> : null}
        </>
      ) : null}
    </div>
  );
}
