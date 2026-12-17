"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import type { ReglasLaborales } from "@/planificacion/tipos";

interface AjusteHoras { avisar_publicacion: boolean }

const aHoras = (min: number | null) => (min === null ? "" : String(Math.round((min / 60) * 100) / 100));
const aMin = (h: string): number | null => (h.trim() === "" ? null : Math.round(Number(h.replace(",", ".")) * 60));

/**
 * Reglas de descanso y de jornada que avisan en la rejilla al poner un turno (descanso mínimo, máximo diario y semanal,
 * descanso semanal y nocturnidad). Parten del Estatuto de los Trabajadores; el convenio de la empresa puede ser más estricto
 * o más laxo, y por eso es configurable. Dejar un campo vacío desactiva esa regla. Los avisos son orientativos.
 */
export default function DialogoReglas({ editable, onCambio, onCerrar }: { editable: boolean; onCambio: () => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [r, setR] = useState<ReglasLaborales | null>(null);
  const [f, setF] = useState({ descanso: "", jornada: "", semana: "", semanal: "", ni: "22:00", nf: "06:00", nmax: "" });
  const [avisar, setAvisar] = useState(true);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const aplicar = useCallback((x: ReglasLaborales) => {
    setR(x);
    setF({ descanso: aHoras(x.descanso_entre_min), jornada: aHoras(x.jornada_max_min), semana: aHoras(x.semana_max_min), semanal: aHoras(x.descanso_semanal_min),
      ni: x.noche_inicio.slice(0, 5), nf: x.noche_fin.slice(0, 5), nmax: aHoras(x.noche_max_min) });
  }, []);

  const cargar = useCallback(async () => {
    try {
      aplicar(await llamar<ReglasLaborales>(cliente, "reglas_laborales"));
      const aj = await leer<AjusteHoras>(cliente.from("ajuste_horas").select("avisar_publicacion"));
      setAvisar(aj[0]?.avisar_publicacion ?? true);
    } catch (x) { setError((x as Error).message); }
  }, [cliente, aplicar]);
  useCargaDiferida(cargar);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true); setError(""); setOk("");
    try {
      aplicar(await llamar<ReglasLaborales>(cliente, "guardar_reglas_laborales", {
        p_descanso_entre: aMin(f.descanso), p_jornada_max: aMin(f.jornada), p_semana_max: aMin(f.semana), p_descanso_semanal: aMin(f.semanal),
        p_noche_inicio: f.ni, p_noche_fin: f.nf, p_noche_max: aMin(f.nmax),
      }));
      setOk("Reglas guardadas. Los avisos de la rejilla usan desde ahora estos valores.");
      await onCambio();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  async function restaurar() {
    setOcupado(true); setError(""); setOk("");
    try {
      aplicar(await llamar<ReglasLaborales>(cliente, "restaurar_reglas_laborales"));
      setOk("Reglas restauradas a los valores del Estatuto.");
      await onCambio();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  async function cambiarAviso(v: boolean) {
    setAvisar(v);
    try { await llamar(cliente, "fijar_aviso_publicacion", { p_activo: v }); } catch (x) { setAvisar(!v); setError((x as Error).message); }
  }

  const campo = (id: string, etiqueta: string, clave: "descanso" | "jornada" | "semana" | "semanal" | "nmax", ayuda: string) => (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} inputMode="decimal" disabled={!editable} value={f[clave]} placeholder="Sin límite" onChange={(e) => setF({ ...f, [clave]: e.target.value })} />
      <span className="ayuda">{ayuda}</span>
    </div>
  );

  return (
    <Dialogo titulo="Reglas de descanso y de jornada" onCerrar={onCerrar} ancho>
      <p className="suave">Avisan en la rejilla al poner un turno. Parten del Estatuto de los Trabajadores y los puedes ajustar al convenio de tu empresa. Son orientativos y no certifican el cumplimiento legal.</p>
      {r ? (
        <form className="pila" onSubmit={guardar}>
          <div className="cuadricula-2">
            {campo("r-descanso", "Descanso mínimo entre jornadas (horas)", "descanso", "Estatuto: 12 horas.")}
            {campo("r-jornada", "Jornada máxima diaria (horas)", "jornada", "Estatuto: 9 horas de trabajo efectivo.")}
            {campo("r-semana", "Máximo semanal (horas)", "semana", "Estatuto: 40 horas de media; aquí se avisa por semana natural.")}
            {campo("r-semanal", "Descanso semanal continuado (horas)", "semanal", "Estatuto: 36 horas seguidas por semana.")}
          </div>
          <fieldset className="pila">
            <legend>Trabajo nocturno</legend>
            <div className="cuadricula-2">
              <div className="campo"><label htmlFor="r-ni">La noche empieza</label><input id="r-ni" type="time" disabled={!editable} value={f.ni} onChange={(e) => setF({ ...f, ni: e.target.value })} /></div>
              <div className="campo"><label htmlFor="r-nf">La noche termina</label><input id="r-nf" type="time" disabled={!editable} value={f.nf} onChange={(e) => setF({ ...f, nf: e.target.value })} /></div>
            </div>
            {campo("r-nmax", "Máximo de trabajo nocturno por día (horas)", "nmax", "Estatuto: 8 horas para quien trabaja de noche habitualmente.")}
          </fieldset>
          <label className="fila" style={{ gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={avisar} disabled={!editable} onChange={(e) => void cambiarAviso(e.target.checked)} />
            Avisar a cada persona cuando se publique su horario (a la cola de avisos; no se envía ningún correo desde aquí)
          </label>
          {!editable ? <Aviso tipo="info">Solo el administrador de la empresa, con su segundo factor activo, cambia estas reglas.</Aviso> : null}
          {error ? <Aviso tipo="error">{error}</Aviso> : null}
          {ok ? <Aviso tipo="ok" rol="status">{ok}</Aviso> : null}
          <div className="modal-pie">
            {editable && r.personalizadas ? <button type="button" className="btn" disabled={ocupado} onClick={() => void restaurar()}>Restaurar valores del Estatuto</button> : null}
            <div className="espacio" />
            <button type="button" className="btn" onClick={onCerrar}>Cerrar</button>
            {editable ? <button type="submit" className="btn btn-primario" disabled={ocupado}>Guardar reglas</button> : null}
          </div>
        </form>
      ) : error ? <Aviso tipo="error">{error}</Aviso> : <p role="status" className="suave">Cargando…</p>}
    </Dialogo>
  );
}
