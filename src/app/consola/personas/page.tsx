"use client";

// Lista de personas. Migrada a la base nueva (shadcn/ui y TablaDatos): orden, búsqueda sin tildes, paginación, columnas visibles y
// exportación llegan con la tabla reutilizable; la pantalla solo declara sus columnas y sus diálogos.
import { useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { PlusIcon } from "lucide-react";
import RolesCuenta from "@/componentes/altas/RolesCuenta";
import Alerta from "@/componentes/ui/Alerta";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Trabajador } from "@/lib/tipos";

export default function Personas() {
  const { cliente, perfil } = useSesionLista();
  const { sedes, sedeId, trabajadores, equipos, miembros, esAdmin, recargar, cargando } = useDatosConsola();
  const [edicion, setEdicion] = useState<Trabajador | "nuevo" | null>(null);
  const [roles, setRoles] = useState<Trabajador | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const sede = sedes.find((s) => s.id === sedeId);
  const lista = useMemo(() => trabajadores.filter((t) => (verTodas || t.sede_id === sedeId)), [trabajadores, verTodas, sedeId]);
  const sedeNombre = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "—";
  const equiposDe = (id: string) => miembros.filter((m) => m.trabajador_id === id).map((m) => equipos.find((e) => e.id === m.equipo_id)?.nombre).filter(Boolean).join(", ");

  const columnas: ColumnDef<Trabajador>[] = [
    { id: "nombre", accessorFn: (t) => t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`, header: "Nombre", meta: { etiqueta: "Nombre" }, cell: ({ getValue }) => <strong>{String(getValue())}</strong> },
    { id: "sede", accessorFn: (t) => sedeNombre(t.sede_id), header: "Sede" },
    { id: "equipos", accessorFn: (t) => equiposDe(t.id), header: "Equipos", cell: ({ getValue }) => (getValue() ? String(getValue()) : <span className="text-muted-foreground">—</span>) },
    { id: "estado", accessorFn: (t) => (t.estado === "activo" ? "Activa" : t.estado === "baja" ? "De baja" : "Temporal"), header: "Estado",
      cell: ({ getValue }) => <Badge variant={getValue() === "Activa" ? "secondary" : "outline"}>{String(getValue())}</Badge> },
    { id: "cuenta", accessorFn: (t) => (t.con_cuenta ? "Con cuenta" : "Sin cuenta"), header: "Cuenta",
      cell: ({ getValue }) => <Badge variant={getValue() === "Con cuenta" ? "secondary" : "outline"}>{String(getValue())}</Badge> },
    ...(esAdmin ? [{ id: "acciones", header: () => <span className="sr-only">Acciones</span>, enableSorting: false, enableHiding: false, meta: { sinExportar: true },
      cell: ({ row }: { row: { original: Trabajador } }) => (
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setEdicion(row.original)}>Editar</Button>
          {row.original.con_cuenta ? <Button variant="outline" size="sm" data-testid="roles-persona" onClick={() => setRoles(row.original)}>Roles</Button> : null}
        </div>) } satisfies ColumnDef<Trabajador>] : []),
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[22px] font-bold">Personas</h1>
        {sede ? <Badge variant="outline">{verTodas ? "Todas las sedes" : sede.nombre}</Badge> : null}
        <div className="flex-1" />
        {sedes.length > 1 ? <div className="flex items-center gap-2"><Checkbox id="todas-sedes" checked={verTodas} onCheckedChange={(v) => setVerTodas(v === true)} /><Label htmlFor="todas-sedes">Todas las sedes</Label></div> : null}
        {esAdmin ? <Button onClick={() => setEdicion("nuevo")}><PlusIcon /> Nueva persona</Button> : null}
      </div>
      {perfil.rol === "dispatcher" ? <Alerta tipo="info">El dispatcher no ve los nombres: solo un código de cada ficha.</Alerta> : null}
      {perfil.rol === "admin_tenant" && !perfil.mfa ? <Alerta tipo="info">Sin segundo factor no se muestran los nombres ni se puede editar.</Alerta> : null}
      {cargando ? <p role="status" className="text-muted-foreground">Cargando…</p> : lista.length === 0 ? <div className="rounded-xl border border-dashed bg-card p-7 text-center text-muted-foreground">No hay personas en esta vista.</div> : (
        <TablaDatos<Trabajador> columnas={columnas} datos={lista} idFila={(t) => t.id} etiqueta="Personas" nombreArchivo="personas" testId="tabla-personas" marcaBusqueda="Buscar persona…" tamanoPagina={25} opcionesPagina={[25, 50, 100]} ordenInicial={[]} />
      )}
      {roles ? <RolesCuenta persona={roles} onCerrar={() => setRoles(null)} /> : null}
      {edicion ? <FormularioPersona persona={edicion === "nuevo" ? null : edicion} sedeInicial={sedeId} onCerrar={() => setEdicion(null)} onGuardado={async () => { setEdicion(null); await recargar(); }} cliente={cliente} /> : null}
    </>
  );
}

function FormularioPersona({ persona, sedeInicial, onCerrar, onGuardado, cliente }: { persona: Trabajador | null; sedeInicial: string | null; onCerrar: () => void; onGuardado: () => Promise<void>; cliente: ReturnType<typeof useSesionLista>["cliente"] }) {
  const { sedes } = useDatosConsola();
  const [nombre, setNombre] = useState(persona?.nombre ?? "");
  const [sede, setSede] = useState(persona?.sede_id ?? sedeInicial ?? sedes[0]?.id ?? "");
  const [estado, setEstado] = useState(persona?.estado === "baja" ? "baja" : "activo");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      if (persona) await llamar(cliente, "editar_trabajador", { p_id: persona.id, p_nombre: nombre, p_sede: sede, p_estado: estado });
      else await llamar(cliente, "crear_trabajador", { p_nombre: nombre, p_sede: sede });
      await onGuardado();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => { if (!a) onCerrar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{persona ? "Editar persona" : "Nueva persona"}</DialogTitle><DialogDescription>El nombre se guarda cifrado.</DialogDescription></DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={guardar}>
          <div className="flex flex-col gap-1.5"><Label htmlFor="pe-nombre">Nombre</Label><Input id="pe-nombre" required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} className="min-h-0" /></div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pe-sede">Sede</Label>
            <NativeSelect id="pe-sede" value={sede} onChange={(e) => setSede(e.target.value)}>{sedes.map((s) => <NativeSelectOption key={s.id} value={s.id}>{s.nombre}</NativeSelectOption>)}</NativeSelect>
          </div>
          {persona ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pe-estado">Estado</Label>
              <NativeSelect id="pe-estado" value={estado} onChange={(e) => setEstado(e.target.value)} disabled={persona.estado === "temporal"}>
                <NativeSelectOption value="activo">Activa</NativeSelectOption><NativeSelectOption value="baja">De baja</NativeSelectOption>
              </NativeSelect>
            </div>
          ) : <p className="text-[12.5px] text-muted-foreground">La cuenta de acceso se enlaza después, con el alta por código o la invitación.</p>}
          {error ? <Alerta tipo="error">{error}</Alerta> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>Guardar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
