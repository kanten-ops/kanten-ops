"use client";

// Vista de grupo: lo que el administrador de la organización ve de sus empresas. Todo llega ya agregado desde las funciones
// api.grupo_*: ninguna tabla de negocio de ninguna empresa se lee desde aquí. Con menos de tres personas activas en una empresa, la
// base no devuelve sus horas, incidencias ni alertas y la pantalla lo dice (un dato reservado no es un cero).
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { RefreshCwIcon, ShieldCheckIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/componentes/ui/shadcn/tabs";
import { nombreModulo, nombrePlan } from "@/app/facturacion/textos";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal } from "@/lib/tiempo";
import { ROTULO_TIPO } from "@/pausas/textos";
import { ROTULO_ALERTA } from "@/rondas/textos";
import { grupoApi, sondearOrganizacion } from "@/grupo/api";
import { UMBRAL_PRIVACIDAD, detalleEmpresa, empresaEnFoco, horasTexto, mensajeGrupo, periodoPorDefecto, puedeVerInvitacionesAdministrador, sumaPorTipo, totalesGrupo, validarPeriodo } from "@/grupo/logica";
import type { AdministradorGrupo, FilaEmpresa, FilaFacturacion, FilaTotal, InvitacionAdministrador, OrganizacionGrupo, ResumenEmpresa } from "@/grupo/tipos";
import AuditoriaGrupo from "./AuditoriaGrupo";
import FacturacionGrupo from "./FacturacionGrupo";
import GestionGrupo from "./GestionGrupo";
import InvitacionesAdministrador from "./InvitacionesAdministrador";
import { TACTIL } from "./comun";

const rotuloIncidencia = (t: string) => (ROTULO_TIPO as Record<string, string>)[t] ?? t;
const rotuloAlerta = (t: string) => ROTULO_ALERTA[t] ?? t;

interface Datos { organizacion: OrganizacionGrupo; filas: FilaEmpresa[]; resumen: ResumenEmpresa[]; facturas: FilaFacturacion[]; totales: FilaTotal[]; administradores: AdministradorGrupo[] }

