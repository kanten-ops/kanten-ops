"use client";

// Periodo de gracia en la plataforma: estado de todas las empresas, marcar la instalación, prorrogar o reabrir con motivo, duración por
// modalidad y texto del acta. Todo lo que se cambia queda en el histórico de solo inserción y en la cadena de auditoría de la empresa.
// La lista y el detalle no llevan datos de personas: nombre de la empresa, modalidad, fechas y estado.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Alerta from "@/componentes/ui/Alerta";
import TablaDatos from "@/componentes/ui/TablaDatos";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { Textarea } from "@/componentes/ui/shadcn/textarea";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { graciaApi } from "@/gracia/api";
import {
  HORAS_MAX, HORAS_MIN, ROTULO_ESTADO, ROTULO_EVENTO, ROTULO_ORIGEN, cuandoEn, describirCuentaAtras, horasEnPalabras, mensajeGracia, problemaDeHoras, problemaDeMotivo, problemaDeNota,
} from "@/gracia/logica";
import type { ConfigGracia, FilaGraciaEmpresa, ResumenGracia } from "@/gracia/tipos";
import { TACTIL } from "./comun";

export default function GraciaPlataforma() {
  const { cliente } = useSesionLista();
  const [filas, setFilas] = useState<FilaGraciaEmpresa[] | null>(null);
  const [config, setConfig] = useState<ConfigGracia | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [elegida, setElegida] = useState<{ id: string; n: number } | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [f, c] = await Promise.all([graciaApi.empresas(cliente), graciaApi.config(cliente)]);
      setFilas(f); setConfig(c); setError("");
    } catch (e) { const err = aErrorApi(e); setError(mensajeGracia(err.codigo, err.detalle, err.message)); setFilas((x) => x ?? []); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const columnas = useMemo<ColumnDef<FilaGraciaEmpresa>[]>(() => [
    { id: "nombre", accessorFn: (f) => f.nombre, header: "Empresa", meta: { etiqueta: "Empresa" }, cell: ({ row }) => <strong>{row.original.nombre}</strong> },
    { id: "estado", accessorFn: (f) => ROTULO_ESTADO[f.estado], header: "Estado", cell: ({ row }) => <Badge variant={row.original.estado === "vencida" ? "destructive" : row.original.estado === "aceptada" ? "default" : "secondary"}>{ROTULO_ESTADO[row.original.estado]}</Badge> },
    { id: "modalidad", accessorFn: (f) => f.modalidad ?? "", header: "Modalidad" },
    { id: "restante", accessorFn: (f) => (f.estado === "en_gracia" ? describirCuentaAtras(f.segundos_restantes) : ""), header: "Queda" },
    { id: "vence", accessorFn: (f) => f.vence_en ?? "", header: "Vence", cell: ({ row }) => (row.original.vence_en ? cuandoEn(row.original.vence_en, "Europe/Madrid") : "") },
    { id: "gestionar", accessorFn: () => "", header: "", enableSorting: false, meta: { exportar: () => "" },
      cell: ({ row }) => <Button variant="outline" size="sm" className="min-h-9" onClick={() => { setAviso(""); setElegida((x) => ({ id: row.original.tenant_id, n: (x?.n ?? 0) + 1 })); }} data-testid={`gestionar-${row.original.nombre}`}>Gestionar</Button> },
  ], []);

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="plataforma-gracia">
      <h1 className="text-[22px] font-bold">Periodo de gracia</h1>
      <p className="max-w-[75ch] text-muted-foreground">
        Estado de la gracia de arranque de cada empresa. La plataforma marca la instalación, prorroga una gracia en curso o reabre una vencida, siempre con un motivo que queda en el
        registro de la empresa. La empresa que confirma su acta cierra la gracia para siempre.
      </p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {aviso ? <Alerta tipo="ok"><span data-testid="gracia-aviso">{aviso}</span></Alerta> : null}
      {filas === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {filas ? (
        <TablaDatos<FilaGraciaEmpresa> columnas={columnas} datos={filas} idFila={(f) => f.tenant_id} etiqueta="Periodo de gracia por empresa" nombreArchivo="gracia" testId="tabla-gracia" marcaBusqueda="Buscar empresa…" tamanoPagina={25} vacio={<span className="text-muted-foreground">No hay empresas.</span>} />
      ) : null}
      {elegida ? <DetalleEmpresa key={`${elegida.id}-${elegida.n}`} tenant={elegida.id} alCerrar={() => setElegida(null)} alCambiar={async (t) => { setAviso(t); await cargar(); }} horasDe={(m) => config?.modalidades.find((x) => x.id === m)?.horas ?? 72} modalidades={config?.modalidades ?? []} /> : null}
      {config ? <Duraciones config={config} alCambiar={async (t) => { setAviso(t); await cargar(); }} /> : null}
      {config ? <PublicarActa config={config} alCambiar={async (t) => { setAviso(t); await cargar(); }} /> : null}
    </div>
  );
}

