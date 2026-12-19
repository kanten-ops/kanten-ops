"use client";

import { useState, type FormEvent } from "react";
import { soportaLlave, usarLlaveAcceso } from "@/acceso/cliente-acceso";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import Dialogo from "@/componentes/ui/Dialogo";
import type { ClienteOps } from "@/lib/supabase";

const TEXTO: Record<string, string> = {
  cerrar_nomina: "cerrar o reabrir la nómina y los periodos de horas",
  exportar_datos_personales: "enviar o exportar datos personales",
  dar_roles: "dar o quitar roles",
  cambiar_politica_acceso: "cambiar la política de acceso",
  revocar_dispositivo_ajeno: "revocar el dispositivo de otra persona",
  aprobar_dispositivo_ajeno: "aprobar un dispositivo de otra persona",
};

/**
 * Autenticación escalonada: antes de una operación sensible se pide el segundo factor otra vez, aunque el perfil
 * no lo exija para entrar. Prefiere la llave del teléfono si la hay; el código de la aplicación es la alternativa.
 */
export default function DialogoReautenticar({ cliente, operacion, llaveRegistrada, onFin }: { cliente: ClienteOps; operacion: string; llaveRegistrada: boolean; onFin: (ok: boolean) => void }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const conLlave = llaveRegistrada && soportaLlave();
  const [verCodigo, setVerCodigo] = useState(!conLlave);

  async function conLaLlave() {
    setOcupado(true);
    setError("");
    try {
      const { data } = await cliente.auth.getSession();
      if (!data.session) throw new Error("La sesión ha caducado.");
      await usarLlaveAcceso(data.session.access_token);
      onFin(true);
    } catch (e) {
      setError((e as Error).message || "No se pudo comprobar la llave.");
      setOcupado(false);
    }
  }

  async function conElCodigo(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try {
      const { data } = await cliente.auth.mfa.listFactors();
      const factor = data?.totp.find((f) => f.status === "verified");
      if (!factor) throw new Error("Esta cuenta no tiene todavía un segundo factor. Actívalo en Cuenta antes de continuar.");
      const { data: reto, error: e1 } = await cliente.auth.mfa.challenge({ factorId: factor.id });
      if (e1 || !reto) throw new Error("No se pudo iniciar la verificación.");
      const { error: e2 } = await cliente.auth.mfa.verify({ factorId: factor.id, challengeId: reto.id, code: codigo.trim() });
      if (e2) throw new Error("El código no es correcto o ha caducado.");
      onFin(true);
    } catch (x) {
      setError((x as Error).message);
      setOcupado(false);
    }
  }

  return (
    <Dialogo titulo="Confirma que eres tú" onCerrar={() => onFin(false)}>
      <div className="pila" data-testid="dialogo-reautenticar">
        <p>Para {TEXTO[operacion] ?? "hacer esto"}, tu empresa pide confirmar de nuevo con tu segundo factor.</p>
        {conLlave ? <button className="btn btn-primario" type="button" onClick={() => void conLaLlave()} disabled={ocupado} data-testid="reauth-llave">Usar la huella o el rostro del teléfono</button> : null}
        {conLlave && !verCodigo ? <button className="btn btn-s" type="button" onClick={() => setVerCodigo(true)}>Prefiero el código de la aplicación</button> : null}
        {verCodigo ? (
          <form className="pila" onSubmit={conElCodigo}>
            <div className="campo">
              <label htmlFor="reauth-otp">Código de seis cifras de tu aplicación de autenticación</label>
              <CampoSecreto tipo="codigo" id="reauth-otp" className="codigo-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
            </div>
            <button className="btn btn-primario" type="submit" disabled={ocupado || codigo.length !== 6} data-testid="reauth-confirmar">Confirmar</button>
          </form>
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" type="button" onClick={() => onFin(false)} disabled={ocupado}>Cancelar</button></div>
      </div>
    </Dialogo>
  );
}
