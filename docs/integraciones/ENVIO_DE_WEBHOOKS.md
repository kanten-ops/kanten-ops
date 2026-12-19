# Envío de webhooks y API de lectura: roles, variables de entorno y riesgo residual

Este documento describe cómo se despliega y qué protege el envío de webhooks salientes y la API de lectura (D-112, endurecidos en D-113 tras la revisión de seguridad del 19-12-2026). La referencia de la API para quien la consume es `openapi.yaml`.

## Cuatro funciones de borde, tres credenciales de base de datos

| Función | JWT | Se autentica con | Rol de base de datos | Qué puede hacer |
|---|---|---|---|---|
| `api-publica` | desactivado | clave de API del cliente | `ops_integracion` | Ejecutar las cinco funciones `api_*` de lectura y nada más |
| `webhooks-entrega` | desactivado | secreto de entrega compartido (`OPS_ENTREGA_SECRETO`) | `ops_entrega` | Ejecutar `integ.tomar_entregas` y `integ.registrar_entrega` y nada más |
| `webhooks-gestion` | activado | sesión del administrador con segundo factor | la del propio usuario (PostgREST) | Guardar un webhook y rotar su secreto, añadiendo la clave de envoltura |
| el resto | activado | sesión de usuario | la del propio usuario | Sin cambios |

`ops_integracion` y `ops_entrega` nacen sin inicio de sesión y sin herencia. Quien despliega crea un inicio de sesión para cada uno, con su propia contraseña, fuera de las migraciones y fuera del chat. Si la credencial de `api-publica` se filtra, el atacante lee como mucho lo que lea una clave de API de esa empresa (la función `autenticar` exige una clave válida), pero no alcanza la bandeja de entregas, que contiene direcciones y secretos de todas las empresas. Esa separación es la corrección de M-3.

Los dos roles tienen `statement_timeout = '10s'` fijado con `alter role`, de modo que una consulta cara no ocupa una conexión indefinidamente. En un proyecto alojado hay que comprobar que la plataforma permite esa orden para esos roles (pendiente 59).

## Variables de entorno de las funciones de borde

Ningún valor se escribe en el repositorio, en el chat ni en un registro. Se fijan como secretos de cada función.

| Variable | Función | Contenido |
|---|---|---|
| `OPS_INTEGRACION_DB_URL` | `api-publica` | Cadena de conexión del rol `ops_integracion` |
| `OPS_ENTREGA_DB_URL` | `webhooks-entrega` | Cadena de conexión del rol `ops_entrega` |
| `OPS_ENTREGA_SECRETO` | `webhooks-entrega` | Secreto largo que debe presentar quien dispara la entrega (se compara por SHA-256 con comparación de tiempo constante) |
| `OPS_WEBHOOK_KEK` | `webhooks-entrega` y `webhooks-gestion` | Clave de envoltura de los secretos de firma: 64 caracteres hexadecimales en minúscula (32 bytes) |
| `OPS_CORS_ORIGENES` | `webhooks-gestion` y `fichaje-nfc` (opcional) | Lista de orígenes permitidos separada por comas (solo `https` y `http://localhost`). Sin ella, solo `https://app.opskron.com`; un origen ajeno no recibe ninguna cabecera de permiso |
| `OPS_ORIGEN_SAL` | `api-publica` (opcional) | Sal con la que se calcula la huella del origen de las peticiones que se anotan en el registro de accesos |

Si falta `OPS_WEBHOOK_KEK` o no tiene el formato exigido, `webhooks-entrega` y `webhooks-gestion` contestan 503 sin tocar la base: fallan cerradas. La clave no está nunca en la base de datos.

## Cifrado del secreto de firma (M-1)

Cada webhook tiene un secreto de firma que se muestra una sola vez al crearlo o rotarlo. En la base se guarda cifrado con `pgp_sym_encrypt` (pgcrypto), y la clave llega como parámetro `p_kek` de las funciones que la necesitan:

- `api.integ_webhook_guardar` y `api.integ_webhook_rotar_secreto` la reciben de la función de borde `webhooks-gestion`, que añade `OPS_WEBHOOK_KEK` a la petición del administrador antes de reenviarla a PostgREST. La aplicación llama a esa función de borde y no a la RPC directamente.
- `integ.tomar_entregas(p_max, p_kek)` la recibe de `webhooks-entrega`, descifra en memoria el secreto de cada entrega que toma y lo devuelve junto con la entrega. Si un secreto no se descifra (por una clave equivocada), la entrega sale con la lista de secretos vacía, el envío la rechaza con `secreto_ilegible` sin firmar ni enviar nada y se reintenta con la espera habitual.

