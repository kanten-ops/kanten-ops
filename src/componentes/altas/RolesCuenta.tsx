"use client";

// Roles de la cuenta de una persona: el que usa ahora y los que puede asumir. El administrador da o
// quita roles adicionales (api.dar_rol_a_trabajador / quitar_rol_a_trabajador); la persona elige con
// cuál entra desde el selector de rol de su cuenta. Un supervisor que también ficha, o un
// administrador que además es operario, tiene una sola cuenta con varios roles.
import { useCallback, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import type { Trabajador } from "@/lib/tipos";

const ROLES = [
  { id: "operario", texto: "Operario", ayuda: "Ficha y ve su planificación en la app." },
  { id: "supervisor", texto: "Supervisor", ayuda: "Gestiona las sedes que se le asignen." },
  { id: "dispatcher", texto: "Dispatcher", ayuda: "Planifica; no ve nombres." },
  { id: "admin_tenant", texto: "Administrador", ayuda: "Gestiona toda la empresa (necesita segundo factor)." },
] as const;
const TEXTO_ROL: Record<string, string> = Object.fromEntries(ROLES.map((r) => [r.id, r.texto]));

interface Estado { con_cuenta: boolean; activo: string | null; posibles: { rol: string; sedes: string[] }[] }

export default function RolesCuenta({ persona, onCerrar }: { persona: Trabajador; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [rol, setRol] = useState<string>("supervisor");
  const [sedesElegidas, setSedesElegidas] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try { setEstado(await llamar<Estado>(cliente, "roles_trabajador", { p_trabajador: persona.id })); setError(""); } catch (e) { setError((e as Error).message); }
  }, [cliente, persona.id]);
  useCargaDiferida(cargar);

  const nombreSede = (id: string) => sedes.find((s) => s.id === id)?.nombre ?? "—";
  const yaTiene = new Set([...(estado?.posibles.map((p) => p.rol) ?? []), estado?.activo ?? ""]);
  const disponibles = ROLES.filter((r) => !yaTiene.has(r.id));
  const usaSedes = rol === "supervisor" || rol === "operario";

  async function dar() {
    setOcupado(true); setError(""); setAviso("");
    try {
      await llamar(cliente, "dar_rol_a_trabajador", { p_trabajador: persona.id, p_rol: rol, p_sedes: usaSedes ? sedesElegidas : [] });
      setAviso(`Ahora puede entrar como ${TEXTO_ROL[rol]?.toLowerCase()}.`);
      setSedesElegidas([]);
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  async function quitar(r: string) {
    setOcupado(true); setError(""); setAviso("");
    try {
      await llamar(cliente, "quitar_rol_a_trabajador", { p_trabajador: persona.id, p_rol: r });
      setAviso(`Se quitó el rol de ${TEXTO_ROL[r]?.toLowerCase()}.`);
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  return (
    <Dialogo titulo={`Roles de ${persona.nombre ?? "la cuenta"}`} onCerrar={onCerrar}>
      <div className="pila" data-testid="roles-cuenta">
        {estado === null ? <p role="status" className="suave">Cargando…</p> : !estado.con_cuenta ? (
          <Aviso tipo="info">Esta persona todavía no tiene cuenta de acceso. Genera su invitación en «Altas» y, cuando la use, podrás darle más roles.</Aviso>
        ) : (
          <>
            <p className="suave">Una sola cuenta puede tener varios roles. La persona elige con cuál entra desde su cuenta, y siempre se registra con cuál actuó.</p>
            <ul className="lista-limpia" style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
              <li className="fila"><strong>{TEXTO_ROL[estado.activo ?? ""] ?? estado.activo}</strong><span className="insignia">Rol activo</span></li>
              {estado.posibles.filter((p) => p.rol !== estado.activo).map((p) => (
                <li key={p.rol} className="fila-envuelta" data-testid="rol-adicional">
                  <strong>{TEXTO_ROL[p.rol] ?? p.rol}</strong>
                  {p.sedes.length > 0 ? <span className="suave pequeno">{p.sedes.map(nombreSede).join(", ")}</span> : null}
                  <div className="espacio" />
                  <button className="btn btn-s" disabled={ocupado} onClick={() => void quitar(p.rol)} aria-label={`Quitar el rol de ${TEXTO_ROL[p.rol] ?? p.rol}`}>Quitar</button>
                </li>
              ))}
            </ul>
            {disponibles.length > 0 ? (
              <fieldset className="pila" style={{ border: "1.5px solid var(--linea)", borderRadius: "var(--radio)", padding: 12 }}>
                <legend>Dar otro rol</legend>
                <div className="campo">
                  <label htmlFor="rc-rol">Rol</label>
                  <select id="rc-rol" value={disponibles.some((d) => d.id === rol) ? rol : disponibles[0]!.id} onChange={(e) => setRol(e.target.value)}>
                    {disponibles.map((d) => <option key={d.id} value={d.id}>{d.texto}</option>)}
                  </select>
                  <span className="ayuda">{ROLES.find((d) => d.id === rol)?.ayuda}</span>
                </div>
                {usaSedes ? (
                  <div className="campo">
                    <span id="rc-sedes">Sedes que gestiona</span>
                    <div role="group" aria-labelledby="rc-sedes" className="pila-s">
                      {sedes.map((s) => (
                        <label key={s.id} className="fila"><input type="checkbox" checked={sedesElegidas.includes(s.id)} onChange={(e) => setSedesElegidas((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))} /> {s.nombre}</label>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div><button className="btn btn-primario" data-testid="dar-rol" disabled={ocupado} onClick={() => void dar()}>Dar rol</button></div>
              </fieldset>
            ) : <p className="suave">Ya tiene todos los roles posibles.</p>}
          </>
        )}
        {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn btn-primario" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </Dialogo>
  );
}
