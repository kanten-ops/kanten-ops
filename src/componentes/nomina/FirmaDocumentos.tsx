"use client";

// Diálogo para firmar uno o varios documentos con la misma firma manuscrita. El servidor decide si le toca a
// quien firma: si faltan firmas anteriores, el documento se omite y se dice por qué.
import { useRef, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { useSesionLista } from "@/lib/sesion";
import { documentos } from "@/nomina/api-nomina";
import LienzoFirma, { type ControlFirma } from "./LienzoFirma";

const DECLARACION = "Confirmo que he leído este documento y estoy de acuerdo con su contenido.";
const MOTIVO: Record<string, string> = { turno: "todavía no es tu turno", ya_firmado: "ya lo habías firmado" };

export default function FirmaDocumentos({ ids, titulos, onCerrar, onHecho }: { ids: string[]; titulos: string[]; onCerrar: () => void; onHecho: (mensaje: string) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const control = useRef<ControlFirma>(null);
  const [vacio, setVacio] = useState(true);
  const [conforme, setConforme] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function firmar() {
    if (!control.current || control.current.vacio()) return;
    setOcupado(true);
    try {
      const r = await documentos.firmar(cliente, ids, control.current.png(), DECLARACION);
      const hechas = r.filter((x) => x.estado === "firmado" || x.estado === "parcial");
      const omitidas = r.filter((x) => x.estado === "omitida");
      const completas = r.filter((x) => x.estado === "firmado").length;
      let m = `${hechas.length} documento${hechas.length === 1 ? "" : "s"} firmado${hechas.length === 1 ? "" : "s"}${completas ? ` (${completas} con todas las firmas)` : ""}. Cada firma queda sellada en el libro de tu empresa.`;
      if (omitidas.length) m += ` ${omitidas.length} no se firmó: ${[...new Set(omitidas.map((x) => MOTIVO[x.motivo ?? ""] ?? x.motivo))].join(", ")}.`;
      await onHecho(m);
    } catch (e) { setError((e as Error).message); setOcupado(false); }
  }

  return (
    <Dialogo titulo={ids.length === 1 ? "Firmar el documento" : `Firmar ${ids.length} documentos con una firma`} onCerrar={onCerrar}>
      <div className="pila" data-testid="dialogo-firma-documentos">
        <ul className="ayuda" style={{ margin: 0, paddingLeft: 18 }}>{titulos.slice(0, 6).map((t, i) => <li key={i}>{t}</li>)}{titulos.length > 6 ? <li>y {titulos.length - 6} más</li> : null}</ul>
        <label className="fila"><input type="checkbox" checked={conforme} onChange={(e) => setConforme(e.target.checked)} /> {DECLARACION}</label>
        <LienzoFirma control={control} onCambio={setVacio} />
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          <button className="btn" onClick={() => control.current?.limpiar()}>Borrar</button>
          <button className="btn" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={vacio || !conforme || ocupado} onClick={() => void firmar()}>Firmar</button>
        </div>
      </div>
    </Dialogo>
  );
}
