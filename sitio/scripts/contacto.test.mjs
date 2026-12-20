// Pruebas de los canales de contacto, la agenda sin servidor, el contrato de encargo, los datos pendientes del titular,
// security.txt, los casos de precio, el estado por función, la FAQ y la página del registro de jornada. Sin red ni almacenamiento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { contacto, correo, correoVentas, enlaceAgenda, enlaceCorreo, enlaceLlamada, enlaceWhatsapp, horario } from "../src/lib/contacto.ts";
import { construirMensaje, describirFranja, validarAgenda } from "../src/lib/agenda.ts";
import { calcular } from "../src/lib/calculo.ts";
import { crearLegal, TEXTO_PENDIENTE } from "../src/lib/legal.ts";
import { esPendiente, pendientes, recoger } from "./pendientes.mjs";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const leer = (r) => readFileSync(join(SITIO, r), "utf8");
const json = (r) => JSON.parse(leer(r));
const msg = json("messages/es.json");
const precios = json("src/datos/precios.json");

test("contacto.json es el único sitio de los datos de contacto y trae los canales pedidos", () => {
  assert.equal(contacto.whatsapp.numero, "+34 607 90 92 02");
  assert.equal(contacto.whatsapp.internacional, "34607909202");
  assert.deepEqual(contacto.correos, { ventas: "ventas@opskron.com", soporte: "soporte@opskron.com", info: "info@opskron.com", seguridad: "seguridad@opskron.com" });
  assert.equal(contacto.telefono.tel, "+34607909202");
  for (const c of Object.values(contacto.correos)) assert.ok(correo(c), c);
  assert.equal(correo("sin arroba"), null);
  // Sin horario en el JSON no hay horas en ninguna parte y se dice solo «Te respondemos el siguiente día hábil».
  assert.equal(horario, null);
  assert.equal(msg.contacto.respuesta, "Te respondemos el siguiente día hábil.");
  // Ningún componente ni página escribe el número o las direcciones a mano: salen del JSON.
  for (const f of ["src/componentes/BloqueContacto.tsx", "src/componentes/FormularioAgenda.tsx", "src/app/[locale]/demo/page.tsx", "src/componentes/Bloques.tsx", "src/lib/contacto.ts"]) assert.doesNotMatch(leer(f), /607 ?90|34607909202|@opskron\.com/, f);
  assert.doesNotMatch(JSON.stringify(msg.contacto), /607 ?90|34607909202|@opskron\.com|\b\d{1,2}:\d{2}\b|lunes|viernes/i, "los textos no llevan números, direcciones ni horas");
});

