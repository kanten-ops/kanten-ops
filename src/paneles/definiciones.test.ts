import { test } from "node:test";
import assert from "node:assert/strict";
import { IDS_WIDGET, PLANTILLAS, WIDGETS, definicion, ocultosDePlantilla, widgetsVisibles } from "./definiciones.ts";

test("todo identificador tiene una definición única y su forma es la que valida la base de datos", () => {
  assert.equal(new Set(WIDGETS.map((w) => w.id)).size, WIDGETS.length);
  assert.deepEqual([...WIDGETS.map((w) => w.id)].sort(), [...IDS_WIDGET].sort());
  for (const id of IDS_WIDGET) assert.match(id, /^[a-z0-9_]{1,40}$/);
});

test("las plantillas solo nombran widgets que existen y no repiten ninguno", () => {
  for (const p of PLANTILLAS) {
    assert.equal(new Set(p.widgets).size, p.widgets.length, p.id);
    for (const w of p.widgets) assert.ok(IDS_WIDGET.includes(w), `${p.id}: ${w}`);
  }
});

test("la plantilla general lo incluye todo y las demás ocultan algo", () => {
  assert.deepEqual(ocultosDePlantilla("general"), []);
  for (const p of PLANTILLAS.filter((x) => x.id !== "general")) assert.ok(ocultosDePlantilla(p.id).length > 0, p.id);
});

test("cada rol ve solo los widgets de su rol", () => {
  const ve = (rol: Parameters<typeof widgetsVisibles>[0]["rol"]) => widgetsVisibles({ rol, modulos: ["pausas", "rondas", "ausencias", "cuadrantes"], ocultos: [], plantilla: "general" }).map((w) => w.def.id);
  assert.deepEqual(ve("operario").sort(), ["horas", "mi_jornada", "mis_turnos"]);
  assert.ok(!ve("supervisor").includes("mi_jornada"));
  assert.ok(ve("admin_tenant").includes("terminales") && !ve("dispatcher").includes("terminales"));
});

test("un módulo no contratado sale como vista previa y nunca como activo", () => {
  const v = widgetsVisibles({ rol: "admin_tenant", modulos: [], ocultos: [], plantilla: "general" });
  const rondas = v.find((w) => w.def.id === "rondas_curso")!;
  assert.equal(rondas.estado.tipo, "sin_modulo");
  assert.equal(v.find((w) => w.def.id === "presentes")!.estado.tipo, "activo");
  for (const w of v) if (w.def.modulo) assert.equal(w.estado.tipo, "sin_modulo");
});

test("un widget oculto o fuera de la plantilla sale como vista previa, y los activos van primero", () => {
  const v = widgetsVisibles({ rol: "admin_tenant", modulos: ["pausas", "rondas", "ausencias"], ocultos: ["presentes", ...ocultosDePlantilla("servicios_profesionales")], plantilla: "servicios_profesionales" });
  assert.equal(v.find((w) => w.def.id === "presentes")!.estado.tipo, "oculto");
  assert.equal(v.find((w) => w.def.id === "mapa_sedes")!.estado.tipo, "oculto");
  const primeroNoActivo = v.findIndex((w) => w.estado.tipo !== "activo");
  assert.ok(v.slice(primeroNoActivo).every((w) => w.estado.tipo !== "activo"));
  assert.equal(v[0]!.def.id, "horas");
});

test("el módulo declarado de cada widget es uno que existe en el menú de la consola", async () => {
  const { ENTRADAS_CONSOLA } = await import("../lib/navegacion.ts");
  const conocidos = new Set<string | undefined>([...ENTRADAS_CONSOLA.map((e) => e.modulo), "ausencias", "cuadrantes"]);
  for (const w of WIDGETS) if (w.modulo) assert.ok(conocidos.has(w.modulo), `${w.id}: ${w.modulo}`);
  assert.equal(definicion("mis_turnos").modulo, "cuadrantes");
});
