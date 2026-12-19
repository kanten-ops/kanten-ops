"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import { llamarAlta, type RespuestaAlta } from "@/altas/cliente-altas";
import { codigoDeEntrada, codigoValido, problemaDeClave } from "@/altas/codigos";
import { ERRORES_CODIGO } from "@/altas/textos";
import { aErrorApi } from "@/lib/api";
import { configuracionSupabase } from "@/lib/supabase";
import { useSesion } from "@/lib/sesion";
import { LogoTipo } from "@/componentes/marca/Logo";
import CapaCorta from "@/componentes/privacidad/CapaCorta";

function Marca() {
  return (
    <div className="marca">
      <LogoTipo />
    </div>
  );
}

const textoError = (motivo?: string) => ERRORES_CODIGO[motivo ?? ""] ?? "No se pudo completar. Inténtalo de nuevo.";

async function pedir(accion: Parameters<typeof llamarAlta>[0], cuerpo: Record<string, unknown>): Promise<RespuestaAlta> {
  const cfg = configuracionSupabase();
  if (!cfg) return { ok: false, motivo: "sin_servicio" };
  try {
    return await llamarAlta(accion, cuerpo, cfg);
  } catch (e) {
    const err = aErrorApi(e);
    return { ok: false, motivo: err.sinRed ? "sin_red" : "sin_servicio" };
  }
}

export function CanjearInvitacion({ codigoInicial }: { codigoInicial: string }) {
  const { cliente } = useSesion();
  const router = useRouter();
  const [codigo, setCodigo] = useState(codigoInicial ? codigoDeEntrada(codigoInicial) : "");
  const [info, setInfo] = useState<RespuestaAlta | null>(null);
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState(false);

  async function comprobar(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    const c = codigoDeEntrada(codigo);
    setCodigo(c);
    if (!codigoValido(c)) return setError("El código tiene 12 letras y números, por ejemplo K7QM-4TXP-9HRA.");
    setOcupado(true);
    const r = await pedir("consultar_invitacion", { codigo: c });
    setOcupado(false);
    if (!r.ok) return setError(r.motivo === "sin_red" ? "Sin conexión. Conéctate para crear tu cuenta." : textoError(r.motivo));
    setInfo(r);
  }

  async function crear(e: FormEvent) {
    e.preventDefault();
    setError("");
    const pc = problemaDeClave(clave, correo);
    if (pc) return setError(textoError(pc));
    if (clave !== clave2) return setError("Las dos contraseñas no coinciden.");
    setOcupado(true);
    const r = await pedir("canjear", { codigo: codigoDeEntrada(codigo), correo: correo.trim(), clave });
    if (!r.ok) { setOcupado(false); return setError(r.motivo === "sin_red" ? "Sin conexión. Conéctate para crear tu cuenta." : textoError(r.motivo)); }
    setHecho(true);
    if (cliente) {
      const { error: err } = await cliente.auth.signInWithPassword({ email: correo.trim(), password: clave });
      if (!err) { router.replace("/app"); return; }
    }
    setOcupado(false);
  }

  return (
    <main className="acceso">
      <div className="acceso-caja">
        <Marca />
        {hecho ? (
          <div className="tarjeta pila" data-testid="cuenta-creada">
            <h1>Cuenta creada</h1>
            <Aviso tipo="ok" rol="status">Ya puedes entrar con tu correo y tu contraseña.</Aviso>
            <Link className="btn btn-primario" href="/acceso">Ir a entrar</Link>
          </div>
        ) : !info ? (
          <form className="tarjeta pila" onSubmit={(e) => void comprobar(e)} aria-labelledby="t-codigo">
            <h1 id="t-codigo">Tengo un código de invitación</h1>
            <p className="suave">Tu empresa te dio un código de 12 letras y números, impreso o en un mensaje. Con él creas tu cuenta.</p>
            <div className="campo">
              <label htmlFor="codigo">Código</label>
              <CampoSecreto tipo="codigo" id="codigo" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX" required value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
            </div>
            {error ? <Aviso tipo="error">{error}</Aviso> : null}
            <button className="btn btn-primario" type="submit" disabled={ocupado}>{ocupado ? "Comprobando…" : "Continuar"}</button>
            <Link className="btn btn-s" href="/acceso">Ya tengo cuenta</Link>
          </form>
        ) : (
          <form className="tarjeta pila" onSubmit={(e) => void crear(e)} aria-labelledby="t-cuenta">
            <h1 id="t-cuenta">{info.nombre_pila ? `Hola, ${info.nombre_pila}` : "Crea tu cuenta"}</h1>
            <Aviso tipo="ok" rol="status"><span data-testid="invitacion-empresa">{info.empresa}</span>{info.sede ? ` · ${info.sede}` : ""}</Aviso>
            <div className="campo">
              <label htmlFor="correo">Correo electrónico</label>
              <input id="correo" type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="clave">Contraseña</label>
              <CampoSecreto id="clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)} />
              <span className="ayuda">Al menos 10 caracteres.</span>
            </div>
            <div className="campo">
              <label htmlFor="clave2">Repite la contraseña</label>
              <CampoSecreto id="clave2" autoComplete="new-password" required value={clave2} onChange={(e) => setClave2(e.target.value)} />
            </div>
            {error ? <Aviso tipo="error">{error}</Aviso> : null}
            <button className="btn btn-primario" type="submit" disabled={ocupado}>{ocupado ? "Creando…" : "Crear mi cuenta"}</button>
          </form>
        )}
        {!hecho ? <CapaCorta variante="invitacion" /> : null}
      </div>
    </main>
  );
}