test("los enlaces de WhatsApp, correo y llamada se arman bien y no necesitan scripts", () => {
  const saludo = msg.contacto.saludoWhatsapp.replace("{marca}", "Marca de ejemplo");
  const wa = enlaceWhatsapp(saludo);
  assert.ok(wa.startsWith("https://wa.me/34607909202?text="));
  assert.equal(decodeURIComponent(wa.split("?text=")[1]), saludo);
  assert.equal(enlaceWhatsapp(""), "https://wa.me/34607909202");
  assert.equal(enlaceCorreo("ventas@opskron.com"), "mailto:ventas@opskron.com");
  assert.equal(enlaceCorreo("ventas@opskron.com", "Hola & adiós", "Línea 1\r\nLínea 2"), "mailto:ventas@opskron.com?subject=Hola%20%26%20adi%C3%B3s&body=L%C3%ADnea%201%0D%0AL%C3%ADnea%202");
  assert.equal(enlaceLlamada(), "tel:+34607909202");
  assert.equal(correoVentas(null), "ventas@opskron.com");
  assert.equal(correoVentas("otro@prueba.invalid"), "otro@prueba.invalid", "OPS_CONTACTO sobrescribe el destino solo en las pruebas");
  // El componente no hace peticiones: enlaces normales, sin fetch ni scripts, y los externos con noopener.
  const bloque = leer("src/componentes/BloqueContacto.tsx");
  assert.doesNotMatch(bloque, /fetch\(|XMLHttpRequest|sendBeacon|<script|localStorage|sessionStorage|document\.cookie|useEffect/);
  assert.match(bloque, /rel: "noopener noreferrer"/);
  for (const k of ["whatsapp", "soporte", "info", "ventas", "llamada"]) assert.match(bloque, new RegExp(k));
});

const ag = msg.agenda;
const textos = { ...ag.mensaje, canales: ag.canales, intereses: ag.intereses };
const datos = { nombre: "Persona de Ejemplo", empresa: "Limpiezas de Ejemplo", interes: "otro-modelo", canal: "videollamada", franjas: [{ fecha: "2027-01-05", hora: "10:30" }, { fecha: "2027-01-07", hora: "16:00" }, { fecha: "", hora: "" }] };

test("el formulario de agenda arma el mensaje con los datos, sin guardar nada", () => {
  assert.equal(describirFranja({ fecha: "2027-01-05", hora: "10:30" }), "martes 5 de enero de 2027 a las 10:30");
  assert.equal(describirFranja({ fecha: "2027-02-30", hora: "10:30" }), null, "una fecha imposible no vale");
  assert.equal(describirFranja({ fecha: "2027-01-05", hora: "25:00" }), null);
  assert.equal(describirFranja({ fecha: "", hora: "10:30" }), null);
  const { asunto, cuerpo } = construirMensaje(datos, textos);
  assert.match(asunto, /Persona de Ejemplo/);
  for (const x of ["Nombre: Persona de Ejemplo", "Empresa: Limpiezas de Ejemplo", "Me interesa: Otro modelo de contratación", "Canal preferido: Videollamada", "1. martes 5 de enero de 2027 a las 10:30", "2. jueves 7 de enero de 2027 a las 16:00", "horas son de España peninsular"]) assert.ok(cuerpo.includes(x), `falta «${x}»`);
  assert.ok(!cuerpo.includes("3. "), "las franjas vacías no salen");
  // Correo de ventas: mailto con asunto y cuerpo.
  const c = enlaceAgenda("correo", { asunto, cuerpo }, "ventas@opskron.com", contacto);
  assert.ok(c.href.startsWith("mailto:ventas@opskron.com?subject="));
  assert.equal(decodeURIComponent(c.href.split("&body=")[1]), cuerpo);
  // WhatsApp: wa.me con el número del JSON y el mensaje entero.
  const w = enlaceAgenda("whatsapp", { asunto, cuerpo }, "ventas@opskron.com", contacto);
  assert.ok(w.href.startsWith("https://wa.me/34607909202?text="));
  assert.ok(decodeURIComponent(w.href.split("?text=")[1]).includes("Nombre: Persona de Ejemplo"));
  // Texto de usuario con saltos de línea o controles no rompe el asunto.
  assert.ok(!construirMensaje({ ...datos, nombre: "Ana\r\nBcc: x@y.z" }, textos).asunto.includes("\n"));
  // Validación: nombre, interés y al menos una franja válida.
  assert.deepEqual(validarAgenda(datos), {});
  assert.deepEqual(Object.keys(validarAgenda({ ...datos, nombre: "", interes: "", franjas: [{ fecha: "", hora: "" }] })).sort(), ["franjas", "interes", "nombre"]);
  // Nada se guarda ni se envía por red: ni en el formulario ni en la lógica.
  for (const f of ["src/componentes/FormularioAgenda.tsx", "src/lib/agenda.ts", "src/lib/contacto.ts"]) assert.doesNotMatch(leer(f), /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|action=/, f);
  assert.match(leer("src/componentes/FormularioAgenda.tsx"), /ev\.preventDefault\(\); \/\/ El formulario nunca envía nada por red/);
  // El texto de la página dice claramente que se abre tu aplicación de correo o de WhatsApp.
  assert.match(ag.intro, /se abre tu aplicación de correo o de WhatsApp/);
  assert.match(ag.aviso, /se abre tu aplicación de correo o de WhatsApp/);
  assert.match(ag.listoTexto, /No se envía nada hasta que lo mandes tú/);
  assert.match(msg.contacto.privacidad, /Nada sale de esta página hasta que pulsas un enlace/);
  assert.equal(msg.contacto.otroModelo.texto, "Licencia sin pagos recurrentes, instalación a medida, varias empresas o hardware por proyecto: contacta con nosotros y agendamos.");
  assert.equal(msg.contacto.otroModelo.titulo, "¿Te interesa otro modelo de contratación?");
});

test("security.txt cumple el formato de la RFC 9116 y la página de seguridad lo menciona", () => {
  assert.ok(existsSync(join(SITIO, "public/.well-known/security.txt")));
  const t = leer("public/.well-known/security.txt");
  assert.match(t, /^Contact: mailto:seguridad@opskron\.com$/m);
  const exp = t.match(/^Expires: (.+)$/m)?.[1];
  assert.ok(exp && !Number.isNaN(Date.parse(exp)), "Expires válido");
  assert.ok(Date.parse(exp) > Date.parse("2026-12-19") && Date.parse(exp) - Date.parse("2026-12-19") < 366 * 864e5, "caduca en menos de un año");
  assert.equal(contacto.correos.seguridad, "seguridad@opskron.com");
  const pag = leer("src/app/[locale]/seguridad-privacidad/page.tsx");
  assert.match(pag, /\.well-known\/security\.txt/);
  assert.match(pag, /contacto\.correos\.seguridad/);
  assert.match(msg.seguridad.avisoVulnTexto, /security\.txt/);
});

test("el contrato de encargo es un borrador con versión, aviso de una línea y los campos del proveedor por completar", () => {
  const e = json("src/datos/entidad.json");
  const L = crearLegal(e).encargo;
  const p = msg.legal.paginas.encargo;
  assert.equal(p.version, "Versión borrador-2026-12-19");
  assert.equal(p.aviso, "Borrador sujeto a revisión jurídica: no se firma tal como está.");
  assert.ok(!p.aviso.includes("\n"));
  const texto = JSON.stringify(L);
  assert.match(texto, /Versión borrador-2026-12-19/);
  // Las quince cláusulas y los cinco anexos.
  const titulos = L.map((s) => s.h);
  for (let n = 1; n <= 15; n++) assert.ok(titulos.some((h) => h.startsWith(`${n}. `)), `falta la cláusula ${n}`);
  for (const a of ["I", "II", "III", "IV", "V"]) assert.ok(titulos.some((h) => h.startsWith(`Anexo ${a}.`)), `falta el anexo ${a}`);
  // Campos del proveedor: «por completar» mientras el titular no exista; los de la empresa cliente, entre corchetes.
  const partes = L.find((s) => s.h === "Partes");
  for (const et of ["Denominación social", "Identificación fiscal", "Domicilio", "Datos registrales", "Representante", "Contacto de privacidad y de brechas"]) {
    const fila = partes.datos.find((d) => d.etiqueta === et);
    assert.ok(fila, et);
    assert.equal(fila.valor, TEXTO_PENDIENTE, et);
  }
  for (const c of ["[empresa_nombre]", "[empresa_cif]", "[empresa_domicilio]", "[empresa_representante]", "[servicio_descripcion]", "[contrato_principal]"]) assert.ok(texto.includes(c), c);
  assert.ok((texto.match(/\[por completar antes de la apertura comercial\]/g) ?? []).length >= 8);
  // Con el titular completo los campos del proveedor salen con sus datos reales.
  const lleno = crearLegal({ ...e, razonSocial: "Sociedad de Ejemplo S.L.", idFiscal: "B00000000", domicilio: "Calle de Ejemplo 1", registro: "Registro de Ejemplo", correoPrivacidad: "privacidad@ejemplo.test", representante: "Persona de Ejemplo, administradora" }).encargo.find((s) => s.h === "Partes").datos;
  assert.equal(lleno[0].valor, "Sociedad de Ejemplo S.L.");
  assert.equal(lleno[4].valor, "Persona de Ejemplo, administradora");
  // Fuentes con su marca, dudas para la revisión jurídica y sin lenguaje que el sitio no puede afirmar.
  assert.ok(L.find((s) => s.h === "Fuentes y marcas").lista.every((x) => /Marca (V|R|NV)\.$/.test(x)));
  assert.ok(L.some((s) => s.h === "Dudas para la revisión jurídica"));
  assert.doesNotMatch(texto, /inmutable|certificad|cumple la ley|garantiza el cumplimiento|le garantiza|homologad/i);
  // Está en las páginas, la navegación legal (pie) y el sitemap.
  assert.ok(msg.pie.columnas.some((c) => c.enlaces.some((x) => x.href === "legal/encargo")));
  assert.match(leer("scripts/paginas.mjs"), /"\/es\/legal\/encargo\/"/);
  assert.match(leer("src/app/[locale]/legal/[pagina]/page.tsx"), /aviso-borrador/);
});

test("npm run pendientes lista los campos sin rellenar y no rompe nada", () => {
  assert.equal(esPendiente(""), true);
  assert.equal(esPendiente("por completar"), true);
  assert.equal(esPendiente("Por completar el dato"), true);
  assert.equal(esPendiente("B12345678"), false);
  assert.deepEqual(pendientes({ a: "x", b: "por completar", c: "" }, ["a", "b", "c"]), ["b", "c"]);
  const lista = recoger();
  const e = json("src/datos/entidad.json");
  for (const k of ["razonSocial", "idFiscal", "domicilio", "registro", "correoPrivacidad", "correoContacto"]) assert.equal(lista.some((x) => x.archivo === "src/datos/entidad.json" && x.campo === k), esPendiente(e[k]), k);
  assert.ok(!lista.some((x) => x.archivo === "src/datos/contacto.json"), "el contacto está completo");
  const r = spawnSync("node", ["scripts/pendientes.mjs"], { cwd: SITIO, encoding: "utf8" });
  assert.equal(r.status, 0, "siempre termina bien");
  assert.match(r.stdout, /Pendientes antes de la apertura comercial: \d+/);
  assert.match(r.stdout, /razonSocial/);
  assert.match(r.stdout, /Horario de atención: sin definir/);
  assert.equal(json("package.json").scripts.pendientes, "node scripts/pendientes.mjs");
  assert.doesNotMatch(JSON.stringify(json("package.json").scripts.build + json("package.json").scripts.prebuild + json("package.json").scripts.postbuild), /pendientes/, "no forma parte de la compilación");
});

test("los casos de uso salen de precios.json y calculo.ts: cifras exactas, IVA aparte y pago anual", () => {
  const casos = Object.fromEntries(msg.precios.casos.map((c) => [c.id, c]));
  assert.deepEqual(Object.keys(casos).sort(), ["autonomo", "limpieza", "mantenimiento", "vigilancia"]);
  assert.deepEqual([casos.limpieza.trabajadores, casos.vigilancia.trabajadores, casos.mantenimiento.trabajadores, casos.autonomo.trabajadores], [25, 40, 12, 1]);
  const t = (c, m) => calcular(precios, c.plan, m, c.trabajadores, []);
  // Cifras exactas con los precios publicados (Completo 5,20 €, mínimo 29 €).
  assert.equal(t(casos.limpieza, "mensual").total, 130);
  assert.equal(t(casos.limpieza, "anual").total, 1300);
  assert.equal(t(casos.vigilancia, "mensual").total, 208);
  assert.equal(t(casos.vigilancia, "anual").total, 2080);
  assert.equal(t(casos.mantenimiento, "mensual").total, 62.4);
  assert.equal(t(casos.mantenimiento, "anual").total, 624);
  assert.equal(t(casos.autonomo, "mensual").total, 29, "un autónomo paga el mínimo de 29 €");
  assert.equal(t(casos.autonomo, "mensual").ajuste, 23.8);
  assert.equal(t(casos.autonomo, "anual").total, 290);
  assert.equal(precios.minimoMes.completo, 29);
  // Cada módulo del caso existe y el plan del caso es el más alto entre sus módulos.
  const rango = ["esencial", "profesional", "completo"];
  for (const c of Object.values(casos)) {
    const mods = c.modulos.map((id) => msg.producto.modulos.find((m) => m.id === id));
    assert.ok(mods.every(Boolean), c.id);
    assert.equal(rango[Math.max(...mods.map((m) => rango.indexOf(m.plan.toLowerCase())))], c.plan, `${c.id}: plan que cubre todos sus módulos`);
  }
  // El componente calcula, no escribe cifras, y se muestra en la portada y en precios.
  const comp = leer("src/componentes/CasosDePrecio.tsx");
  assert.match(comp, /calcular\(precios, c\.plan, "mensual"/);
  assert.match(comp, /calcular\(precios, c\.plan, "anual"/);
  assert.doesNotMatch(comp, /\b(130|208|1\.?300|2\.?080|62,4)\b/);
  assert.match(leer("src/app/[locale]/page.tsx"), /<CasosDePrecio/);
  assert.match(leer("src/app/[locale]/precios/page.tsx"), /<CasosDePrecio/);
  assert.match(comp, /hardwareEnlace/);
  assert.match(msg.precios.casosTexto, /sin IVA|IVA se suma aparte/);
});

test("la web pública no se divulga a sí misma lo pendiente: sin «en desarrollo», «todavía no», «aún no», «en curso», «planificado» ni rótulos de estado", () => {
  const FRASES = /en desarrollo|todav[ií]a no|a[uú]n no\b|en curso|planificad[oa]\b|por definir|no probad|sin probar|siguiente fase|pr[oó]ximamente|tel[eé]fonos reales|lectores reales|placas reales/i;
  const textos = { "messages/es.json": json("messages/es.json"), "src/datos/asistente.json": json("src/datos/asistente.json") };
  const dir = join(SITIO, "src/datos/paginas");
  for (const t of ["producto", "captura", "servicio"]) for (const f of readdirSync(join(dir, t)).filter((x) => x.endsWith(".json"))) textos[`paginas/${t}/${f}`] = JSON.parse(readFileSync(join(dir, t, f), "utf8"));
  const legal = crearLegal(json("src/datos/entidad.json"));
  textos["legal.ts"] = legal;
  const recorrer = (n, ruta, f) => {
    if (typeof n === "string") { if (FRASES.test(n)) assert.fail(`${f}${ruta}: «${n.slice(0, 120)}»`); }
    else if (Array.isArray(n)) n.forEach((x, i) => recorrer(x, `${ruta}[${i}]`, f));
    else if (n && typeof n === "object") for (const [k, v] of Object.entries(n)) {
      assert.ok(!(k === "estado" && ["planificado", "en-desarrollo"].includes(v)), `${f}${ruta}: rótulo de estado «${v}»`);
      recorrer(v, `${ruta}.${k}`, f);
    }
  };
  for (const [f, d] of Object.entries(textos)) recorrer(d, "", f);
  // No queda la tabla pública de estado por función, ni la hoja de ruta de normas, ni los rótulos de estado de componente.
  const m = textos["messages/es.json"];
  assert.equal(m.estado, undefined);
  assert.equal(m.seguridad.normas, undefined);
  assert.equal(m.detalle.estados, undefined);
  assert.equal(m.detalle.estadoNota, undefined);
  assert.ok(!existsSync(join(SITIO, "src/componentes/EstadoPorFuncion.tsx")));
  assert.ok(!existsSync(join(SITIO, "src/datos/paginas/captura/puente-cuadrilla.json")), "lo que no existe en el producto no se lista");
  assert.doesNotMatch(leer("src/componentes/Detalle.tsx"), /d\.estados|estadoNota|pildora ambar/);
  // Lo que sí es definición del producto sigue: «Lo que no hace», límites legales y de seguridad, hardware y «datos de ejemplo».
  assert.equal(m.detalle.limites, "Lo que no hace");
  assert.ok(m.seguridad.limites.some((x) => /No impide que un compañero fiche por otro/.test(x)));
  assert.ok(m.seguridad.limites.some((x) => /No guarda plantillas biométricas/.test(x)));
  assert.ok(m.seguridad.limites.some((x) => /No sustituye a tu asesoría/.test(x)));
  assert.ok(m.seguridad.limites.some((x) => /No garantiza que un tribunal/.test(x)));
  assert.ok(m.inicio.animadas.tarjetas.find((x) => x.id === "fichaje").pie.includes("Sin reconocimiento facial"));
  assert.ok(m.inicio.animadas.tarjetas.find((x) => x.id === "zona").pie.includes("solo se toma al fichar"));
  assert.match(m.comun.capturaReal, /datos de ejemplo/);
  assert.ok(m.hardware.notaPrecios);
  // La capacidad NFC se presenta en positivo.
  const rondas = textos["paginas/producto/rondas.json"];
  assert.ok(rondas.componentes.some((c) => c.titulo === "Placas NFC" && /firma cada toque/.test(c.texto)));
  assert.ok(textos["paginas/producto/fichaje.json"].componentes.some((c) => c.titulo === "Placa NFC"));
  // Cada frase retirada queda como pendiente interno con alerta.
  const caveats = readFileSync(join(SITIO, "..", "docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md"), "utf8");
  assert.match(caveats, /🚨/);
  assert.ok((caveats.match(/^### /gm) ?? []).length >= 30, "una entrada por cada frase o rótulo retirado");
  for (const campo of ["Página", "Texto original", "Motivo", "Qué debe estar listo"]) assert.ok(caveats.includes(campo), campo);
});

test("el estado de las funciones no se publica y la FAQ de seguridad responde con lo que sí existe", () => {
  const f = msg.faq.lista.find((x) => x.p === "¿Qué medidas de seguridad tiene?");
  assert.ok(f);
  assert.ok(!msg.faq.lista.some((x) => /certificaciones/i.test(x.p)));
  for (const k of [/aislados a nivel de base de datos/, /Unión Europea/, /solo inserción/, /SHA-256/, /cifran/, /segundo factor/, /auditoría/]) assert.match(f.r, k);
  assert.doesNotMatch(JSON.stringify(msg.seguridad), /certificaci/i);
  assert.doesNotMatch(f.r, /certificad|ISO|homolog/i);
});

test("la FAQ responde a todo el producto: título corregido, autónomo y sin permanencia sin inventar cláusulas", () => {
  const f = msg.faq;
  assert.doesNotMatch(f.tituloMeta, /plan gratis/i);
  assert.ok(f.tituloMeta.length <= 48, "con « · marca» cabe en 60 caracteres");
  const q = (p) => f.lista.find((x) => x.p === p);
  const autonomo = q("¿Cuenta un autónomo como trabajador activo?");
  assert.ok(autonomo);
  assert.match(autonomo.r, /^Sí\./);
  assert.match(autonomo.r, /mínimo de facturación del plan/);
  assert.match(autonomo.r, /15 € al mes en Esencial y 29 € en Profesional y en Completo/);
  assert.equal(precios.minimoMes.esencial, 15);
  assert.equal(precios.minimoMes.profesional, 29);
  const perm = q("¿Cómo se sale de la permanencia?");
  assert.ok(perm);
  assert.match(perm.r, /^No hay permanencia de la que salir\./);
  assert.match(perm.r, /términos del servicio/);
  assert.match(perm.r, /habla con una persona/);
  assert.match(perm.r, /preaviso que fije el contrato, que nunca es superior a dos meses/);
  assert.doesNotMatch(perm.r, /penalizaci|indemnizaci|\d+ días/i, "no se inventan cláusulas");
  const legalTerminos = JSON.stringify(crearLegal(json("src/datos/entidad.json")).terminos);
  assert.match(legalTerminos, /dejar de usar la aplicación en cualquier momento, sin permanencia y sin costes de salida/);
  assert.ok(q("¿Qué guarda del registro de jornada y quién responde?"));
});

test("la página del registro de jornada explica qué guarda, cuánto tiempo y quién responde, con sus fuentes", () => {
  const j = msg.jornada;
  const todo = JSON.stringify(j);
  assert.ok(j.guarda.length >= 4);
  assert.ok(j.tiempo.some((f) => /Cuatro años/.test(f.plazo) && /34\.9/.test(f.motivo)));
  assert.match(j.quien.join(" "), /empresa cliente es la responsable/);
  assert.match(j.quien.join(" "), /encargada del tratamiento/);
  assert.match(j.avisos, /orientativos/);
  assert.match(j.avisos, /no certifican el cumplimiento de ninguna norma/);
  for (const k of [/34\.9/, /LOPDGDD.*87 a 90|artículos 87 a 90/, /Marca V/, /Marca R/, /Marca NV/]) assert.match(j.fuentes.join(" "), k);
  assert.doesNotMatch(todo, /cumple la ley|cumple el rgpd|garantiza el cumplimiento|le garantiza|certificad[oa]\b|inmutable/i);
  assert.match(leer("scripts/paginas.mjs"), /registro-de-jornada/);
  assert.match(leer("src/app/[locale]/seguridad-privacidad/page.tsx"), /registro-de-jornada/);
  assert.match(leer("src/app/[locale]/precios/page.tsx"), /registro-de-jornada/);
  assert.ok(existsSync(join(SITIO, "src/app/[locale]/seguridad-privacidad/registro-de-jornada/page.tsx")));
});
