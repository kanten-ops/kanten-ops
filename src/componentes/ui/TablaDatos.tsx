"use client";

// Tabla de datos reutilizable: orden por columna, búsqueda sin tildes, paginación, columnas visibles y exportación a CSV y Excel.
// Se monta con TanStack Table 8 (MIT) sobre el componente Table de shadcn/ui (MIT). Cada pantalla solo declara sus columnas.
// Un ejemplo vivo está en /consola/galeria. La exportación usa las funciones que ya tiene la aplicación (CSV con protección
// de fórmulas y Excel con el motor propio de src/lib/xlsx.ts), así que no añade dependencias.
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type FilterFn, type RowData, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, ColumnsIcon, DownloadIcon, SearchIcon } from "lucide-react";
import { normalizar } from "@/lib/navegacion";
import { aCsv, descargar, type Celda } from "@/planificacion/exportar";
import { escribirXlsx } from "@/lib/xlsx";
import { Button } from "./shadcn/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./shadcn/dropdown-menu";
import { Input } from "./shadcn/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./shadcn/select";
import { Skeleton } from "./shadcn/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./shadcn/table";
import { cn } from "@/lib/utils";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Nombre de la columna en el menú de columnas y en la cabecera de lo exportado. Si falta, se usa el texto de la cabecera. */
    etiqueta?: string;
    /** Valor de la celda al exportar. Si falta, se usa el valor del acceso a datos. */
    exportar?: (fila: TData) => Celda;
    /** Número o importe: se alinea a la derecha. */
    numerica?: boolean;
    /** La columna no entra en lo exportado (por ejemplo, la de botones). */
    sinExportar?: boolean;
  }
}

const filtroSinTildes: FilterFn<unknown> = (fila, idColumna, valor) => normalizar(String(fila.getValue(idColumna) ?? "")).includes(normalizar(String(valor ?? "")));
filtroSinTildes.autoRemove = (v) => !v;

export interface PropsTablaDatos<T> {
  columnas: ColumnDef<T, never>[] | ColumnDef<T, unknown>[] | ColumnDef<T>[];
  datos: T[];
  /** Identificador estable de cada fila (por ejemplo su id). Sin él se usa la posición. */
  idFila?: (fila: T) => string;
  /** Nombre del archivo exportado, sin extensión. Con «sinExportar» no hay botón. */
  nombreArchivo?: string;
  sinExportar?: boolean;
  /** Texto de la búsqueda. */
  marcaBusqueda?: string;
  sinBusqueda?: boolean;
  tamanoPagina?: number;
  opcionesPagina?: number[];
  ordenInicial?: SortingState;
  columnasOcultas?: string[];
  cargando?: boolean;
  /** Qué se ve si no hay filas. */
  vacio?: ReactNode;
  /** Botones propios a la derecha de la barra de herramientas. */
  acciones?: ReactNode;
  alPulsarFila?: (fila: T) => void;
  /** Detalle desplegable bajo una fila: devuelve el contenido si esa fila está abierta (lo decide la pantalla) o null. Ocupa todas las columnas. */
  detalle?: (fila: T) => ReactNode | null;
  testIdFila?: string;
  testIdDetalle?: string;
  /** Descripción para lectores de pantalla. */
  etiqueta: string;
  testId?: string;
  className?: string;
}

const encabezado = <T,>(c: { columnDef: ColumnDef<T, unknown>; id: string }): string => {
  const m = (c.columnDef.meta ?? {}) as { etiqueta?: string };
  if (m.etiqueta) return m.etiqueta;
  return typeof c.columnDef.header === "string" ? c.columnDef.header : c.id;
};

