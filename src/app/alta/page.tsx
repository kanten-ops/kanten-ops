"use client";

// Alta pública autoservicio (D-093): cualquiera crea su cuenta y su empresa, sin que un superadministrador la abra.
//  1. Cuenta: correo y contraseña con Supabase Auth, que envía el correo de confirmación.
//  2. Código: la persona confirma el correo (enlace del mensaje o código de seis cifras). Hasta entonces no se crea nada.
//  3. Empresa: nombre, tipo, identificador fiscal, país y condiciones. La función de borde «alta-publica» crea la empresa en
//     el plan Gratis y deja a la persona como administradora; el identificador de la empresa lo genera el servidor.
//  4. Listo: la persona entra por la pantalla de acceso, donde configura el segundo factor (obligatorio para administrar), y
//     llega a la guía del primer día.
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import CampoSecreto from "@/componentes/CampoSecreto";
import { LogoTipo } from "@/componentes/marca/Logo";
import CapaCorta from "@/componentes/privacidad/CapaCorta";
import { ALTA_ACEPTACIONES as ACEPTA, ENLACES } from "@/privacidad/textos";
import { miAcceso } from "@/acceso/api-acceso";
import {
  codigoDeSeisCifras, correoValido, ERRORES_ALTA, ETIQUETA_IDENTIFICADOR, guardarIntencion, leerIntencion, leerIntencionGuardada, llamarAltaPublica,
  marcarPrimerDia, PAISES, problemaDeClaveAlta, problemaDeEmpresa, TIPOS_CUENTA, textoErrorAlta, type DatosEmpresa, type IntencionCompra, type TipoCuenta,
} from "@/altas/alta-publica";
import { ERRORES_CODIGO } from "@/altas/textos";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { configuracionSupabase } from "@/lib/supabase";
import { useSesion } from "@/lib/sesion";

type Paso = "cargando" | "cuenta" | "codigo" | "empresa" | "listo";

export default function PaginaAlta() {
  return (
    <Suspense fallback={<main className="acceso"><p role="status" className="suave">Cargando…</p></main>}>
      <Alta />
    </Suspense>
  );
}

