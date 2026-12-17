// pdfmake (MIT, bpampuch/pdfmake) no trae tipos en esta versión; solo se declara lo que se usa.
declare module "pdfmake/build/pdfmake" {
  interface Salida { getBuffer(): Promise<Uint8Array> }
  interface Motor {
    addVirtualFileSystem(vfs: unknown): void;
    createPdf(definicion: Record<string, unknown>): Salida;
  }
  const motor: Motor;
  export default motor;
}
declare module "pdfmake/build/vfs_fonts" {
  const vfs: Record<string, string>;
  export default vfs;
}
// Versión de Node (solo las pruebas la usan).
declare module "pdfmake" {
  const nodo: unknown;
  export default nodo;
}
declare module "pdfmake/fonts/Roboto.js" {
  const fuentes: unknown;
  export default fuentes;
}