export default function VistaGrupo() {
  const { cliente, perfil } = useSesionLista();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [esAdmin, setEsAdmin] = useState<boolean | null>(null);
  const [invitaciones, setInvitaciones] = useState<InvitacionAdministrador[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [hoy] = useState(() => fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [periodoInicial] = useState(() => periodoPorDefecto(hoy));
  const [periodo, setPeriodo] = useState(periodoInicial);
  const [foco, setFoco] = useState<string | null>(null);
  const problema = validarPeriodo(periodo.desde, periodo.hasta, hoy);

  const cargar = useCallback(async (p: { desde: string; hasta: string }) => {
    if (validarPeriodo(p.desde, p.hasta, hoy)) return;
    setCargando(true);
    try {
      // La organización la da api.grupo_mi_organizacion: solo contesta a un administrador de grupo con segundo factor.
      const sondeo = await sondearOrganizacion(cliente);
      setEsAdmin(sondeo.es);
      if (!sondeo.es || !sondeo.organizacion) {
        // Una cuenta que todavía no administra ningún grupo puede tener una invitación pendiente: la ve aquí, sin ningún dato de ninguna empresa.
        setDatos(null);
        setInvitaciones(puedeVerInvitacionesAdministrador(perfil) ? await grupoApi.invitacionesAdministrador(cliente) : []);
        setCargando(false);
        return;
      }
      setInvitaciones([]);
      const [filas, resumen, facturas, totales, administradores] = await Promise.all([
        grupoApi.empresas(cliente), grupoApi.resumen(cliente, p.desde, p.hasta), grupoApi.facturacion(cliente), grupoApi.totales(cliente), grupoApi.administradores(cliente),
      ]);
      setDatos({ organizacion: sondeo.organizacion, filas, resumen, facturas, totales, administradores });
      setFoco((actual) => empresaEnFoco(actual, resumen));
      setError("");
    } catch (e) {
      const x = aErrorApi(e);
      setError(mensajeGrupo(x.codigo, x.detalle, x.message));
    } finally {
      setCargando(false);
    }
  }, [cliente, hoy, perfil]);
  const cargaInicial = useCallback(() => cargar(periodoInicial), [cargar, periodoInicial]);
  useCargaDiferida(cargaInicial);

  // La empresa en foco vive solo en esta pantalla: no se guarda nada en el navegador.
  const fijarFoco = (id: string) => setFoco(id);
  const totales = useMemo(() => totalesGrupo(datos?.resumen ?? []), [datos]);
  const enFoco = detalleEmpresa(foco, datos?.resumen ?? [], datos?.facturas ?? []);

  if (esAdmin === false && invitaciones.length > 0) {
    return (
      <div className="flex max-w-[720px] flex-col gap-3" data-testid="invitacion-sin-grupo">
        <h1 className="text-[22px] font-bold">Vista de grupo</h1>
        <Alerta tipo="info">Todavía no administras ningún grupo, pero tienes {invitaciones.length === 1 ? "una invitación" : `${invitaciones.length} invitaciones`} para hacerlo. Acéptala para ver las cifras agregadas del grupo; hasta entonces no ves nada de ninguna empresa.</Alerta>
        <InvitacionesAdministrador invitaciones={invitaciones} onCambio={() => cargar(periodo)} />
      </div>
    );
  }
  if (esAdmin === false) {
    return (
      <div className="flex max-w-[640px] flex-col gap-3" data-testid="no-administra-grupo">
        <h1 className="text-[22px] font-bold">Vista de grupo</h1>
        <Alerta tipo="aviso">Esta cuenta no administra ningún grupo, o la sesión no tiene segundo factor. Si tu empresa tiene el módulo de grupo, puedes crear uno desde la consola.</Alerta>
        <Button asChild variant="outline" className={`${TACTIL} self-start`}><Link href="/consola/grupo">Ir a Grupo de empresas</Link></Button>
      </div>
    );
  }

  const columnas: ColumnDef<ResumenEmpresa>[] = [
    { id: "empresa", accessorFn: (r) => r.empresa, header: "Empresa", meta: { etiqueta: "Empresa" },
      cell: ({ row }) => <button type="button" className={`${TACTIL} text-left font-semibold underline-offset-2 hover:underline`} onClick={() => fijarFoco(row.original.tenant_id)} aria-pressed={foco === row.original.tenant_id}>{row.original.empresa}</button> },
    { id: "trabajadores", accessorFn: (r) => r.trabajadores_activos, header: "Trabajadores activos", meta: { numerica: true } },
    { id: "horas", accessorFn: (r) => r.horas_fichadas ?? -1, header: "Horas fichadas", meta: { numerica: true, exportar: (r) => (r.horas_fichadas === null ? "Reservado" : r.horas_fichadas) }, cell: ({ row }) => horasTexto(row.original.horas_fichadas) },
    { id: "incidencias", accessorFn: (r) => (r.incidencias_abiertas === null ? -1 : sumaPorTipo(r.incidencias_abiertas)), header: "Incidencias abiertas", meta: { numerica: true, exportar: (r) => (r.incidencias_abiertas === null ? "Reservado" : sumaPorTipo(r.incidencias_abiertas)) },
      cell: ({ row }) => (row.original.incidencias_abiertas === null ? "Reservado" : sumaPorTipo(row.original.incidencias_abiertas)) },
    { id: "alertas", accessorFn: (r) => (r.alertas_abiertas === null ? -1 : sumaPorTipo(r.alertas_abiertas)), header: "Alertas abiertas", meta: { numerica: true, exportar: (r) => (r.alertas_abiertas === null ? "Reservado" : sumaPorTipo(r.alertas_abiertas)) },
      cell: ({ row }) => (row.original.alertas_abiertas === null ? "Reservado" : sumaPorTipo(row.original.alertas_abiertas)) },
    { id: "modulos", accessorFn: (r) => r.modulos_activos.length, header: "Módulos", meta: { numerica: true } },
    { id: "desde", accessorFn: (r) => r.activa_desde, header: "En el grupo desde", cell: ({ row }) => new Date(row.original.activa_desde).toLocaleDateString("es-ES") },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="vista-grupo">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">Vista de grupo</h1>
        <Badge variant="outline"><ShieldCheckIcon /> Solo cifras agregadas</Badge>
      </div>
      {datos ? <Organizacion o={datos.organizacion} /> : null}

      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void cargar(periodo); }} aria-label="Periodo y empresa en foco">
        <div className="flex flex-col gap-1.5"><Label htmlFor="g-desde">Desde</Label><Input id="g-desde" type="date" value={periodo.desde} onChange={(e) => setPeriodo({ ...periodo, desde: e.target.value })} className={`${TACTIL} w-auto`} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="g-hasta">Hasta</Label><Input id="g-hasta" type="date" value={periodo.hasta} onChange={(e) => setPeriodo({ ...periodo, hasta: e.target.value })} className={`${TACTIL} w-auto`} /></div>
        <Button type="submit" variant="outline" className={TACTIL} disabled={cargando || problema !== null} data-testid="actualizar-grupo"><RefreshCwIcon /> Actualizar</Button>
        {datos && datos.resumen.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g-foco">Empresa en foco</Label>
            <NativeSelect id="g-foco" value={foco ?? ""} onChange={(e) => fijarFoco(e.target.value)} className={TACTIL} data-testid="empresa-en-foco">
              {datos.resumen.map((r) => <NativeSelectOption key={r.tenant_id} value={r.tenant_id}>{r.empresa}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        ) : null}
      </form>
      {problema ? <Alerta tipo="aviso">{problema}</Alerta> : null}
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {datos === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}

      {datos ? (
        <Tabs defaultValue="resumen">
          <TabsList aria-label="Secciones del grupo" className="h-auto flex-wrap">
            <TabsTrigger value="resumen" className={TACTIL}>Resumen</TabsTrigger>
            <TabsTrigger value="facturacion" className={TACTIL}>Facturación</TabsTrigger>
            <TabsTrigger value="empresas" className={TACTIL}>Empresas</TabsTrigger>
            <TabsTrigger value="administradores" className={TACTIL}>Administradores</TabsTrigger>
            <TabsTrigger value="auditoria" className={TACTIL}>Auditoría</TabsTrigger>
          </TabsList>

          <TabsContent value="resumen" className="flex flex-col gap-4" data-testid="pestana-resumen">
            <div className="flex flex-wrap gap-3" data-testid="cifras-grupo">
              <Cifra valor={totales.empresas} texto="empresas activas" testIdValor="total-empresas" />
              <Cifra valor={totales.trabajadores} texto="trabajadores activos" testIdValor="total-trabajadores" />
              <Cifra valor={horasTexto(totales.horas)} texto="horas fichadas en el periodo" testIdValor="total-horas" />
              <Cifra valor={totales.incidencias} texto="incidencias abiertas" alerta={totales.incidencias > 0} testIdValor="total-incidencias" />
              <Cifra valor={totales.alertas} texto="alertas de rondas abiertas" alerta={totales.alertas > 0} testIdValor="total-alertas" />
            </div>
            {totales.suprimidas > 0 ? (
              <Alerta tipo="info">{totales.suprimidas === 1 ? "Una empresa tiene" : `${totales.suprimidas} empresas tienen`} menos de {UMBRAL_PRIVACIDAD} trabajadores activos. De {totales.suprimidas === 1 ? "ella" : "ellas"} solo se muestra el número de trabajadores y los módulos: las horas, las incidencias y las alertas se reservan para proteger a las personas, y no se suman a los totales.</Alerta>
            ) : null}
            {datos.resumen.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-card p-7 text-center text-muted-foreground" data-testid="sin-empresas-activas">Ninguna empresa está activa en el grupo todavía. Invita a una desde la pestaña Empresas.</div>
            ) : (
              <TablaDatos<ResumenEmpresa> columnas={columnas} datos={datos.resumen} idFila={(r) => r.tenant_id} etiqueta="Resumen por empresa" nombreArchivo="resumen-del-grupo" testId="tabla-resumen-grupo" marcaBusqueda="Buscar empresa…" tamanoPagina={25} opcionesPagina={[25, 50, 100]} />
            )}
            {totales.incidenciasPorTipo.length + totales.alertasPorTipo.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                <Desglose titulo="Incidencias abiertas por tipo" filas={totales.incidenciasPorTipo.map((x) => ({ texto: rotuloIncidencia(x.tipo), n: x.n }))} testId="desglose-incidencias" />
                <Desglose titulo="Alertas de rondas abiertas por tipo" filas={totales.alertasPorTipo.map((x) => ({ texto: rotuloAlerta(x.tipo), n: x.n }))} testId="desglose-alertas" />
              </div>
            ) : null}
            {enFoco.resumen ? <DetalleEmpresa r={enFoco.resumen} f={enFoco.factura} /> : null}
          </TabsContent>

          <TabsContent value="facturacion" className="flex flex-col gap-4" data-testid="pestana-facturacion">
            <FacturacionGrupo facturas={datos.facturas} totales={datos.totales} foco={foco} onFoco={fijarFoco} />
          </TabsContent>

          <TabsContent value="empresas" className="flex flex-col gap-4" data-testid="pestana-empresas">
            <GestionGrupo seccion="empresas" filas={datos.filas} administradores={datos.administradores} onCambio={() => cargar(periodo)} />
          </TabsContent>

          <TabsContent value="administradores" className="flex flex-col gap-4" data-testid="pestana-administradores">
            <GestionGrupo seccion="administradores" filas={datos.filas} administradores={datos.administradores} onCambio={() => cargar(periodo)} />
          </TabsContent>

          <TabsContent value="auditoria" className="flex flex-col gap-4" data-testid="pestana-auditoria">
            <AuditoriaGrupo />
          </TabsContent>
        </Tabs>
      ) : null}
    </div>
  );
}

