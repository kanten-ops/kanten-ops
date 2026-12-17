import assert from "node:assert/strict";
import { test } from "node:test";
import { docEtiquetasPuntos, docInformeRondas, hojasInforme, xlsxInforme } from "./informe.ts";
import { avance, conLectura, conSalto, desdeServidor, fueraDeOrden, obligatoriosSinLeer, pendientes, siguiente, textoPlazo, type RondaLocal } from "./local.ts";
import { sdmDeTexto } from "./nfc.ts";
import { leerCodigoPunto } from "./qr.ts";
import { MOTIVO_RECHAZO, motivoTexto, ROTULO_ESTADO } from "./textos.ts";
import type { ContenidoInforme, PuntoRonda, RondaAgenda } from "./tipos.ts";

const P = (n: number, o: Partial<PuntoRonda> = {}): PuntoRonda => ({ punto: `p${n}`, codigo: `PC-000${n}`, nombre: `Punto ${n}`, orden: n, obligatorio: true, min_s: null, max_s: null, metodo: "qr_fijo",
  instrucciones: null, tareas: [], foto_requerida: false, firma_requerida: false, nota_requerida: false, critico: false, zona_id: null, grado_minimo: null, ...o });
const RONDA = (o: Partial<RondaAgenda> = {}): RondaAgenda => ({ id: "r1", sede_id: "s1", ruta_id: "ru1", nombre: "Ronda nocturna", inicio_previsto: "2026-12-20T22:00:00Z", fin_previsto: "2026-12-20T23:00:00Z",
  tolerancia_inicio_min: 10, tolerancia_fin_min: 15, prorroga_min: 0, estado: "programada", worker_ref: "w1", sin_asignar: false, iniciada_en: null, cerrada_en: null, marcas: [], orden_estricto: true,
  puntos: [P(1), P(2), P(3, { obligatorio: false })], lecturas: [], saltos: [], ...o });
const local = (o: Partial<RondaAgenda> = {}): RondaLocal => desdeServidor(RONDA(o), null);

test("sdmDeTexto saca picc y mac de la URL de la placa, de picc:mac y rechaza lo demás", () => {
  const e = "0123456789abcdef0123456789ABCDEF";
  const m = "0123456789abcdef";
  assert.equal(sdmDeTexto(`https://k.example/t?e=${e}&m=${m}`), `${e.toLowerCase()}:${m}`);
  assert.equal(sdmDeTexto(`https://k.example/t?picc_data=${e}&cmac=${m}`), `${e.toLowerCase()}:${m}`);
  assert.equal(sdmDeTexto(`/t?picc=${e}&mac=${m}`), `${e.toLowerCase()}:${m}`);
  assert.equal(sdmDeTexto(`${e}:${m}`), `${e.toLowerCase()}:${m}`);
  assert.equal(sdmDeTexto("https://k.example/t?e=12&m=34"), null);
  assert.equal(sdmDeTexto("hola"), null);
  assert.equal(sdmDeTexto(`https://k.example/t?e=${e}`), null);
});

test("leerCodigoPunto distingue QR impreso y dinámico y rechaza otros textos", () => {
  assert.deepEqual(leerCodigoPunto("KRP1.PC-0001.1.0123456789abcdef"), { metodo: "qr_fijo", codigo: "PC-0001", completo: "KRP1.PC-0001.1.0123456789abcdef" });
  assert.equal(leerCodigoPunto(" KRD1.PC-0042.1766268000.0123456789abcdef ")?.metodo, "qr_dinamico");
  assert.equal(leerCodigoPunto("KRP1.PC-0001.1.zz"), null);
  assert.equal(leerCodigoPunto("https://ejemplo.invalid/app/activos/ver?c=AC-000001"), null);
  assert.equal(leerCodigoPunto("KRX1.PC-0001.1.0123456789abcdef"), null);
});

