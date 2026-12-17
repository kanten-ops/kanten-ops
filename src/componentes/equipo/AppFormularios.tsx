"use client";

import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { equipoApi } from "@/equipo/api";
import type { FilaFormulario } from "@/equipo/tipos";
import { useSesionLista } from "@/lib/sesion";
import { useDatos } from "./comun";
import FormularioRellenar from "./FormularioRellenar";
import { useEquipo } from "./ProveedorEquipo";

export default function AppFormularios() {
  const { cliente } = useSesionLista();
  const eq = useEquipo();
  const [elegido, setElegido] = useState<FilaFormulario | null>(null);
  const [hecho, setHecho] = useState(false);
  const { datos, error } = useDatos(async () => {
    try {
      const f = (await equipoApi.formularios(cliente)).filter((x) => x.activo);
      await eq.guardarCache("formularios", f);
      return { lista: f, copia: false };
    } catch (e) {
      const c = await eq.leerCache<FilaFormulario[]>("formularios");
      if (c) return { lista: c.valor, copia: true };
      throw e;
    }
  }, [eq.conRed]);
  if (!eq.activo) return <Aviso tipo="info">Los formularios no están contratados en tu empresa.</Aviso>;
  if (elegido) return <FormularioRellenar f={elegido} onEnviado={() => { setElegido(null); setHecho(true); }} />;
  return (
    <>
      <h1>Formularios</h1>
      {hecho ? <Aviso tipo="ok">Guardado en el móvil. Se envía solo en cuanto hay conexión.</Aviso> : null}
      {datos?.copia ? <Aviso tipo="aviso">Sin conexión: formularios guardados en el móvil.</Aviso> : null}
      {error && !datos ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && datos.lista.length === 0 ? <div className="vacio">No hay formularios para ti.</div> : null}
      <div className="pila-s" data-testid="lista-formularios">
        {datos?.lista.map((f) => <button key={f.id} className="btn" style={{ textAlign: "left" }} onClick={() => { setHecho(false); setElegido(f); }}><strong>{f.nombre}</strong><br /><span className="suave pequeno">{f.descripcion ?? f.tipo}</span></button>)}
      </div>
    </>
  );
}