function DetalleEmpresa({ tenant, alCerrar, alCambiar, horasDe, modalidades }: {
  tenant: string; alCerrar: () => void; alCambiar: (texto: string) => Promise<void>; horasDe: (modalidad: string) => number; modalidades: { id: string; nombre: string; horas: number }[];
}) {
  const { cliente } = useSesionLista();
  const [r, setR] = useState<ResumenGracia | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try { setR(await graciaApi.estadoEmpresa(cliente, tenant)); setError(""); }
    catch (e) { const err = aErrorApi(e); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
  }, [cliente, tenant]);
  useCargaDiferida(cargar);
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4" aria-labelledby="t-detalle-gracia" data-testid="detalle-gracia">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="t-detalle-gracia" className="mr-auto text-[16px] font-semibold">{r?.nombre ?? "Empresa"}</h2>
        <Button variant="outline" className="min-h-9" onClick={alCerrar}>Cerrar</Button>
      </div>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {!r && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {r ? (
        <>
          <p className="text-[14px]" data-testid="detalle-estado">
            <strong>{ROTULO_ESTADO[r.estado]}</strong>
            {r.vence_en ? <>. {r.estado === "vencida" ? "Venció" : "Vence"} el {cuandoEn(r.vence_en, r.zona_principal)} ({r.zona_principal}). Ciclo {r.ciclo}, {r.modalidad}.</> : null}
          </p>
          {r.estado === "sin_iniciar" ? <FormMarcar tenant={tenant} modalidades={modalidades} horasDe={horasDe} alHacer={async (t) => { await alCambiar(t); await cargar(); }} /> : null}
          {r.estado === "en_gracia" ? <FormPlazo tipo="prorrogar" tenant={tenant} alHacer={async (t) => { await alCambiar(t); await cargar(); }} /> : null}
          {r.estado === "vencida" ? <FormPlazo tipo="reabrir" tenant={tenant} alHacer={async (t) => { await alCambiar(t); await cargar(); }} /> : null}
          {r.estado === "aceptada" && r.aceptacion ? <p className="text-[14px]">Acta aceptada el {cuandoEn(r.aceptacion.aceptada_en, r.zona_principal)}, versión {r.aceptacion.version}. No hay gracia que prorrogar ni reabrir.</p> : null}
          {r.eventos.length > 0 ? (
            <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[13px]">
              {r.eventos.slice(0, 8).map((e, i) => <li key={`${e.tipo}-${e.ocurrido_en}-${i}`}><strong>{ROTULO_EVENTO[e.tipo]}</strong> <span className="text-muted-foreground">{cuandoEn(e.ocurrido_en, r.zona_principal)}, {ROTULO_ORIGEN[e.origen]}{e.motivo ? `. Motivo: ${e.motivo}` : ""}</span></li>)}
            </ol>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function FormMarcar({ tenant, modalidades, horasDe, alHacer }: { tenant: string; modalidades: { id: string; nombre: string; horas: number }[]; horasDe: (m: string) => number; alHacer: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [modalidad, setModalidad] = useState(modalidades[0]?.id ?? "");
  const [horas, setHoras] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const h = horas.trim() === "" ? null : Number(horas);
  const pHoras = h === null ? null : problemaDeHoras(h);
  const pNota = problemaDeNota(nota);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!modalidad || pHoras || pNota) return;
    setGuardando(true); setError("");
    try { await graciaApi.marcarEmpresa(cliente, tenant, modalidad, h, nota); await alHacer("Instalación marcada: la gracia ha empezado."); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); setGuardando(false); }
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => void enviar(e)} data-testid="form-marcar-empresa">
      <h3 className="text-[14px] font-semibold">Marcar la instalación como hecha</h3>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="g-mod">Modalidad</Label>
          <NativeSelect id="g-mod" value={modalidad} onChange={(e) => setModalidad(e.target.value)} className={TACTIL}>{modalidades.map((m) => <NativeSelectOption key={m.id} value={m.id}>{m.nombre}</NativeSelectOption>)}</NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="g-horas">Horas (opcional, de {HORAS_MIN} a {HORAS_MAX})</Label>
          <Input id="g-horas" inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value)} placeholder={modalidad ? `${horasDe(modalidad)} por defecto` : ""} className={TACTIL} aria-invalid={pHoras ? true : undefined} />
          {pHoras ? <span className="text-[13px] text-destructive">{pHoras}</span> : null}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="g-nota">Nota (opcional)</Label>
        <Textarea id="g-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} />
        {pNota ? <span className="text-[13px] text-destructive">{pNota}</span> : null}
      </div>
      <div><Button type="submit" className={TACTIL} disabled={guardando || !modalidad || !!pHoras || !!pNota} data-testid="marcar-empresa">Marcar instalada</Button></div>
    </form>
  );
}

