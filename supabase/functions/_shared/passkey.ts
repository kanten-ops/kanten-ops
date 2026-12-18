// Lógica de la función de borde «fichaje-passkey» (llave del teléfono con WebAuthn), con sus
// dependencias inyectadas para probarla con node --test sin Deno ni Supabase. Usa
// @simplewebauthn/server (MIT, Matthew Miller) para generar y verificar; aquí solo se conecta con
// las funciones passkey_* del esquema api, que ejecuta únicamente el rol de servicio.
//
// Qué recibe OpskrOn: el reto firmado, la clave pública y el contador. La huella o el rostro que
// desbloquean la llave no salen nunca del teléfono; solo llega el bit «verificación de usuario».

export interface Deps {
  /** Llama a una función de api con el rol de servicio. */
  rpc(nombre: string, args: Record<string, unknown>): Promise<unknown>;
  generarRegistro(o: Record<string, unknown>): Promise<{ challenge: string } & Record<string, unknown>>;
  verificarRegistro(o: Record<string, unknown>): Promise<{ verified: boolean; registrationInfo?: { credential: { id: string; publicKey: Uint8Array; counter: number; transports?: string[] } } }>;
  generarAutenticacion(o: Record<string, unknown>): Promise<{ challenge: string } & Record<string, unknown>>;
  verificarAutenticacion(o: Record<string, unknown>): Promise<{ verified: boolean; authenticationInfo: { newCounter: number; userVerified: boolean } }>;
  rpID: string;
  rpName: string;
  origenes: string[];
}

export interface Respuesta { estado: number; cuerpo: Record<string, unknown> }

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
/** Lo que el navegador devuelve como challenge: el texto guardado en la base, en UTF-8 y base64url. */
export const retoEsperado = (guardado: string) => b64u(new TextEncoder().encode(guardado));

interface Contexto {
  reto_id: string; challenge: string; worker_ref: string; trabajador_id: string; sede_id: string; biometria: boolean;
  credenciales: { id: string; transportes: string[] }[];
}

export async function manejar(d: Deps, usuario: string, cuerpo: Record<string, unknown>): Promise<Respuesta> {
  try {
    switch (cuerpo.accion) {
      case "registro_opciones": {
        const c = (await d.rpc("passkey_contexto", { p_usuario: usuario, p_tipo: "registro" })) as Contexto;
        const opciones = await d.generarRegistro({
          rpName: d.rpName, rpID: d.rpID, userName: `trabajador-${c.worker_ref.slice(0, 8)}`, userDisplayName: "Trabajador",
          userID: new TextEncoder().encode(c.trabajador_id), challenge: c.challenge, attestationType: "none",
          excludeCredentials: c.credenciales.map((x) => ({ id: x.id, transports: x.transportes })),
          authenticatorSelection: { residentKey: "preferred", userVerification: c.biometria ? "required" : "preferred", authenticatorAttachment: "platform" },
        });
        return { estado: 200, cuerpo: { reto_id: c.reto_id, opciones } };
      }
      case "registro_verificar": {
        const retoId = String(cuerpo.reto_id ?? "");
        const guardado = (await d.rpc("passkey_reto_consumir", { p_reto: retoId, p_usuario: usuario, p_tipo: "registro" })) as string;
        const ctx = (await d.rpc("passkey_contexto", { p_usuario: usuario, p_tipo: "registro" })) as Contexto;
        const v = await d.verificarRegistro({
          response: cuerpo.respuesta, expectedChallenge: retoEsperado(guardado), expectedOrigin: d.origenes, expectedRPID: d.rpID,
          requireUserVerification: ctx.biometria,
        });
        if (!v.verified || !v.registrationInfo) return { estado: 400, cuerpo: { error: "No se pudo verificar la llave" } };
        const k = v.registrationInfo.credential;
        const id = await d.rpc("passkey_guardar", {
          p_usuario: usuario, p_credential_id: k.id, p_clave_publica: b64u(k.publicKey), p_contador: k.counter,
          p_transportes: k.transports ?? [], p_nombre: typeof cuerpo.nombre === "string" ? cuerpo.nombre.slice(0, 60) : "Mi teléfono",
        });
        return { estado: 200, cuerpo: { estado: "guardada", id } };
      }
      case "autenticacion_opciones": {
        const c = (await d.rpc("passkey_contexto", { p_usuario: usuario, p_tipo: "autenticacion" })) as Contexto;
        if (c.credenciales.length === 0) return { estado: 409, cuerpo: { error: "Todavía no has dado de alta una llave en este teléfono" } };
        const opciones = await d.generarAutenticacion({
          rpID: d.rpID, challenge: c.challenge, userVerification: c.biometria ? "required" : "preferred",
          allowCredentials: c.credenciales.map((x) => ({ id: x.id, transports: x.transportes })),
        });
        return { estado: 200, cuerpo: { reto_id: c.reto_id, opciones } };
      }
      case "autenticacion_verificar": {
        const retoId = String(cuerpo.reto_id ?? "");
        const respuesta = cuerpo.respuesta as { id?: string } | undefined;
        if (!respuesta?.id) return { estado: 400, cuerpo: { error: "Falta la respuesta de la llave" } };
        const guardado = (await d.rpc("passkey_reto_consumir", { p_reto: retoId, p_usuario: usuario, p_tipo: "autenticacion" })) as string;
        const cred = (await d.rpc("passkey_credencial", { p_usuario: usuario, p_credential_id: respuesta.id })) as
          { passkey_id: string; credential_id: string; clave_publica: string; contador: number; transportes: string[] };
        const ctx = (await d.rpc("passkey_contexto", { p_usuario: usuario, p_tipo: "autenticacion" })) as Contexto;
        const v = await d.verificarAutenticacion({
          response: respuesta, expectedChallenge: retoEsperado(guardado), expectedOrigin: d.origenes, expectedRPID: d.rpID,
          credential: { id: cred.credential_id, publicKey: deB64u(cred.clave_publica), counter: Number(cred.contador), transports: cred.transportes },
          requireUserVerification: ctx.biometria,
        });
        if (!v.verified) return { estado: 400, cuerpo: { error: "La llave no se pudo verificar" } };
        const p = (await d.rpc("passkey_prueba_crear", {
          p_usuario: usuario, p_passkey: cred.passkey_id, p_contador: v.authenticationInfo.newCounter, p_uv: v.authenticationInfo.userVerified,
        })) as { prueba_id: string; verificacion_usuario: boolean };
        return { estado: 200, cuerpo: { prueba_id: p.prueba_id, verificacion_usuario: p.verificacion_usuario } };
      }
      default:
        return { estado: 400, cuerpo: { error: "Acción desconocida" } };
    }
  } catch (e) {
    return { estado: 400, cuerpo: { error: e instanceof Error ? e.message : "Error" } };
  }
}
