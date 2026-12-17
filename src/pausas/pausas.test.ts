import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { estadoJornada, botonesPausa, motivosPermitidos, progresoPausa, CONFIG_APP_POR_DEFECTO, esEventoDePausa, esEventoDeJornada, type ReciboMin } from "./estado.ts";
import { aXlsxPausas, csvPausas, nombreArchivoPausas, tablasPausas } from "./exportar.ts";
import { ROTULO_TIPO, TEXTO_TRABAJADOR, detalleIncidencia, rotuloEvento, ROTULO_MOTIVO, TEXTO_MOTIVO_PAUSA } from "./textos.ts";
import { MOTIVOS, TIPOS_INCIDENCIA, type EstadoServidor, type InformePausas } from "./tipos.ts";
import { leerXlsx } from "../lib/xlsx.ts";
import { componerContenido, ErrorEventoInvalido } from "../cola/contenido.ts";

const R = (event_type: string, min: number, estado = "enviado", id = `${event_type}-${min}`): ReciboMin => ({ event_id: id, event_type, estado, guardado_en: min * 60_000 });
const AHORA = 600 * 60_000;
const SERVIDOR: EstadoServidor = { dentro: true, entrada_event_id: "e", entrada_t: new Date(500 * 60_000).toISOString(), en_pausa: false, pausa_event_id: null, pausa_t: null, pausa_motivo: null, pausa_pagada: null, pausa_max_min: null, n_pausas: 0 };

describe("estado de la jornada en el móvil", () => {
  it("sin nada en el móvil usa el servidor, y por último el tramo abierto", () => {
    assert.equal(estadoJornada([], AHORA, SERVIDOR, false).dentro, true);
    assert.equal(estadoJornada([], AHORA, { ...SERVIDOR, dentro: false }, true).dentro, false);
    assert.equal(estadoJornada([], AHORA, null, true).dentro, true);
    assert.equal(estadoJornada([], AHORA, null, false).dentro, false);
    assert.equal(estadoJornada([], AHORA, SERVIDOR, false).fuente, "servidor");
  });
  it("lo último del móvil manda, aunque esté pendiente de envío", () => {
    const e = estadoJornada([R("entrada", 580, "pendiente")], AHORA, null, false);
    assert.equal(e.dentro, true);
    assert.equal(e.enPausa, false);
    assert.equal(e.fuente, "movil");
    assert.equal(e.entradaDesde, 580 * 60_000);
  });
  it("un recibo de pausa no cambia dentro por fuera (el fallo que habría con la lógica de solo entrada y salida)", () => {
    const e = estadoJornada([R("pausa_inicio", 590, "pendiente"), R("entrada", 560)], AHORA, null, false);
    assert.equal(e.dentro, true);
    assert.equal(e.enPausa, true);
    assert.equal(e.pausaDesde, 590 * 60_000);
  });
  it("la reanudación saca de la pausa, y la salida deja fuera de la jornada y de la pausa", () => {
    assert.equal(estadoJornada([R("pausa_fin", 595), R("pausa_inicio", 590), R("entrada", 560)], AHORA, null, false).enPausa, false);
    const fuera = estadoJornada([R("salida", 598), R("pausa_inicio", 590), R("entrada", 560)], AHORA, null, false);
    assert.equal(fuera.dentro, false);
    assert.equal(fuera.enPausa, false);
  });
  it("los rechazados no cuentan y las pausas de una jornada anterior tampoco", () => {
    assert.equal(estadoJornada([R("pausa_inicio", 590, "rechazado"), R("entrada", 560)], AHORA, null, false).enPausa, false);
    const nueva = estadoJornada([R("entrada", 580), R("salida", 500), R("pausa_inicio", 450), R("entrada", 400)], AHORA, null, false);
    assert.equal(nueva.enPausa, false, "la pausa de ayer no pertenece a la jornada de hoy");
    assert.equal(nueva.nPausas, 0);
  });
  it("cuenta las pausas de la jornada abierta", () => {
    const e = estadoJornada([R("pausa_fin", 585), R("pausa_inicio", 580), R("pausa_fin", 575), R("pausa_inicio", 570), R("entrada", 560)], AHORA, null, false);
    assert.equal(e.nPausas, 2);
  });
  it("conoce el motivo por el guardado local y, si no, por el servidor", () => {
    const rec = [R("pausa_inicio", 590, "enviado", "p1"), R("entrada", 560)];
    assert.equal(estadoJornada(rec, AHORA, SERVIDOR, false, { event_id: "p1", motivo: "comida" }).pausaMotivo, "comida");
    assert.equal(estadoJornada(rec, AHORA, { ...SERVIDOR, pausa_motivo: "descanso" }, false, { event_id: "otra", motivo: "comida" }).pausaMotivo, "descanso");
    assert.equal(estadoJornada(rec, AHORA, null, false).pausaMotivo, null);
  });
  it("un móvil recién abierto ve la pausa que el servidor ya conoce", () => {
    const e = estadoJornada([], AHORA, { ...SERVIDOR, en_pausa: true, pausa_t: new Date(590 * 60_000).toISOString(), pausa_motivo: "comida", n_pausas: 1 }, false);
    assert.equal(e.enPausa, true);
    assert.equal(e.pausaMotivo, "comida");
    assert.equal(e.pausaDesde, 590 * 60_000);
    assert.equal(e.nPausas, 1);
  });
  it("lo de hace más de veinte horas ya no manda", () => {
    const e = estadoJornada([R("entrada", -700)], AHORA, null, false);
    assert.equal(e.fuente, "ninguna");
    assert.equal(e.dentro, false);
  });
  it("clasifica los tipos de evento", () => {
    assert.ok(esEventoDePausa("pausa_inicio") && esEventoDePausa("pausa_fin") && !esEventoDePausa("entrada"));
    assert.ok(esEventoDeJornada("entrada") && esEventoDeJornada("salida") && !esEventoDeJornada("pausa_fin"));
  });
});

