// Interfaces de plataforma (nota T_apps_nativas, sección 9). Versión del paso 2 del orden de
// construcción (almacenamiento): sustituye a las firmas provisionales del paso 1.
//
// Reglas: este archivo no importa nada de Capacitor, de React ni de Next, para que el núcleo
// compartido siga siendo TypeScript sin DOM ni Node.

export type NombrePlataforma = "web" | "ios" | "android";

export interface Plataforma {
  readonly nombre: NombrePlataforma;
  /** Verdadero si corre dentro del contenedor de Capacitor (iPhone o Android). */
  readonly nativa: boolean;
}

/** Operación de una escritura atómica de `ProveedorAlmacen.aplicar`. */
export type OperacionAlmacen =
  | { tipo: "poner"; coleccion: string; id: string; valor: unknown; indice?: string }
  | { tipo: "borrar"; coleccion: string; id: string };

export interface OpcionesListar {
  /** Solo los documentos guardados con este índice (por ejemplo, el estado de un evento). */
  indice?: string;
  /** Número máximo de documentos devueltos. */
  limite?: number;
  /** Orden por identificador. Por defecto ascendente. */
  orden?: "asc" | "desc";
  /** Empieza después de este identificador (exclusivo), en el sentido del orden. */
  despuesDe?: string;
}

/**
 * Almacén local de documentos por colección. En la web lo implementa Dexie sobre IndexedDB, en el
 * contenedor nativo lo implementará SQLite cifrado y en las pruebas un almacén en memoria. Todas las
 * implementaciones pasan la misma prueba de contrato (`src/plataforma/contrato-almacen.ts`).
 *
 * Contrato:
 *  - Los valores son datos serializables como JSON. Lo que no lo sea (bytes, fechas, claves) no
 *    se garantiza igual en todas las implementaciones: los bytes se guardan en base64.
 *  - Cada documento puede llevar un índice textual; `listar` y `contar` filtran por él.
 *  - `listar` ordena por identificador como texto (comparación por unidades de código), de modo
 *    que los identificadores con números deben ir rellenos de ceros a la izquierda.
 *  - `aplicar` es atómica: se escriben todas las operaciones o ninguna, también si la app se
 *    cierra a mitad. Es lo que permite guardar un evento y avanzar la cadena del dispositivo a la vez.
 *  - Lo que devuelve una lectura es una copia: modificarla no cambia lo guardado.
 */
export interface ProveedorAlmacen {
  poner(coleccion: string, id: string, valor: unknown, indice?: string): Promise<void>;
  obtener<T = unknown>(coleccion: string, id: string): Promise<T | undefined>;
  borrar(coleccion: string, id: string): Promise<void>;
  listar<T = unknown>(coleccion: string, opciones?: OpcionesListar): Promise<T[]>;
  contar(coleccion: string, indice?: string): Promise<number>;
  aplicar(operaciones: readonly OperacionAlmacen[]): Promise<void>;
  /** Libera la conexión. Después no se debe usar el almacén. */
  cerrar(): Promise<void>;
}

/**
 * Cifrado en reposo de los datos locales. La clave no sale nunca del proveedor: en la web es una
 * clave AES-GCM de WebCrypto creada como no exportable y guardada en IndexedDB; en el contenedor
 * nativo vivirá en Keychain o Keystore (paso 2 nativo, pendiente).
 *
 * `datosAsociados` (por ejemplo, el identificador del evento) se autentica sin cifrarse: un texto
 * cifrado movido a otro registro deja de descifrarse.
 */
export interface ProveedorClave {
  cifrar(claro: Uint8Array, datosAsociados?: Uint8Array): Promise<Uint8Array>;
  /** Lanza un error si la clave no es la que cifró o si el texto o los datos asociados cambiaron. */
  descifrar(sobre: Uint8Array, datosAsociados?: Uint8Array): Promise<Uint8Array>;
}

/**
 * Exclusión mutua por nombre. En la web usa la API Web Locks, que también excluye entre pestañas;
 * en el contenedor basta la exclusión dentro del proceso, porque solo hay una vista web.
 */
export interface Bloqueo {
  ejecutar<R>(nombre: string, fn: () => Promise<R>): Promise<R>;
}