function FormPlazo({ tipo, tenant, alHacer }: { tipo: "prorrogar" | "reabrir"; tenant: string; alHacer: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [horas, setHoras] = useState(tipo === "reabrir" ? "72" : "24");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const n = Number(horas);
  const pHoras = problemaDeHoras(n, tipo === "reabrir" ? HORAS_MIN : 1);
  const pMotivo = problemaDeMotivo(motivo);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (pHoras || pMotivo) return;
    setGuardando(true); setError("");
    try {
      if (tipo === "reabrir") await graciaApi.reabrir(cliente, tenant, n, motivo); else await graciaApi.prorrogar(cliente, tenant, n, motivo);
      await alHacer(tipo === "reabrir" ? "Gracia reabierta con su motivo." : "Gracia prorrogada con su motivo.");
    } catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); setGuardando(false); }
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => void enviar(e)} data-testid={`form-${tipo}`}>
      <h3 className="text-[14px] font-semibold">{tipo === "reabrir" ? "Reabrir la gracia vencida" : "Prorrogar la gracia en curso"}</h3>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="flex flex-col gap-1.5 sm:max-w-[260px]">
        <Label htmlFor={`g-${tipo}-h`}>{tipo === "reabrir" ? `Horas nuevas (de ${HORAS_MIN} a ${HORAS_MAX})` : `Horas que se añaden (de 1 a ${HORAS_MAX})`}</Label>
        <Input id={`g-${tipo}-h`} inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value)} className={TACTIL} aria-invalid={pHoras ? true : undefined} />
        {pHoras ? <span className="text-[13px] text-destructive">{pHoras}</span> : <span className="text-[13px] text-muted-foreground">{Number.isInteger(n) && n > 0 ? horasEnPalabras(n) : ""}</span>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`g-${tipo}-m`}>Motivo (obligatorio, queda en el registro)</Label>
        <Textarea id={`g-${tipo}-m`} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} aria-invalid={motivo !== "" && pMotivo ? true : undefined} />
        {motivo !== "" && pMotivo ? <span className="text-[13px] text-destructive">{pMotivo}</span> : null}
      </div>
      <div><Button type="submit" className={TACTIL} disabled={guardando || !!pHoras || !!pMotivo} data-testid={`${tipo}-enviar`}>{tipo === "reabrir" ? "Reabrir" : "Prorrogar"}</Button></div>
    </form>
  );
}

