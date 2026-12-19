#!/usr/bin/env node
// Lista los datos del titular y de contacto que aún no se han rellenado. No toca nada y termina siempre con código 0:
// no rompe la compilación ni las pruebas. Uso: npm run pendientes
// Un campo está pendiente si está vacío o empieza por «por completar». Los campos opcionales vacíos no cuentan.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
export const OBLIGATORIOS = {
  "src/datos/entidad.json": ["razonSocial", "idFiscal", "domicilio", "registro", "correoPrivacidad", "correoContacto"],
};
export const esPendiente = (v) => typeof v !== "string" || v.trim() === "" || v.trim().toLowerCase().startsWith("por completar");

/** Campos pendientes de un objeto de datos: devuelve las claves obligatorias sin rellenar. */
export function pendientes(datos, claves) {
  return claves.filter((k) => esPendiente(datos[k]));
}

export function recoger(raiz = SITIO) {
  const salida = [];
  for (const [archivo, claves] of Object.entries(OBLIGATORIOS)) {
    const datos = JSON.parse(readFileSync(join(raiz, archivo), "utf8"));
    for (const k of pendientes(datos, claves)) salida.push({ archivo, campo: k });
  }
  const c = JSON.parse(readFileSync(join(raiz, "src/datos/contacto.json"), "utf8"));
  for (const [grupo, claves] of [["whatsapp", ["numero", "internacional"]], ["telefono", ["numero", "tel"]], ["correos", ["ventas", "soporte", "info", "seguridad"]]]) {
    for (const k of claves) if (esPendiente(c[grupo]?.[k])) salida.push({ archivo: "src/datos/contacto.json", campo: `${grupo}.${k}` });
  }
  return salida;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const lista = recoger();
  if (!lista.length) console.log("Pendientes: ninguno. Todos los datos del titular y de contacto están rellenos.");
  else {
    console.log(`Pendientes antes de la apertura comercial: ${lista.length}`);
    for (const p of lista) console.log(`  - ${p.archivo}: ${p.campo}`);
    console.log("Las páginas legales muestran «[por completar antes de la apertura comercial]» en esas líneas.");
  }
  const horario = JSON.parse(readFileSync(join(SITIO, "src/datos/contacto.json"), "utf8")).horario;
  console.log(`Horario de atención: ${horario?.trim() ? horario : "sin definir (el sitio no muestra horas y dice «Te respondemos el siguiente día hábil»)"}.`);
}
