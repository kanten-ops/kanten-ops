"use client";

// Ajustes de la empresa para almacén y visitas: marca del informe (nombre, color, teléfono, web y logotipo), firmas
// y fotos obligatorias, si se guarda la posición y si la llegada exige la llave del teléfono. Solo el administrador
// con segundo factor; el resto lo ve sin poder cambiarlo.
import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { ArchivoImg, estilos } from "@/componentes/activos/comun";
import { useAlmacen } from "@/componentes/activos/useAlmacen";
import { leer } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { comprimirFoto } from "@/activos/imagen";
import { AJUSTE_POR_DEFECTO, type AjusteEmpresa } from "@/activos/tipos";

export default function AjustesVisitas({ puedeEditar }: { puedeEditar: boolean }) {
  const { cliente } = useSesionLista();
  const almacen = useAlmacen();
  const [a, setA] = useState<AjusteEmpresa>(AJUSTE_POR_DEFECTO);
  const [logo, setLogo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [cargado, setCargado] = useState(false);
  // Hasta que no llegan los ajustes guardados el formulario no se puede editar: lo escrito antes se perdería al llegar.
  const editable = puedeEditar && cargado;

  const cargar = useCallback(async () => {
    try { const f = await leer<AjusteEmpresa>(cliente.from("act_ajuste").select("*")); if (f[0]) setA(f[0]); } catch (e) { setError((e as Error).message); } finally { setCargado(true); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true); setError(null); setAviso(null);
    try {
      await almacen.llamar("act_guardar_ajuste", { p_exigir_firmas: a.exigir_firmas, p_guardar_posicion: a.guardar_posicion, p_exigir_fotos_visita: a.exigir_fotos_visita,
        p_mostrar_tecnico: a.mostrar_tecnico, p_marca_nombre: a.marca_nombre || null, p_marca_color: a.marca_color, p_marca_telefono: a.marca_telefono || null,
        p_marca_web: a.marca_web || null, p_logo: logo ? { b64: logo } : null });
      await almacen.llamar("act_guardar_ajuste_llegada", { p_exigir_llave: a.llegada_exige_llave });
      setAviso("Ajustes guardados."); setLogo(null);
      await cargar();
    } catch (x) { setError((x as Error).message); } finally { setGuardando(false); }
  }
  const campo = <K extends keyof AjusteEmpresa>(k: K) => (v: AjusteEmpresa[K]) => setA((x) => ({ ...x, [k]: v }));

  return (
    <form className="pila tarjeta" onSubmit={guardar} data-testid="ajustes-visitas">
      <h2 style={{ margin: 0 }}>Marca del informe y reglas</h2>
      {!puedeEditar ? <Aviso tipo="info">Solo el administrador, con segundo factor, cambia estos ajustes.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      <div className="cuadricula-2">
        <div className="campo"><label htmlFor="aj-nombre">Nombre en el informe</label><input id="aj-nombre" maxLength={80} value={a.marca_nombre ?? ""} onChange={(e) => campo("marca_nombre")(e.target.value)} disabled={!editable} /></div>
        <div className="campo"><label htmlFor="aj-color">Color</label><input id="aj-color" type="color" value={a.marca_color} onChange={(e) => campo("marca_color")(e.target.value)} disabled={!editable} /></div>
        <div className="campo"><label htmlFor="aj-tel">Teléfono</label><input id="aj-tel" maxLength={40} value={a.marca_telefono ?? ""} onChange={(e) => campo("marca_telefono")(e.target.value)} disabled={!editable} /></div>
        <div className="campo"><label htmlFor="aj-web">Web</label><input id="aj-web" maxLength={120} value={a.marca_web ?? ""} onChange={(e) => campo("marca_web")(e.target.value)} disabled={!editable} /></div>
      </div>
      <div className="campo"><label htmlFor="aj-logo">Logotipo</label>
        {a.marca_logo_id ? <ArchivoImg id={a.marca_logo_id} alt="Logotipo actual" className={estilos.fotoMini} /> : <span className="suave">Sin logotipo.</span>}
        <input id="aj-logo" type="file" accept="image/*" disabled={!editable} onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setLogo((await comprimirFoto(f, 400)).b64); } catch (x) { setError((x as Error).message); } } }} />
      </div>
      <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }} disabled={!editable}>
        <legend className="etiqueta">Reglas</legend>
        <label className="fila"><input type="checkbox" checked={a.exigir_firmas} onChange={(e) => campo("exigir_firmas")(e.target.checked)} /> Exigir las firmas de quien entrega y de quien recibe en cada movimiento</label>
        <label className="fila"><input type="checkbox" checked={a.exigir_fotos_visita} onChange={(e) => campo("exigir_fotos_visita")(e.target.checked)} /> Exigir las fotos de antes y de después para cerrar una visita</label>
        <label className="fila"><input type="checkbox" checked={a.mostrar_tecnico} onChange={(e) => campo("mostrar_tecnico")(e.target.checked)} /> Mostrar el primer nombre del técnico en el informe</label>
        <label className="fila"><input type="checkbox" checked={a.guardar_posicion} onChange={(e) => campo("guardar_posicion")(e.target.checked)} /> Guardar la posición de la llegada (por defecto solo se guarda el resultado dentro o fuera)</label>
        <label className="fila"><input type="checkbox" checked={a.llegada_exige_llave} onChange={(e) => campo("llegada_exige_llave")(e.target.checked)} data-testid="exigir-llave" /> Exigir la llave del teléfono (huella o rostro) para registrar la llegada. Sin red no se podrá llegar.</label>
      </fieldset>
      {puedeEditar ? <div><button className="btn btn-primario" disabled={guardando || !cargado}>{guardando ? "Guardando…" : "Guardar ajustes"}</button></div> : null}
    </form>
  );
}
