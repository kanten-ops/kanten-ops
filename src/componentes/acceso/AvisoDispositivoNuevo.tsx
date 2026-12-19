"use client";

import { useState } from "react";
import { aprobarDispositivo, rechazarDispositivo } from "@/acceso/api-acceso";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import { useSesion } from "@/lib/sesion";

/**
 * Pantalla de aprobación: otro móvil pide entrar con esta cuenta. Se aprueba escribiendo el código corto que enseña el
 * móvil nuevo (lo que prueba que quien aprueba lo tiene delante) o, si no se puede, confirmando en pantalla.
 */
export default function AvisoDispositivoNuevo() {
  const { acceso, cliente, refrescarAcceso, recargar } = useSesion();
  const [codigo, setCodigo] = useState("");
  const [sinCodigo, setSinCodigo] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const s = acceso?.solicitud;
  if (!s || !cliente) return null;

  async function aprobar() {
    setOcupado(true);
    setError("");
    try {
      const r = await aprobarDispositivo(cliente!, s!.id, sinCodigo ? undefined : codigo);
      if (r.estado === "codigo_incorrecto") setError(`El código no coincide. Te quedan ${r.intentos_restantes ?? 0} intentos.`);
      else if (r.estado !== "aprobada") setError("Esa solicitud ya no está pendiente.");
      await refrescarAcceso();
      if (r.estado === "aprobada") await recargar();
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  async function rechazar() {
    setOcupado(true);
    try { await rechazarDispositivo(cliente!, s!.id); await refrescarAcceso(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }

  return (
    <div role="region" aria-label="Un dispositivo nuevo pide acceso" data-testid="aviso-dispositivo-nuevo"
         style={{ position: "fixed", left: 12, right: 12, bottom: 76, zIndex: 40, maxWidth: 520, margin: "0 auto" }}>
      <div className="tarjeta pila" style={{ boxShadow: "0 8px 28px rgba(0,0,0,.25)" }}>
        <strong>Un dispositivo nuevo quiere entrar con tu cuenta</strong>
        <p style={{ margin: 0 }}>«{s.nombre}». Si eres tú, escribe el código que ves en ese móvil. Si no has sido tú, recházalo.</p>
        {!sinCodigo ? (
          <div className="campo">
            <label htmlFor="cod-nuevo">Código del móvil nuevo</label>
            <CampoSecreto tipo="codigo" id="cod-nuevo" className="codigo-otp" autoCapitalize="characters" autoComplete="off" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""))} />
          </div>
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="fila" style={{ flexWrap: "wrap", gap: 8 }}>
          <button className="btn btn-primario" onClick={() => void aprobar()} disabled={ocupado || (!sinCodigo && codigo.length !== 6)} data-testid="aprobar-dispositivo">Aprobar</button>
          <button className="btn btn-peligro" onClick={() => void rechazar()} disabled={ocupado} data-testid="rechazar-dispositivo">No he sido yo</button>
        </div>
        <button className="btn btn-s" type="button" onClick={() => setSinCodigo((v) => !v)}>{sinCodigo ? "Escribir el código" : "No veo el código: confirmar sin él"}</button>
      </div>
    </div>
  );
}