function Alta() {
  const { cliente, recargar } = useSesion();
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>("cargando");
  const [correo, setCorreo] = useState("");
  const [intencion, setIntencion] = useState<IntencionCompra | null>(null);
  const [estadoGratis, setEstadoGratis] = useState<string | null>(null);
  const [error, setError] = useState("");
  const iniciado = useRef(false);

  // Dónde está la persona: sin sesión, con la sesión sin confirmar, confirmada y sin empresa, o ya con empresa.
  const situar = useCallback(async () => {
    if (!cliente) return setPaso("cuenta");
    const { data } = await cliente.auth.getSession();
    const u = data.session?.user;
    if (!u) return setPaso((p) => (p === "codigo" ? p : "cuenta"));
    setCorreo(u.email ?? "");
    if (!u.email_confirmed_at) return setPaso("codigo");
    try {
      const a = await miAcceso(cliente);
      if (a.estado === "sin_rol") return setPaso("empresa");
      router.replace("/acceso");
    } catch (e) {
      setError(aErrorApi(e).message);
      setPaso("empresa");
    }
  }, [cliente, router]);

  const iniciar = useCallback(async () => {
    if (iniciado.current) return;
    iniciado.current = true;
    const busca = window.location.search;
    const i = leerIntencion(busca) ?? leerIntencionGuardada();
    if (i) { guardarIntencion(i); setIntencion(i); }
    const hash = new URLSearchParams(busca).get("token_hash");
    if (hash && cliente) {
      const { error: err } = await cliente.auth.verifyOtp({ token_hash: hash, type: "email" });
      // Se quita el token de la dirección: no debe quedar en el historial ni en un enlace copiado.
      window.history.replaceState(null, "", "/alta");
      if (err) setError("El enlace ha caducado o ya se usó. Escribe el código de seis cifras del mensaje o pide otro correo.");
    }
    await situar();
  }, [cliente, situar]);
  useCargaDiferida(iniciar);

  return (
    <main className="acceso">
      <div className="acceso-caja">
        <div className="marca"><LogoTipo /></div>
        {paso === "cargando" ? <p role="status" className="suave">Cargando…</p> : null}
        {!cliente && paso !== "cargando" ? <Aviso tipo="error">Falta configurar la conexión con el servidor.</Aviso> : null}
        {paso === "cuenta" && cliente ? (
          <FormularioCuenta cliente={cliente} intencion={intencion} error={error} onHecho={(c) => { setCorreo(c); setError(""); setPaso("codigo"); }} />
        ) : null}
        {paso === "codigo" && cliente ? (
          <FormularioCodigo cliente={cliente} correo={correo} errorInicial={error} onHecho={() => { setError(""); void situar(); }} onOtro={() => setPaso("cuenta")} />
        ) : null}
        {paso === "empresa" && cliente ? (
          <FormularioEmpresa cliente={cliente} correo={correo} onHecho={async (estado) => {
            setEstadoGratis(estado);
            marcarPrimerDia();
            await cliente.auth.refreshSession();
            await recargar();
            setPaso("listo");
          }} />
        ) : null}
        {paso === "listo" ? (
          <section className="tarjeta pila" aria-labelledby="t-listo" data-testid="alta-lista">
            <h1 id="t-listo">Tu empresa está creada</h1>
            <Aviso tipo="ok" rol="status">Empiezas en el plan Gratis: hasta 5 personas y 1 centro, sin tarjeta.</Aviso>
            {estadoGratis === "lista_espera" ? <Aviso tipo="aviso">Ahora mismo no quedan plazas libres del plan Gratis. Puedes contratar un plan de pago desde Facturación y empezar ya.</Aviso> : null}
            <p>Un último paso de seguridad: como administrador, tu cuenta necesita un segundo factor (la huella del teléfono o una aplicación de códigos). Te lo pedimos ahora y entras a tu guía del primer día.</p>
            {intencion ? <p className="suave">Elegiste el plan {intencion.plan}. Podrás contratarlo en cuanto termines.</p> : null}
            <button className="btn btn-primario" type="button" onClick={() => router.replace("/acceso")}>Configurar mi segundo factor</button>
          </section>
        ) : null}
        {paso === "cuenta" || paso === "codigo" || paso === "empresa" ? <CapaCorta variante="alta" /> : null}
        <p className="pequeno suave">
          ¿Ya tienes cuenta? <Link href="/acceso">Entrar</Link> · ¿Tu empresa te dio un código? <Link href="/acceso/invitacion">Usar mi código</Link>
        </p>
      </div>
    </main>
  );
}

