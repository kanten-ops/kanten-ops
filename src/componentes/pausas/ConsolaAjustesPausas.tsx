"use client";

// Ajustes de pausas como datos versionados en tres niveles: plataforma (solo se muestra), empresa y centro. Cada valor enseña de
// qué nivel viene; «Heredar» quita el valor propio del nivel que se edita. Publicar crea una versión nueva, nunca cambia una anterior.
import { useCallback, useMemo, useState } from "react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/shadcn/table";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaHora } from "@/activos/formato";
import { configPausas, publicarConfigPausas, versionesConfigPausas } from "@/pausas/api";
import { ROTULO_MOTIVO } from "@/pausas/textos";
import { MOTIVOS, type CambiosPausas, type ConfigEfectiva, type ConfigVersionFila, type MotivoPausa, type Origen, type ReglaMotivo, type ValoresPausas } from "@/pausas/tipos";
import { MarcoPausas, usePermisosPausas } from "./comun";

const ORIGEN: Record<Origen, string> = { plataforma: "Estándar de la plataforma", tenant: "Empresa", sede: "Centro" };
type Clave = Exclude<keyof ValoresPausas, "motivos" | "avisos_convenio" | "convenio_nota">;
const CAMPOS: { k: Clave; t: string; tipo: "num" | "bool" | "texto"; ayuda?: string }[] = [
  { k: "max_pausas_jornada", t: "Pausas máximas por jornada", tipo: "num" },
  { k: "motivo_obligatorio", t: "Motivo obligatorio", tipo: "bool" },
  { k: "descanso_minimo_min", t: "Descanso mínimo por jornada (min)", tipo: "num" },
  { k: "descanso_desde_jornada_h", t: "El descanso se exige desde (h de jornada)", tipo: "num" },
  { k: "tolerancia_entrada_min", t: "Tolerancia de entrada (min)", tipo: "num" },
  { k: "tolerancia_salida_min", t: "Tolerancia de salida (min)", tipo: "num" },
  { k: "aviso_trabajador", t: "Avisar primero a la persona", tipo: "bool" },
  { k: "escalado_responsable_min", t: "Avisar al responsable si sigue abierta tras (min)", tipo: "num" },
  { k: "destinatarios_responsable", t: "Correos del responsable (separados por comas)", tipo: "texto", ayuda: "El correo solo se encola; el envío real no está activo." },
];

