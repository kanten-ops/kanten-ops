// AlmacenSqlite del contenedor: ConexionSql sobre @capacitor-community/sqlite 8.1.1 (MIT) con SQLCipher. La frase de paso de
// la base la genera la app una sola vez y la custodia el sistema (Keychain en iPhone, almacén cifrado de Android) mediante
// setEncryptionSecret; nunca sale al JavaScript después de guardarla, y no se escribe en ningún archivo ni se registra.
// capacitor.config.ts activa el cifrado (iosIsEncryption, androidIsEncryption). Los nombres de métodos están leídos de
// node_modules/@capacitor-community/sqlite/dist/esm/definitions.d.ts [V]; el comportamiento en un teléfono real NO se ha comprobado.
//
// `adaptarConexionPlugin` recibe cualquier objeto con la forma de SQLiteDBConnection, de modo que la traducción se prueba en
// Node con un doble basado en node:sqlite (almacen.test.ts). Lo que ese doble no puede probar: la atomicidad de executeSet
// con transaction = true y el coste de SQLCipher, que hay que medir en el teléfono (docs/PROTOCOLO_PRUEBA_MOVILES.md).
import type { ConexionSql, SentenciaSql } from "./almacen-sql.ts";

/** Forma mínima de SQLiteDBConnection del plugin que esta capa usa. */
export interface ConexionPlugin {
  run(sentencia: string, valores?: unknown[], transaccion?: boolean): Promise<unknown>;
  query(sentencia: string, valores?: unknown[]): Promise<{ values?: Record<string, unknown>[] }>;
  executeSet(conjunto: { statement: string; values?: unknown[] }[], transaccion?: boolean): Promise<unknown>;
}

export function adaptarConexionPlugin(db: ConexionPlugin, cerrar: () => Promise<void>): ConexionSql {
  return {
    async ejecutar(sql, parametros = []) {
      await db.run(sql, parametros, false);
    },
    async consultar<F>(sql: string, parametros: (string | number | null)[] = []) {
      const r = await db.query(sql, parametros);
      // En iPhone, las versiones antiguas del plugin anteponen una fila {ios_columns: [...]} al resultado: se descarta.
      return (r.values ?? []).filter((f) => !("ios_columns" in f)) as F[];
    },
    async transaccion(sentencias: SentenciaSql[]) {
      await db.executeSet(sentencias.map((s) => ({ statement: s.sql, values: s.parametros })), true);
    },
    cerrar,
  };
}

const fraseAleatoria = (): string => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Nombre de base válido para el plugin: minúsculas, números y guion bajo. El plugin añade «SQLite.db». */
export const nombreBaseSqlite = (nombre: string): string => `kanten_${nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`.slice(0, 60);

export async function abrirConexionNativa(nombre: string): Promise<ConexionSql> {
  const { CapacitorSQLite, SQLiteConnection } = await import("@capacitor-community/sqlite");
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  if (!(await sqlite.isSecretStored()).result) await sqlite.setEncryptionSecret(fraseAleatoria());
  const base = nombreBaseSqlite(nombre);
  const consistente = (await sqlite.checkConnectionsConsistency()).result;
  const existe = (await sqlite.isConnection(base, false)).result;
  const db = consistente && existe ? await sqlite.retrieveConnection(base, false) : await sqlite.createConnection(base, true, "secret", 1, false);
  await db.open();
  return adaptarConexionPlugin(db as unknown as ConexionPlugin, async () => {
    await db.close();
    await sqlite.closeConnection(base, false);
  });
}
