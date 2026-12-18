import assert from "node:assert/strict";
import { test } from "node:test";
import { manejar, retoEsperado, type Deps } from "./passkey.ts";

function deps(sobre: Partial<Deps> = {}) {
  const llamadas: string[] = [];
  const d: Deps = {
    rpc: async (n) => {
      llamadas.push(n);
      if (n === "passkey_contexto") return { reto_id: "r1", challenge: "reto-guardado", worker_ref: "abcdefgh-0000", trabajador_id: "t1", sede_id: "s1", biometria: true, credenciales: [{ id: "c1", transportes: ["internal"] }] };
      if (n === "passkey_reto_consumir") return "reto-guardado";
      if (n === "passkey_credencial") return { passkey_id: "p1", credential_id: "c1", clave_publica: "AQID", contador: 3, transportes: ["internal"] };
      if (n === "passkey_prueba_crear") return { prueba_id: "pr1", verificacion_usuario: true };
      if (n === "passkey_guardar") return "id-llave";
      throw new Error("rpc inesperada " + n);
    },
    generarRegistro: async (o) => ({ challenge: "x", ...o }),
    verificarRegistro: async () => ({ verified: true, registrationInfo: { credential: { id: "c9", publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ["internal"] } } }),
    generarAutenticacion: async (o) => ({ challenge: "x", ...o }),
    verificarAutenticacion: async () => ({ verified: true, authenticationInfo: { newCounter: 4, userVerified: true } }),
    rpID: "localhost", rpName: "OpskrOn", origenes: ["http://localhost:3200"], ...sobre,
  };
  return { d, llamadas };
}

test("el reto esperado es el texto guardado en UTF-8 y base64url", () => {
  assert.equal(retoEsperado("reto-guardado"), Buffer.from("reto-guardado").toString("base64url"));
});

test("registro: opciones exigen verificación de usuario si la política lo pide, y guardar usa la clave pública", async () => {
  const { d, llamadas } = deps();
  const o = await manejar(d, "u1", { accion: "registro_opciones" });
  assert.equal(o.estado, 200);
  assert.equal(((o.cuerpo.opciones as { authenticatorSelection: { userVerification: string } }).authenticatorSelection).userVerification, "required");
  const v = await manejar(d, "u1", { accion: "registro_verificar", reto_id: "r1", respuesta: {}, nombre: "Mi móvil" });
  assert.equal(v.estado, 200);
  assert.ok(llamadas.includes("passkey_guardar"));
});

test("autenticación: devuelve la prueba solo si la verificación pasa", async () => {
  const { d } = deps();
  const ok = await manejar(d, "u1", { accion: "autenticacion_verificar", reto_id: "r1", respuesta: { id: "c1" } });
  assert.deepEqual(ok.cuerpo, { prueba_id: "pr1", verificacion_usuario: true });
  const { d: d2, llamadas } = deps({ verificarAutenticacion: async () => ({ verified: false, authenticationInfo: { newCounter: 0, userVerified: false } }) });
  const mal = await manejar(d2, "u1", { accion: "autenticacion_verificar", reto_id: "r1", respuesta: { id: "c1" } });
  assert.equal(mal.estado, 400);
  assert.ok(!llamadas.includes("passkey_prueba_crear"));
});

test("un fallo de la base o de la verificación se devuelve como error, sin lanzar", async () => {
  const { d } = deps({ verificarAutenticacion: async () => { throw new Error("Signature is invalid"); } });
  const r = await manejar(d, "u1", { accion: "autenticacion_verificar", reto_id: "r1", respuesta: { id: "c1" } });
  assert.equal(r.estado, 400);
  assert.match(String(r.cuerpo.error), /invalid/);
  assert.equal((await manejar(d, "u1", { accion: "otra" })).estado, 400);
});
