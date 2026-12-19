// Genera src/datos/paginas/indice.ts con todas las páginas de detalle (src/datos/paginas/<tipo>/<id>.json),
// de modo que añadir una página es escribir un archivo JSON, sin tocar código. Se ejecuta antes de dev y build.
import { readdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "datos", "paginas");
const tipos = ["producto", "captura", "servicio"];
const lineas = ["// Generado por scripts/indexar-paginas.mjs. No se edita a mano.", 'import type { PaginaDetalle } from "../../lib/paginas";'];
const entradas = [];
let n = 0;
for (const tipo of tipos) {
  const dir = join(raiz, tipo);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const id = f.replace(/\.json$/, "");
    lineas.push(`import p${n} from "./${tipo}/${f}";`);
    entradas.push(`  "${tipo}/${id}": p${n} as unknown as PaginaDetalle,`);
    n += 1;
  }
}
lineas.push("", "export const TODAS: Record<string, PaginaDetalle> = {", ...entradas, "};", "");
writeFileSync(join(raiz, "indice.ts"), lineas.join("\n"));
console.log(`Índice de páginas de detalle: ${n} archivos.`);
