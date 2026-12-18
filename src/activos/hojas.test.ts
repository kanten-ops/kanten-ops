import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fechaIso, leerLibro, leerLibroDeArchivo, leerMovimientos, leerSeguimiento, mesDeTexto } from "./inventario.ts";
import { escribirXlsx, type Celda } from "../lib/xlsx.ts";

const mov: Celda[][] = [
  ["REGISTRO DE MOVIMIENTOS — PRÉSTAMOS, DEVOLUCIONES, BAJAS Y COMPRAS"], ["Rellenar cada movimiento"], [],
  ["FECHA", "TIPO DE MOVIMIENTO", "HERRAMIENTA / EQUIPO", "CANT.", "QUIÉN LO LLEVA / DEVUELVE", "AUTORIZADO POR", "FECHA DEVOLUCIÓN", "ESTADO AL DEVOLVER", "OBSERVACIONES / MOTIVO"],
  ["10/03/2025", "Alta / Inventario inicial", "Martillo de uña", 2, "——", "Responsable Ejemplo", "—", "—", "Alta del inventario"],
  ["12/03/2025", "Préstamo", "AC-000007 Escalera de tijera", "1", "Persona Ejemplo", "Jefe Ejemplo", "15/03/2025", "", ""],
  [45731, "Devolución", "Escalera de tijera", 1, "Persona Ejemplo", "", "", "Regular", "Peldaño flojo"],
  ["——", "——", "——", "——", "——", "——", "——", "——", "——"],
  [],
];
const seg: Celda[][] = [
  ["SEGUIMIENTO MENSUAL DEL ESTADO DE EQUIPOS"], ["Rellenar una vez al mes"],
  ["Mes / Año:", null, null, null, "marzo / 2025"],
  ["HERRAMIENTA / EQUIPO", "ESTADO INICIO MES", "ESTADO FIN MES", "CAMBIO DETECTADO", "REQUIERE ACCIÓN", "ACCIÓN SOLICITADA", "ATENDIDO (Sí/No)", "OBSERVACIONES"],
  ["Escalera de tijera", "Bueno", "Regular", "Bueno → Regular", "Sí", "Cambiar un peldaño", "No", "Flojo"],
  ["Martillo de uña", "Bueno", "Bueno", "—", "No", "——", "——", "——"],
  ["Taladro", "Bueno", "Bueno", "—", "No", "—", "—", "Revisado, sin novedad"],
  ["Cosa en blanco", "——", "——", "——", "——", "——", "——", "——"],
];
const inv: Celda[][] = [["INVENTARIO"], ["#", "CATEGORÍA", "DESCRIPCIÓN DEL ELEMENTO", "MARCA / MODELO", "ESTADO", "CANT.", "UBICACIÓN"], [1, "Herramienta manual", "Martillo de uña", "", "Bueno", 2, "Banco"]];