export default function ConsolaAjustesPausas() {
  const { cliente } = useSesionLista();
  const p = usePermisosPausas();
  const [sede, setSede] = useState("");
  const [cfg, setCfg] = useState<ConfigEfectiva | null>(null);
  const [vers, setVers] = useState<ConfigVersionFila[]>([]);
  const [cambios, setCambios] = useState<CambiosPausas>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [c, v] = await Promise.all([configPausas(cliente, sede || null), versionesConfigPausas(cliente)]);
      setCfg(c); setVers(v); setCambios({}); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, sede]);
  useCargaDiferida(cargar);

  const nivel: Origen = sede ? "sede" : "tenant";
  const editable = p.puedeGestionar;
  const hay = Object.keys(cambios).length > 0;
  const valorDe = <K extends Clave>(k: K): ValoresPausas[K] | undefined => {
    const c = cambios[k];
    return (c !== undefined && c !== null ? c : cfg?.valores[k]) as ValoresPausas[K] | undefined;
  };
  const poner = (k: Clave, v: unknown) => setCambios((c) => ({ ...c, [k]: v }) as CambiosPausas);
  const heredar = (k: Clave) => setCambios((c) => ({ ...c, [k]: null }) as CambiosPausas);
  const ponerMotivo = (m: MotivoPausa, campo: keyof ReglaMotivo, v: boolean | number) =>
    setCambios((c) => ({ ...c, motivos: { ...(c.motivos ?? {}), [m]: { ...((c.motivos?.[m] as Partial<ReglaMotivo> | null | undefined) ?? {}), [campo]: v } } }));

  async function publicar() {
    setGuardando(true); setError(null); setOk(null);
    try {
      const r = await publicarConfigPausas(cliente, cambios, sede || null);
      setOk(`Versión ${r.version} publicada para ${ORIGEN[nivel].toLowerCase()}. Rige desde ahora.`);
      await cargar();
    } catch (e) { setError((e as Error).message); } finally { setGuardando(false); }
  }

  const regla = (m: MotivoPausa): ReglaMotivo | undefined => {
    const base = cfg?.valores.motivos[m];
    const c = cambios.motivos?.[m];
    return base && c ? { ...base, ...c } : base;
  };
  const versionesNivel = useMemo(() => vers.filter((v) => (sede ? v.sede_id === sede : true)), [vers, sede]);
  const origenDe = (k: string): Origen => cfg?.origen[k] ?? "plataforma";

  return (
    <MarcoPausas activa="/consola/pausas/ajustes" titulo="Ajustes de pausas" testid="consola-ajustes-pausas">
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {ok ? <Alerta tipo="ok">{ok}</Alerta> : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="aj-s">Nivel que editas</Label>
        <NativeSelect id="aj-s" value={sede} onChange={(e) => setSede(e.target.value)} data-testid="nivel-ajustes" className="max-w-sm"><NativeSelectOption value="">Empresa (todas las sedes)</NativeSelectOption>{p.sedes.map((s) => <NativeSelectOption key={s.id} value={s.id}>Centro: {s.nombre}</NativeSelectOption>)}</NativeSelect>
      </div>
      {!editable ? <Alerta tipo="info">Puedes ver los ajustes. Solo un administrador o un supervisor los cambia.</Alerta> : null}
      {cfg === null ? <p role="status" className="text-muted-foreground">Cargando…</p> : (
        <>
          <h2 className="text-[17px] font-bold">Pausas permitidas</h2>
          <div className="overflow-hidden rounded-xl border bg-card" data-testid="tabla-motivos">
            <Table aria-label="Pausas permitidas por motivo">
              <TableHeader><TableRow className="bg-muted/50"><TableHead>Motivo</TableHead><TableHead>Permitida</TableHead><TableHead>Máximo (min)</TableHead><TableHead>Pagada</TableHead><TableHead>Cuenta como descanso</TableHead></TableRow></TableHeader>
              <TableBody>
                {MOTIVOS.map((m) => { const r = regla(m); if (!r) return null; return (
                  <TableRow key={m} data-testid={`motivo-fila-${m}`}>
                    <TableCell>{ROTULO_MOTIVO[m]} <Badge variant="outline" className="ml-1">{ORIGEN[origenDe(`motivos.${m}`)]}</Badge></TableCell>
                    <TableCell><Checkbox aria-label={`${ROTULO_MOTIVO[m]} permitida`} checked={r.permitida} disabled={!editable} onCheckedChange={(v) => ponerMotivo(m, "permitida", v === true)} /></TableCell>
                    <TableCell><Input type="number" min={1} max={600} aria-label={`${ROTULO_MOTIVO[m]} máximo`} value={r.max_min} disabled={!editable} onChange={(e) => ponerMotivo(m, "max_min", Number(e.target.value))} className="min-h-0 w-24" /></TableCell>
                    <TableCell><Checkbox aria-label={`${ROTULO_MOTIVO[m]} pagada`} checked={r.pagada} disabled={!editable} onCheckedChange={(v) => ponerMotivo(m, "pagada", v === true)} /></TableCell>
                    <TableCell><Checkbox aria-label={`${ROTULO_MOTIVO[m]} cuenta como descanso`} checked={r.cuenta_descanso} disabled={!editable} onCheckedChange={(v) => ponerMotivo(m, "cuenta_descanso", v === true)} /></TableCell>
                  </TableRow>); })}
              </TableBody>
            </Table>
          </div>
          <h2 className="text-[17px] font-bold">Reglas de la jornada y avisos</h2>
          <div className="flex max-w-xl flex-col gap-4">
            {CAMPOS.map((c) => {
              const v = valorDe(c.k);
              const propio = origenDe(c.k) === nivel;
              return (
                <div key={c.k} className="flex flex-col gap-1.5" data-testid={`campo-${c.k}`}>
                  <Label htmlFor={`aj-${c.k}`}>{c.t} <Badge variant="outline" className="ml-1">{cambios[c.k] !== undefined ? (cambios[c.k] === null ? "Hereda" : "Cambio sin publicar") : ORIGEN[origenDe(c.k)]}</Badge></Label>
                  <div className="flex items-center gap-2">
                    {c.tipo === "bool" ? <Checkbox id={`aj-${c.k}`} className="size-6" checked={Boolean(v)} disabled={!editable} onCheckedChange={(x) => poner(c.k, x === true)} />
                      : <Input id={`aj-${c.k}`} type={c.tipo === "num" ? "number" : "text"} value={(v as number | string | undefined) ?? ""} disabled={!editable} onChange={(e) => poner(c.k, c.tipo === "num" ? Number(e.target.value) : e.target.value)} className="min-h-0" />}
                    {editable && (propio || cambios[c.k] !== undefined) ? <Button variant="outline" size="sm" onClick={() => heredar(c.k)}>Heredar</Button> : null}
                  </div>
                  {c.ayuda ? <small className="text-muted-foreground">{c.ayuda}</small> : null}
                </div>);
            })}
          </div>
          <h2 className="text-[17px] font-bold">Avisos de convenio (orientativos)</h2>
          <Alerta tipo="info">{cfg.valores.convenio_nota || "Los avisos de convenio son orientativos. No certifican el cumplimiento legal."}</Alerta>
          <ul className="m-0 list-disc pl-5 text-sm" data-testid="avisos-convenio-ajustes">
            {cfg.valores.avisos_convenio.map((a) => <li key={a.codigo}><strong>{a.codigo}</strong>: {a.texto} {a.marca ? <Badge variant="outline" title="V leído en la fuente, R fuente secundaria, NV sin verificar">{a.marca}</Badge> : null}</li>)}
          </ul>
          {editable ? <div className="flex gap-2">
            <Button disabled={!hay || guardando} onClick={() => void publicar()} data-testid="publicar-ajustes">Publicar nueva versión</Button>
            <Button variant="outline" size="sm" disabled={!hay} onClick={() => setCambios({})}>Descartar cambios</Button>
          </div> : null}
          <h2 className="text-[17px] font-bold">Versiones</h2>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm" data-testid="versiones-ajustes">
            {versionesNivel.map((v) => <li key={v.id} className="flex flex-wrap gap-x-3 rounded-lg border bg-card px-3 py-2"><span className="text-muted-foreground">{fechaHora(v.valid_from)}</span><span>{ORIGEN[v.nivel]}{v.sede_id ? ` · ${p.sedes.find((s) => s.id === v.sede_id)?.nombre ?? ""}` : ""} · versión {v.version} <code className="text-xs text-muted-foreground">{v.hash.slice(0, 8)}</code></span></li>)}
          </ul>
        </>)}
    </MarcoPausas>
  );
}