test("el estado local aplica lo hecho sin red y no duplica", () => {
  let r = local();
  assert.equal(siguiente(r)?.punto, "p1");
  assert.equal(fueraDeOrden(r, "p2"), true);
  assert.equal(fueraDeOrden(r, "p1"), false);
  r = conLectura(r, { id: "l1", punto: "p1", metodo: "qr_fijo", leida_en: "2026-12-20T22:01:00Z", pendiente: true });
  assert.equal(r.estado, "en_curso");
  assert.equal(conLectura(r, { id: "l1", punto: "p1", metodo: "qr_fijo", leida_en: "x", pendiente: true }).locales.length, 1);
  assert.deepEqual(avance(r), { hechos: 1, total: 3 });
  assert.deepEqual(pendientes(r).map((p) => p.punto), ["p2", "p3"]);
  assert.deepEqual(obligatoriosSinLeer(r).map((p) => p.punto), ["p2"]);
  r = conSalto(r, { id: "s1", punto: "p2", motivo: "puerta cerrada" });
  assert.deepEqual(pendientes(r).map((p) => p.punto), ["p3"]);
  assert.deepEqual(obligatoriosSinLeer(r).map((p) => p.punto), ["p2"], "un punto saltado sigue faltando para completar");
});

test("con orden libre ningún punto está fuera de orden", () => {
  assert.equal(fueraDeOrden(local({ orden_estricto: false }), "p3"), false);
});

test("al recibir lo del servidor se quitan las lecturas locales ya confirmadas", () => {
  let r = local();
  r = conLectura(r, { id: "l1", punto: "p1", metodo: "qr_fijo", leida_en: "2026-12-20T22:01:00Z", pendiente: true });
  const srv = RONDA({ estado: "en_curso", lecturas: [{ id: "l1", punto: "p1", valida: true, motivo: null, leida_en: "2026-12-20T22:01:00Z", metodo: "qr_fijo", grado: 2, marcas: [] }] });
  const n = desdeServidor(srv, r);
  assert.equal(n.locales.length, 0);
  assert.deepEqual(avance(n), { hechos: 1, total: 3 });
  const aun = desdeServidor(RONDA({ estado: "en_curso" }), r);
  assert.equal(aun.locales.length, 1, "si el servidor aún no la tiene, se conserva");
});

test("textoPlazo", () => {
  const t = Date.parse("2026-12-20T22:00:00Z");
  assert.equal(textoPlazo(t - 5 * 60000, "2026-12-20T22:00:00Z", "2026-12-20T23:00:00Z", "programada"), "Empieza en 5 min");
  assert.equal(textoPlazo(t + 20 * 60000, "2026-12-20T22:00:00Z", "2026-12-20T23:00:00Z", "programada"), "Debería haber empezado hace 20 min");
  assert.equal(textoPlazo(t + 20 * 60000, "2026-12-20T22:00:00Z", "2026-12-20T23:00:00Z", "en_curso"), "Quedan 40 min");
  assert.equal(textoPlazo(t + 80 * 60000, "2026-12-20T22:00:00Z", "2026-12-20T23:00:00Z", "en_curso"), "Pasó el plazo hace 20 min");
  assert.equal(textoPlazo(t, "2026-12-20T22:00:00Z", "2026-12-20T23:00:00Z", "completada"), "");
});

test("los textos cubren todos los estados y traducen los motivos conocidos", () => {
  for (const e of ["programada", "en_curso", "completada", "incompleta", "omitida", "cancelada", "retrasada"] as const) assert.ok(ROTULO_ESTADO[e]);
  assert.equal(motivoTexto("qr_ya_usado"), MOTIVO_RECHAZO.qr_ya_usado);
  assert.equal(motivoTexto("algo_nuevo"), "algo_nuevo");
  assert.equal(motivoTexto(null), "");
});