describe("hojas de movimientos y seguimiento", () => {
  it("fechas: DD/MM/AAAA, serie de Excel, ISO y basura", () => {
    assert.equal(fechaIso("10/03/2025"), "2025-03-10");
    assert.equal(fechaIso("1/3/25"), "2025-03-01");
    assert.equal(fechaIso(45731), "2025-03-15");
    assert.equal(fechaIso("2025-03-10T00:00"), "2025-03-10");
    assert.equal(fechaIso("31/02/2025"), "");
    assert.equal(fechaIso("ayer"), "");
    assert.equal(fechaIso("——"), "");
    assert.equal(fechaIso(7), "");
  });
  it("mes: número, nombre y plantilla en blanco", () => {
    assert.equal(mesDeTexto("03 / 2025"), "2025-03-01");
    assert.equal(mesDeTexto("3/25"), "2025-03-01");
    assert.equal(mesDeTexto("Marzo / 2025"), "2025-03-01");
    assert.equal(mesDeTexto("septiembre 2026"), "2026-09-01");
    assert.equal(mesDeTexto("__________ / 20____"), null);
    assert.equal(mesDeTexto("13/2025"), null);
    assert.equal(mesDeTexto(null), null);
  });
  it("lee los movimientos, con la serie de Excel y sin las filas de relleno", () => {
    const l = leerMovimientos([{ nombre: "Movimientos y Préstamos", filas: mov }])!;
    assert.equal(l.filas.length, 3);
    assert.deepEqual(l.filas[0], { fecha: "2025-03-10", tipo: "Alta / Inventario inicial", herramienta: "Martillo de uña", cantidad: "2", quien: "", autoriza: "Responsable Ejemplo", fecha_devolucion: "", estado_devolver: "", observaciones: "Alta del inventario" });
    assert.equal(l.filas[1]!.fecha_devolucion, "2025-03-15");
    assert.equal(l.filas[1]!.herramienta, "AC-000007 Escalera de tijera");
    assert.equal(l.filas[2]!.fecha, "2025-03-15");
    assert.equal(l.filas[2]!.estado_devolver, "Regular");
  });
  it("lee el seguimiento: mes de la cabecera y solo las filas con algo que contar", () => {
    const l = leerSeguimiento([{ nombre: "Seguimiento Mensual", filas: seg }])!;
    assert.equal(l.mes, "2025-03-01");
    assert.deepEqual(l.filas.map((f) => f.herramienta), ["Escalera de tijera", "Taladro"]);
    assert.equal(l.filas[0]!.accion, "Cambiar un peldaño");
    assert.equal(l.filas[1]!.observaciones, "Revisado, sin novedad");
  });
  it("la plantilla en blanco no trae filas ni mes", () => {
    const l = leerSeguimiento([{ nombre: "S", filas: [["Mes / Año:", null, null, null, "__________ / 20____"], ["HERRAMIENTA / EQUIPO", "ESTADO INICIO MES", "REQUIERE ACCIÓN", "OBSERVACIONES"], ["Cosa", "——", "——", "——"]] }])!;
    assert.equal(l.mes, null);
    assert.equal(l.filas.length, 0);
  });
  it("devuelve null si la hoja no existe, y el libro falla solo si no hay ninguna", () => {
    assert.equal(leerMovimientos([{ nombre: "x", filas: inv }]), null);
    assert.equal(leerSeguimiento([{ nombre: "x", filas: inv }]), null);
    assert.throws(() => leerLibro([{ nombre: "x", filas: [["nada"]] }]), /No encuentro ninguna hoja conocida/);
    const l = leerLibro([{ nombre: "Inventario", filas: inv }]);
    assert.equal(l.inventario?.filas.length, 1);
    assert.equal(l.movimientos, null);
  });
  it("ida y vuelta por un .xlsx real con las tres hojas", async () => {
    const bytes = escribirXlsx([{ nombre: "Inventario", filas: inv }, { nombre: "Movimientos y Préstamos", filas: mov }, { nombre: "Seguimiento Mensual", filas: seg }]);
    const l = await leerLibroDeArchivo(bytes);
    assert.equal(l.inventario?.filas.length, 1);
    assert.equal(l.movimientos?.filas.length, 3);
    assert.equal(l.seguimiento?.filas.length, 2);
    assert.equal(l.seguimiento?.mes, "2025-03-01");
  });
});

describe("reimportar lo que OpskrOn exportó", () => {
  it("la exportación trae el código y la lectura lo recoge, para reconocer lo que ya existe", async () => {
    const { inventarioAXlsx, leerInventarioDeArchivo } = await import("./inventario.ts");
    const activo = (codigo: string, nombre: string) => ({ id: codigo, sede_id: "s", categoria_id: null, categoria: "Herramienta manual", ubicacion_id: null, ubicacion: "Banco", codigo, nombre, marca: "Marca", modelo: null, num_serie: null,
      cantidad: 2, unidad: "ud", cantidad_minima: null, estado: "bueno", observaciones: null, archivado_en: null, fuera: 0, disponible: 2, prestamos_vencidos: 0, stock_bajo: false }) as never;
    const bytes = inventarioAXlsx({ empresa: "Empresa Ejemplo", sede: "Sede", fecha: new Date("2026-12-17T10:00:00Z"), activos: [activo("AC-000007", "Martillo de uña"), activo("AC-000008", "Sierra")], movimientos: [], seguimiento: [], mes: "12 / 2026" });
    const l = await leerInventarioDeArchivo(bytes);
    assert.deepEqual(l.filas.map((f) => f.codigo), ["AC-000007", "AC-000008"]);
    assert.deepEqual(l.filas.map((f) => f.descripcion), ["Martillo de uña", "Sierra"]);
  });
  it("sin columna de código la fila queda sin código (se reconoce por el nombre)", () => {
    const l = leerLibro([{ nombre: "Inventario", filas: inv }]);
    assert.equal(l.inventario?.filas[0]?.codigo, "");
  });
});
