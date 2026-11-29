// Interfaces de plataforma (nota T_apps_nativas, sección 9). La nota solo da los nombres de las
// interfaces; las firmas de aquí son provisionales [NV] y se afinan en el paso 2 (almacenamiento),
// cuando haya una implementación con Dexie y otra con SQLite cifrado que las exijan.
//
// Reglas: este archivo no importa nada de Capacitor, de React ni de Next, para que el núcleo
// compartido siga siendo TypeScript sin DOM ni Node.

export type NombrePlataforma = "web" | "ios" | "android";

export interface Plataforma {
  readonly nombre: NombrePlataforma;
  /** Verdadero si corre dentro del contenedor de Capacitor (iPhone o Android). */
  readonly nativa: boolean;
}

/**
 * Almacén local de documentos por colección. En la web lo implementará Dexie y en el contenedor
 * SQLite cifrado. Los valores son datos serializables como JSON.
 */
export interface ProveedorAlmacen {
  poner(coleccion: string, id: string, valor: unknown): Promise<void>;
  obtener<T = unknown>(coleccion: string, id: string): Promise<T | undefined>;
  borrar(coleccion: string, id: string): Promise<void>;
  listar<T = unknown>(coleccion: string): Promise<T[]>;
}
