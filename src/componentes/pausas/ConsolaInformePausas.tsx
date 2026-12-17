"use client";

// Informe de horas netas, pausas y balance por persona y periodo, con descarga a Excel (motor propio) y CSV.
import { useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Button } from "@/componentes/ui/shadcn/button";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, sumarDias } from "@/lib/tiempo";
import { descargar } from "@/planificacion/exportar";
import { informePausas } from "@/pausas/api";
import { aXlsxPausas, csvPausas, nombreArchivoPausas } from "@/pausas/exportar";
import { ROTULO_MOTIVO } from "@/pausas/textos";
import type { InformePausas, InformePersona } from "@/pausas/tipos";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/shadcn/table";
import { MarcoPausas, usePermisosPausas } from "./comun";

const h = (min: number) => `${(min / 60).toFixed(2).replace(".", ",")} h`;
const hs = (min: number) => `${min < 0 ? "−" : min > 0 ? "+" : ""}${(Math.abs(min) / 60).toFixed(2).replace(".", ",")} h`;

export default function ConsolaInformePausas() {
  const { cliente } = useSesionLista();
  const p = usePermisosPausas();
  const [hasta, setHasta] = useState(() => fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [desde, setDesde] = useState(() => sumarDias(fechaLocal(new Date().toISOString(), "Europe/Madrid"), -6));
  const [sede, setSede] = useState("");
  const [inf, setInf] = useState<InformePausas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try { setInf(await informePausas(cliente, desde, hasta, sede || null)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [cliente, desde, hasta, sede]);
  useCargaDiferida(cargar);

  const meta = useMemo(() => ({ sedes: Object.fromEntries(p.sedes.map((s) => [s.id, s.nombre])), sede: p.sedes.find((s) => s.id === sede)?.nombre ?? "Toda la empresa", generado: new Date().toISOString().slice(0, 16).replace("T", " ") }), [p.sedes, sede]);
  const nombreSede = (id: string | null) => (id ? meta.sedes[id] ?? "" : "");
  const xlsx = () => { if (inf) descargar(nombreArchivoPausas(inf, meta.sede, "xlsx"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", aXlsxPausas(inf, meta)); };
  const csv = () => { if (inf) descargar(nombreArchivoPausas(inf, meta.sede, "csv"), "text/csv;charset=utf-8", csvPausas(inf, meta).resumen); };
  const t = inf?.totales;

  const columnas: ColumnDef<InformePersona>[] = [
    { id: "persona", accessorFn: (x) => x.nombre ?? "Persona", header: "Persona", meta: { etiqueta: "Persona" },
      cell: ({ row }) => <Button variant="outline" size="sm" aria-expanded={abierta === row.original.worker_ref} onClick={() => setAbierta(abierta === row.original.worker_ref ? null : row.original.worker_ref)}>{row.original.nombre ?? "Persona"}</Button> },
    { id: "sede", accessorFn: (x) => nombreSede(x.sede_id), header: "Sede" },
    { accessorKey: "brutas_min", header: "Brutas", meta: { numerica: true, exportar: (x) => Math.round(x.brutas_min) / 60 }, cell: ({ row }) => h(row.original.brutas_min) },
    { accessorKey: "pausa_pagada_min", header: "Pausas pagadas", meta: { numerica: true }, cell: ({ row }) => h(row.original.pausa_pagada_min) },
    { accessorKey: "pausa_no_pagada_min", header: "Pausas no pagadas", meta: { numerica: true }, cell: ({ row }) => h(row.original.pausa_no_pagada_min) },
    { accessorKey: "netas_min", header: "Netas", meta: { numerica: true }, cell: ({ row }) => <strong>{h(row.original.netas_min)}</strong> },
    { accessorKey: "planificadas_min", header: "Planificadas", meta: { numerica: true }, cell: ({ row }) => h(row.original.planificadas_min) },
    { accessorKey: "balance_min", header: "Balance", meta: { numerica: true }, cell: ({ row }) => hs(row.original.balance_min) },
    { accessorKey: "incidencias_abiertas", header: "Incid.", meta: { numerica: true } },
  ];

  return (
    <MarcoPausas activa="/consola/pausas" titulo="Horas netas y pausas" testid="consola-informe-pausas"
      acciones={<div className="flex gap-2"><Button disabled={!inf} onClick={xlsx} data-testid="descargar-xlsx">Descargar Excel</Button><Button variant="outline" size="sm" disabled={!inf} onClick={csv} data-testid="descargar-csv">CSV</Button></div>}>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="ip-d">Desde</Label><Input id="ip-d" type="date" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} className="min-h-0 w-auto" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="ip-h">Hasta</Label><Input id="ip-h" type="date" value={hasta} onChange={(e) => e.target.value && setHasta(e.target.value)} className="min-h-0 w-auto" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="ip-s">Sede</Label>
          <NativeSelect id="ip-s" value={sede} onChange={(e) => setSede(e.target.value)}><NativeSelectOption value="">Toda la empresa</NativeSelectOption>{p.sedes.map((s) => <NativeSelectOption key={s.id} value={s.id}>{s.nombre}</NativeSelectOption>)}</NativeSelect></div>
      </div>
      {inf?.truncado ? <Alerta tipo="aviso">El informe llega a las 400 personas y no muestra el resto. Filtra por sede para verlas.</Alerta> : null}
      {t ? (
        <div className="flex flex-wrap gap-3" data-testid="totales-pausas">
          <Cifra valor={h(t.brutas_min)} texto="horas brutas" />
          <Cifra valor={h(t.pausa_no_pagada_min)} texto="pausas no pagadas" />
          <Cifra valor={h(t.netas_min)} texto="horas netas" testIdValor="total-netas" />
          <Cifra valor={h(t.planificadas_min)} texto="planificadas" />
          <Cifra valor={hs(t.balance_min)} texto="balance" />
        </div>) : null}
      {inf === null ? <p role="status" className="text-muted-foreground">Cargando…</p> : inf.personas.length === 0 ? <div className="rounded-xl border border-dashed bg-card p-7 text-center text-muted-foreground">No hay jornadas en este periodo.</div> : (
        <TablaDatos<InformePersona> columnas={columnas} datos={inf.personas} idFila={(x) => x.worker_ref} etiqueta="Horas netas y pausas por persona" nombreArchivo="horas-netas-pausas-tabla"
          sinExportar testId="tabla-pausas" testIdFila="fila-persona" testIdDetalle="detalle-persona" marcaBusqueda="Buscar persona…" tamanoPagina={25} opcionesPagina={[25, 50, 100]}
          detalle={(x) => (abierta === x.worker_ref ? <Detalle x={x} /> : null)} />)}
      <p className="text-[13px] text-muted-foreground">Horas netas = horas brutas de las jornadas válidas menos las pausas no pagadas. Balance = horas netas menos planificadas. La nómina no usa estos números hasta que se conecte.</p>
    </MarcoPausas>
  );
}

function Detalle({ x }: { x: InformePersona }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] text-muted-foreground">{Object.entries(x.por_motivo).map(([m, v]) => `${ROTULO_MOTIVO[m as keyof typeof ROTULO_MOTIVO] ?? m}: ${v.n} (${v.minutos} min)`).join(" · ") || "Sin pausas"}</div>
      <Table aria-label={`Detalle por día de ${x.nombre ?? "la persona"}`}>
        <TableHeader><TableRow><TableHead>Día</TableHead><TableHead>Brutas</TableHead><TableHead>Pausas pagadas</TableHead><TableHead>Pausas no pagadas</TableHead><TableHead>Netas</TableHead><TableHead>Pausas</TableHead></TableRow></TableHeader>
        <TableBody>{x.dias.map((d) => <TableRow key={d.fecha}><TableCell>{d.fecha}</TableCell><TableCell>{h(d.brutas_min)}</TableCell><TableCell>{h(d.pausa_pagada_min)}</TableCell><TableCell>{h(d.pausa_no_pagada_min)}</TableCell><TableCell>{h(d.netas_min)}</TableCell><TableCell>{d.pausas}</TableCell></TableRow>)}</TableBody>
      </Table>
    </div>
  );
}