function Organizacion({ o }: { o: OrganizacionGrupo }) {
  return (
    <Card data-testid="organizacion-grupo">
      <CardHeader>
        <CardTitle>{o.nombre}</CardTitle>
        <CardDescription>
          {o.empresa_fundadora ? `Fundada por ${o.empresa_fundadora}. ` : ""}Texto de consentimiento {o.consentimiento_vigente}. Cada empresa decide si entra y puede salir cuando quiera.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
          <div><dt className="text-[13px] text-muted-foreground">Empresas activas</dt><dd className="m-0 font-semibold tabular-nums" data-testid="org-empresas-activas">{o.empresas_activas}</dd></div>
          <div><dt className="text-[13px] text-muted-foreground">Invitaciones pendientes</dt><dd className="m-0 font-semibold tabular-nums">{o.invitaciones_pendientes}</dd></div>
          <div><dt className="text-[13px] text-muted-foreground">Administradores</dt><dd className="m-0 font-semibold tabular-nums" data-testid="org-administradores">{o.administradores}</dd></div>
          <div><dt className="text-[13px] text-muted-foreground">Invitaciones de administrador</dt><dd className="m-0 font-semibold tabular-nums">{o.invitaciones_administrador_pendientes}</dd></div>
        </dl>
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-[14px] font-medium">Qué datos recibe el grupo de cada empresa</summary>
          <ul className="m-0 list-disc pl-5 text-[14px]" data-testid="datos-compartidos">{o.datos_compartidos.map((d) => <li key={d}>{d}</li>)}</ul>
          <p className="mt-2 text-[13px] text-muted-foreground">Con menos de {o.umbral_privacidad} personas, las horas, las incidencias y las alertas no se muestran.</p>
        </details>
      </CardContent>
    </Card>
  );
}