function Duraciones({ config, alCambiar }: { config: ConfigGracia; alCambiar: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [modalidad, setModalidad] = useState(config.modalidades[0]?.id ?? "");
  const [horas, setHoras] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const n = Number(horas);
  const pHoras = horas === "" ? "Escribe las horas." : problemaDeHoras(n);
  const pMotivo = problemaDeMotivo(motivo);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (pHoras || pMotivo) return;
    setGuardando(true); setError("");
    try { await graciaApi.guardarModalidad(cliente, modalidad, n, motivo); setHoras(""); setMotivo(""); await alCambiar("Duración guardada. Vale para las instalaciones que se marquen desde ahora."); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
    finally { setGuardando(false); }
  }
  return (
    <form className="flex flex-col gap-3 rounded-lg border p-4" onSubmit={(e) => void enviar(e)} aria-labelledby="t-duraciones" data-testid="duraciones-gracia">
      <h2 id="t-duraciones" className="text-[16px] font-semibold">Duración por modalidad de instalación</h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
        {config.modalidades.map((m) => <li key={m.id}><strong>{m.nombre}</strong>: {horasEnPalabras(m.horas)}</li>)}
      </ul>
      <p className="text-[13px] text-muted-foreground">Por defecto 72 horas. Cambiarla no afecta a las empresas que ya tienen su gracia en marcha.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="d-mod">Modalidad</Label>
          <NativeSelect id="d-mod" value={modalidad} onChange={(e) => setModalidad(e.target.value)} className={TACTIL}>{config.modalidades.map((m) => <NativeSelectOption key={m.id} value={m.id}>{m.nombre}</NativeSelectOption>)}</NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="d-horas">Horas nuevas (de {HORAS_MIN} a {HORAS_MAX})</Label>
          <Input id="d-horas" inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value)} className={TACTIL} aria-invalid={horas !== "" && pHoras ? true : undefined} />
          {horas !== "" && pHoras ? <span className="text-[13px] text-destructive">{pHoras}</span> : null}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="d-motivo">Motivo (obligatorio)</Label>
        <Textarea id="d-motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {motivo !== "" && pMotivo ? <span className="text-[13px] text-destructive">{pMotivo}</span> : null}
      </div>
      <div><Button type="submit" className={TACTIL} disabled={guardando || !!pHoras || !!pMotivo} data-testid="guardar-duracion">Guardar la duración</Button></div>
      {config.historial.length > 0 ? (
        <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-muted-foreground">
          {config.historial.slice(0, 5).map((h, i) => <li key={`${h.cambiado_en}-${i}`}>{cuandoEn(h.cambiado_en, "Europe/Madrid")}: {h.modalidad}, de {h.horas_antes ?? "sin valor"} a {h.horas_despues} horas. {h.motivo}</li>)}
        </ol>
      ) : null}
    </form>
  );
}

function PublicarActa({ config, alCambiar }: { config: ConfigGracia; alCambiar: (texto: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [version, setVersion] = useState("");
  const [titulo, setTitulo] = useState(config.acta?.titulo ?? "");
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const valida = /^[a-z0-9][a-z0-9._-]{2,48}$/.test(version) && titulo.trim().length >= 3 && texto.trim().length >= 50;
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!valida) return;
    setGuardando(true); setError("");
    try { await graciaApi.publicarActa(cliente, version, titulo, texto); setVersion(""); setTexto(""); await alCambiar("Texto del acta publicado: es el vigente desde ahora."); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
    finally { setGuardando(false); }
  }
  return (
    <form className="flex flex-col gap-3 rounded-lg border p-4" onSubmit={(e) => void enviar(e)} aria-labelledby="t-acta-pub" data-testid="publicar-acta">
      <h2 id="t-acta-pub" className="text-[16px] font-semibold">Texto del acta de aceptación</h2>
      <p className="text-[14px]">Vigente: <code>{config.acta?.version ?? "ninguno"}</code>. Las empresas que ya la aceptaron conservan la versión que firmaron. Un texto nuevo debe revisarlo un abogado antes de usarse con clientes reales.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-version">Versión nueva</Label>
          <Input id="a-version" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="acta-instalacion-2027-1" className={TACTIL} />
          <span className="text-[13px] text-muted-foreground">Minúsculas, cifras, punto, guion y guion bajo.</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-titulo">Título</Label>
          <Input id="a-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} className={TACTIL} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a-texto">Texto (al menos 50 caracteres)</Label>
        <Textarea id="a-texto" rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <div><Button type="submit" className={TACTIL} disabled={guardando || !valida} data-testid="publicar-acta-enviar">Publicar el texto</Button></div>
    </form>
  );
}
