"use client";

// Ajustes de horas por cliente: moneda, umbral de desviación, base de las horas, quién ve el dinero y coste por hora de cada persona. El
// coste por hora es un dato de nómina: solo lo ve y edita el administrador y los roles que él mismo defina; el operario, nunca.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { horas } from "@/horas/api";
import { dinero } from "@/horas/calculo";
import type { AjusteHoras, BaseHoras, CosteHora, RolConImportes } from "@/horas/tipos";
import { hoy, MarcoHoras, usePermisosHoras } from "./comun";

const ROLES: { id: RolConImportes; texto: string }[] = [{ id: "admin_tenant", texto: "Administrador" }, { id: "supervisor", texto: "Supervisor (solo de sus sedes)" }, { id: "dispatcher", texto: "Dispatcher" }];
const BASES: Record<BaseHoras, string> = {
  fichajes: "Solo los fichajes reales", turnos: "Solo los turnos terminados (si no ficháis)", fichajes_o_turnos: "Fichajes y, donde no haya, el turno terminado",
};

export default function PaginaAjustes() {
  const { cliente } = useSesionLista();
  const { trabajadores, sedes } = useDatosConsola();
  const { permisos } = usePermisosHoras();
  const [aj, setAj] = useState<AjusteHoras | null>(null);
  const [costes, setCostes] = useState<CosteHora[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [poniendo, setPoniendo] = useState<{ worker: string; nombre: string } | null>(null);

  const cargar = useCallback(async () => {
    try { const [a, c] = await Promise.all([horas.ajuste(cliente), horas.costes(cliente).catch(() => [])]); setAj(a); setCostes(c); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const vigente = useMemo(() => {
    const m = new Map<string, CosteHora>();
    const dia = hoy();
    for (const c of [...costes].sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde) || a.creado_en.localeCompare(b.creado_en))) if (c.vigente_desde <= dia) m.set(c.worker_ref, c);
    return m;
  }, [costes]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!aj) return;
    try { setAj(await horas.guardarAjuste(cliente, aj)); setOk("Ajustes guardados."); setError(""); } catch (x) { setError((x as Error).message); setOk(""); }
  }
  function alternar(campo: "roles_ver_margen" | "roles_ver_coste_trabajador", rol: RolConImportes) {
    if (!aj || rol === "admin_tenant") return;
    const actual = aj[campo];
    const nuevo = actual.includes(rol) ? actual.filter((r) => r !== rol) : [...actual, rol];
    const resto = campo === "roles_ver_margen" ? { roles_ver_coste_trabajador: aj.roles_ver_coste_trabajador.filter((r) => nuevo.includes(r)) } : {};
    setAj({ ...aj, [campo]: nuevo, ...resto });
  }

  return (
    <MarcoHoras activa="/consola/rentabilidad/ajustes" titulo="Ajustes y costes" testid="pagina-ajustes">
      {ok ? <Aviso tipo="ok">{ok}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aj ? (
        <form className="tarjeta pila" onSubmit={guardar} data-testid="form-ajustes">
          <h2 style={{ margin: 0 }}>Cómo se calcula</h2>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="a-moneda">Moneda de los importes</label><input id="a-moneda" maxLength={3} pattern="[A-Za-z]{3}" value={aj.moneda} disabled={!permisos.ajustes} onChange={(e) => setAj({ ...aj, moneda: e.target.value.toUpperCase() })} /><span className="ayuda">Código de tres letras, por ejemplo EUR, USD o COP. Cada empresa usa una.</span></div>
            <div className="campo"><label htmlFor="a-umbral">Umbral de desviación (%)</label><input id="a-umbral" type="number" min={0} max={100} step="0.5" value={aj.umbral_desviacion_pct} disabled={!permisos.ajustes} onChange={(e) => setAj({ ...aj, umbral_desviacion_pct: Number(e.target.value) })} /><span className="ayuda">Se avisa cuando las horas trabajadas se alejan de las contratadas más que esto. Cada servicio puede tener el suyo.</span></div>
          </div>
          <div className="campo"><label htmlFor="a-base">Qué horas cuentan como trabajadas</label><select id="a-base" value={aj.base_horas} disabled={!permisos.ajustes} onChange={(e) => setAj({ ...aj, base_horas: e.target.value as BaseHoras })}>{(Object.keys(BASES) as BaseHoras[]).map((b) => <option key={b} value={b}>{BASES[b]}</option>)}</select></div>
          <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="etiqueta">Quién ve ingresos, costes y márgenes</legend>
            <span className="ayuda">El administrador (con segundo factor) siempre. El operario nunca. Los demás, solo si lo marcas aquí.</span>
            {ROLES.map((r) => <label key={r.id} className="fila"><input type="checkbox" checked={aj.roles_ver_margen.includes(r.id)} disabled={!permisos.ajustes || r.id === "admin_tenant"} onChange={() => alternar("roles_ver_margen", r.id)} /> {r.texto}</label>)}
          </fieldset>
          <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="etiqueta">Quién ve el coste por hora de cada persona y el detalle por trabajador</legend>
            <span className="ayuda">Es un dato de nómina. Quien lo vea debe ver también los márgenes.</span>
            {ROLES.map((r) => <label key={r.id} className="fila"><input type="checkbox" checked={aj.roles_ver_coste_trabajador.includes(r.id)} disabled={!permisos.ajustes || r.id === "admin_tenant" || !aj.roles_ver_margen.includes(r.id)} onChange={() => alternar("roles_ver_coste_trabajador", r.id)} /> {r.texto}</label>)}
          </fieldset>
          {permisos.ajustes ? <div><button className="btn btn-primario">Guardar ajustes</button></div> : <p className="ayuda">Solo el administrador con segundo factor cambia estos ajustes.</p>}
        </form>
      ) : null}

      {permisos.coste_trabajador ? (
        <section className="tarjeta pila-s" data-testid="costes-persona">
          <h2 style={{ margin: 0 }}>Coste por hora de cada persona</h2>
          <p className="suave">Lo que cuesta una hora de cada persona a la empresa (salario, seguridad social y lo que quieras incluir). Un cambio nuevo vale desde su fecha y no borra el anterior.</p>
          <div style={{ overflowX: "auto" }}>
            <table className="tabla"><thead><tr><th>Persona</th><th>Sede</th><th>Coste por hora</th><th>Desde</th><th /></tr></thead>
              <tbody>{trabajadores.map((t) => {
                const c = vigente.get(t.worker_ref);
                const nombre = t.nombre ?? `Ficha ${t.worker_ref.slice(0, 6)}`;
                return (
                  <tr key={t.id}><td>{nombre}</td><td>{sedes.find((s) => s.id === t.sede_id)?.nombre ?? "—"}</td>
                    <td>{c ? dinero(c.coste_hora, aj?.moneda ?? "EUR") : <span className="insignia aviso">Sin coste</span>}</td><td>{c?.vigente_desde ?? "—"}</td>
                    <td><button className="btn btn-s" onClick={() => setPoniendo({ worker: t.worker_ref, nombre })}>{c ? "Cambiar" : "Fijar"}</button></td></tr>);
              })}</tbody></table>
          </div>
        </section>
      ) : <Aviso tipo="info">El coste por hora de las personas solo lo ve y edita el administrador y los roles a los que él dé permiso.</Aviso>}
      {poniendo ? <FormCoste p={poniendo} moneda={aj?.moneda ?? "EUR"} historial={costes.filter((c) => c.worker_ref === poniendo.worker)} onCerrar={() => setPoniendo(null)} onHecho={async () => { setPoniendo(null); setOk("Coste guardado."); await cargar(); }} /> : null}
    </MarcoHoras>
  );
}

function FormCoste({ p, moneda, historial, onCerrar, onHecho }: { p: { worker: string; nombre: string }; moneda: string; historial: CosteHora[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [f, setF] = useState({ coste: "", desde: hoy().slice(0, 8) + "01", motivo: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try { await horas.guardarCoste(cliente, { worker: p.worker, coste: Number(f.coste), desde: f.desde, motivo: f.motivo }); await onHecho(); } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={`Coste por hora de ${p.nombre}`} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="cs-coste">Coste por hora ({moneda})</label><input id="cs-coste" type="number" min={0} step="0.01" required value={f.coste} onChange={(e) => setF({ ...f, coste: e.target.value })} /></div>
          <div className="campo"><label htmlFor="cs-desde">Vale desde</label><input id="cs-desde" type="date" required value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="cs-motivo">Motivo (opcional)</label><input id="cs-motivo" maxLength={200} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></div>
        {historial.length > 0 ? <div><div className="ayuda">Historial</div><ul className="suave" style={{ margin: 0, paddingLeft: 18 }}>{historial.map((c) => <li key={c.id}>{c.vigente_desde}: {dinero(c.coste_hora, moneda)}{c.motivo ? ` (${c.motivo})` : ""}</li>)}</ul></div> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario">Guardar coste</button></div>
      </form>
    </Dialogo>
  );
}
