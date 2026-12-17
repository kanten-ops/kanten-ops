"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { aErrorApi } from "@/lib/api";
import { destinoPorRol } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

function Marca() {
  return (
    <div className="marca">
      <span className="marca-logo" aria-hidden="true">K</span>
      <span>Kanten Ops</span>
    </div>
  );
}

export default function Acceso() {
  const { estado, cliente, cerrarSesion, recargar } = useSesion();
  const router = useRouter();

  useEffect(() => {
    if (estado.fase === "lista") router.replace(destinoPorRol(estado.perfil.rol));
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
        {estado.fase === "segundo_factor" && cliente ? (
          <SegundoFactor cliente={cliente} tieneFactor={estado.tieneFactor} onSalir={() => void cerrarSesion()} />
        ) : null}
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
        <input id="clave" type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      <Link className="btn btn-s" href="/acceso/invitacion">Tengo un código de invitación</Link>
      <Link className="btn btn-s" href="/acceso/invitacion/recuperar">He perdido mi acceso</Link>
    </form>
  );
}

function SegundoFactor({ cliente, tieneFactor, onSalir }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; tieneFactor: boolean; onSalir: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [alta, setAlta] = useState<{ id: string; qr: string; secreto: string } | null>(null);

  useEffect(() => {
    if (tieneFactor) return;
    let vivo = true;
    cliente.auth.mfa.enroll({ factorType: "totp", issuer: "Kanten Ops" }).then(({ data, error: err }) => {
      if (!vivo) return;
      if (err || !data) setError("No se pudo preparar el segundo factor. Inténtalo de nuevo.");
      else setAlta({ id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret });
    });
    return () => { vivo = false; };
  }, [cliente, tieneFactor]);

  async function verificar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      let factorId = alta?.id;
      if (!factorId) {
        const { data } = await cliente.auth.mfa.listFactors();
        factorId = data?.totp[0]?.id;
      }
      if (!factorId) throw new Error("No hay un segundo factor dado de alta.");
      const { data: reto, error: e1 } = await cliente.auth.mfa.challenge({ factorId });
      if (e1 || !reto) throw new Error("No se pudo iniciar la verificación.");
      const { error: e2 } = await cliente.auth.mfa.verify({ factorId, challengeId: reto.id, code: codigo.trim() });
      if (e2) throw new Error("El código no es correcto o ha caducado.");
      // El cambio de sesión a aal2 lo recoge ProveedorSesion y esta pantalla redirige sola.
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta pila" onSubmit={verificar} aria-labelledby="t-mfa">
      <h1 id="t-mfa">{tieneFactor ? "Segundo factor" : "Activa tu segundo factor"}</h1>
      {tieneFactor ? (
        <p className="suave">Introduce el código de seis cifras de tu aplicación de autenticación.</p>
      ) : (
        <>
          <p className="suave">Quien administra una empresa necesita un segundo factor. Escanea el código con una aplicación de autenticación y escribe el código que te muestre.</p>
          {alta ? (
            <div className="pila-s" data-testid="alta-factor">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={alta.qr} alt="Código QR del segundo factor" width={160} height={160} />
              <p className="pequeno">Si no puedes escanearlo, escribe esta clave: <strong>{alta.secreto}</strong></p>
            </div>
          ) : null}
        </>
      )}
      <div className="campo">
        <label htmlFor="otp">Código</label>
        <input id="otp" className="codigo-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={enviando || codigo.length !== 6 || (!tieneFactor && !alta)}>{enviando ? "Verificando…" : "Verificar"}</button>
      <button className="btn btn-s" type="button" onClick={onSalir}>Entrar con otra cuenta</button>
    </form>
  );
}
