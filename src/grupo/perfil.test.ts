// Sesión de una cuenta que solo administra un grupo: api.mi_perfil le da 42501 y su perfil sale de api.grupo_perfil.
import assert from "node:assert/strict";
import { test } from "node:test";
import { debeProbarPerfilDeGrupo, pedirPerfilDeGrupo, perfilDeGrupo } from "./perfil.ts";
import { destinoPorRol, exigeSegundoFactor, puedeEntrar } from "../lib/rutas.ts";
import type { RespuestaPerfilGrupo } from "./tipos.ts";

const R = (o: Partial<RespuestaPerfilGrupo> = {}): RespuestaPerfilGrupo => ({
  usuario: "u-1", rol: "admin_grupo", mfa: true, tenant: { id: null, nombre: "Grupo Demo" }, organizacion: { id: "o-1", nombre: "Grupo Demo" }, es_administrador: true, invitaciones_pendientes: 0, tiene_empresa: false, ...o,
});

test("solo se prueba el perfil de grupo tras un 42501 y si el token no es del superadministrador", () => {
  assert.equal(debeProbarPerfilDeGrupo("42501", null), true);
  assert.equal(debeProbarPerfilDeGrupo("42501", "operario"), true);
  assert.equal(debeProbarPerfilDeGrupo("42501", "superadmin"), false);
  assert.equal(debeProbarPerfilDeGrupo(null, null), false, "un fallo de red no se confunde con una cuenta sin empresa");
  assert.equal(debeProbarPerfilDeGrupo("PGRST301", null), false);
});

test("el perfil de grupo tiene rol admin_grupo, ninguna empresa y la organización solo con segundo factor", () => {
  const p = perfilDeGrupo(R());
  assert.equal(p.rol, "admin_grupo");
  assert.equal(p.mfa, true);
  assert.deepEqual([p.sedes, p.trabajadores, p.modulos], [[], [], []]);
  assert.equal(p.tenant.id, "", "no tiene empresa");
  assert.equal(p.tenant.nombre, "Grupo Demo");
  assert.deepEqual(p.organizacion, { id: "o-1", nombre: "Grupo Demo" });
  const sin = perfilDeGrupo(R({ mfa: false, organizacion: { id: "o-1", nombre: "Grupo Demo" }, tenant: { id: null, nombre: "Grupo Demo" } }));
  assert.equal(sin.mfa, false);
  assert.equal(sin.organizacion, null, "sin segundo factor no se enseña la organización");
  assert.equal(sin.tenant.nombre, "Grupo");
});

test("esa cuenta abre sesión en /grupo, pide segundo factor y no entra en ninguna otra zona", () => {
  const p = perfilDeGrupo(R());
  assert.equal(destinoPorRol(p.rol), "/grupo");
  assert.equal(exigeSegundoFactor(p.rol), true);
  assert.equal(puedeEntrar("grupo", p.rol, false), true);
  for (const z of ["consola", "app", "plataforma"] as const) assert.equal(puedeEntrar(z, p.rol, p.trabajadores.length > 0), false, z);
});

test("pedirPerfilDeGrupo: devuelve el perfil, null si no administra ningún grupo y propaga el resto de errores", async () => {
  const llamadas: string[] = [];
  const mk = (r: () => { data?: unknown; error?: { message: string; code?: string } }) => ({ rpc: async (fn: string) => { llamadas.push(fn); const x = r(); return { data: x.data ?? null, error: x.error ?? null }; } }) as never;
  const p = await pedirPerfilDeGrupo(mk(() => ({ data: R() })));
  assert.equal(p?.rol, "admin_grupo");
  assert.deepEqual(llamadas, ["grupo_perfil"]);
  assert.equal(await pedirPerfilDeGrupo(mk(() => ({ error: { message: "Solo un administrador de grupo", code: "42501" } }))), null);
  await assert.rejects(() => pedirPerfilDeGrupo(mk(() => ({ error: { message: "caído", code: "XX000" } }))), /caído/);
});

test("una cuenta con solo una invitación de administrador tiene perfil de grupo, sin organización y sin ningún dato de empresa", () => {
  const p = perfilDeGrupo(R({ es_administrador: false, invitaciones_pendientes: 1, organizacion: null, tenant: { id: null, nombre: "Grupo" } }));
  assert.equal(p.rol, "admin_grupo");
  assert.equal(p.organizacion, null, "todavía no administra ninguna organización");
  assert.equal(p.tenant.id, "");
  assert.equal(p.tenant.nombre, "Grupo");
  assert.deepEqual([p.sedes, p.trabajadores, p.modulos], [[], [], []]);
  assert.equal(destinoPorRol(p.rol), "/grupo");
  for (const z of ["consola", "app", "plataforma"] as const) assert.equal(puedeEntrar(z, p.rol, false), false, z);
});
