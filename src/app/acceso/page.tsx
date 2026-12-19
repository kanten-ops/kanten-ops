"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import EnlacePruebasMovil from "@/componentes/EnlacePruebasMovil";
import { canjearCodigo, presentarDispositivo, registrarLlaveAcceso, soportaLlave, usarLlaveAcceso } from "@/acceso/cliente-acceso";
import { codigoGuardado, pedirComoNuevo } from "@/acceso/flujo";
import { tomarPrimerDia } from "@/altas/alta-publica";
import type { MiAcceso } from "@/acceso/tipos";
import { aErrorApi } from "@/lib/api";
import { destinoPorRol } from "@/lib/rutas";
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

export default function Acceso() {
  const { estado, cliente, cerrarSesion, recargar } = useSesion();
  const router = useRouter();

  useEffect(() => {
    // Quien acaba de dar de alta su empresa llega a la guía del primer día; el resto, a la pantalla de su rol.
    if (estado.fase === "lista") router.replace(estado.perfil.rol === "admin_tenant" && tomarPrimerDia() ? "/primeros-pasos" : destinoPorRol(estado.perfil.rol));
  }, [estado, router]);

  return (
    <main className="acceso">
      <div className="acceso-caja">
        <Marca />
        {estado.fase === "cargando" || estado.fase === "lista" ? <p role="status" className="suave">Cargando…</p> : null}
        {estado.fase === "sin_configurar" ? (
          <Aviso tipo="error">Falta configurar la conexión con el servidor (NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY).</Aviso>
        ) : null}
        {estado.fase === "error" ? (
          <>
            <Aviso tipo="error">{estado.mensaje}</Aviso>
            <button className="btn" onClick={() => void recargar()}>Reintentar</button>
            <button className="btn btn-s" onClick={() => void cerrarSesion()}>Entrar con otra cuenta</button>
          </>
        ) : null}
        {estado.fase === "sin_sesion" && cliente ? <FormularioEntrada cliente={cliente} /> : null}
        {estado.fase === "segundo_factor" && cliente && estado.paso === "dispositivo_nuevo" && estado.solicitud ? (
          <DispositivoNuevo cliente={cliente} solicitud={estado.solicitud} onListo={() => void recargar()} onSalir={() => void cerrarSesion()} />
        ) : null}
        {estado.fase === "segundo_factor" && cliente && estado.paso === "dispositivo_revocado" ? (
          <DispositivoRevocado cliente={cliente} onListo={() => void recargar()} onSalir={() => void cerrarSesion()} />
        ) : null}
        {estado.fase === "segundo_factor" && estado.paso === "error" ? (
          <>
            <Aviso tipo="error">{estado.mensaje ?? "No se pudo completar el acceso."}</Aviso>
            <button className="btn btn-primario" onClick={() => void recargar()}>Reintentar</button>
            <button className="btn btn-s" onClick={() => void cerrarSesion()}>Entrar con otra cuenta</button>
          </>
        ) : null}
        {estado.fase === "segundo_factor" && cliente && estado.paso === "factor" ? (
          <SegundoFactor cliente={cliente} acceso={estado.acceso} onListo={() => void recargar()} onSalir={() => void cerrarSesion()} />
        ) : null}
        {/* La información sobre datos está siempre a la vista en la pantalla de entrada, también cuando la persona aún no ha iniciado sesión. */}
        {estado.fase === "sin_sesion" || estado.fase === "segundo_factor" || estado.fase === "error" ? <CapaCorta variante="acceso" /> : null}
        <EnlacePruebasMovil />
      </div>
    </main>
  );
}