describe("botones de pausa", () => {
  const dentro = estadoJornada([R("entrada", 580)], AHORA, null, false);
  it("pausar solo dentro de la jornada y sin pausa abierta", () => {
    assert.equal(botonesPausa(dentro, CONFIG_APP_POR_DEFECTO).pausar, true);
    assert.equal(botonesPausa(dentro, CONFIG_APP_POR_DEFECTO).reanudar, false);
    const fuera = estadoJornada([], AHORA, null, false);
    assert.equal(botonesPausa(fuera, CONFIG_APP_POR_DEFECTO).pausar, false);
    assert.match(botonesPausa(fuera, CONFIG_APP_POR_DEFECTO).porQue ?? "", /entrada/);
  });
  it("en pausa solo se puede reanudar", () => {
    const en = estadoJornada([R("pausa_inicio", 590), R("entrada", 580)], AHORA, null, false);
    const b = botonesPausa(en, CONFIG_APP_POR_DEFECTO);
    assert.equal(b.reanudar, true);
    assert.equal(b.pausar, false);
  });
  it("el máximo de pausas lo respeta y dice por qué", () => {
    const cfg = { ...CONFIG_APP_POR_DEFECTO, max_pausas_jornada: 1 };
    const e = estadoJornada([R("pausa_fin", 590), R("pausa_inicio", 585), R("entrada", 580)], AHORA, null, false);
    const b = botonesPausa(e, cfg);
    assert.equal(b.pausar, false);
    assert.match(b.porQue ?? "", /máximo de 1/);
  });
  it("con varios motivos se elige; con uno solo se usa; con ninguno no hay botón", () => {
    assert.equal(botonesPausa(dentro, CONFIG_APP_POR_DEFECTO).motivo, "elegir");
    const uno = { ...CONFIG_APP_POR_DEFECTO, motivos: { ...CONFIG_APP_POR_DEFECTO.motivos, descanso: { ...CONFIG_APP_POR_DEFECTO.motivos.descanso, permitida: false }, comida: { ...CONFIG_APP_POR_DEFECTO.motivos.comida, permitida: false } } };
    assert.deepEqual(motivosPermitidos(uno), ["gestion"]);
    assert.equal(botonesPausa(dentro, uno).motivo, "directo");
    const ninguno = { ...uno, motivos: { ...uno.motivos, gestion: { ...uno.motivos.gestion, permitida: false } } };
    assert.equal(botonesPausa(dentro, ninguno).pausar, false);
    assert.match(botonesPausa(dentro, ninguno).porQue ?? "", /no permite/);
  });
  it("la plantilla por defecto es la que siembra la migración: descanso, comida y gestión", () => {
    assert.deepEqual(motivosPermitidos(CONFIG_APP_POR_DEFECTO), ["descanso", "comida", "gestion"]);
  });
  it("el progreso avisa cuando se pasa del máximo", () => {
    assert.deepEqual(progresoPausa(0, 12 * 60_000, 45), { minutos: 12, texto: "12 min de 45", excedida: false });
    assert.equal(progresoPausa(0, 46 * 60_000, 45).excedida, true);
    assert.equal(progresoPausa(null, 1000, 45).minutos, 0);
  });
});

describe("el contrato del libro admite los eventos de pausa", () => {
  const datos = { worker_ref: "11111111-1111-4111-8111-111111111111", declared_metodo: "sesion_app", declared_g_level: 1 };
  const aparato = { event_id: "22222222-2222-4222-8222-222222222222", device_id: "33333333-3333-4333-8333-333333333333", device_seq: 5, device_prev_hash: "0".repeat(64), boot_id: "44444444-4444-4444-8444-444444444444", t_mono: 10, t_wall: "2026-12-10T09:00:00.000Z" };
  it("compone pausa_inicio y pausa_fin como cualquier otro evento", () => {
    for (const tipo of ["pausa_inicio", "pausa_fin"]) {
      const j = JSON.parse(componerContenido({ ...datos, event_type: tipo }, aparato)) as Record<string, unknown>;
      assert.equal(j.event_type, tipo);
      assert.equal(j.origen, "aparato");
    }
  });
  it("el motivo no entra en el libro: una clave «motivo» o «pausa» no está permitida en el contenido cerrado", () => {
    assert.throws(() => componerContenido({ ...datos, event_type: "pausa_inicio", motivo: "comida" } as never, aparato), ErrorEventoInvalido);
    assert.throws(() => componerContenido({ ...datos, event_type: "pausa_inicio", pausa: { motivo: "comida" } } as never, aparato), ErrorEventoInvalido);
  });
});

