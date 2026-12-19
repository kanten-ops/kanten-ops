-- La pantalla «Cómo se usan tus datos» se muestra a cada persona trabajadora antes de su primer fichaje (src/componentes/privacidad). Los
-- recorridos de navegador ya parten de empresas con personas que la han leído, para no repetir ese paso en cada uno: esta línea anota la
-- lectura de la versión vigente del texto para todas las personas con cuenta que existan cuando se carga. Los recorridos de la propia
-- pantalla (scripts/e2e/recorrido-privacidad.mjs) crean una persona nueva que no la ha leído.
--
-- La versión tiene que ser VERSION_INFORMACION de src/privacidad/textos.ts: una prueba (src/privacidad/textos.test.ts) falla si no coincide,
-- de modo que al subir la versión del texto hay que subirla también aquí.
insert into privacidad.lectura_informacion (tenant_id, user_id, version, canal)
select t.tenant_id, t.user_id, '2026-12-19.1', 'pwa' from core.trabajador t where t.user_id is not null
on conflict (tenant_id, user_id, version) do nothing;
