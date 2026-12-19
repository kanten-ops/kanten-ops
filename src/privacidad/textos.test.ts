import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CAPA_CORTA, ALTA_ACEPTACIONES, CAPA_COMPLETA, DERECHOS, ENLACES, PUNTOS_TRABAJADOR, SECCIONES, VERSION_INFORMACION, rellenar, todosLosTextos } from "./textos.ts";

const raiz = join(import.meta.dirname, "..", "..");
const leer = (...r: string[]) => readFileSync(join(raiz, ...r), "utf8");

test("los textos van en castellano llano: sin guiones parentéticos ni rayas, sin marcadores sin rellenar", () => {
  for (const t of todosLosTextos()) {
    assert.ok(!/[\u2014\u2013]/.test(t), `raya en: ${t.slice(0, 60)}`);
    assert.ok(!/ - /.test(t), `guion parentético en: ${t.slice(0, 60)}`);
    // Los únicos marcadores permitidos son {empresa} y {fecha}, que se rellenan al pintar.
    for (const m of t.match(/\{(\w+)\}/g) ?? []) assert.ok(["{empresa}", "{fecha}"].includes(m), `marcador desconocido ${m}`);
  }
});

test("la capa corta del acceso y del alta dice quién es responsable de qué", () => {
  const acceso = CAPA_CORTA.acceso.lineas.join(" ");
  assert.match(acceso, /esa empresa es la responsable de los datos de tu trabajo/);
  assert.match(acceso, /OpskrOn los trata por su cuenta/);
  assert.match(acceso, /OpskrOn es la responsable de los datos de tu cuenta de acceso, de la facturación y de la seguridad/);
  const alta = CAPA_CORTA.alta.lineas.join(" ");
  assert.match(alta, /responsables del tratamiento/);
  assert.match(alta, /OpskrOn actúa como encargada/);
  assert.match(alta, /OpskrOn es la responsable de los datos de tu cuenta, de la facturación y de la seguridad/);
  assert.match(CAPA_CORTA.invitacion.lineas.join(" "), /Tu empresa es la responsable/);
});

test("los enlaces llevan a la capa completa de la app, a la política del sitio y al contrato de encargo", () => {
  assert.equal(ENLACES.capaCompleta, "/privacidad");
  assert.match(ENLACES.politica, /\/es\/legal\/privacidad$/);
  assert.match(ENLACES.terminos, /\/es\/legal\/terminos$/);
  assert.match(ENLACES.encargo, /\/es\/legal\/encargo$/);
});

test("la aceptación del alta separa las condiciones del contrato de encargo y resume sus cláusulas", () => {
  assert.ok(ALTA_ACEPTACIONES.resumenEncargo.length >= 6);
  assert.match(ALTA_ACEPTACIONES.resumenEncargo.join(" "), /instrucciones documentadas/);
  assert.match(ALTA_ACEPTACIONES.resumenEncargo.join(" "), /brecha/);
  assert.match(ALTA_ACEPTACIONES.aclaracion, /por separado/);
});

test("la pantalla de la persona cuenta lo que el producto hace de verdad y a quién dirigirse", () => {
  const por = (id: string) => PUNTOS_TRABAJADOR.find((p) => p.id === id)!.texto;
  assert.match(por("posicion"), /solo en el instante de fichar/);
  assert.match(por("posicion"), /No hay seguimiento continuo/);
  assert.match(por("posicion"), /no la conserva/);
  assert.match(por("foto"), /opcional/);
  assert.match(por("foto"), /No se usa reconocimiento facial/);
  assert.match(por("foto"), /entre 7 y 365 días/);
  assert.match(por("sinred"), /cifrado en tu móvil/);
  assert.match(por("no"), /No te seguimos por el mapa/);
  assert.match(por("no"), /No tomamos decisiones automáticas/);
  assert.match(por("derechos"), /{empresa} es la responsable, a ella se dirige tu petición/);
  assert.match(por("derechos"), /en un mes como máximo/);
  assert.match(por("derechos"), /Agencia Española de Protección de Datos/);
  assert.match(por("quien"), /{empresa} es la responsable/);
});