function FormularioEntrada({ cliente }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]> }) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const { error: err } = await cliente.auth.signInWithPassword({ email: correo.trim(), password: clave });
      // Mismo mensaje para cualquier fallo de credenciales: no se revela si la cuenta existe (A1).
      if (err) setError(err.status && err.status >= 500 ? "El servidor no responde. Inténtalo de nuevo." : /fetch|network/i.test(err.message) ? "Sin conexión con el servidor." : "Correo o contraseña incorrectos.");
    } catch (x) {
      setError(aErrorApi(x).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta pila" onSubmit={entrar} aria-labelledby="t-entrar">
      <h1 id="t-entrar">Entrar</h1>
      <div className="campo">
        <label htmlFor="correo">Correo electrónico</label>
        <input id="correo" type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
      </div>
      <div className="campo">
        <label htmlFor="clave">Contraseña</label>
        <CampoSecreto id="clave" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      <Link className="btn btn-s" href="/alta" data-testid="crear-cuenta">Crear una cuenta nueva</Link>
      <Link className="btn btn-s" href="/acceso/invitacion">Tengo un código de invitación</Link>
      <Link className="btn btn-s" href="/acceso/invitacion/recuperar">He perdido mi acceso</Link>
    </form>
  );
}

const FILA = { display: "flex", alignItems: "center", gap: 8 } as const;

async function tokenYUsuario(cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>) {
  const { data } = await cliente.auth.getSession();
  if (!data.session) throw new Error("La sesión ha caducado. Vuelve a entrar.");
  return { token: data.session.access_token, usuario: data.session.user.id };
}