export function RecuperarAcceso({ codigoInicial }: { codigoInicial: string }) {
  const [codigo, setCodigo] = useState(codigoInicial ? codigoDeEntrada(codigoInicial) : "");
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError("");
    const c = codigoDeEntrada(codigo);
    if (!codigoValido(c)) return setError("El código tiene 12 letras y números, por ejemplo K7QM-4TXP-9HRA.");
    const pc = problemaDeClave(clave, "");
    if (pc) return setError(textoError(pc));
    if (clave !== clave2) return setError("Las dos contraseñas no coinciden.");
    setOcupado(true);
    const r = await pedir("recuperar", { codigo: c, clave });
    setOcupado(false);
    if (!r.ok) return setError(r.motivo === "sin_red" ? "Sin conexión. Conéctate para cambiar la contraseña." : textoError(r.motivo));
    setHecho(true);
  }

  return (
    <main className="acceso">
      <div className="acceso-caja">
        <Marca />
        {hecho ? (
          <div className="tarjeta pila" data-testid="clave-cambiada">
            <h1>Contraseña cambiada</h1>
            <Aviso tipo="ok" rol="status">Ya puedes entrar con tu correo y la contraseña nueva.</Aviso>
            <Link className="btn btn-primario" href="/acceso">Ir a entrar</Link>
          </div>
        ) : (
          <form className="tarjeta pila" onSubmit={(e) => void enviar(e)} aria-labelledby="t-rec">
            <h1 id="t-rec">Recuperar mi acceso</h1>
            <p className="suave">Pide a quien administra tu empresa un código de recuperación y escríbelo aquí con tu contraseña nueva.</p>
            <div className="campo">
              <label htmlFor="codigo">Código de recuperación</label>
              <CampoSecreto tipo="codigo" id="codigo" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX" required value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
            </div>
            <div className="campo">
              <label htmlFor="clave">Contraseña nueva</label>
              <CampoSecreto id="clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)} />
              <span className="ayuda">Al menos 10 caracteres.</span>
            </div>
            <div className="campo">
              <label htmlFor="clave2">Repite la contraseña</label>
              <CampoSecreto id="clave2" autoComplete="new-password" required value={clave2} onChange={(e) => setClave2(e.target.value)} />
            </div>
            {error ? <Aviso tipo="error">{error}</Aviso> : null}
            <button className="btn btn-primario" type="submit" disabled={ocupado}>{ocupado ? "Cambiando…" : "Cambiar contraseña"}</button>
            <Link className="btn btn-s" href="/acceso">Volver a entrar</Link>
          </form>
        )}
      </div>
    </main>
  );
}
