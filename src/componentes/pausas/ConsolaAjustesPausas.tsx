"use client";

// Ajustes de pausas como datos versionados en tres niveles: plataforma (solo se muestra), empresa y centro. Cada valor enseña de
// qué nivel viene; «Heredar» quita el valor propio del nivel que se edita. Publicar crea una versión nueva, nunca cambia una anterior.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { estilos } from "@/componentes/activos/comun";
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
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      <div className={estilos.filtros}>
        <div className="campo"><label htmlFor="aj-s">Nivel que editas</label>
          <select id="aj-s" value={sede} onChange={(e) => setSede(e.target.value)} data-testid="nivel-ajustes"><option value="">Empresa (todas las sedes)</option>{p.sedes.map((s) => <option key={s.id} value={s.id}>Centro: {s.nombre}</option>)}</select></div>
      </div>
      {!editable ? <Aviso tipo="info">Puedes ver los ajustes. Solo un administrador o un supervisor los cambia.</Aviso> : null}
      {cfg === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2 style={{ fontSize: 17 }}>Pausas permitidas</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="tabla" data-testid="tabla-motivos">
              <thead><tr><th>Motivo</th><th>Permitida</th><th>Máximo (min)</th><th>Pagada</th><th>Cuenta como descanso</th></tr></thead>
              <tbody>
                {MOTIVOS.map((m) => { const r = regla(m); if (!r) return null; return (
                  <tr key={m} data-testid={`motivo-fila-${m}`}>
                    <td>{ROTULO_MOTIVO[m]} <span className="insignia neutra">{ORIGEN[origenDe(`motivos.${m}`)]}</span></td>
                    <td><input type="checkbox" aria-label={`${ROTULO_MOTIVO[m]} permitida`} checked={r.permitida} disabled={!editable} onChange={(e) => ponerMotivo(m, "permitida", e.target.checked)} /></td>
                    <td><input type="number" min={1} max={600} aria-label={`${ROTULO_MOTIVO[m]} máximo`} value={r.max_min} disabled={!editable} onChange={(e) => ponerMotivo(m, "max_min", Number(e.target.value))} style={{ width: 90 }} /></td>
                    <td><input type="checkbox" aria-label={`${ROTULO_MOTIVO[m]} pagada`} checked={r.pagada} disabled={!editable} onChange={(e) => ponerMotivo(m, "pagada", e.target.checked)} /></td>
                    <td><input type="checkbox" aria-label={`${ROTULO_MOTIVO[m]} cuenta como descanso`} checked={r.cuenta_descanso} disabled={!editable} onChange={(e) => ponerMotivo(m, "cuenta_descanso", e.target.checked)} /></td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          <h2 style={{ fontSize: 17 }}>Reglas de la jornada y avisos</h2>
          <div className="pila">
            {CAMPOS.map((c) => {
              const v = valorDe(c.k);
              const propio = origenDe(c.k) === nivel;
              return (
                <div key={c.k} className="campo" data-testid={`campo-${c.k}`}>
                  <label htmlFor={`aj-${c.k}`}>{c.t} <span className="insignia neutra">{cambios[c.k] !== undefined ? (cambios[c.k] === null ? "Hereda" : "Cambio sin publicar") : ORIGEN[origenDe(c.k)]}</span></label>
                  <div className="fila" style={{ gap: 8 }}>
                    {c.tipo === "bool" ? <input id={`aj-${c.k}`} type="checkbox" checked={Boolean(v)} disabled={!editable} onChange={(e) => poner(c.k, e.target.checked)} style={{ width: 24, height: 24 }} />
                      : <input id={`aj-${c.k}`} type={c.tipo === "num" ? "number" : "text"} value={(v as number | string | undefined) ?? ""} disabled={!editable} onChange={(e) => poner(c.k, c.tipo === "num" ? Number(e.target.value) : e.target.value)} />}
                    {editable && (propio || cambios[c.k] !== undefined) ? <button className="btn btn-s" onClick={() => heredar(c.k)}>Heredar</button> : null}
                  </div>
                  {c.ayuda ? <small className="suave">{c.ayuda}</small> : null}
                </div>);
            })}
          </div>
          <h2 style={{ fontSize: 17 }}>Avisos de convenio (orientativos)</h2>
          <Aviso tipo="info">{cfg.valores.convenio_nota || "Los avisos de convenio son orientativos. No certifican el cumplimiento legal."}</Aviso>
          <ul style={{ paddingLeft: 18 }} data-testid="avisos-convenio-ajustes">
            {cfg.valores.avisos_convenio.map((a) => <li key={a.codigo}><strong>{a.codigo}</strong>: {a.texto} {a.marca ? <span className="insignia neutra" title="V leído en la fuente, R fuente secundaria, NV sin verificar">{a.marca}</span> : null}</li>)}
          </ul>
          {editable ? <div className="fila" style={{ gap: 8 }}>
            <button className="btn btn-primario" disabled={!hay || guardando} onClick={() => void publicar()} data-testid="publicar-ajustes">Publicar nueva versión</button>
            <button className="btn btn-s" disabled={!hay} onClick={() => setCambios({})}>Descartar cambios</button>
          </div> : null}
          <h2 style={{ fontSize: 17 }}>Versiones</h2>
          <ul className={estilos.hist} data-testid="versiones-ajustes">
            {versionesNivel.map((v) => <li key={v.id}><span>{fechaHora(v.valid_from)}</span><span>{ORIGEN[v.nivel]}{v.sede_id ? ` · ${p.sedes.find((s) => s.id === v.sede_id)?.nombre ?? ""}` : ""} · versión {v.version} <span className={estilos.hash}>{v.hash.slice(0, 8)}</span></span></li>)}
          </ul>
        </>)}
    </MarcoPausas>
  );
}
