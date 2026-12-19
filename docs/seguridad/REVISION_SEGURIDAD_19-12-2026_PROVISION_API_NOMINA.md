# Revisión de seguridad, 19-12-2026: provisión remota NFC, API pública con webhooks y formatos de nómina

Alcance: commit 820c837 (migraciones 20270127000100, 20270135000100 y 20270135000200, sus funciones de borde y sus pruebas). Revisor: agente `revisor-de-seguridad`, solo lectura. El agente no pudo escribir este archivo y su informe lo guardó el equipo principal sin cambios de fondo. Las pruebas de ataque se ejecutaron sobre copias en un directorio temporal y con la base temporal de `scripts/db-test.sh`, que se destruye sola. Marcas: V comprobado leyendo o ejecutando, R fuente secundaria, NV sin comprobar.

**Resumen:** 0 críticos, 2 altos, 4 medios, 13 bajos. No se encontró fuga entre empresas, RLS ausente, SECURITY DEFINER sin `search_path` fijo, inyección SQL ni secretos en el repositorio.

**Recomendación del revisor sobre el ensayo:** no aplicar las migraciones tal como están. Aplicarlas tras corregir los dos altos y, si ya se va a crear la credencial de login, el rol separado (M-3). Las migraciones de integraciones y de nómina aún no están aplicadas, así que editarlas ahora cuesta menos que una migración correctiva. No debe publicarse nada sin corregir A-1, A-2, M-3 y M-4.

## Qué se ejecutó (V)

- `scripts/db-test.sh` con las tres pruebas nuevas: 567 pruebas, PASS. Las migraciones se aplican en orden sin error.
- `node --test` sobre provision_remota, api_publica, webhooks_salida y nfc-provision-remota: 52 de 52.
- `scripts/check-licenses.mjs`: 737 paquetes, OK. ajv 8.20.0 y js-yaml 4.3.2 son MIT y solo de desarrollo; sus transitivas fast-uri (BSD-3-Clause) y argparse (Python-2.0) están permitidas. `npm audit` no marca ajv ni js-yaml (R).
- Búsqueda de secretos con expresiones regulares sobre los 79 archivos del commit: nada real. Solo un `sk_test_simulado` de un simulador y un vector de prueba HMAC. gitleaks no está instalado aquí; el historial completo queda NV y CI lo cubre con gitleaks 8.30.1 (R).

## Alto

### A-1. Un instalador habilitado reprovisiona o sustituye etiquetas activas ajenas y se lleva sus claves vigentes (V, ejecutado)

Dónde: `supabase/migrations/20270127000100_provision_remota_nfc.sql`, líneas 541-556 (la reprovisión de una etiqueta activa o en reserva solo exige `reprovisionar=true`, sin comprobar la vía), 506-507 y 83-102 (con `sustituye` el núcleo revoca una etiqueta viva de la empresa) y 625-627 (la etapa «anteriores» entrega las claves de la época en servicio).

Escenario. Un instalador con habilitación de 30 días ve el UID de cualquier etiqueta de su empresa, porque un móvil lo lee en un segundo.
1. Pide una concesión con `reprovisionar=true` para la placa de una sede o la tarjeta de un trabajador.
2. Recibe las cinco claves en servicio con la etapa «anteriores».
3. Recibe las nuevas con la etapa «nuevas».
4. Cierra con un mensaje que fabrica él mismo con esas claves, sin tener la etiqueta.

Resultado: queda dueño de las claves de esa etiqueta y puede firmar presencias válidas a nombre de un trabajador o de una sede. Ejecutado en una copia de la prueba: el instalador obtuvo la reprovisión, las claves «anteriores» fueron exactamente las desplegadas, cerró con un mensaje forjado y la etiqueta quedó «activa». También revocó con `sustituye` una etiqueta activa de la empresa. Ruido residual: la etiqueta pasa unos segundos a `en_provision` y queda en la cadena de auditoría, lo que permite detectarlo después pero no impedirlo.

