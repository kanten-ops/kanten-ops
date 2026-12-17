// Lanzador de las funciones de borde REALES bajo Deno para el recorrido. Las funciones de Supabase llaman a
// Deno.serve() sin puerto (el runtime de Supabase las expone por su cuenta); aquí fijamos el puerto y cargamos
// el index.ts tal cual está en supabase/functions/<nombre>/. Uso: deno run ... deno-lanzador.ts <nombre>
const nombre = Deno.args[0];
const puerto = Number(Deno.env.get('PUERTO_FUNCION'));
if (!nombre || !puerto) throw new Error('Falta el nombre de la función o PUERTO_FUNCION');
const original = Deno.serve.bind(Deno) as (...a: unknown[]) => unknown;
(Deno as unknown as { serve: unknown }).serve = (manejador: unknown) => original({ port: puerto, hostname: '127.0.0.1' }, manejador);
await import(new URL(`../../supabase/functions/${nombre}/index.ts`, import.meta.url).href);