test("la lectura no es un consentimiento y el texto lo dice; ningún texto pide consentir", () => {
  assert.match(PUNTOS_TRABAJADOR.find((p) => p.id === "base")!.texto, /No es un consentimiento/);
  for (const t of todosLosTextos()) {
    if (!/consentimiento|consiento|consentir/i.test(t)) continue;
    assert.ok(/\bno\b[^.]*consent|consent[^.]*\bno\b/i.test(t) || /Base jurídica y consentimiento/.test(t), `habla de consentimiento sin negarlo: ${t.slice(0, 80)}`);
    assert.ok(!/doy mi consentimiento|consiento|acepto el tratamiento|autorizo/i.test(t), `pide un consentimiento: ${t.slice(0, 80)}`);
  }
});

test("la capa completa trae todo lo que la pantalla corta promete", () => {
  const ids = SECCIONES.map((s) => s.id);
  for (const id of ["responsables", "datos", "posicion", "foto", "sinred", "no", "plazos", "destinatarios", "derechos", "base", "dispositivo"]) assert.ok(ids.includes(id), `falta ${id}`);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(CAPA_COMPLETA.version, new RegExp(VERSION_INFORMACION.replace(/\./g, "\\.")));
  const dev = SECCIONES.find((s) => s.id === "derechos")!.parrafos.join(" ");
  assert.match(dev, /Cuenta, Mis derechos/);
  assert.match(dev, /un mes como máximo/);
  assert.equal(DERECHOS.length, 6);
});

test("{empresa} se rellena con el nombre de la empresa y, sin nombre, con una fórmula neutra", () => {
  assert.equal(rellenar("{empresa} decide.", { empresa: "Limpiezas Aurora S.L." }), "Limpiezas Aurora S.L. decide.");
  assert.equal(rellenar("{empresa} decide.", { empresa: "  " }), "Tu empresa decide.");
  assert.equal(rellenar("Antes del {fecha}.", { fecha: "1 de enero de 2027" }), "Antes del 1 de enero de 2027.");
});

test("la versión del texto está en el formato esperado y coincide con la que siembran los recorridos de navegador", () => {
  assert.match(VERSION_INFORMACION, /^\d{4}-\d{2}-\d{2}\.\d+$/);
  assert.ok(leer("scripts", "e2e", "lectura-informacion.sql").includes(`'${VERSION_INFORMACION}'`), "scripts/e2e/lectura-informacion.sql tiene otra versión: al subir la del texto hay que subirla también ahí");
});

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)]));
}

test("nada de la información sobre datos ni de los derechos se guarda en el navegador", () => {
  const propios = [...archivos(join(raiz, "src", "privacidad")), ...archivos(join(raiz, "src", "componentes", "privacidad")), join(raiz, "src", "app", "privacidad", "page.tsx"),
    join(raiz, "src", "app", "app", "datos", "page.tsx"), join(raiz, "src", "app", "app", "cuenta", "derechos", "page.tsx"), join(raiz, "src", "app", "consola", "privacidad", "page.tsx")]
    .filter((f) => !f.endsWith(".test.ts"));
  assert.ok(propios.length >= 9);
  for (const f of propios) {
    const t = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "");
    assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|Dexie|caches\./.test(t), `${f} usa almacenamiento del navegador`);
  }
});

test("la PWA y la app muestran lo mismo: el texto no depende de la plataforma", () => {
  assert.ok(!/esContenedor|NEXT_PUBLIC_OPS_APP|isNativePlatform/.test(leer("src", "privacidad", "textos.ts")));
  // La única diferencia es el canal que se anota con la lectura, y solo en esta pantalla.
  const usos = archivos(join(raiz, "src", "componentes", "privacidad")).filter((f) => /esContenedor/.test(readFileSync(f, "utf8")));
  assert.deepEqual(usos.map((f) => f.split("/").pop()), ["InformacionDatos.tsx"]);
});