export default function TablaDatos<T>({
  columnas, datos, idFila, nombreArchivo = "tabla", sinExportar, marcaBusqueda = "Buscar…", sinBusqueda, tamanoPagina = 10, opcionesPagina = [10, 25, 50],
  ordenInicial = [], columnasOcultas = [], cargando, vacio, acciones, alPulsarFila, detalle, testIdFila, testIdDetalle, etiqueta, testId = "tabla-datos", className,
}: PropsTablaDatos<T>) {
  const [orden, setOrden] = useState<SortingState>(ordenInicial);
  const [filtro, setFiltro] = useState("");
  const [visibles, setVisibles] = useState<VisibilityState>(() => Object.fromEntries(columnasOcultas.map((c) => [c, false])));
  // TanStack Table devuelve funciones que React Compiler no memoiza: es lo esperado y el componente funciona igual.
  // eslint-disable-next-line react-hooks/incompatible-library
  const tabla = useReactTable<T>({
    data: datos,
    columns: columnas as ColumnDef<T>[],
    state: { sorting: orden, globalFilter: filtro, columnVisibility: visibles },
    onSortingChange: setOrden,
    onGlobalFilterChange: setFiltro,
    onColumnVisibilityChange: setVisibles,
    globalFilterFn: filtroSinTildes as FilterFn<T>,
    getRowId: idFila ? (f) => idFila(f) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: tamanoPagina } },
    autoResetPageIndex: true,
  });

  const filas = tabla.getRowModel().rows;
  const total = tabla.getFilteredRowModel().rows.length;
  const { pageIndex, pageSize } = tabla.getState().pagination;
  const desde = total === 0 ? 0 : pageIndex * pageSize + 1;
  const hasta = Math.min(total, (pageIndex + 1) * pageSize);
  const columnasOcultables = tabla.getAllLeafColumns().filter((c) => c.getCanHide());
  const nColumnas = tabla.getVisibleLeafColumns().length;

  /** Lo que se ve ahora: columnas visibles y filas filtradas y ordenadas, todas las páginas. */
  const tablaExportable = useMemo(() => {
    const exportables = tabla.getVisibleLeafColumns().filter((c) => !(c.columnDef.meta as { sinExportar?: boolean } | undefined)?.sinExportar);
    return {
      nombre: nombreArchivo.slice(0, 31) || "Hoja",
      cabecera: exportables.map((c) => encabezado<T>({ columnDef: c.columnDef as ColumnDef<T, unknown>, id: c.id })),
      filas: tabla.getSortedRowModel().rows.map((f) => exportables.map((c): Celda => {
        const m = c.columnDef.meta;
        const v = m?.exportar ? m.exportar(f.original) : f.getValue(c.id);
        return v === undefined || v === null ? null : typeof v === "number" || typeof v === "boolean" || typeof v === "string" ? v : String(v);
      })),
    };
    // El modelo de filas cambia con el filtro, el orden y las columnas visibles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabla, nombreArchivo, filtro, orden, visibles, datos]);

  const exportar = (formato: "csv" | "xlsx") => {
    const t = tablaExportable;
    if (formato === "csv") descargar(`${nombreArchivo}.csv`, "text/csv;charset=utf-8", aCsv(t));
    else descargar(`${nombreArchivo}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", escribirXlsx([{ nombre: t.nombre, filas: [t.cabecera, ...t.filas], cabeceras: [1], congelar: 1, anchos: t.cabecera.map((h) => Math.max(12, h.length + 4)) }]));
  };

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)} data-testid={testId}>
      <div className="flex flex-wrap items-center gap-2">
        {sinBusqueda ? null : (
          <div className="relative w-full min-w-[200px] sm:w-72">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={filtro} onChange={(e) => tabla.setGlobalFilter(e.target.value)} placeholder={marcaBusqueda} aria-label={`Buscar en ${etiqueta}`} className="min-h-0 pl-8" data-testid={`${testId}-busqueda`} />
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {acciones}
          {columnasOcultables.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" data-testid={`${testId}-columnas`}><ColumnsIcon /> Columnas</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {columnasOcultables.map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {encabezado<T>({ columnDef: c.columnDef as ColumnDef<T, unknown>, id: c.id })}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {sinExportar ? null : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={total === 0} data-testid={`${testId}-exportar`}><DownloadIcon /> Exportar</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => exportar("csv")} data-testid={`${testId}-exportar-csv`}>CSV (Excel en castellano)</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportar("xlsx")} data-testid={`${testId}-exportar-xlsx`}>Excel (.xlsx)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table aria-label={etiqueta}>
          <TableHeader>
            {tabla.getHeaderGroups().map((g) => (
              <TableRow key={g.id} className="bg-muted/50 hover:bg-muted/50">
                {g.headers.map((h) => {
                  const ordenable = h.column.getCanSort();
                  const sentido = h.column.getIsSorted();
                  const numerica = h.column.columnDef.meta?.numerica;
                  return (
                    <TableHead key={h.id} aria-sort={sentido === "asc" ? "ascending" : sentido === "desc" ? "descending" : ordenable ? "none" : undefined} className={cn("text-xs font-bold tracking-wide text-muted-foreground uppercase", numerica && "text-right")}>
                      {h.isPlaceholder ? null : ordenable ? (
                        <button type="button" data-slot="orden-columna" onClick={h.column.getToggleSortingHandler()} className={cn("inline-flex min-h-8 items-center gap-1 rounded-md px-1 uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", numerica && "flex-row-reverse")} data-testid={`${testId}-orden-${h.column.id}`}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sentido === "asc" ? <ArrowUpIcon className="size-3.5" aria-hidden="true" /> : sentido === "desc" ? <ArrowDownIcon className="size-3.5" aria-hidden="true" /> : <ArrowUpDownIcon className="size-3.5 opacity-50" aria-hidden="true" />}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {cargando ? Array.from({ length: 4 }, (_, i) => (
              <TableRow key={i}>{Array.from({ length: nColumnas }, (__, k) => <TableCell key={k}><Skeleton className="h-4 w-full max-w-40" /></TableCell>)}</TableRow>
            )) : filas.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={nColumnas} className="py-10 text-center text-muted-foreground" data-testid={`${testId}-vacio`}>
                  {vacio ?? (filtro ? "Ninguna fila coincide con la búsqueda." : "No hay datos que mostrar.")}
                </TableCell>
              </TableRow>
            ) : filas.map((f) => {
              const extra = detalle ? detalle(f.original) : null;
              return (
                <Fragment key={f.id}>
                  <TableRow onClick={alPulsarFila ? () => alPulsarFila(f.original) : undefined} className={cn(alPulsarFila && "cursor-pointer")} data-testid={testIdFila ?? `${testId}-fila`}>
                    {f.getVisibleCells().map((c) => (
                      <TableCell key={c.id} className={cn(c.column.columnDef.meta?.numerica && "text-right tabular-nums")}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>
                    ))}
                  </TableRow>
                  {extra ? <TableRow className="bg-muted/30 hover:bg-muted/30" data-testid={testIdDetalle ?? `${testId}-detalle`}><TableCell colSpan={nColumnas}>{extra}</TableCell></TableRow> : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span role="status" data-testid={`${testId}-resumen`}>{total === 0 ? "Sin filas" : `Mostrando ${desde} a ${hasta} de ${total}`}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {total > opcionesPagina[0]! ? (
            <div className="flex items-center gap-2">
              <span className="text-xs">Filas por página</span>
              <Select value={String(pageSize)} onValueChange={(v) => tabla.setPageSize(Number(v))}>
                <SelectTrigger size="sm" className="w-[76px]" aria-label="Filas por página"><SelectValue /></SelectTrigger>
                <SelectContent>{opcionesPagina.map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          ) : null}
          <span className="text-xs" data-testid={`${testId}-pagina`}>Página {tabla.getPageCount() === 0 ? 0 : pageIndex + 1} de {tabla.getPageCount()}</span>
          <Button variant="outline" size="icon-sm" onClick={() => tabla.previousPage()} disabled={!tabla.getCanPreviousPage()} aria-label="Página anterior" data-testid={`${testId}-anterior`}><ChevronLeftIcon /></Button>
          <Button variant="outline" size="icon-sm" onClick={() => tabla.nextPage()} disabled={!tabla.getCanNextPage()} aria-label="Página siguiente" data-testid={`${testId}-siguiente`}><ChevronRightIcon /></Button>
        </div>
      </div>
    </div>
  );
}
