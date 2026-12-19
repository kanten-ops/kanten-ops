"use client";

// Empresas de la plataforma: lista con el plan y el estado de todas (api.plataforma_empresas_plan) y alta de una empresa nueva. La lista
// solo lleva nombre, sedes, plan y recuentos: ningún dato de negocio. El alta la hace la plataforma con la referencia del contrato firmado; el administrador inicial es una cuenta que ya existe.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { BuildingIcon, PlusIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { modulosDelCatalogo } from "../../../supabase/functions/_shared/cobro/catalogo";
import { estadoLegible, nombreModalidad, nombreModulo, nombrePlan } from "@/app/facturacion/textos";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { ROTULO_ESTADO_EMPRESA, ROTULO_MOTIVO, contarPorEstado, correoPlausible, cuando, filtrarEmpresas, listaDePlan, mensajePlataforma, textoBusquedaCuenta, validarAlta } from "@/superadmin/logica";
import { superadminApi } from "@/superadmin/api";
import type { BusquedaCuenta, DatosAlta, EmpresaLista, EstadoEmpresa } from "@/superadmin/tipos";
import { TACTIL } from "./comun";

const VACIO: DatosAlta = { nombre: "", admin: "", versionTos: "", referencia: "", identificadorFiscal: "", pais: "ES", modulos: [] };

