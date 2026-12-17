"use client";

// Elige quién firma un documento y en qué orden. Los que tienen el mismo número firman a la vez; para firmar,
// hay que tener firmados todos los de número menor.
import type { FirmanteNuevo } from "@/nomina/tipos";

export type ModoFirma = "ninguna" | "persona" | "persona_empresa" | "empresa_persona" | "paralelo";

export const MODOS_FIRMA: { id: ModoFirma; texto: string; ayuda: string }[] = [
  { id: "ninguna", texto: "Sin firma (solo acuse de lectura)", ayuda: "La persona lo abre y queda constancia de cuándo lo vio." },
  { id: "persona", texto: "Firma la persona", ayuda: "Una sola firma manuscrita, sellada en el libro." },
  { id: "persona_empresa", texto: "Primero la persona y después la empresa", ayuda: "La empresa solo puede firmar cuando la persona ha firmado." },
  { id: "empresa_persona", texto: "Primero la empresa y después la persona", ayuda: "La persona solo puede firmar cuando la empresa ha firmado." },
  { id: "paralelo", texto: "La persona y la empresa a la vez", ayuda: "Cada una firma cuando quiera; el documento queda firmado con la última." },
];

export function firmantesDe(modo: ModoFirma, usuario: string, nombreEmpresa: string, correoEmpresa: string): FirmanteNuevo[] {
  const empresa = (orden: number): FirmanteNuevo => ({ orden, rol: "empresa", usuario_id: usuario, nombre: nombreEmpresa.trim(), ...(correoEmpresa.trim() ? { correo: correoEmpresa.trim() } : {}) });
  switch (modo) {
    case "ninguna": return [];
    case "persona": return [{ orden: 1, rol: "trabajador" }];
    case "persona_empresa": return [{ orden: 1, rol: "trabajador" }, empresa(2)];
    case "empresa_persona": return [empresa(1), { orden: 2, rol: "trabajador" }];
    case "paralelo": return [{ orden: 1, rol: "trabajador" }, empresa(1)];
  }
}

export interface EstadoFirma { modo: ModoFirma; nombreEmpresa: string; correoEmpresa: string }

export default function ConfigFirmantes({ valor, onCambio, prefijo }: { valor: EstadoFirma; onCambio: (v: EstadoFirma) => void; prefijo: string }) {
  const conEmpresa = valor.modo !== "ninguna" && valor.modo !== "persona";
  return (
    <fieldset className="pila-s" style={{ border: 0, padding: 0, margin: 0 }} data-testid="config-firmantes">
      <legend className="etiqueta">Firma</legend>
      {MODOS_FIRMA.map((m) => (
        <label key={m.id} className="fila" style={{ alignItems: "flex-start" }}>
          <input type="radio" name={`${prefijo}-modo`} checked={valor.modo === m.id} onChange={() => onCambio({ ...valor, modo: m.id })} />
          <span>{m.texto}<span className="ayuda" style={{ display: "block" }}>{m.ayuda}</span></span>
        </label>
      ))}
      {conEmpresa ? (
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor={`${prefijo}-ne`}>Quién firma por la empresa (nombre y cargo)</label>
            <input id={`${prefijo}-ne`} required maxLength={120} value={valor.nombreEmpresa} onChange={(e) => onCambio({ ...valor, nombreEmpresa: e.target.value })} placeholder="Ej.: Ana López, gerente" />
            <span className="ayuda">Firmas tú, con tu cuenta y tu segundo factor.</span></div>
          <div className="campo"><label htmlFor={`${prefijo}-ce`}>Correo de aviso (opcional)</label>
            <input id={`${prefijo}-ce`} type="email" value={valor.correoEmpresa} onChange={(e) => onCambio({ ...valor, correoEmpresa: e.target.value })} />
            <span className="ayuda">Campo abierto: el aviso queda en la cola de tu empresa, no se envía.</span></div>
        </div>
      ) : null}
    </fieldset>
  );
}
