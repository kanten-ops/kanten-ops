"use client";

// Periodo de gracia de arranque: pantalla del administrador. Muestra la cuenta atrás con la hora de cada sede, lo que se cierra si vence, los
// avisos, el acta de aceptación de la instalación (se confirma con segundo factor y queda registrada con quién, cuándo y qué versión) y el
// histórico. El servidor decide el estado: esta pantalla no guarda nada en el navegador.
import { useState, type FormEvent } from "react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { Textarea } from "@/componentes/ui/shadcn/textarea";
import { aErrorApi } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { graciaApi } from "@/gracia/api";
import {
  BLOQUEADO_CON_GRACIA_VENCIDA, NOTA_MAX, ROTULO_ESTADO, ROTULO_EVENTO, ROTULO_ORIGEN, ROTULO_UMBRAL, SIGUE_FUNCIONANDO, cuandoEn, describirCuentaAtras,
  fechaDeSede, formatearCuentaAtras, gravedad, horasEnPalabras, mensajeGracia, problemaDeNota, puedeMarcar, tramoDe,
} from "@/gracia/logica";
import type { ResumenGracia } from "@/gracia/tipos";
import { useGracia } from "./useGracia";

const TACTIL = "min-h-11";

export default function PanelGracia() {
  const { resumen, segundos, error, cargando, recargar, poner } = useGracia();
  return (
    <div className="flex min-w-0 max-w-[900px] flex-col gap-4" data-testid="panel-gracia">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">Periodo de gracia</h1>
        {resumen ? <Badge variant={resumen.estado === "vencida" ? "destructive" : resumen.estado === "aceptada" ? "default" : "secondary"} data-testid="estado-gracia">{ROTULO_ESTADO[resumen.estado]}</Badge> : null}
      </div>
      <p className="max-w-[75ch] text-muted-foreground">
        Tras la instalación o el arranque de tu empresa corre un periodo de gracia de funcionamiento. Durante él todo lo contratado funciona. Si vence sin que el
        administrador confirme el acta de aceptación de la instalación, el fichaje y la evidencia siguen registrándose, pero se bloquean las altas nuevas de personas y
        de dispositivos y los cambios de configuración. Ningún dato se borra.
      </p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {cargando && !resumen && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {resumen ? <Contenido r={resumen} segundos={segundos} alCambiar={poner} recargar={recargar} /> : null}
    </div>
  );
}

function Contenido({ r, segundos, alCambiar, recargar }: { r: ResumenGracia; segundos: number; alCambiar: (r: ResumenGracia) => void; recargar: () => Promise<void> }) {
  const puede = r.puede_actuar === true;
  return (
    <>
      {!puede ? <Alerta tipo="info">Para marcar la instalación o confirmar el acta hace falta tu segundo factor. Cierra sesión y entra con el código de tu aplicación de autenticación.</Alerta> : null}
      {r.estado === "sin_iniciar" ? <MarcarInstalacion r={r} puede={puede} alCambiar={alCambiar} /> : null}
      {r.estado === "en_gracia" || r.estado === "vencida" ? <CuentaAtras r={r} segundos={segundos} /> : null}
      {r.estado === "vencida" ? <Cierres /> : null}
      {r.estado !== "sin_iniciar" ? <Acta r={r} puede={puede} alCambiar={alCambiar} /> : null}
      <Avisos r={r} recargar={recargar} />
      <Historial r={r} />
    </>
  );
}

function CuentaAtras({ r, segundos }: { r: ResumenGracia; segundos: number }) {
  const tramo = r.estado === "en_gracia" ? tramoDe(segundos) : null;
  const vencida = r.estado === "vencida";
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4" aria-labelledby="t-cuenta" data-testid="cuenta-atras" data-estado={r.estado} data-tramo={tramo ?? ""}>
      <h2 id="t-cuenta" className="text-[16px] font-semibold">{vencida ? "La gracia ha vencido" : "Tiempo que queda"}</h2>
      <Alerta tipo={gravedad(r.estado, tramo)}>
        {vencida
          ? <span data-testid="gracia-vencida-texto">Venció el {cuandoEn(r.vence_en, r.zona_principal)} ({r.zona_principal}). Mientras no confirmes el acta, las altas nuevas y los cambios de configuración están cerrados.</span>
          : (
            <span className="flex flex-wrap items-baseline gap-x-3">
              <strong className="text-2xl tabular-nums" aria-hidden="true" data-testid="cuenta-atras-valor">{formatearCuentaAtras(segundos)}</strong>
              <span className="solo-lector">Quedan {describirCuentaAtras(segundos)}.</span>
              <span>{tramo ? ROTULO_UMBRAL[tramo] : "para que venza el periodo de gracia."}</span>
            </span>
          )}
      </Alerta>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[14px]">
        <dt className="text-muted-foreground">Modalidad de instalación</dt><dd data-testid="gracia-modalidad">{r.modalidades.find((m) => m.id === r.modalidad)?.nombre ?? r.modalidad ?? ""}</dd>
        <dt className="text-muted-foreground">Duración de este ciclo</dt><dd>{r.horas ? horasEnPalabras(r.horas) : ""}</dd>
        <dt className="text-muted-foreground">Marcada por</dt><dd>{r.origen === "plataforma" ? "la plataforma" : "el administrador de la empresa"}</dd>
        <dt className="text-muted-foreground">Ciclo</dt><dd>{r.ciclo}</dd>
      </dl>
      <div>
        <h3 className="mb-1 text-[14px] font-semibold">{vencida ? "Venció" : "Vence"} en la hora de cada sede</h3>
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]" data-testid="vence-por-sede">
          {r.sedes.length === 0 ? <li className="text-muted-foreground">Todavía no hay sedes. La hora principal es la UTC.</li> : null}
          {r.sedes.map((s) => <li key={s.id}><strong>{s.nombre}</strong>: <span data-testid={`vence-sede-${s.zona_horaria}`}>{fechaDeSede(s.vence_local, s.zona_horaria)}</span></li>)}
        </ul>
      </div>
    </section>
  );
}