/** Este móvil es nuevo para la cuenta: pide aprobación al móvil anterior, a quien administra o con un código de un solo uso. */
function DispositivoNuevo({ cliente, solicitud, onListo, onSalir }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; solicitud: { id: string; caduca_en: string; codigo: string | null }; onListo: () => void; onSalir: () => void }) {
  const [codigo, setCodigo] = useState(solicitud.codigo ?? codigoGuardado(solicitud.id));
  const [codGestor, setCodGestor] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  // Mientras espera, mira cada pocos segundos si ya lo han aprobado.
  useEffect(() => {
    const id = window.setInterval(onListo, 3000);
    return () => window.clearInterval(id);
  }, [onListo]);

  async function nuevoCodigo() {
    setOcupado(true);
    setError("");
    try {
      const { token, usuario } = await tokenYUsuario(cliente);
      const r = await presentarDispositivo(token, usuario, true);
      if (r.estado === "pendiente" && r.codigo) { setCodigo(r.codigo); try { localStorage.setItem(`ops-sol-codigo-${r.solicitud_id}`, r.codigo); } catch { /* sin almacenamiento */ } }
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  async function conCodigoDeGestor(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try {
      const { token, usuario } = await tokenYUsuario(cliente);
      const r = await canjearCodigo(token, usuario, codGestor);
      if (r.estado === "vinculada") { await cliente.auth.refreshSession(); onListo(); }
      else setError("Ese código no es válido o ya se ha usado.");
    } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  }

  return (
    <section className="tarjeta pila" aria-labelledby="t-nuevo" data-testid="dispositivo-nuevo">
      <h1 id="t-nuevo">Este dispositivo es nuevo</h1>
      <p>Por seguridad, cada cuenta vive en un número limitado de móviles. Pide aprobación y entrarás en cuanto la den.</p>
      <ol className="pila-s" style={{ paddingLeft: 20, margin: 0 }}>
        <li>En tu móvil de siempre, abre OpskrOn. Verás un aviso de este dispositivo nuevo.</li>
        <li>Escribe allí este código:</li>
      </ol>
      <p style={{ fontSize: 34, letterSpacing: 6, textAlign: "center", margin: "4px 0" }} data-testid="codigo-dispositivo" aria-label="Código para aprobar este dispositivo">
        {codigo ?? "······"}
      </p>
      <p className="suave pequeno" style={FILA}>Esperando la aprobación…</p>
      <button className="btn" onClick={() => void nuevoCodigo()} disabled={ocupado}>Quiero un código nuevo</button>
      <details>
        <summary>Ya no tengo mi móvil de siempre</summary>
        <form className="pila" onSubmit={conCodigoDeGestor}>
          <p className="pequeno">Quien administra tu empresa (o tu supervisor) puede darte un código de un solo uso. Escríbelo aquí.</p>
          <div className="campo">
            <label htmlFor="cod-gestor">Código de quien administra</label>
            <CampoSecreto tipo="codigo" id="cod-gestor" autoCapitalize="characters" autoComplete="off" value={codGestor} onChange={(e) => setCodGestor(e.target.value.toUpperCase())} />
          </div>
          <button className="btn btn-primario" type="submit" disabled={ocupado || codGestor.replace(/[^0-9A-Z]/g, "").length < 16}>Usar el código</button>
        </form>
      </details>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-s" type="button" onClick={onSalir}>Entrar con otra cuenta</button>
    </section>
  );
}

/** Este móvil se retiró de la cuenta (otro lo sustituyó o lo revocó quien administra). */
function DispositivoRevocado({ cliente, onListo, onSalir }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; onListo: () => void; onSalir: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  async function pedirDeNuevo() {
    setOcupado(true);
    try {
      const { usuario } = await tokenYUsuario(cliente);
      await pedirComoNuevo(usuario);
      onListo();
    } finally { setOcupado(false); }
  }
  return (
    <section className="tarjeta pila" aria-labelledby="t-rev" data-testid="dispositivo-revocado">
      <h1 id="t-rev">Este móvil ya no está vinculado</h1>
      <p>Se retiró de tu cuenta porque entró otro dispositivo o porque quien administra lo revocó. Si es tu móvil y quieres usarlo de nuevo, pide acceso como dispositivo nuevo.</p>
      <button className="btn btn-primario" onClick={() => void pedirDeNuevo()} disabled={ocupado}>Pedir acceso como dispositivo nuevo</button>
      <button className="btn btn-s" type="button" onClick={onSalir}>Entrar con otra cuenta</button>
    </section>
  );
}

function requisito(a: MiAcceso | null): string {
  const n = a?.nivel_exigido ?? 2;
  if (n >= 4) return "Tu empresa pide dos cosas: la llave del teléfono (huella o rostro) y el código de la aplicación de autenticación.";
  if (n === 3) return "Tu empresa pide el código de seis cifras de una aplicación de autenticación.";
  return "Tu empresa pide un segundo factor: la huella o el rostro del teléfono, o el código de una aplicación de autenticación.";
}

/** Segundo factor: la llave del teléfono primero si la hay, y el código de la aplicación como alternativa. */
function SegundoFactor({ cliente, acceso, onListo, onSalir }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; acceso: MiAcceso | null; onListo: () => void; onSalir: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [tieneTotp, setTieneTotp] = useState<boolean | null>(null);
  const [alta, setAlta] = useState<{ id: string; qr: string; secreto: string } | null>(null);
  const [verTotp, setVerTotp] = useState(false);
  const llaveOk = soportaLlave();
  const nivel = acceso?.nivel_exigido ?? 2;
  const puedeLlave = llaveOk && nivel !== 3;
  const puedeAltaLlave = puedeLlave && !acceso?.llave_registrada && !!acceso?.factores?.dispositivo;
  const necesitaTotp = nivel >= 3 || !puedeLlave || (!acceso?.llave_registrada && !puedeAltaLlave) || verTotp;

  useEffect(() => {
    let vivo = true;
    cliente.auth.mfa.listFactors().then(({ data }) => { if (vivo) setTieneTotp(!!data?.totp.some((f) => f.status === "verified")); }).catch(() => { if (vivo) setTieneTotp(false); });
    return () => { vivo = false; };
  }, [cliente]);
  useEffect(() => {
    if (tieneTotp !== false || !necesitaTotp) return;
    let vivo = true;
    cliente.auth.mfa.enroll({ factorType: "totp", issuer: "OpskrOn" }).then(({ data, error: err }) => {
      if (!vivo) return;
      if (err || !data) setError("No se pudo preparar el segundo factor. Inténtalo de nuevo.");
      else setAlta({ id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret });
    });
    return () => { vivo = false; };
  }, [cliente, tieneTotp, necesitaTotp]);

  async function conLlave(registrar: boolean) {
    setEnviando(true);
    setError("");
    try {
      const { token } = await tokenYUsuario(cliente);
      if (registrar) await registrarLlaveAcceso(token, "Mi teléfono");
      await usarLlaveAcceso(token);
      await cliente.auth.refreshSession();
      onListo();
    } catch (x) { setError((x as Error).message || "No se pudo usar la llave."); } finally { setEnviando(false); }
  }

  async function verificar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      let factorId = alta?.id;
      if (!factorId) {
        const { data } = await cliente.auth.mfa.listFactors();
        factorId = data?.totp.find((f) => f.status === "verified")?.id;
      }
      if (!factorId) throw new Error("No hay un segundo factor dado de alta.");
      const { data: reto, error: e1 } = await cliente.auth.mfa.challenge({ factorId });
      if (e1 || !reto) throw new Error("No se pudo iniciar la verificación.");
      const { error: e2 } = await cliente.auth.mfa.verify({ factorId, challengeId: reto.id, code: codigo.trim() });
      if (e2) throw new Error("El código no es correcto o ha caducado.");
      // El cambio de sesión a aal2 lo recoge ProveedorSesion; si la política había retenido el rol, se renueva el token.
      await cliente.auth.refreshSession();
      onListo();
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const f = acceso?.factores;
  return (
    <section className="tarjeta pila" aria-labelledby="t-mfa" data-testid="segundo-factor">
      <h1 id="t-mfa">Un paso más para entrar</h1>
      <p className="suave">{requisito(acceso)}</p>
      {f ? (
        <ul className="pila-s" style={{ margin: 0, paddingLeft: 18 }} aria-label="Lo que ya está comprobado">
          <li>Dispositivo: {f.dispositivo ? "vinculado" : "sin vincular"}</li>
          <li>Llave del teléfono: {f.llave ? "comprobada" : acceso?.llave_registrada ? "falta comprobarla" : "sin dar de alta"}</li>
          <li>Código de la aplicación: {f.totp ? "comprobado" : "falta"}</li>
        </ul>
      ) : null}
      {puedeLlave && acceso?.llave_registrada && !f?.llave ? (
        <button className="btn btn-primario" type="button" onClick={() => void conLlave(false)} disabled={enviando} data-testid="usar-llave">Usar la huella o el rostro del teléfono</button>
      ) : null}
      {puedeAltaLlave ? (
        <button className="btn btn-primario" type="button" onClick={() => void conLlave(true)} disabled={enviando} data-testid="activar-llave">Activar la llave de este teléfono</button>
      ) : null}
      {puedeLlave && nivel !== 4 && !verTotp && (acceso?.llave_registrada || puedeAltaLlave) ? (
        <button className="btn btn-s" type="button" onClick={() => setVerTotp(true)}>Prefiero el código de la aplicación</button>
      ) : null}
      {necesitaTotp && tieneTotp !== null && !f?.totp ? (
        <form className="pila" onSubmit={verificar}>
          {!tieneTotp ? (
            <>
              <p className="suave">Escanea el código con una aplicación de autenticación y escribe el código que te muestre.</p>
              {alta ? (
                <div className="pila-s" data-testid="alta-factor">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={alta.qr} alt="Código QR del segundo factor" width={160} height={160} />
                  <p className="pequeno">Si no puedes escanearlo, escribe esta clave: <strong>{alta.secreto}</strong></p>
                </div>
              ) : null}
            </>
          ) : <p className="suave">Introduce el código de seis cifras de tu aplicación de autenticación.</p>}
          <div className="campo">
            <label htmlFor="otp">Código</label>
            <CampoSecreto tipo="codigo" id="otp" className="codigo-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
          </div>
          <button className="btn btn-primario" type="submit" disabled={enviando || codigo.length !== 6 || (!tieneTotp && !alta)}>{enviando ? "Verificando…" : "Verificar"}</button>
        </form>
      ) : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-s" type="button" onClick={onSalir}>Entrar con otra cuenta</button>
    </section>
  );
}
