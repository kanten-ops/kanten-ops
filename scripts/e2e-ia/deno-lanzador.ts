// Lanzador de la función de borde REAL «asistente-externo» bajo Deno para el recorrido. Las funciones de Supabase llaman
// a Deno.serve() sin puerto; aquí se fija y se carga el index.ts tal cual está en supabase/functions/asistente-externo/.
const puerto = Number(Deno.env.get('PUERTO_FUNCION'));
if (!puerto) throw new Error('Falta PUERTO_FUNCION');
const original = Deno.serve.bind(Deno) as (...a: unknown[]) => unknown;
(Deno as unknown as { serve: unknown }).serve = (manejador: unknown) => original({ port: puerto, hostname: '127.0.0.1' }, manejador);
await import(new URL('../../supabase/functions/asistente-externo/index.ts', import.meta.url).href);