function FormularioCuenta({ cliente, intencion, error, onHecho }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; intencion: IntencionCompra | null; error: string; onHecho: (correo: string) => void }) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [fallo, setFallo] = useState(error);
  const [ocupado, setOcupado] = useState(false);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setFallo("");
    const c = correo.trim().toLowerCase();
    if (!correoValido(c)) return setFallo(ERRORES_CODIGO.correo_no_valido!);
    const pc = problemaDeClaveAlta(clave, c);
    if (pc) return setFallo(ERRORES_CODIGO[pc] ?? "La contraseña no es válida.");
    if (clave !== clave2) return setFallo("Las dos contraseñas no coinciden.");
    setOcupado(true);
    try {
      const { error: err } = await cliente.auth.signUp({ email: c, password: clave, options: { emailRedirectTo: `${window.location.origin}/alta` } });
      if (err) {
        setFallo(err.status === 429 ? ERRORES_ALTA.demasiados_intentos! : /fetch|network/i.test(err.message) ? ERRORES_ALTA.sin_red! : "No se pudo crear la cuenta. Revisa el correo y la contraseña, o inténtalo en unos minutos.");
        return;
      }
      // Con o sin cuenta previa la respuesta es la misma: no se revela si el correo ya existía.
      onHecho(c);
    } catch (x) {
      setFallo(aErrorApi(x).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form className="tarjeta pila" onSubmit={(e) => void crear(e)} aria-labelledby="t-cuenta">
      <h1 id="t-cuenta">Crea tu cuenta</h1>
      <p className="suave">Para autónomos, equipos pequeños y empresas. Empiezas gratis y sin tarjeta; cuando lo necesites, pasas a un plan de pago.</p>
      {intencion ? <Aviso tipo="info">Has elegido el plan <strong>{intencion.plan}</strong>. Lo contratas al terminar el alta.</Aviso> : null}
      <div className="campo">
        <label htmlFor="alta-correo">Correo electrónico</label>
        <input id="alta-correo" type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <span className="ayuda">Te enviamos un código para confirmarlo. No creamos nada hasta entonces.</span>
      </div>
      <div className="campo">
        <label htmlFor="alta-clave">Contraseña</label>
        <CampoSecreto id="alta-clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)} />
        <span className="ayuda">Al menos 10 caracteres.</span>
      </div>
      <div className="campo">
        <label htmlFor="alta-clave2">Repite la contraseña</label>
        <CampoSecreto id="alta-clave2" autoComplete="new-password" required value={clave2} onChange={(e) => setClave2(e.target.value)} />
      </div>
      {fallo ? <Aviso tipo="error">{fallo}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={ocupado}>{ocupado ? "Creando…" : "Continuar"}</button>
    </form>
  );
}

function FormularioCodigo({ cliente, correo, errorInicial, onHecho, onOtro }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; correo: string; errorInicial: string; onHecho: () => void; onOtro: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [fallo, setFallo] = useState(errorInicial);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState(60);
  useEffect(() => {
    if (espera <= 0) return;
    const id = window.setTimeout(() => setEspera((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [espera]);

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    setFallo("");
    setOcupado(true);
    try {
      let r = await cliente.auth.verifyOtp({ email: correo, token: codigo, type: "signup" });
      if (r.error) r = await cliente.auth.verifyOtp({ email: correo, token: codigo, type: "email" });
      if (r.error) { setFallo("El código no es correcto o ha caducado. Revisa el último correo o pide otro."); return; }
      onHecho();
    } catch (x) {
      setFallo(aErrorApi(x).message);
    } finally {
      setOcupado(false);
    }
  }
  async function reenviar() {
    setFallo("");
    setAviso("");
    const { error: err } = await cliente.auth.resend({ type: "signup", email: correo });
    if (err) setFallo(err.status === 429 ? "Espera un minuto antes de pedir otro correo." : "No se pudo reenviar el correo.");
    else { setAviso("Te hemos enviado otro correo."); setEspera(60); }
  }

  return (
    <form className="tarjeta pila" onSubmit={(e) => void confirmar(e)} aria-labelledby="t-codigo" data-testid="alta-codigo">
      <h1 id="t-codigo">Confirma tu correo</h1>
      <p>Enviamos un mensaje a <strong>{correo}</strong>. Abre el enlace que trae o escribe aquí su código de seis cifras.</p>
      <div className="campo">
        <label htmlFor="alta-otp">Código</label>
        <CampoSecreto tipo="codigo" id="alta-otp" className="codigo-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={codigo} onChange={(e) => setCodigo(codigoDeSeisCifras(e.target.value))} />
      </div>
      {fallo ? <Aviso tipo="error">{fallo}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={ocupado || codigo.length !== 6}>{ocupado ? "Comprobando…" : "Confirmar"}</button>
      <button className="btn btn-s" type="button" disabled={espera > 0} onClick={() => void reenviar()}>{espera > 0 ? `Pedir otro correo (${espera} s)` : "Pedir otro correo"}</button>
      <button className="btn btn-s" type="button" onClick={onOtro}>Usar otro correo</button>
    </form>
  );
}

function FormularioEmpresa({ cliente, correo, onHecho }: { cliente: NonNullable<ReturnType<typeof useSesion>["cliente"]>; correo: string; onHecho: (estadoGratis: string | null) => Promise<void> }) {
  const [tipo, setTipo] = useState<TipoCuenta>("empresa");
  const [nombre, setNombre] = useState("");
  const [ident, setIdent] = useState("");
  const [pais, setPais] = useState("ES");
  const [tos, setTos] = useState(false);
  const [encargo, setEncargo] = useState(false);
  const [fallo, setFallo] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setFallo("");
    const datos: DatosEmpresa = { nombre, tipo_cuenta: tipo, identificador_fiscal: ident, pais, acepta_tos: tos, acepta_encargo: encargo };
    const p = problemaDeEmpresa(datos);
    if (p === "nombre") return setFallo(ERRORES_ALTA.nombre_no_valido!);
    if (p === "identificador") return setFallo(ERRORES_ALTA.identificador_no_valido!);
    if (p === "tos") return setFallo(ERRORES_ALTA.tos_sin_aceptar!);
    if (p === "encargo") return setFallo(ERRORES_ALTA.encargo_sin_aceptar!);
    const cfg = configuracionSupabase();
    const { data } = await cliente.auth.getSession();
    if (!cfg || !data.session) return setFallo(ERRORES_ALTA.sin_sesion!);
    setOcupado(true);
    const r = await llamarAltaPublica(data.session.access_token, datos, cfg);
    if (r.ok || r.motivo === "cuenta_con_rol") {
      await onHecho(r.estado_gratis ?? null);
      return;
    }
    setFallo(textoErrorAlta(r.motivo));
    setOcupado(false);
  }

  return (
    <form className="tarjeta pila" onSubmit={(e) => void crear(e)} aria-labelledby="t-empresa" data-testid="alta-empresa">
      <h1 id="t-empresa">Cuéntanos de quién es la cuenta</h1>
      <p className="suave">Correo confirmado: {correo}. Tú serás la persona administradora.</p>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
        <legend className="etiqueta">Tipo de cuenta</legend>
        {TIPOS_CUENTA.map((t) => (
          <label key={t.id} className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
            <input type="radio" name="tipo" value={t.id} checked={tipo === t.id} onChange={() => setTipo(t.id)} style={{ marginTop: 4 }} />
            <span><span className="negrita">{t.nombre}</span> <span className="suave pequeno">{t.ayuda}</span></span>
          </label>
        ))}
      </fieldset>
      <div className="campo">
        <label htmlFor="alta-nombre">{tipo === "autonomo" ? "Tu nombre o el de tu actividad" : "Nombre de la empresa"}</label>
        <input id="alta-nombre" required maxLength={200} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <div className="campo">
        <label htmlFor="alta-ident">{ETIQUETA_IDENTIFICADOR[tipo]}</label>
        <input id="alta-ident" required maxLength={40} autoCapitalize="characters" value={ident} onChange={(e) => setIdent(e.target.value)} />
        <span className="ayuda">Cada identificador admite una sola empresa en el plan Gratis. No lo comprobamos contra ningún registro.</span>
      </div>
      <div className="campo">
        <label htmlFor="alta-pais">País</label>
        <select id="alta-pais" value={pais} onChange={(e) => setPais(e.target.value)}>
          {PAISES.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </div>
      <label className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
        <input type="checkbox" checked={tos} onChange={(e) => setTos(e.target.checked)} style={{ marginTop: 4 }} data-testid="acepta-tos" />
        <span>
          He leído y acepto las <a href={ENLACES.terminos} target="_blank" rel="noreferrer">condiciones del servicio</a> y la <a href={ENLACES.politica} target="_blank" rel="noreferrer">política de privacidad</a>.
        </span>
      </label>
      <label className="fila" style={{ alignItems: "flex-start", gap: 10 }}>
        <input type="checkbox" checked={encargo} onChange={(e) => setEncargo(e.target.checked)} style={{ marginTop: 4 }} data-testid="acepta-encargo" />
        <span>
          Acepto el <a href={ENLACES.encargo} target="_blank" rel="noreferrer">contrato de encargo del tratamiento</a>: mi empresa es la responsable de los datos de sus personas trabajadoras y OpskrOn las trata por su cuenta.
        </span>
      </label>
      <details data-testid="resumen-encargo">
        <summary>{ACEPTA.resumenEncargoTitulo}</summary>
        <ul className="pila-s pequeno" style={{ margin: "8px 0 0", paddingLeft: 20 }}>
          {ACEPTA.resumenEncargo.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="pequeno suave">{ACEPTA.resumenEncargoNota}</p>
      </details>
      <p className="pequeno suave" style={{ margin: 0 }}>{ACEPTA.aclaracion}</p>
      {fallo ? <Aviso tipo="error">{fallo}</Aviso> : null}
      <button className="btn btn-primario" type="submit" disabled={ocupado}>{ocupado ? "Creando tu empresa…" : "Crear mi empresa"}</button>
    </form>
  );
}
