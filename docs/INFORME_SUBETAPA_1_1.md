# Informe de cierre de la subetapa 1.1: núcleo multi-tenant y RLS

25 de noviembre de 2026. Marcas: [V] comprobado por Kanten ejecutándolo, [NV] sin comprobar. Fuentes del diseño: `docs/PLAN_FASE_1.md` (secciones 4 a 6) y el paquete L1 (`03_datos_y_seguridad.md`, `05_plan_pruebas.md`).

## Qué se construyó

Una migración (`supabase/migrations/20261125000100_nucleo_multitenant.sql`) con los esquemas `app`, `core` y `secure`, diez tablas de negocio con aislamiento por RLS, cinco roles, un hook de claims, segundo factor para administradores y sesiones de soporte con consentimiento. Las pruebas están en `supabase/tests/database` y se ejecutan con `scripts/db-test.sh` y, en cada cambio, en el bloque A6 de la integración continua. Las decisiones están en D-020.

## Qué garantiza [V]

Sobre un PostgreSQL 16 con un entorno simulado de Supabase, 308 comprobaciones pasan. Un usuario de un cliente no lee, modifica, borra ni inserta filas del otro cliente en ninguna tabla de `core`, con ninguno de los cinco roles, de A hacia B y de B hacia A. Sin claim, con claim caducado, con `exp` mal formado o con un identificador de cliente inválido no se ve nada. Un administrador sin segundo factor no escribe ni ve datos personales. Un administrador no crea superadministradores. El superadministrador no lee datos de negocio sin una sesión de soporte vigente, y con ella no lee datos personales ni escribe. Las tablas de evidencia rechazan update, delete y truncate, y sus fechas las fija el servidor. Ninguna tabla de `core` carece de RLS, de política o de `tenant_id`, y una tabla nueva fuera de la matriz de pruebas hace fallar la suite. Dos mutaciones deliberadas de las políticas (una abierta y otra sin segundo factor) hicieron fallar las pruebas.

## Revisión independiente

Un agente revisor ajeno a la construcción intentó romper la migración y reprodujo siete hallazgos, ninguno una fuga directa de datos. Se corrigieron seis, cada uno con su prueba: un administrador podía cerrar la sesión de soporte de otro cliente (ahora la clave foránea del cierre incluye el cliente), podía activarse módulos de pago (ahora solo la plataforma), podía forjar las fechas de las tablas de evidencia (ahora las fija un trigger), un `exp` no entero no se trataba como caducado (ahora falla cerrado), cualquier usuario podía preguntar si un identificador era superadministrador (ahora solo un administrador con segundo factor, y por una función propia) y un trabajador podía enlazarse con un usuario de otro cliente (ahora un trigger lo rechaza).

## Lo que no pude comprobar [NV]

El entorno es una imitación de Supabase. Queda sin comprobar contra un proyecto real que el hook se registre en Auth, que el JWT lleve los claims `kanten_*` y `aal`, y que PostgREST se comporte como la simulación. Un claim sigue vigente hasta que el token caduque, de modo que bajar el rol de alguien o borrarlo tarda hasta una hora en surtir efecto (salvo el superadministrador, que se revalida en cada consulta). El rendimiento con volumen y la concurrencia no se han medido.

## Riesgo que queda

1. **Oráculos de existencia, bajo.** Quien conoce un UUID puede distinguir por el código de error si existe un usuario o una sede de otro cliente. Exige UUID aleatorios conocidos. No se corrige en esta subetapa y se vuelve a evaluar si algún UUID llega a ser público.
2. **Tablas sin FORCE ROW LEVEL SECURITY, medio para las próximas subetapas.** Las funciones SECURITY DEFINER de 1.2 en adelante saltan el RLS por diseño, así que cada una debe comprobar el cliente de forma explícita y llevar su prueba de aislamiento.
3. **Huecos de alcance.** No hay todavía función de alta de cliente ni de usuario (hoy se hace con privilegios de servicio), ni cifrado de datos personales ni gestión de sus claves. Un administrador puede asignar un rol de su cliente a un usuario sin rol previo, que es la forma prevista de dar de alta, pero queda por decidir en 1.6 cómo se verifica la identidad de esa persona.

## Siguiente paso

Subetapa 1.2, libro de eventos inmutable. Antes de usar datos reales hace falta probar la migración contra un proyecto de Supabase real (D-009 o uno de pago).