describe("rótulos", () => {
  it("hay rótulo para cada motivo, cada tipo de incidencia y su texto al trabajador", () => {
    for (const m of MOTIVOS) assert.ok(ROTULO_MOTIVO[m]);
    for (const t of TIPOS_INCIDENCIA) {
      assert.ok(ROTULO_TIPO[t]);
      assert.ok(TEXTO_TRABAJADOR[t]);
      assert.ok(detalleIncidencia(t, {}, (x) => x).length > 0);
    }
  });
  it("el detalle usa la hora que se le da", () => {
    assert.equal(detalleIncidencia("sin_salida", { entrada: "2026-12-10T07:00:00Z", salida_automatica: "2026-12-10T15:00:00Z" }, (x) => x.slice(11, 16)), "Entrada a las 07:00; el sistema cerró la jornada a las 15:00");
    assert.equal(detalleIncidencia("pausa_excedida", { motivo: "comida", minutos: 120, max_min: 45, abierta: false }, (x) => x), "Comida: 120 min con un máximo de 45");
  });
  it("rotula los eventos de los recibos y cubre los motivos de rechazo propios de las pausas", () => {
    assert.equal(rotuloEvento("pausa_inicio"), "Pausa");
    assert.equal(rotuloEvento("pausa_fin"), "Reanudación");
    assert.equal(rotuloEvento("entrada"), "Entrada");
    for (const k of ["pausa_sin_jornada", "ya_en_pausa", "sin_pausa_abierta", "motivo_no_permitido", "motivo_no_valido", "motivo_obligatorio", "demasiadas_pausas"]) assert.ok(TEXTO_MOTIVO_PAUSA[k], k);
  });
});

const informe: InformePausas = {
  desde: "2026-12-10", hasta: "2026-12-11", sede_id: null, truncado: false,
  personas: [{
    worker_ref: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nombre: "=Persona ficticia", sede_id: "s1", brutas_min: 480, pausa_pagada_min: 20, pausa_no_pagada_min: 53, pausa_total_min: 73, netas_min: 427,
    planificadas_min: 450, balance_min: -23, n_pausas: 4, incidencias_abiertas: 1, incidencias_total: 2, por_motivo: { comida: { n: 1, minutos: 40 } },
    dias: [{ fecha: "2026-12-10", brutas_min: 480, pausa_pagada_min: 20, pausa_no_pagada_min: 53, netas_min: 427, pausas: 4 }],
  }],
  pausas: [{ worker_ref: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", inicio: "2026-12-10T11:00:00Z", fin: "2026-12-10T11:40:00Z", minutos: 40, motivo: "comida", pagada: false, estado: "cerrada", max_min: 45 }],
  totales: { personas: 1, brutas_min: 480, pausa_pagada_min: 20, pausa_no_pagada_min: 53, netas_min: 427, planificadas_min: 450, balance_min: -23 },
};
const META = { sedes: { s1: "Sede Centro" }, sede: "Sede Centro", generado: "2026-12-17T10:00:00Z" };

describe("exportación a Excel y CSV", () => {
  it("las tablas llevan horas decimales y el balance con signo", () => {
    const t = tablasPausas(informe, META);
    assert.deepEqual(t.resumen.filas[0]!.slice(2), [8, 0.33, 0.88, 7.12, 7.5, -0.38, 4, 1]);
    assert.equal(t.dias.filas.length, 1);
    assert.equal(t.pausas.filas[0]![4], "Comida");
    assert.equal(t.pausas.filas[0]![0], "=Persona ficticia");
  });
  it("el Excel se lee de vuelta con las cuatro hojas y los mismos números", async () => {
    const hojas = await leerXlsx(aXlsxPausas(informe, META));
    assert.deepEqual(hojas.map((h) => h.nombre), ["Informe", "Resumen", "Por día", "Pausas"]);
    const resumen = hojas[1]!;
    assert.equal(resumen.filas[0]![5], "Horas netas");
    assert.equal(resumen.filas[1]![5], 7.12);
    assert.equal(resumen.filas[1]![7], -0.38);
    assert.equal(hojas[0]!.filas.find((f) => f[0] === "Sede")![1], "Sede Centro");
  });
  it("el CSV protege el texto que parece una fórmula y usa coma decimal", () => {
    const c = csvPausas(informe, META).resumen;
    assert.ok(c.startsWith("\uFEFF"));
    assert.ok(c.includes("'=Persona ficticia"));
    assert.ok(c.includes("7,12"));
  });
  it("el nombre del archivo es limpio", () => {
    assert.equal(nombreArchivoPausas(informe, "Sede Centro Ñandú", "xlsx"), "pausas-sede-centro-nandu-2026-12-10-2026-12-11.xlsx");
    assert.equal(nombreArchivoPausas(informe, "", "csv"), "pausas-empresa-2026-12-10-2026-12-11.csv");
  });
});