Quien tenga la base sin la clave ve bytes cifrados. Quien tenga la clave sin la base no ve nada. Los respaldos de la base no contienen secretos utilizables. Queda por fijar quién custodia la clave y cada cuánto se rota (pendiente 104).

## Qué comprueba el envío de una entrega

1. **Al guardar el webhook**, la base exige `https`, el puerto 443 (o ninguno), un nombre con punto, sin credenciales, sin dirección numérica ni con el último trozo numérico, y como mucho 10 webhooks por empresa.
2. **Al enviar**, `comprobarUrl` repite las comprobaciones, quita el punto final del nombre, rechaza cualquier puerto distinto del 443 y resuelve el nombre (A y AAAA).
3. **Cada dirección resuelta se interpreta en bytes**, no por su texto, y se rechaza si cae en un rango que no es de Internet pública. IPv4: `0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16`, `172.16/12`, `192.0.0/24`, `192.0.2/24`, `192.168/16`, `198.18/15`, `198.51.100/24`, `203.0.113/24`, `224/4` y `240/4`. IPv6: `::/96`, `::ffff:0:0/96` (la IPv4 mapeada en cualquier forma, con puntos, hexadecimal o mayúsculas), `64:ff9b::/96` y `64:ff9b:1::/48`, `2002::/16`, `100::/64`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`, `2001:db8::/32`, `2001::/32`, `2001:10::/28`, `3fff::/20` y `5f00::/16`. Lo que no se puede interpretar se trata como no público.
4. **Segunda resolución inmediatamente antes de conectar.** El conjunto de direcciones tiene que ser el mismo que en la primera; si cambia, no se envía y la entrega se reintenta (`direccion_cambiante`).
5. **No se siguen redirecciones** (una respuesta 3xx cuenta como fallo, `redireccion_no_seguida`), y el envío tiene un límite de tiempo de 10 segundos.

## Riesgo residual: reasignación DNS entre la comprobación y la conexión

La comprobación de dos resoluciones seguidas cierra la forma habitual del ataque (un nombre que contesta una dirección pública la primera vez y una interna la segunda, a ráfagas de TTL cero). No cierra por completo la ventana de milisegundos entre la segunda resolución y la conexión que abre el motor de ejecución: un atacante que controle el DNS autoritativo del nombre y acierte con ese instante podría hacer que la conexión vaya a una dirección interna.

La solución completa es conectar a la dirección ya validada: `Deno.connect({ hostname: <ip validada>, port: 443 })` seguido de `Deno.startTls(conn, { hostname: <nombre> })`, de modo que el nombre solo se usa para SNI y para verificar el certificado, y la petición HTTP se escribe sobre esa conexión. No se activó porque no se pudo ejecutar bajo Deno en esta sesión y escribir a mano un cliente HTTP sobre una conexión TLS sin probarlo con servidores reales es más arriesgado que el riesgo que cierra. Mitigaciones vigentes: el envío solo sale a 443 con certificado válido para el nombre (una dirección interna rara vez presenta un certificado público válido para ese nombre), la respuesta nunca se devuelve al cliente (solo se guarda el código de estado), y el alcance de lo que un SSRF a ciegas puede hacer queda limitado por el puerto 443. Pendiente 61.

## Techo de ritmo y reparto

- Cada clave de API tiene su límite por minuto, pero el límite efectivo es `least(limite_min, techo de la empresa)`. El techo por defecto es 120 por minuto. Solo la persona con rol de superadministrador de la plataforma lo cambia, con `api.plataforma_integ_techo_ritmo(tenant, techo, motivo)`; el cambio queda en una tabla de solo inserción y en la cadena de auditoría. Un administrador de empresa no puede pedir para una clave más que el techo (la función de alta responde 22023).
- `integ.tomar_entregas` reparte cada tanda con `row_number() over (partition by tenant_id ...)` y toma como mucho cinco entregas por empresa, para que una empresa con muchos avisos pendientes no deje sin turno a las demás.
- Una prueba de envío por el administrador está limitada a cinco por hora y webhook.
- `/v1/fichajes` admite 50 personas por página y un tope de jornadas por página; el coste de una página de 200 personas por 62 días se prueba en `32_rendimiento_api_fichajes.test.sql` (umbral de 3 s).

## Qué no se ha comprobado

La ejecución de las cuatro funciones de borde bajo Deno, el envío contra un servidor con TLS y DNS reales, el permiso para `alter role ... set` en el proyecto alojado y la creación de los inicios de sesión de los dos roles. Las pruebas de la lógica se ejecutan con Node (`_shared/*.test.ts`), las de base con pgTAP y el recorrido `scripts/e2e-integraciones/recorrido.sh` con una base PostgreSQL real, receptores de webhook locales y el conector como proceso aparte.
