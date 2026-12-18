"use client";

// Envoltorios de gráficos de OpskrOn: barras, líneas, áreas y anillo. Se apoyan en el componente chart de shadcn/ui (MIT),
// que a su vez usa Recharts (MIT). Los colores salen de las variables --chart-1 a --chart-5 de src/app/tailwind.css, que tienen
// valor propio en el tema claro y en el oscuro, así que ningún gráfico necesita saber en qué tema está.
// Cada gráfico lleva una descripción para lectores de pantalla y, bajo la gráfica, la misma información como tabla
// oculta: el estado nunca depende solo del color.
import type { ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Label, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "./shadcn/chart";
import { cn } from "@/lib/utils";

export interface SerieGrafico { clave: string; etiqueta: string; color?: string }
export type FilaGrafico = Record<string, string | number | null>;

/** Color de la serie número i: la paleta de la aplicación, que cambia sola con el tema. */
export const colorSerie = (i: number): string => `var(--chart-${(i % 5) + 1})`;

function configuracion(series: SerieGrafico[]): ChartConfig {
  return Object.fromEntries(series.map((s, i) => [s.clave, { label: s.etiqueta, color: s.color ?? colorSerie(i) }]));
}

interface PropsComunes {
  /** Qué muestra, para lectores de pantalla. */
  descripcion: string;
  className?: string;
  /** Alto en píxeles. */
  altura?: number;
  testId?: string;
  /** Texto si no hay datos. */
  vacio?: ReactNode;
}

function TablaOculta({ descripcion, claveX, series, datos }: { descripcion: string; claveX: string; series: SerieGrafico[]; datos: FilaGrafico[] }) {
  return (
    <table className="sr-only">
      <caption>{descripcion}</caption>
      <thead><tr><th scope="col">{claveX}</th>{series.map((s) => <th key={s.clave} scope="col">{s.etiqueta}</th>)}</tr></thead>
      <tbody>{datos.map((f, i) => <tr key={i}><th scope="row">{String(f[claveX] ?? "")}</th>{series.map((s) => <td key={s.clave}>{String(f[s.clave] ?? "")}</td>)}</tr>)}</tbody>
    </table>
  );
}

const marco = (altura: number | undefined, className: string | undefined) => cn("w-full", className);
const SinDatos = ({ altura, children }: { altura: number; children?: ReactNode }) => (
  <div className="flex items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground" style={{ height: altura }}>{children ?? "Sin datos en este periodo."}</div>
);

interface PropsCartesiano extends PropsComunes {
  datos: FilaGrafico[];
  claveX: string;
  series: SerieGrafico[];
  /** Función que da formato a los valores del eje vertical y de la ayuda emergente. */
  formato?: (v: number) => string;
  leyenda?: boolean;
}

export function GraficoBarras({ datos, claveX, series, formato, leyenda = true, apilado, horizontal, descripcion, className, altura = 240, testId, vacio }: PropsCartesiano & { apilado?: boolean; horizontal?: boolean }) {
  if (datos.length === 0) return <SinDatos altura={altura}>{vacio}</SinDatos>;
  return (
    <div data-testid={testId} role="img" aria-label={descripcion} className={marco(altura, className)}>
      <ChartContainer config={configuracion(series)} className="aspect-auto w-full" style={{ height: altura }}>
        <BarChart data={datos} layout={horizontal ? "vertical" : "horizontal"} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={!!horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <YAxis dataKey={claveX} type="category" tickLine={false} axisLine={false} width={88} />
              <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={formato} />
            </>
          ) : (
            <>
              <XAxis dataKey={claveX} tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={formato} />
            </>
          )}
          <ChartTooltip content={<ChartTooltipContent />} />
          {leyenda && series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
          {series.map((s) => <Bar key={s.clave} dataKey={s.clave} fill={`var(--color-${s.clave})`} radius={4} stackId={apilado ? "a" : undefined} />)}
        </BarChart>
      </ChartContainer>
      <TablaOculta descripcion={descripcion} claveX={claveX} series={series} datos={datos} />
    </div>
  );
}

export function GraficoLineas({ datos, claveX, series, formato, leyenda = true, descripcion, className, altura = 240, testId, vacio }: PropsCartesiano) {
  if (datos.length === 0) return <SinDatos altura={altura}>{vacio}</SinDatos>;
  return (
    <div data-testid={testId} role="img" aria-label={descripcion} className={marco(altura, className)}>
      <ChartContainer config={configuracion(series)} className="aspect-auto w-full" style={{ height: altura }}>
        <LineChart data={datos} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={claveX} tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={formato} />
          <ChartTooltip content={<ChartTooltipContent />} />
          {leyenda && series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
          {series.map((s) => <Line key={s.clave} dataKey={s.clave} type="monotone" stroke={`var(--color-${s.clave})`} strokeWidth={2.5} dot={{ r: 3 }} />)}
        </LineChart>
      </ChartContainer>
      <TablaOculta descripcion={descripcion} claveX={claveX} series={series} datos={datos} />
    </div>
  );
}

export function GraficoAreas({ datos, claveX, series, formato, leyenda = true, apilado, descripcion, className, altura = 240, testId, vacio }: PropsCartesiano & { apilado?: boolean }) {
  if (datos.length === 0) return <SinDatos altura={altura}>{vacio}</SinDatos>;
  return (
    <div data-testid={testId} role="img" aria-label={descripcion} className={marco(altura, className)}>
      <ChartContainer config={configuracion(series)} className="aspect-auto w-full" style={{ height: altura }}>
        <AreaChart data={datos} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={claveX} tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={formato} />
          <ChartTooltip content={<ChartTooltipContent />} />
          {leyenda && series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
          {series.map((s) => <Area key={s.clave} dataKey={s.clave} type="monotone" stroke={`var(--color-${s.clave})`} fill={`var(--color-${s.clave})`} fillOpacity={0.25} strokeWidth={2} stackId={apilado ? "a" : undefined} />)}
        </AreaChart>
      </ChartContainer>
      <TablaOculta descripcion={descripcion} claveX={claveX} series={series} datos={datos} />
    </div>
  );
}

export interface PorcionAnillo { clave: string; etiqueta: string; valor: number; color?: string }

export function GraficoAnillo({ porciones, centro, descripcion, className, altura = 220, testId, vacio }: PropsComunes & { porciones: PorcionAnillo[]; centro?: { valor: string; texto: string } }) {
  const total = porciones.reduce((a, p) => a + p.valor, 0);
  if (porciones.length === 0 || total === 0) return <SinDatos altura={altura}>{vacio}</SinDatos>;
  const series = porciones.map((p) => ({ clave: p.clave, etiqueta: p.etiqueta, color: p.color }));
  const datos: FilaGrafico[] = porciones.map((p) => ({ nombre: p.etiqueta, valor: p.valor }));
  return (
    <div data-testid={testId} role="img" aria-label={descripcion} className={marco(altura, className)}>
      <ChartContainer config={configuracion(series)} className="mx-auto aspect-square w-full max-w-full" style={{ height: altura }}>
        <PieChart accessibilityLayer>
          <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="clave" />} />
          <Pie data={porciones.map((p) => ({ ...p, fill: `var(--color-${p.clave})` }))} dataKey="valor" nameKey="clave" innerRadius="62%" outerRadius="88%" strokeWidth={3} paddingAngle={1}>
            {porciones.map((p) => <Cell key={p.clave} fill={`var(--color-${p.clave})`} />)}
            {centro ? (
              <Label content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox)) return null;
                return (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-bold">{centro.valor}</tspan>
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 20} className="fill-muted-foreground text-xs">{centro.texto}</tspan>
                  </text>
                );
              }} />
            ) : null}
          </Pie>
          <ChartLegend content={<ChartLegendContent nameKey="clave" />} />
        </PieChart>
      </ChartContainer>
      <TablaOculta descripcion={descripcion} claveX="nombre" series={[{ clave: "valor", etiqueta: "Valor" }]} datos={datos} />
    </div>
  );
}
