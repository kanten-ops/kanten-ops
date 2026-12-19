"use client";

// Facturación consolidada del grupo: lectura de lo que el cobro ya guarda por empresa. No calcula nada, no crea cargos y no toca
// la suscripción de nadie. Los totales vienen separados por moneda y por modalidad porque no se pueden sumar entre sí.
import type { ColumnDef } from "@tanstack/react-table";
import Alerta from "@/componentes/ui/Alerta";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { estadoLegible, nombreModalidad, nombrePlan } from "@/app/facturacion/textos";
import { importe } from "@/grupo/logica";
import type { FilaFacturacion, FilaTotal } from "@/grupo/tipos";
import { TACTIL } from "./comun";

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-ES") : "—");

export default function FacturacionGrupo({ facturas, totales, foco, onFoco }: { facturas: FilaFacturacion[]; totales: FilaTotal[]; foco: string | null; onFoco: (id: string) => void }) {
  const columnas: ColumnDef<FilaFacturacion>[] = [
    { id: "empresa", accessorFn: (f) => f.empresa, header: "Empresa", meta: { etiqueta: "Empresa" },
      cell: ({ row }) => <button type="button" className={`${TACTIL} text-left font-semibold underline-offset-2 hover:underline`} onClick={() => onFoco(row.original.tenant_id)} aria-pressed={foco === row.original.tenant_id}>{row.original.empresa}</button> },
    { id: "plan", accessorFn: (f) => (f.plan ? nombrePlan(f.plan) : "Sin plan"), header: "Plan" },
    { id: "modalidad", accessorFn: (f) => nombreModalidad(f.modalidad), header: "Modalidad" },
    { id: "estado", accessorFn: (f) => estadoLegible(f.estado_suscripcion).texto, header: "Suscripción", cell: ({ row }) => {
      const e = estadoLegible(row.original.estado_suscripcion);
      return <Badge variant={e.tipo === "error" ? "destructive" : e.tipo === "ok" ? "secondary" : "outline"}>{e.texto}</Badge>;
    } },
    { id: "trabajadores", accessorFn: (f) => f.trabajadores_contratados ?? 0, header: "Trabajadores contratados", meta: { numerica: true } },
    { id: "total", accessorFn: (f) => f.total_periodo_centimos ?? -1, header: "Total del periodo", meta: { numerica: true, exportar: (f) => (f.total_periodo_centimos === null ? "" : f.total_periodo_centimos / 100) },
      cell: ({ row }) => importe(row.original.total_periodo_centimos, row.original.moneda) },
    { id: "moneda", accessorFn: (f) => f.moneda?.toUpperCase() ?? "", header: "Moneda" },
    { id: "fin", accessorFn: (f) => f.periodo_fin ?? "", header: "Fin del periodo", cell: ({ row }) => fecha(row.original.periodo_fin) },
    { id: "cancela", accessorFn: (f) => (f.cancelar_al_final ? "Sí" : "No"), header: "Cancela al final", cell: ({ row }) => (row.original.cancelar_al_final ? <Badge variant="destructive">Sí</Badge> : "No") },
  ];
  const sinSuscripcion = facturas.filter((f) => f.estado_suscripcion === null).length;
  return (
    <>
      <Alerta tipo="info">Aquí se lee lo que el cobro de cada empresa ya guarda. El grupo no cobra, no cambia planes ni ve datos de pago. Los importes no incluyen IVA y no se suman entre monedas ni entre periodos de distinta duración.</Alerta>
      <Card data-testid="totales-facturacion">
        <CardHeader>
          <CardTitle>Total recurrente por moneda y modalidad</CardTitle>
          <CardDescription>Solo suscripciones vigentes: activas, en prueba o con un pago pendiente.</CardDescription>
        </CardHeader>
        <CardContent>
          {totales.length === 0 ? <p className="text-muted-foreground" data-testid="sin-totales">Ninguna empresa del grupo tiene una suscripción vigente.</p> : (
            <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
              {totales.map((t) => (
                <li key={`${t.moneda}|${t.modalidad}`} className="min-w-[200px] flex-1 rounded-lg border p-3" data-testid="total-facturacion">
                  <div className="text-[13px] text-muted-foreground">{nombreModalidad(t.modalidad)} · {t.moneda.toUpperCase()}</div>
                  <strong className="text-2xl tabular-nums">{importe(t.total_centimos, t.moneda)}</strong>
                  <div className="text-[13px] text-muted-foreground">{t.empresas} {t.empresas === 1 ? "empresa" : "empresas"}</div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {sinSuscripcion > 0 ? <Alerta tipo="aviso">{sinSuscripcion === 1 ? "Una empresa no tiene" : `${sinSuscripcion} empresas no tienen`} suscripción: aparece{sinSuscripcion === 1 ? "" : "n"} sin total.</Alerta> : null}
      {facturas.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-7 text-center text-muted-foreground">Ninguna empresa está activa en el grupo todavía.</div>
      ) : (
        <TablaDatos<FilaFacturacion> columnas={columnas} datos={facturas} idFila={(f) => f.tenant_id} etiqueta="Facturación por empresa" nombreArchivo="facturacion-del-grupo" testId="tabla-facturacion-grupo" marcaBusqueda="Buscar empresa…" tamanoPagina={25} opcionesPagina={[25, 50, 100]} />
      )}
    </>
  );
}
