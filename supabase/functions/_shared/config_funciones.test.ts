// B-12 de la revisión de seguridad: la verificación de JWT de las funciones de la API de integraciones debe estar igual en supabase/config.toml (CLI
// local y despliegue manual) y en scripts/ensayo/desplegar-funciones.sh. Una clave de API «opk_…» o el secreto del planificador no son un JWT de Auth.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const toml = readFileSync(new URL('../../config.toml', import.meta.url), 'utf8');
const sh = readFileSync(new URL('../../../scripts/ensayo/desplegar-funciones.sh', import.meta.url), 'utf8');

function jwtEnToml(f: string): boolean | null {
  const m = new RegExp(`^\\[functions\\.${f}\\]\\s*\\n(?:#.*\\n)*verify_jwt\\s*=\\s*(true|false)`, 'm').exec(toml);
  return m ? m[1] === 'true' : null;
}
function jwtEnScript(f: string): boolean | null {
  const m = new RegExp(`\\[${f}\\]=(true|false)`).exec(sh);
  return m ? m[1] === 'true' : null;
}

test('api-publica y webhooks-entrega no llevan JWT; webhooks-gestion sí; config.toml y el despliegue coinciden', () => {
  const esperado: Record<string, boolean> = { 'api-publica': false, 'webhooks-entrega': false, 'webhooks-gestion': true };
  for (const [f, v] of Object.entries(esperado)) {
    assert.equal(jwtEnToml(f), v, `config.toml: ${f}`);
    assert.equal(jwtEnScript(f), v, `desplegar-funciones.sh: ${f}`);
  }
});