function Desglose({ titulo, filas, testId }: { titulo: string; filas: { texto: string; n: number }[]; testId: string }) {
  return (
    <Card data-testid={testId}>
      <CardHeader><CardTitle className="text-sm">{titulo}</CardTitle></CardHeader>
      <CardContent>
        {filas.length === 0 ? <p className="text-muted-foreground">Ninguna abierta.</p> : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">{filas.map((f) => <li key={f.texto} className="flex justify-between gap-3"><span>{f.texto}</span><strong className="tabular-nums">{f.n}</strong></li>)}</ul>
        )}
      </CardContent>
    </Card>
  );
}

function DetalleEmpresa({ r, f }: { r: ResumenEmpresa; f: FilaFacturacion | null }) {
  return (
    <Card data-testid="detalle-empresa-foco">
      <CardHeader>
        <CardTitle>{r.empresa}</CardTitle>
        <CardDescription>Empresa en foco. Lo que el grupo sabe de ella, sin datos de personas.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Trabajadores activos</dt><dd className="m-0 font-semibold tabular-nums">{r.trabajadores_activos}</dd>
          <dt className="text-muted-foreground">Horas fichadas</dt><dd className="m-0 font-semibold">{horasTexto(r.horas_fichadas)}</dd>
          <dt className="text-muted-foreground">Incidencias abiertas</dt><dd className="m-0 font-semibold">{r.incidencias_abiertas === null ? "Reservado" : sumaPorTipo(r.incidencias_abiertas)}</dd>
          <dt className="text-muted-foreground">Alertas abiertas</dt><dd className="m-0 font-semibold">{r.alertas_abiertas === null ? "Reservado" : sumaPorTipo(r.alertas_abiertas)}</dd>
          <dt className="text-muted-foreground">En el grupo desde</dt><dd className="m-0 font-semibold">{new Date(r.activa_desde).toLocaleDateString("es-ES")}</dd>
          <dt className="text-muted-foreground">Plan</dt><dd className="m-0 font-semibold">{f?.plan ? nombrePlan(f.plan) : "Sin datos"}</dd>
        </dl>
        <div>
          <h3 className="mb-1 text-[14px]">Módulos activos</h3>
          {r.modulos_activos.length === 0 ? <p className="text-muted-foreground">Ninguno.</p> : <div className="flex flex-wrap gap-1.5">{r.modulos_activos.map((m) => <Badge key={m} variant="secondary">{nombreModulo(m)}</Badge>)}</div>}
        </div>
      </CardContent>
    </Card>
  );
}
