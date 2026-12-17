"use client";

import { useMemo, useState } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { useSesionLista } from "@/lib/sesion";
import { normalizar } from "@/lib/navegacion";
import { useTema } from "@/lib/tema";
import { Badge } from "../ui/shadcn/badge";
import { Button } from "../ui/shadcn/button";
import { Input } from "../ui/shadcn/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/shadcn/card";
import { PIEZAS, type SeccionGaleria } from "./piezas";
import { PIEZAS_FALTAN } from "./faltan";

const SECCIONES: SeccionGaleria[] = ["Base", "Formularios", "Navegación", "Capas", "Datos", "Gráficos", "Tarjetas y widgets"];

/** Galería de componentes: solo la ve el administrador (la plataforma no entra en la consola de una empresa). */
export default function Galeria() {
  const { perfil } = useSesionLista();
  const [tema, , alternar] = useTema();
  const [q, setQ] = useState("");
  const piezas = useMemo(() => {
    const n = normalizar(q);
    return PIEZAS.filter((p) => !n || normalizar(`${p.nombre} ${p.sirve} ${p.dondeSeUsa} ${p.seccion}`).includes(n));
  }, [q]);
  if (perfil.rol !== "admin_tenant") {
    return <div className="alerta aviso" role="alert" data-testid="galeria-sin-permiso">La galería de componentes es solo para el administrador.</div>;
  }
  return (
    <div className="flex min-w-0 flex-col gap-6" data-testid="galeria">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto"><h1 className="text-[22px] font-bold">Galería de componentes</h1>
          <p className="text-sm text-muted-foreground">Cada pieza con un ejemplo vivo, para qué sirve y dónde se usa. {PIEZAS.length} piezas disponibles y {PIEZAS_FALTAN.length} por construir.</p></div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pieza…" aria-label="Buscar pieza" className="w-56 min-h-0" data-testid="galeria-busqueda" />
        <Button variant="outline" size="icon-sm" onClick={alternar} aria-label={tema === "oscuro" ? "Cambiar al tema claro" : "Cambiar al tema oscuro"}>{tema === "oscuro" ? <SunIcon /> : <MoonIcon />}</Button>
      </div>
      <nav aria-label="Secciones de la galería" className="flex flex-wrap gap-2">
        {SECCIONES.map((s) => <a key={s} href={`#sec-${normalizar(s).replace(/\W+/g, "-")}`} className="rounded-full border px-3 py-1 text-sm font-medium hover:bg-accent">{s}</a>)}
        <a href="#faltan" className="rounded-full border border-dashed px-3 py-1 text-sm font-medium hover:bg-accent">Piezas que aún no existen</a>
      </nav>
      {SECCIONES.map((s) => {
        const lista = piezas.filter((p) => p.seccion === s);
        if (lista.length === 0) return null;
        return (
          <section key={s} id={`sec-${normalizar(s).replace(/\W+/g, "-")}`} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{s}</h2>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {lista.map((p) => (
                <Card key={p.id} className="min-w-0 gap-3 py-4" data-testid={`pieza-${p.id}`}>
                  <CardHeader className="px-4"><CardTitle className="text-sm">{p.nombre}</CardTitle>
                    <CardDescription className="text-xs"><span className="font-medium text-foreground">Para qué sirve:</span> {p.sirve}<br /><span className="font-medium text-foreground">Dónde se usa:</span> {p.dondeSeUsa}</CardDescription></CardHeader>
                  <CardContent className="min-w-0 px-4">{p.ejemplo}</CardContent>
                </Card>
              ))}
            </div>
          </section>
        );
      })}
      <section id="faltan" className="flex flex-col gap-3" data-testid="piezas-faltan">
        <h2 className="text-lg font-bold">Piezas que aún no existen</h2>
        <p className="text-sm text-muted-foreground">Salen de comparar las capturas de Bizneo y Kronjop con lo que Kanten Ops tiene hoy. Cuando una se construya pasa a la lista de arriba.</p>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {PIEZAS_FALTAN.map((f, i) => (
            <li key={f.nombre} className="rounded-xl border bg-card p-3 text-sm" data-testid="pieza-falta">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{i + 1}</Badge><span className="font-semibold">{f.nombre}</span></div>
              <p className="mt-1">{f.paraQue}</p>
              <p className="mt-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">Referencia:</span> {f.fuente}. <span className="font-medium text-foreground">Con qué se haría:</span> {f.conQue}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
