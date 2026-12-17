import assert from "node:assert/strict";
import { test } from "node:test";
import { destinoPorRol, exigeSegundoFactor, puedeEntrar } from "./rutas.ts";

test("cada rol va a su pantalla", () => {
  assert.equal(destinoPorRol("operario"), "/app");
  assert.equal(destinoPorRol("supervisor"), "/consola/planificacion");
  assert.equal(destinoPorRol("dispatcher"), "/consola/planificacion");
  assert.equal(destinoPorRol("admin_tenant"), "/consola/planificacion");
  assert.equal(destinoPorRol("superadmin"), "/plataforma/importar");
  assert.equal(destinoPorRol(null), "/acceso");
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

test("solo el administrador del cliente exige segundo factor", () => {
  assert.equal(exigeSegundoFactor("admin_tenant"), true);
  assert.equal(exigeSegundoFactor("superadmin"), true);
  assert.equal(exigeSegundoFactor("supervisor"), false);
  assert.equal(exigeSegundoFactor(null), false);
});