export default function ListaEmpresas() {
  const { cliente } = useSesionLista();
  const [filas, setFilas] = useState<EmpresaLista[] | null>(null);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState<EstadoEmpresa | "">("");
  const [alta, setAlta] = useState(false);
  const [creada, setCreada] = useState("");

  const cargar = useCallback(async () => {
    try {
      setFilas(listaDePlan(await superadminApi.empresasConPlan(cliente)));
      setError("");
    } catch (e) { setError(aErrorApi(e).message); setFilas((x) => x ?? []); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const visibles = useMemo(() => filtrarEmpresas(filas ?? [], "", estado), [filas, estado]);
  const cuentas = useMemo(() => contarPorEstado(filas ?? []), [filas]);

  const columnas: ColumnDef<EmpresaLista>[] = [
    { id: "nombre", accessorFn: (f) => f.nombre, header: "Empresa", meta: { etiqueta: "Empresa" }, cell: ({ row }) => <strong>{row.original.nombre}</strong> },
    { id: "estado", accessorFn: (f) => ROTULO_ESTADO_EMPRESA[f.estado], header: "Estado", cell: ({ row }) => <Badge variant={row.original.estado === "durmiente" || row.original.estado === "lista_espera" ? "destructive" : row.original.estado === "sin_datos" ? "outline" : "secondary"}>{ROTULO_ESTADO_EMPRESA[row.original.estado]}</Badge> },
    { id: "motivo", accessorFn: (f) => (f.motivo ? ROTULO_MOTIVO[f.motivo] ?? f.motivo : ""), header: "Motivo" },
    { id: "plan", accessorFn: (f) => (f.plan ? nombrePlan(f.plan) : "—"), header: "Plan" },
    { id: "modalidad", accessorFn: (f) => (f.modalidad ? nombreModalidad(f.modalidad) : "—"), header: "Modalidad" },
    { id: "suscripcion", accessorFn: (f) => estadoLegible(f.estadoSuscripcion).texto, header: "Suscripción" },
    { id: "sedes", accessorFn: (f) => f.sedes, header: "Sedes", meta: { numerica: true } },
    { id: "trabajadores", accessorFn: (f) => f.trabajadores ?? -1, header: "Trabajadores", meta: { numerica: true, exportar: (f) => f.trabajadores ?? "" }, cell: ({ row }) => row.original.trabajadores ?? "—" },
    { id: "actividad", accessorFn: (f) => f.ultimaActividad ?? "", header: "Última actividad", cell: ({ row }) => (row.original.ultimaActividad ? cuando(row.original.ultimaActividad) : "—") },
    { id: "identificador", accessorFn: (f) => f.id, header: "Identificador", cell: ({ row }) => <code className="text-[12px]">{row.original.id}</code> },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="plataforma-empresas">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">Empresas</h1>
        <Button className={TACTIL} onClick={() => { setCreada(""); setAlta(true); }} data-testid="abrir-alta"><PlusIcon /> Dar de alta una empresa</Button>
      </div>
      <p className="max-w-[75ch] text-muted-foreground">Todas las empresas con su estado. Esta lista no da acceso a los datos de ninguna: para verlos hace falta una sesión de soporte que abra el administrador de la empresa.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {creada ? <Alerta tipo="ok"><span data-testid="alta-hecha">{creada}</span></Alerta> : null}
      {filas === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {filas ? (
        <>
          <div className="flex flex-wrap gap-3" data-testid="cifras-empresas">
            <Cifra valor={filas.length} texto="empresas" testIdValor="total-empresas" />
            <Cifra valor={cuentas.activa + cuentas.prueba} texto="Gratis activas o en prueba" testIdValor="total-gratis-activas" />
            <Cifra valor={cuentas.durmiente + cuentas.lista_espera} texto="durmientes o en espera" alerta={cuentas.durmiente + cuentas.lista_espera > 0} testIdValor="total-durmientes" />
            <Cifra valor={cuentas.de_pago} texto="de pago" testIdValor="total-de-pago" />
          </div>
          <div className="flex flex-col gap-1.5 sm:max-w-[260px]">
            <Label htmlFor="filtro-estado">Estado</Label>
            <NativeSelect id="filtro-estado" value={estado} onChange={(e) => setEstado(e.target.value as EstadoEmpresa | "")} className={TACTIL} data-testid="filtro-estado">
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {(Object.keys(ROTULO_ESTADO_EMPRESA) as EstadoEmpresa[]).map((k) => <NativeSelectOption key={k} value={k}>{ROTULO_ESTADO_EMPRESA[k]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          {cuentas.sin_datos > 0 ? <p className="text-[13px] text-muted-foreground" data-testid="sin-datos-de-plan">{cuentas.sin_datos} {cuentas.sin_datos === 1 ? "empresa no tiene" : "empresas no tienen"} fila de plan en el cobro.</p> : null}
          <TablaDatos<EmpresaLista> columnas={columnas} datos={visibles} idFila={(f) => f.id} etiqueta="Empresas de la plataforma" nombreArchivo="empresas" testId="tabla-empresas" marcaBusqueda="Buscar empresa…" tamanoPagina={25} opcionesPagina={[25, 50, 100]}
            vacio={<span className="flex items-center justify-center gap-2 text-muted-foreground"><BuildingIcon className="size-4" /> No hay empresas con estos filtros.</span>} />
        </>
      ) : null}
      {alta ? <AltaEmpresa onCerrar={() => setAlta(false)} onCreada={async (texto) => { setAlta(false); setCreada(texto); await cargar(); }} /> : null}
    </div>
  );
}

function AltaEmpresa({ onCerrar, onCreada }: { onCerrar: () => void; onCreada: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [d, setD] = useState<DatosAlta>(VACIO);
  const [tocado, setTocado] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [correo, setCorreo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [busqueda, setBusqueda] = useState<{ tipo: "ok" | "aviso" | "info" | "error"; texto: string } | null>(null);
  const problemas = validarAlta(d);
  const hay = Object.keys(problemas).length > 0;
  const modulos = useMemo(() => modulosDelCatalogo().sort((a, b) => nombreModulo(a).localeCompare(nombreModulo(b), "es")), []);
  const campo = <K extends keyof DatosAlta>(k: K, v: DatosAlta[K]) => setD((x) => ({ ...x, [k]: v }));

  async function buscarCuenta() {
    if (!correoPlausible(correo)) { setBusqueda({ tipo: "aviso", texto: "Escribe el correo completo de la cuenta." }); return; }
    setBuscando(true); setBusqueda(null);
    try {
      const b: BusquedaCuenta = await superadminApi.buscarCuenta(cliente, correo);
      setBusqueda(textoBusquedaCuenta(b));
      if (b.libre_para_alta && b.usuario) campo("admin", b.usuario);
    } catch (x) {
      const err = aErrorApi(x);
      setBusqueda({ tipo: "error", texto: mensajePlataforma(err.codigo, err.detalle, err.message) });
    } finally { setBuscando(false); }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setTocado(true);
    if (hay) return;
    setGuardando(true); setError("");
    try {
      const r = await superadminApi.alta(cliente, { ...d, nombre: d.nombre.trim() });
      await onCreada(`Empresa «${d.nombre.trim()}» dada de alta. Identificador: ${r.tenant_id}. Su administrador ya puede entrar con su cuenta.`);
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajePlataforma(err.codigo, err.detalle, err.message));
      setGuardando(false);
    }
  }
  const campoTexto = (id: string, etiqueta: string, k: keyof DatosAlta, ayuda?: string, extra?: { maxLength?: number; placeholder?: string }) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} value={d[k] as string} onChange={(e) => campo(k, e.target.value as never)} className={TACTIL} aria-invalid={tocado && !!problemas[k]} aria-describedby={`${id}-ayuda`} autoComplete="off" spellCheck={false} {...extra} />
      <p id={`${id}-ayuda`} className={`text-[12.5px] ${tocado && problemas[k] ? "text-destructive" : "text-muted-foreground"}`} role={tocado && problemas[k] ? "alert" : undefined}>{tocado && problemas[k] ? problemas[k] : ayuda}</p>
    </div>
  );
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !guardando) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]" data-testid="dialogo-alta">
        <DialogHeader><DialogTitle>Dar de alta una empresa</DialogTitle><DialogDescription>Crea la empresa, deja registrada la aceptación de las condiciones a nombre de su administrador y enciende los módulos elegidos.</DialogDescription></DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={guardar} noValidate>
          {campoTexto("alta-nombre", "Nombre de la empresa", "nombre", undefined, { maxLength: 200 })}
          <div className="flex flex-col gap-1.5" data-testid="buscar-cuenta">
            <Label htmlFor="alta-correo">Correo para buscar la cuenta</Label>
            <div className="flex flex-wrap gap-2">
              <Input id="alta-correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className={`${TACTIL} min-w-[220px] flex-1`} autoComplete="off" spellCheck={false} placeholder="persona@empresa.com" aria-describedby="alta-correo-ayuda"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void buscarCuenta(); } }} />
              <Button type="button" variant="outline" className={TACTIL} onClick={() => void buscarCuenta()} disabled={buscando || correo.trim() === ""} data-testid="buscar-cuenta-boton">Buscar cuenta</Button>
            </div>
            <p id="alta-correo-ayuda" className="text-[12.5px] text-muted-foreground">Busca el correo exacto y rellena el identificador si la cuenta existe y está libre. No se muestra ningún dato de la cuenta y las búsquedas quedan anotadas, con un máximo de 30 por hora.</p>
            {busqueda ? <Alerta tipo={busqueda.tipo}><span data-testid="resultado-cuenta">{busqueda.texto}</span></Alerta> : null}
          </div>
          {campoTexto("alta-admin", "Cuenta del administrador", "admin", "Identificador de una cuenta que ya existe y no tiene rol en ninguna empresa.", { placeholder: "00000000-0000-0000-0000-000000000000" })}
          <div className="grid gap-3 sm:grid-cols-2">
            {campoTexto("alta-tos", "Versión de las condiciones", "versionTos", "La que aceptó el cliente.", { maxLength: 50 })}
            {campoTexto("alta-ref", "Referencia del contrato o pedido", "referencia", "Una referencia sirve para una sola empresa.", { maxLength: 200 })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {campoTexto("alta-fiscal", "Identificador fiscal", "identificadorFiscal", "NIF, CIF o equivalente.", { maxLength: 40 })}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="alta-pais">País</Label>
              <Input id="alta-pais" value={d.pais} maxLength={2} onChange={(e) => campo("pais", e.target.value.toUpperCase())} className={TACTIL} aria-invalid={tocado && !!problemas.pais} aria-describedby="alta-pais-ayuda" autoComplete="off" />
              <p id="alta-pais-ayuda" className={`text-[12.5px] ${tocado && problemas.pais ? "text-destructive" : "text-muted-foreground"}`}>{tocado && problemas.pais ? problemas.pais : "Dos letras, por ejemplo ES."}</p>
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Módulos que se encienden al dar de alta</legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {modulos.map((m) => (
                <div key={m} className="flex items-center gap-2">
                  <Checkbox id={`alta-mod-${m}`} className="size-5" checked={d.modulos.includes(m)} onCheckedChange={(v) => campo("modulos", v === true ? [...d.modulos, m] : d.modulos.filter((x) => x !== m))} />
                  <Label htmlFor={`alta-mod-${m}`} className="min-h-11 flex-1 font-normal">{nombreModulo(m)}</Label>
                </div>
              ))}
            </div>
          </fieldset>
          {error ? <Alerta tipo="error">{error}</Alerta> : null}
          <DialogFooter>
            <Button type="button" variant="outline" className={TACTIL} onClick={onCerrar} disabled={guardando}>Cancelar</Button>
            <Button type="submit" className={TACTIL} disabled={guardando} data-testid="alta-enviar">Dar de alta</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