const CONTENIDO: ContenidoInforme = {
  version: "KANTEN-RONDAS-INFORME-V1", ambito: "periodo", periodo: { desde: "2026-12-14", hasta: "2026-12-20" }, sede: "Centro", ruta: null, generado_en: "2026-12-21T08:00:00Z",
  empresa: { nombre: "Empresa Ficticia SL", color: "#0B7A6F" },
  resumen: { rondas: 1, completadas: 0, incompletas: 1, omitidas: 0, canceladas: 0, en_curso: 0, pendientes: 0, cumplimiento_pct: 0, puntos_esperados: 2, puntos_leidos: 1, lecturas_fuera_de_orden: 1,
    lecturas_fuera_de_geocerca: 0, lecturas_rechazadas: 1, intervalo_medio_s: 90, grado_medio: 2, rondas_iniciadas_tarde: 0, incidencias: 1, alertas: 2 },
  incidencias: [],
  rondas: [{ id: "r1", nombre: "Ronda nocturna", sede_id: "s1", sede: "Centro", ruta_id: "ru1", inicio_previsto: "2026-12-20T22:00:00Z", fin_previsto: "2026-12-20T23:00:00Z", estado: "incompleta", iniciada_en: "2026-12-20T22:01:00Z",
    cerrada_en: "2026-12-20T22:40:00Z", cierre_causa: "manual", marcas: [], worker_ref: "w1", orden_estricto: true,
    puntos: [
      { orden: 1, punto: "p1", codigo: "PC-0001", nombre: "Entrada", obligatorio: true, critico: false, leido: true, lectura: "l1", leida_en: "2026-12-20T22:05:00Z", metodo: "qr_fijo", grado: 2, geocerca: "dentro", intervalo_s: null, marcas: ["fuera_de_orden"], nota: "Sin novedad", foto: null, firma: null, huella: "ab".repeat(32), evento_seq: 5, saltado: false, salto_motivo: null },
      { orden: 2, punto: "p2", codigo: "PC-0002", nombre: "Almacén", obligatorio: true, critico: false, leido: false, lectura: null, leida_en: null, metodo: null, grado: null, geocerca: null, intervalo_s: null, marcas: [], nota: null, foto: null, firma: null, huella: null, evento_seq: null, saltado: false, salto_motivo: null },
    ],
    rechazadas: [{ lectura: "l9", motivo: "qr_caducado", metodo: "qr_dinamico", leida_en: "2026-12-20T22:10:00Z", huella: "cd".repeat(32) }],
    incidencias: [{ id: "i1", tipo: "intruso", urgencia: "alta", descripcion: "Persona en el aparcamiento", foto: null, declarada_en: "2026-12-20T22:20:00Z", punto: "p1" }], alertas: [] }],
};

test("el Excel del informe trae las cinco hojas, sin perder lecturas fuera de orden ni rechazadas", () => {
  const hojas = hojasInforme(CONTENIDO, { w1: "Ana Ficticia" });
  assert.deepEqual(hojas.map((h) => h.nombre), ["Resumen", "Rondas", "Lecturas", "Fuera de orden", "Incidencias"]);
  assert.equal(hojas[2]!.filas.length, 1 + 2 + 1, "cabecera, dos puntos y una rechazada");
  assert.equal(hojas[3]!.filas.length, 2);
  assert.equal(hojas[1]!.filas[1]![9], "Ana Ficticia");
  const bytes = xlsxInforme(CONTENIDO);
  assert.equal(String.fromCharCode(bytes[0]!, bytes[1]!), "PK");
});

test("el PDF del informe y el de etiquetas son definiciones de pdfmake completas", () => {
  const ver = { integro: true, hash: "ef".repeat(32), ancla_seq: 7, ancla_fecha: "2026-12-21T08:00:00Z", lecturas_verificadas: 1, motivos: null };
  const d = docInformeRondas(CONTENIDO, { titulo: "Informe semanal", hash: ver.hash, verificacion: ver, urlVerificacion: "https://ejemplo.invalid/r?t=abc" });
  const s = JSON.stringify(d);
  assert.ok(s.includes("Informe semanal") && s.includes("Integridad comprobada") && s.includes("El QR dinámico había caducado") && s.includes("Persona en el aparcamiento"));
  assert.ok(s.includes("registro nº 7"));
  const malo = docInformeRondas(CONTENIDO, { titulo: "x", hash: ver.hash, verificacion: { ...ver, integro: false, motivos: ["contenido_alterado"] } });
  assert.ok(JSON.stringify(malo).includes("No coincide con el libro (contenido_alterado)"));
  const e = docEtiquetasPuntos([{ codigo: "PC-0001", nombre: "Entrada", qr: "KRP1.PC-0001.1.0123456789abcdef", metodo: "QR impreso" }, { codigo: "PC-0002", nombre: "Almacén", qr: "KRP1.PC-0002.1.0123456789abcdef", metodo: "QR impreso" }, { codigo: "PC-0003", nombre: "Patio", qr: "KRP1.PC-0003.1.0123456789abcdef", metodo: "QR impreso" }], "Empresa Ficticia SL");
  assert.equal((e.content as unknown[]).length, 2, "dos etiquetas por fila: tres puntos son dos filas");
  assert.ok(JSON.stringify(e).includes("KRP1.PC-0003.1.0123456789abcdef"));
});