function Cierres() {
  return (
    <section className="grid gap-4 sm:grid-cols-2" aria-label="Qué se cierra y qué sigue funcionando" data-testid="cierres-gracia">
      <div className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-[15px] font-semibold">Cerrado hasta confirmar el acta</h2>
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[14px]">{BLOQUEADO_CON_GRACIA_VENCIDA.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <div className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-[15px] font-semibold">Sigue funcionando</h2>
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[14px]">{SIGUE_FUNCIONANDO.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
    </section>
  );
}

function MarcarInstalacion({ r, puede, alCambiar }: { r: ResumenGracia; puede: boolean; alCambiar: (r: ResumenGracia) => void }) {
  const { cliente } = useSesionLista();
  const [modalidad, setModalidad] = useState(r.modalidades[0]?.id ?? "");
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const elegida = r.modalidades.find((m) => m.id === modalidad);
  const problema = problemaDeNota(nota);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!puede || !puedeMarcar(r, modalidad, nota)) return;
    setGuardando(true); setError("");
    try { alCambiar(await graciaApi.marcarInstalado(cliente, modalidad, nota)); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
    finally { setGuardando(false); }
  }
  return (
    <form className="flex flex-col gap-3 rounded-lg border p-4" onSubmit={(e) => void enviar(e)} aria-labelledby="t-marcar" data-testid="marcar-instalacion">
      <h2 id="t-marcar" className="text-[16px] font-semibold">Marcar la instalación como hecha</h2>
      <p className="max-w-[75ch] text-[14px] text-muted-foreground">
        Al marcarla empieza el periodo de gracia de tu modalidad. Solo se puede marcar una vez: si hace falta más tiempo, lo concede la plataforma con un motivo.
      </p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="flex flex-col gap-1.5 sm:max-w-[360px]">
        <Label htmlFor="gracia-modalidad-sel">Modalidad de instalación</Label>
        <NativeSelect id="gracia-modalidad-sel" value={modalidad} onChange={(e) => setModalidad(e.target.value)} className={TACTIL} data-testid="gracia-modalidad-sel">
          {r.modalidades.map((m) => <NativeSelectOption key={m.id} value={m.id}>{m.nombre}</NativeSelectOption>)}
        </NativeSelect>
        {elegida ? <span className="text-[13px] text-muted-foreground" data-testid="gracia-horas-modalidad">Duración: {horasEnPalabras(elegida.horas)}.</span> : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="gracia-nota">Nota (opcional)</Label>
        <Textarea id="gracia-nota" rows={2} maxLength={NOTA_MAX} value={nota} onChange={(e) => setNota(e.target.value)} aria-invalid={problema ? true : undefined} data-testid="gracia-nota" />
        {problema ? <span className="text-[13px] text-destructive">{problema}</span> : null}
      </div>
      <div>
        <Button type="submit" className={TACTIL} disabled={!puede || guardando || !puedeMarcar(r, modalidad, nota)} data-testid="marcar-instalada">Marcar instalada</Button>
      </div>
    </form>
  );
}

