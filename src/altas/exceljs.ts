// ExcelJS se carga bajo demanda y siempre su paquete empaquetado para navegador (dist/exceljs.min.js):
// el punto de entrada de Node arrastra lectura de zip en streaming con dependencias que no se usan.
import type ExcelJSTipos from "exceljs";

export async function cargarExcelJS(): Promise<typeof ExcelJSTipos> {
  // @ts-expect-error el paquete empaquetado no trae tipos propios: son los de «exceljs»
  const m = (await import("exceljs/dist/exceljs.min.js")) as { default: typeof ExcelJSTipos };
  return m.default;
}