Corrección mínima: en `borde_provision_solicitar`, tras la línea 541, rechazar con `reprovision_solo_administrador` si la vía no es `administrador`; hacer lo mismo con `p_sustituye` antes de la línea 506. Mejor aún, exigir en la reprovisión una prueba de posesión: un mensaje SDM válido de la época actual con contador nuevo, comprobado con `verificar_sdm`, antes de entregar «anteriores».

### A-2. `api_fichajes` es cuadrática, no hay `statement_timeout` y el pool de la API es compartido (V, ejecutado)

Dónde: `20270135000200_integraciones_api_y_webhooks.sql`, líneas 455-457 (`v_datos := v_datos || jsonb_build_object(...)` dentro del bucle) y 431 (hasta 200 personas y 62 días por llamada); `supabase/functions/api-publica/index.ts:17` (pool de 5 conexiones compartido por todas las empresas). El rol `ops_integracion` no tiene `rolconfig`, así que no hay `statement_timeout`.

Escenario. Un administrador de cualquier empresa con 100 o más trabajadores crea una clave con `limite_min=600` (el tope de la línea 42) y consulta 62 días. Medido en local con elementos del mismo tamaño: 1.000 elementos tardan 0,28 s, 3.000 tardan 2,6 s, 6.000 tardan 10,9 s y 12.400 tardan 56 s. El mismo contenido con `jsonb_agg` tarda 10, 31 y 66 ms. Con unas pocas llamadas paralelas se ocupan las 5 conexiones y la API queda caída para todas las empresas. Una integración legítima y mal configurada produce el mismo efecto sin mala fe. El tiempo de `l1.tramos` por persona no se midió (NV).

Corrección mínima: sustituir el bucle por una sola consulta con `jsonb_agg` y lateral sobre `l1.tramos`; ejecutar `alter role ops_integracion set statement_timeout = '10s'`; limitar la página a menos personas (por ejemplo 50) o a un máximo de tramos; valorar que la plataforma, y no el administrador, fije el techo de `limite_min`.

## Medio

### M-1. Secretos de webhook en claro (pendiente 58) (V, lectura)

Dónde: migración de integraciones, líneas 74-82 (`secreto` y `secreto_anterior`), 599-618 (`tomar_entregas` los devuelve) y 756-757 (la rotación los copia). Cualquier lectura de la base los expone: una copia de seguridad filtrada, un `service_role` robado o una inyección en otra función definer. Con el secreto se firman eventos falsos (`periodo.cerrado`, `ausencia.aprobada`) hacia el sistema del cliente. Medio y no Alto porque el cuerpo lleva pocos datos, el receptor puede releer por la API y la tabla no es legible por la API (RLS false, sin grant, probado). Mitigación mínima: cifrar con Supabase Vault (R, a confirmar disponible) o con una clave de envoltura que solo tenga la función de entrega. Con M-3 resuelto la superficie baja mucho.

### M-2. SSRF: lista de IP incompleta, rebinding y puertos libres (V, ejecutado con node)

Dónde: `supabase/functions/_shared/webhooks_salida.ts` líneas 65-78 (`esIpNoPublica`), 80-90 (`comprobarUrl`) y 112-122; `webhooks-entrega/index.ts` líneas 34-43 (resolución y `fetch` son dos búsquedas de DNS distintas, rebinding ya conocido); migración, líneas 61-62 y 701-706.

Comprobado: la base acepta `https://127.1/`, `https://0x7f.1/`, `https://example.com:22/`, `:6379` y `https://169.254.169.254.nip.io/`. Bloquea la IP en notación decimal, `[::1]`, el punto final y el userinfo. El borde rechaza 127.1 y 0x7f.1 porque `URL()` las normaliza, así que hoy no son explotables. `esIpNoPublica` deja pasar en IPv6 `::ffff:7f00:1`, `::ffff:a9fe:a9fe` (forma hexadecimal), `fe90::`, `fea0::` y `feb0::` (link-local), `64:ff9b::/96` (NAT64), `::7f00:1` (IPv4-compatible) y `2002:7f00:1::` (6to4); solo bloquea `::ffff:a.b.c.d` en decimal y `fe80:`. Si `Deno.resolveDns` devuelve la forma decimal es NV. También pasan los rangos de documentación y los hosts con punto final. No hay lista de puertos: el POST puede ir a cualquier puerto de un host público.

