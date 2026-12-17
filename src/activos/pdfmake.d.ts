// pdfmake 0.3 no trae tipos: se declara solo lo que se usa.
declare module "pdfmake/build/pdfmake" {
  interface Documento { getBlob(): Promise<Blob>; getBuffer(): Promise<Uint8Array>; getDataUrl(): Promise<string> }
  const pdfMake: { createPdf(def: Record<string, unknown>): Documento; addVirtualFileSystem(vfs: Record<string, string>): void; addFonts?(f: unknown): void };
  export default pdfMake;
}
declare module "pdfmake/build/vfs_fonts" {
  const vfs: Record<string, string>;
  export default vfs;
}
