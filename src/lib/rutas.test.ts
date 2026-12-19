import assert from "node:assert/strict";
import { test } from "node:test";
import { destinoPorRol, exigeSegundoFactor, puedeEntrar } from "./rutas.ts";

test("cada rol va a su pantalla", () => {
  assert.equal(destinoPorRol("operario"), "/app");
  assert.equal(destinoPorRol("supervisor"), "/consola/planificacion");
  assert.equal(destinoPorRol("dispatcher"), "/consola/coordinacion");
  assert.equal(destinoPorRol("admin_tenant"), "/consola/planificacion");
  assert.equal(destinoPorRol("superadmin"), "/plataforma/empresas");
  assert.equal(destinoPorRol("admin_grupo"), "/grupo");
  assert.equal(destinoPorRol(null), "/acceso");
});

test("la cuenta que solo administra un grupo entra únicamente en la zona de grupo", () => {
  assert.equal(puedeEntrar("grupo", "admin_grupo", false), true);
  for (const zona of ["consola", "app", "plataforma"] as const) {
    assert.equal(puedeEntrar(zona, "admin_grupo", false), false, zona);
    assert.equal(puedeEntrar(zona, "admin_grupo", true), false, `${zona} con ficha`);
  }
});

test("la consola no es para el operario y la app necesita ficha de trabajador", () => {
  assert.equal(puedeEntrar("consola", "operario", true), false);
  assert.equal(puedeEntrar("consola", "supervisor", false), true);
  assert.equal(puedeEntrar("app", "operario", true), true);
  assert.equal(puedeEntrar("app", "admin_tenant", false), false);
  assert.equal(puedeEntrar("app", "supervisor", true), true);
  assert.equal(puedeEntrar("consola", "superadmin", false), false);
  assert.equal(puedeEntrar("app", null, true), false);
  assert.equal(puedeEntrar("plataforma", "superadmin", false), true);
  assert.equal(puedeEntrar("plataforma", "admin_tenant", true), false);
});

test("la vista de grupo es de cualquier cuenta de empresa y nunca de la plataforma ni de quien no tiene sesión", () => {
  for (const rol of ["operario", "supervisor", "dispatcher", "admin_tenant"] as const) assert.equal(puedeEntrar("grupo", rol, false), true, rol);
  assert.equal(puedeEntrar("grupo", "superadmin", false), false);
  assert.equal(puedeEntrar("grupo", null, false), false);
  assert.equal(puedeEntrar("grupo", undefined, true), false);
});

test("solo el administrador del cliente exige segundo factor", () => {
  assert.equal(exigeSegundoFactor("admin_tenant"), true);
  assert.equal(exigeSegundoFactor("superadmin"), true);
  assert.equal(exigeSegundoFactor("admin_grupo"), true);
  assert.equal(exigeSegundoFactor("supervisor"), false);
  assert.equal(exigeSegundoFactor(null), false);
});
