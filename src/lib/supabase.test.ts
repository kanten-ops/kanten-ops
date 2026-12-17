import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test("ningún archivo de src usa una clave de servicio ni la variable que la contendría", () => {
  const ofensores = archivos(raiz).filter((f) => !f.endsWith("supabase.test.ts") && /service_role|SERVICE_ROLE|SUPABASE_SERVICE/.test(readFileSync(f, "utf8")));
  assert.deepEqual(ofensores, []);
});

test("el cliente solo lee variables públicas y apunta al esquema api", () => {
  const fuente = readFileSync(join(raiz, "lib", "supabase.ts"), "utf8");
  const variables = [...fuente.matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1]);
  assert.deepEqual(variables.sort(), ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_URL"]);
  assert.match(fuente, /schema: "api"/);
});
