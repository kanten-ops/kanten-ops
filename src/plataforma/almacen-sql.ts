// ProveedorAlmacen sobre SQL (SQLite). Es la base de `AlmacenSqlite` del contenedor nativo.
//
// HUECO DOCUMENTADO (paso 2 nativo, pendiente): en el contenedor la conexión la dará
// @capacitor-community/sqlite con cifrado SQLCipher y la clave guardada en Keychain o Keystore
// (nota T_apps_nativas, sección 10, paso 2, y D-066). Ese plugin NO está instalado todavía. Lo que
// falta es un adaptador de unas veinte líneas que traduzca su API a `ConexionSql`:
//   - `ejecutar`     -> `db.run(sql, valores, false)`
//   - `consultar`    -> `(await db.query(sql, valores)).values`
//   - `transaccion`  -> `db.executeSet(sentencias.map(s => ({ statement: s.sql, values: s.parametros })), true)`
// y abrir la base con `createConnection(nombre, true, "secret", 1, false)` tras guardar la frase
// de paso con `setEncryptionSecret` (la frase la genera la app y la custodia el sistema). Hay que
// comprobar en el teléfono que `executeSet` con `transaction = true` es atómico si la app muere a
// mitad, y medir el coste de SQLCipher en el Android de gama baja. Los nombres de los métodos del
// plugin están escritos de memoria [NV]: se contrastan con su README y su LICENSE al instalarlo.
//
// Esta implementación se prueba en Node con `node:sqlite` (src/plataforma/almacen.test.ts), que
// usa el mismo SQL, y pasa la misma prueba de contrato que Dexie y la memoria.
import { filtrarYOrdenar } from "./almacen-memoria.ts";
import type { OpcionesListar, OperacionAlmacen, ProveedorAlmacen } from "./tipos.ts";

export interface SentenciaSql {
  sql: string;
  parametros: (string | number | null)[];
}

/** Lo mínimo que la implementación necesita de una conexión SQLite. */
export interface ConexionSql {
  ejecutar(sql: string, parametros?: (string | number | null)[]): Promise<void>;
  consultar<F>(sql: string, parametros?: (string | number | null)[]): Promise<F[]>;
  /** Ejecuta las sentencias en una sola transacción: todas o ninguna. */
  transaccion(sentencias: SentenciaSql[]): Promise<void>;
  cerrar(): Promise<void>;
}

// INSERT OR REPLACE en lugar de ON CONFLICT ... DO UPDATE porque el SQLite del sistema de los
// Android antiguos (API 24) es anterior a la versión 3.24 que introdujo esa sintaxis.
export const ESQUEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS documentos (
     coleccion TEXT NOT NULL,
     id TEXT NOT NULL,
     indice TEXT NOT NULL DEFAULT '',
     valor TEXT NOT NULL,
     PRIMARY KEY (coleccion, id)
   ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS documentos_indice ON documentos (coleccion, indice, id)`,
];

const PONER = "INSERT OR REPLACE INTO documentos (coleccion, id, indice, valor) VALUES (?, ?, ?, ?)";
const BORRAR = "DELETE FROM documentos WHERE coleccion = ? AND id = ?";

function json(valor: unknown): string {
  const s = JSON.stringify(valor);
  if (s === undefined) throw new TypeError("El valor no se puede guardar como JSON");
  return s;
}

export async function crearAlmacenSql(conexion: ConexionSql): Promise<ProveedorAlmacen> {
  for (const s of ESQUEMA_SQL) await conexion.ejecutar(s);

  return {
    async poner(coleccion, id, valor, indice) {
      await conexion.ejecutar(PONER, [coleccion, id, indice ?? "", json(valor)]);
    },
    async obtener<T>(coleccion: string, id: string) {
      const f = await conexion.consultar<{ valor: string }>("SELECT valor FROM documentos WHERE coleccion = ? AND id = ?", [coleccion, id]);
      return f[0] === undefined ? undefined : (JSON.parse(f[0].valor) as T);
    },
    async borrar(coleccion, id) {
      await conexion.ejecutar(BORRAR, [coleccion, id]);
    },
    async listar<T>(coleccion: string, o: OpcionesListar = {}) {
      const desc = o.orden === "desc";
      const donde = ["coleccion = ?"];
      const p: (string | number)[] = [coleccion];
      if (o.indice !== undefined) {
        donde.push("indice = ?");
        p.push(o.indice);
      }
      if (o.despuesDe !== undefined) {
        donde.push(desc ? "id < ?" : "id > ?");
        p.push(o.despuesDe);
      }
      let sql = `SELECT id, indice, valor FROM documentos WHERE ${donde.join(" AND ")} ORDER BY id ${desc ? "DESC" : "ASC"}`;
      if (o.limite !== undefined) {
        sql += " LIMIT ?";
        p.push(Math.max(0, Math.floor(o.limite)));
      }
      const filas = await conexion.consultar<{ id: string; indice: string; valor: string }>(sql, p);
      // SQLite ordena el texto por bytes UTF-8 y JavaScript por unidades UTF-16: coinciden con
      // identificadores ASCII, que son los que usa la cola. Se reordena por si acaso.
      return filtrarYOrdenar(filas.map((f) => [f.id, f] as [string, typeof f]), { orden: o.orden }).map((f) => JSON.parse(f.valor) as T);
    },
    async contar(coleccion, indice) {
      const f =
        indice === undefined
          ? await conexion.consultar<{ n: number }>("SELECT COUNT(*) AS n FROM documentos WHERE coleccion = ?", [coleccion])
          : await conexion.consultar<{ n: number }>("SELECT COUNT(*) AS n FROM documentos WHERE coleccion = ? AND indice = ?", [coleccion, indice]);
      return Number(f[0]?.n ?? 0);
    },
    async aplicar(operaciones: readonly OperacionAlmacen[]) {
      const sentencias = operaciones.map((op): SentenciaSql =>
        op.tipo === "poner"
          ? { sql: PONER, parametros: [op.coleccion, op.id, op.indice ?? "", json(op.valor)] }
          : { sql: BORRAR, parametros: [op.coleccion, op.id] },
      );
      if (sentencias.length > 0) await conexion.transaccion(sentencias);
    },
    async cerrar() {
      await conexion.cerrar();
    },
  };
}