Escenario. Un administrador pone un dominio con TTL 0 que alterna una IP pública y una interna. La función comprueba la pública y `fetch` conecta a la interna. Lo atenúa que sea solo https con certificado verificado. Queda, como mínimo, un barrido ciego de puertos internos, con `tiempo_agotado` frente a `error_de_red` visibles en `ultimo_error`, y POST firmados a cualquier puerto público. Que la red de las Edge Functions tenga servicios internos alcanzables es NV.

Corrección mínima: exigir puerto 443 en la base (regex) y en `comprobarUrl`; completar el filtro IPv6 interpretando la dirección en bytes (`::ffff:0:0/96` en cualquier forma, `fe80::/10`, `::/96`, `64:ff9b::/96`, `2002::/16`, `100::/64`); quitar el punto final del host antes de comprobar; cerrar el rebinding conectando a la IP ya validada (`Deno.connect` a la IP y `Deno.startTls` con hostname para SNI y certificado) o una salida por proxy con lista de denegación (no probada, NV).

### M-3. Un solo rol, `ops_integracion`, para la función pública y para la entrega (V, lectura)

Dónde: migración de integraciones, líneas 822-824, con `api-publica/index.ts:17` y `webhooks-entrega/index.ts:20`, que usan la misma `OPS_INTEGRACION_DB_URL`. `api-publica` está abierta a Internet con `verify_jwt=false`. Quien la comprometa o filtre su variable de entorno puede ejecutar `integ.tomar_entregas(100)`, que devuelve URL, carga y secretos de webhook de todas las empresas, y marcar entregas como entregadas con `registrar_entrega`. Corrección mínima: crear `ops_entrega` (login y secreto aparte) con solo `tomar_entregas` y `registrar_entrega`, y dejar a `ops_integracion` solo los cinco `api_*`.

### M-4. «Probar», número de webhooks y reparto sin tope: abuso saliente e inanición entre empresas (V, ejecutado)

Dónde: migración de integraciones, líneas 767-783 (probar sin límite), 725-729 (sin tope de webhooks por empresa) y 605-610 (la cola es FIFO global). 300 llamadas a `api.integ_webhook_probar` dejaron 306 entregas pendientes. Un administrador con MFA apunta N webhooks a un servidor que no responde (cada envío espera 10 s) o a un tercero: usa OpskrOn como emisor de tráfico firmado, satura la tanda de 25 envíos de cada minuto, retrasa los avisos de otras empresas y llena `integ.entrega`, cuyas filas no se pueden borrar por el trigger. Corrección mínima: tope de 10 webhooks por empresa; máximo de 5 pruebas por hora y webhook; en `tomar_entregas`, un máximo por empresa y tanda con `row_number()` sobre `tenant_id`, o una cola por empresa.

## Bajo