function Acta({ r, puede, alCambiar }: { r: ResumenGracia; puede: boolean; alCambiar: (r: ResumenGracia) => void }) {
  const { cliente } = useSesionLista();
  const [leida, setLeida] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  if (!r.acta) return null;
  const acta = r.acta;
  const aceptada = r.estado === "aceptada" && r.aceptacion;
  async function confirmar() {
    setGuardando(true); setError("");
    try { alCambiar(await graciaApi.confirmarActa(cliente, acta.version)); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
    finally { setGuardando(false); }
  }
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4" aria-labelledby="t-acta" data-testid="acta-gracia">
      <h2 id="t-acta" className="text-[16px] font-semibold">{acta.titulo}</h2>
      {aceptada && r.aceptacion ? (
        <Alerta tipo="ok">
          <span data-testid="acta-aceptada">
            Acta aceptada el {cuandoEn(r.aceptacion.aceptada_en, r.zona_principal)} sobre la versión {r.aceptacion.version}
            {r.aceptacion.estado_previo === "vencida" ? ", con la gracia ya vencida" : ", con la gracia todavía en curso"}. Huella del texto: <code className="text-[12px]">{r.aceptacion.huella.slice(0, 16)}</code>.
          </span>
        </Alerta>
      ) : null}
      {aceptada && r.aceptacion ? (
        <p className="text-[14px] text-muted-foreground" data-testid="acta-resumen">
          Lo que había al aceptar: {r.aceptacion.resumen.sedes} {r.aceptacion.resumen.sedes === 1 ? "sede" : "sedes"}, {r.aceptacion.resumen.personas_activas} personas activas, {r.aceptacion.resumen.dispositivos} dispositivos
          y {r.aceptacion.resumen.placas} placas, con {r.aceptacion.resumen.modulos.length} módulos activos.
        </p>
      ) : null}
      <div tabIndex={0} role="region" aria-label="Texto del acta" className="max-h-72 overflow-auto whitespace-pre-line rounded-md border bg-muted/30 p-3 text-[14px]" data-testid="acta-texto">{acta.texto}</div>
      <p className="text-[12px] text-muted-foreground">Versión {acta.version}. Huella SHA-256: <code>{acta.huella.slice(0, 16)}</code>. Es un borrador que revisará un abogado.</p>
      {!aceptada ? (
        <>
          {error ? <Alerta tipo="error">{error}</Alerta> : null}
          <div className="flex items-start gap-3">
            <Checkbox id="acta-leida" className="mt-0.5 size-5" checked={leida} onCheckedChange={(v) => setLeida(v === true)} disabled={!puede} data-testid="acta-leida" />
            <Label htmlFor="acta-leida" className="max-w-[70ch] text-[14px] font-normal">He leído el acta y confirmo, como administrador de la empresa, que la instalación se ha hecho y que acepto este texto.</Label>
          </div>
          <div>
            <Button className={TACTIL} disabled={!puede || !leida || guardando} onClick={() => void confirmar()} data-testid="confirmar-acta">Confirmar el acta de aceptación</Button>
          </div>
        </>
      ) : null}
    </section>
  );
}

function Avisos({ r, recargar }: { r: ResumenGracia; recargar: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [error, setError] = useState("");
  if (r.avisos.length === 0) return null;
  async function leer(id: string) {
    setError("");
    try { await graciaApi.leerAviso(cliente, id); await recargar(); }
    catch (x) { const err = aErrorApi(x); setError(mensajeGracia(err.codigo, err.detalle, err.message)); }
  }
  return (
    <section className="flex flex-col gap-2 rounded-lg border p-4" aria-labelledby="t-avisos" data-testid="avisos-gracia">
      <h2 id="t-avisos" className="text-[16px] font-semibold">Avisos</h2>
      <p className="text-[13px] text-muted-foreground">El servidor avisa a 24 horas, a 6 horas y a 1 hora del vencimiento, y al vencer. Cuando haya servidor de correo, los mismos avisos llegarán también por correo.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {r.avisos.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-2 text-[14px]" data-testid={`aviso-${a.umbral}`} data-leido={a.leido_en ? "1" : "0"}>
            <Badge variant={a.leido_en ? "outline" : a.umbral === "24h" ? "secondary" : "destructive"}>{ROTULO_UMBRAL[a.umbral]}</Badge>
            <span>{a.mensaje}</span>
            <span className="text-muted-foreground">{cuandoEn(a.creado_en, r.zona_principal)}</span>
            {a.leido_en ? null : <Button variant="outline" size="sm" className="ml-auto min-h-9" onClick={() => void leer(a.id)}>Marcar como leído</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Historial({ r }: { r: ResumenGracia }) {
  if (r.eventos.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 rounded-lg border p-4" aria-labelledby="t-historial" data-testid="historial-gracia">
      <h2 id="t-historial" className="text-[16px] font-semibold">Historial</h2>
      <p className="text-[13px] text-muted-foreground">Lo que ha pasado con el periodo de gracia. Este registro no se puede modificar y también consta en la auditoría de tu empresa.</p>
      <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
        {r.eventos.map((e, i) => (
          <li key={`${e.tipo}-${e.ocurrido_en}-${i}`}>
            <strong>{ROTULO_EVENTO[e.tipo]}</strong> <span className="text-muted-foreground">{cuandoEn(e.ocurrido_en, r.zona_principal)}, {ROTULO_ORIGEN[e.origen]}{e.motivo ? `. Motivo: ${e.motivo}` : ""}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