- **B-1. UID acaparable y oráculo entre empresas (V, ejecutado).** `provision_remota_nfc.sql` 525-527 frente a 72-82. Una petición con sede inválida contesta `uid_no_registrable` si el UID es de otra empresa, `sede_no_valida` si está libre y `etiqueta_ya_registrada` si es propio, y eso distingue «existe en otra empresa» de «libre». Una empresa registró el UID 04e20000000099 y la empresa B quedó con `uid_no_registrable`; un competidor con UID previsibles de un lote puede bloquear altas ajenas, con límite de 1.000 por día. Corrección: validar sede y zona antes de consultar el UID, como el núcleo, y dar a la plataforma una vía para liberar UID acaparados.
- **B-2. Comparación no constante del secreto de entrega.** `webhooks-entrega/index.ts:50` usa `t.length !== SECRETO.length` y un `every` con salida temprana (V, lectura). Filtra la longitud y permite medir el tiempo. Corrección: comparar los SHA-256 de ambos lados con `timingSafeEqual`.
- **B-3. Cursor inválido y 401 sin rastro (V, ejecutado).** La migración valida el cursor con `^[0-9a-f-]{36}$` (líneas 328, 369, 432 y 483) pero luego hace `::uuid` (337, 374-377, 437 y 498). Un cursor de 36 «a» lanza 22P02 en fichajes y ausencias y el borde devuelve 500. La excepción deshace el contador de ritmo y la anotación, así que el titular de una clave puede emitir llamadas baratas sin gasto de cuota. Los 401 de clave inexistente tampoco se anotan ni se limitan, y `integ.acceso` no guarda IP. Corrección: regex de uuid estricto o capturar la excepción, y anotar un hash de IP.
- **B-4. `integ.acceso` crece sin retención.** Una fila por llamada, hasta 600 por minuto y clave, y el trigger impide purgarla (V, lectura). Falta política de retención, por ejemplo particiones que se desvinculan.
- **B-5. Segundo factor sin marca de tiempo.** `provision_remota_nfc.sql:338-342`, prueba 407: si el claim `amr` no trae marca de tiempo, no se aplica el límite de 4 horas. Con tokens reales el `amr` trae marca de tiempo (R); si falta, mejor rechazar.
- **B-6. Límites superables en paralelo** (líneas 383-413 y 498-501; NV, no ejecutado). Comprobar y luego insertar, sin serializar. Corrección: `pg_advisory_xact_lock(hashtext(actor))` al inicio de `borde_provision_solicitar`.
- **B-7. 429 evitables.** Una concesión anulada por `sustituida` (el reintento legítimo sobre la misma etiqueta) cuenta para `sin_cerrar_por_hora=20` (402-406) y para las 8 por día y etiqueta; con un lector inestable el instalador se bloquea en una hora. `espera_s` es siempre 300 aunque la ventana sea de una hora (línea 500; `provision_remota.ts:118-125`). La API usa ventana fija por minuto y cuenta también los 400 de la base (256-258). Corrección: excluir `sustituida` del recuento, calcular `Retry-After` con el primer vencimiento real y valorar ventana deslizante.
- **B-8. Lectura de provisión sin segundo factor.** Las políticas de lectura usan solo `app.current_rol() = 'admin_tenant'` (963-968), mientras `integ.*` exige `app.soy_admin_con_mfa()`. Un administrador sin segundo factor lee UID completos y `session_id`. Corrección: usar `soy_admin_con_mfa()`.
- **B-9. Menores de la función de borde `fichaje-nfc`.** CORS `access-control-allow-origin: *` (index.ts:35-39; se autentica por cabecera, no por cookie, así que no es explotable hoy); `dep.usuario` fuera del `try` (provision_remota.ts:140); `tlsAceptable` deja pasar si falta `x-forwarded-proto` (103-106); una cuenta sin rol recibe `sin_rol_vigente` sin límite ni rastro (483-485).
- **B-10. Faltan triggers de TRUNCATE** (`core.rechazar_modificacion`) en `integ.entrega`, `integ.webhook` e `integ.clave_api` (líneas 151, 170 y 185). Los roles de la API ya no tienen el permiso (probado); solo protegen al propietario.
- **B-11. Minimización de datos (RGPD).** Los avisos de `fichaje.corregido` llevan el motivo, que es texto libre (línea 591), y `ausencia.*` y `/v1/ausencias` llevan la categoría, que puede ser dato de salud (línea 574). Está acotado por alcance y por la elección del administrador. Va al abogado.
- **B-12. `supabase/config.toml` sin `[functions.api-publica]` ni `[functions.webhooks-entrega]` con `verify_jwt = false`.** `scripts/ensayo/desplegar-funciones.sh:12` sí los pone en false. Con el CLI local o un despliegue manual, un Bearer `opk_` daría 401 en la pasarela. Es una incoherencia funcional, no una fuga. El comportamiento en el servicio alojado es NV.
- **B-13. `nomina_guardar_perfil`** (`20270135000100_nomina_formatos_exportacion.sql:143-190): `titulos_largo`, `notas` y `conceptos[].codigo` no tienen tamaño máximo ni control de caracteres (172-175 y 183). `verificado` lo marca el propio cliente (173, 184). El exportador ya neutraliza fórmulas (`src/nomina/exportar.ts:84-90`) y el modo «nunca» (línea 188). `tenant_id` se descarta (143) y `verificacion` no se escribe (V, lectura). Tampoco hay rastro de auditoría de los cambios de perfil (NV, existía antes). El prefijo `opk_` con 32 bits y único global (línea 40) puede dar colisiones de alta a gran escala.

## Revisado sin hallazgos (V)

- Los 23 objetos SECURITY DEFINER nuevos de dispositivos, fich, api e integ tienen `search_path` fijo (0 sin él).
- `anon`, `authenticated` y `service_role` no ejecutan `borde_provision_*` ni `integ.*`; `ops_borde` ejecuta solo las seis puertas.
- Las tablas nuevas tienen `tenant_id`, RLS y política. `integ.webhook_secreto` tiene política `using(false)` y sin grant. `integ.clave_api` oculta la huella por privilegios de columna.
- Las tablas de provisión son de solo inserción con trigger de UPDATE, DELETE y TRUNCATE, y las claves no se guardan en concesiones, rechazos, habilitaciones, auditoría, placas, lecturas ni libro.
- La concesión queda ligada a cuenta, sesión y UID, y cada etapa de claves se entrega una sola vez.
- `api-publica` no tiene inyección SQL: el nombre de función sale de un mapa fijo y los argumentos van parametrizados. La clave se compara por huella SHA-256 con índice único y 256 bits de entropía. No hay fuga de `tenant_id`: sale de la huella de la clave.
- `webhooks_salida.ts` usa HMAC-SHA256 sobre `t.cuerpo`, con tiempo en la firma, redirección manual, espera de 10 s y secreto doble durante la rotación.
- La herramienta cliente `scripts/nfc/provision` no imprime ni guarda claves ni tokens.

## Casos de ataque que faltan en las pruebas

Provisión (`30_provision_remota_nfc.test.sql`): reprovisión con `reprovisionar=true` sobre etiqueta activa ajena (hoy pasaría y debe fallar); `sustituye` sobre etiqueta viva; sonda de UID entre empresas con sede inválida; acaparamiento de un UID y vías de liberación; peticiones paralelas a solicitar y a claves (necesitan un script de concurrencia, no pgTAP); `anon` y `service_role` sobre las puertas; claims sin `session_id` o con `amr` sin marca de tiempo; administrador sin MFA leyendo las tablas; concesión usada desde otra sesión del mismo usuario.

Integraciones (`30_integraciones_api_y_webhooks.test.sql`): URL de webhook con 127.1, 0x7f.1, puertos 22 y 6379, nip.io, punto final y userinfo; tope de webhooks, probar repetido y equidad entre empresas; cursor de 36 caracteres que no es uuid; tiempo de `api_fichajes` con cientos de tramos y `statement_timeout`; que `ops_integracion` no lea secretos tras separar el rol; clave con `limite_min=600` y volumen alto.

Nómina (`31_nomina_formatos_exportacion.test.sql`): cliente enviando `tenant_id` ajeno, `verificacion` o `verificado`; `titulos_largo` y `notas` enormes o con caracteres de control.

Pruebas Node de `webhooks_salida`: IPv6 en hexadecimal, link-local fe90 a febf, NAT64, 6to4 y puertos.

## No comprobado (NV)

Ejecución bajo Deno y en el servicio alojado (DNS de `Deno.resolveDns`, red interna de las Edge Functions, `verify_jwt`); logs de la plataforma y de Postgres, por si un error de postgres.js imprime los parámetros, incluida la clave de envoltura de `set_config('ops.kek_sdm', $1)` (preexistente); historial completo con gitleaks; rendimiento real de `l1.tramos`; condiciones de carrera con transacciones paralelas; disponibilidad de Vault en el proyecto alojado. Una revisión limpia no prueba que no haya fallos: esto cubre las tres migraciones, sus funciones de borde y sus pruebas, no el resto del repositorio ni la consola.
