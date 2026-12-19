# Vías de acceso a OpskrOn

Fecha: 19-12-2026. Decisión de origen: D-093 (cualquiera puede contratar) y la instrucción del propietario de que los planes de pago tengan más de una manera de acceso, por ejemplo un código de invitación. Marcas: V leído en el repositorio, NV sin verificar o aún no construido.

## 1. Lo que existe hoy (V)

La base de datos tiene el esquema `altas` con invitaciones para trabajadores de una empresa que ya existe: el administrador crea la invitación, la persona la canjea en `app/acceso/invitacion` y queda vinculada a su tenant (migración `20261222000100_altas_e_invitaciones.sql`, funciones `api.crear_invitaciones` y el canje por la función de borde). El esquema `plataforma` permite al SuperAdmin dar de alta un tenant (`plataforma.alta`, `alta_cliente`). La facturación con Stripe en modo de prueba tiene catálogo, webhook y pruebas de aislamiento, y el portal del cliente está por completar. El alta pública autoservicio existe desde la migración `20270114000100_alta_publica_y_compra.sql`: la persona crea su acceso con correo y contraseña (pantalla `/alta`), confirma el correo con el enlace o un código de seis cifras, y la función de borde `alta-publica` crea la empresa, su primer administrador, la aceptación de las condiciones y el plan Gratis en una sola transacción, sin intervención de un SuperAdmin. Nada se crea antes de que el correo esté verificado (lo comprueba la función de borde y, otra vez, la base). El administrador nuevo configura su segundo factor en el primer acceso y llega a la guía del primer día (`/primeros-pasos`). Los topes contra abuso son datos editables por la plataforma: 10 fallos por origen en 15 minutos, 5 altas por origen y día, 60 altas por hora en toda la plataforma y un interruptor para cerrar el alta (`api.plataforma_alta_publica_politica`).

## 2. Vías propuestas

| Vía | Quién entra | Qué ocurre | Estado |
|---|---|---|---|
| Plan Gratis autoservicio | Autónomo o equipo de hasta cinco personas | Crea su cuenta, fija su centro y ficha. Sin tarjeta | Construido: `/alta` con verificación de correo y guía del primer día. Sin probar en navegador ni contra un Supabase alojado |
| Compra directa | Quien quiere un plan de pago ya | Elige módulos y modalidad en el configurador, se da de alta, paga con Stripe y la cuenta queda activa con ese plan | Construido en modo de prueba: el configurador del sitio puede enlazar a `/alta?plan=...&modalidad=...&c=...` (la elección se conserva hasta Facturación). Probado contra la API de pruebas de Stripe |
| Invitación del pagador | Operarios, supervisores, dispatchers y otras personas que la empresa, la organización o la persona que paga decide autorizar | Quien paga la cuenta (o quien este delegue) invita con el rol que elija; la persona invitada canjea un código, crea su acceso y no paga nada: el cobro es por trabajador activo de la cuenta de quien invita | Existe para operario, supervisor y dispatcher; falta ampliarlo a otros roles y a invitaciones por correo |
| Demostración | Quien quiere ver el producto antes de decidir | Pide una demostración y una persona abre la cuenta de ejemplo o la cuenta real | Existe el formulario; falta el buzón de contacto |
| Alta asistida | Cliente que prefiere que lo hagan por él | Un SuperAdmin abre el tenant con la función que ya existe y envía las invitaciones | Existe en la base de datos; falta la pantalla |

## 3. La invitación es del pagador, no un regalo de la plataforma

El propietario aclaró el 19-12-2026 que la invitación sirve para que quien paga (una empresa, una organización o un usuario) autorice a operadores y a otras personas a entrar en su cuenta. No es un código promocional que conceda planes: no concede plan, no regala tiempo y no crea cuentas de pago por sí sola. El código sigue la misma regla que hoy tienen las invitaciones de trabajadores: se guarda solo su huella SHA-256, caduca, se canjea una vez, queda registrado de forma inmutable quién lo emitió y quién lo canjeó, y el administrador puede anularlo mientras esté pendiente. Lo que sí hay que ampliar es el abanico de roles invitables (por ejemplo un gestor externo o una gestoría con acceso de lectura), con el límite de que nadie puede invitar a un rol superior al suyo y de que cada invitación cuenta como trabajador activo solo si la persona ficha.

Los códigos de plataforma para pilotos, gestorías o promociones quedan descartados mientras el propietario no los pida.

## 4. Orden de construcción

Primero ampliar los roles invitables y su prueba de aislamiento entre dos tenants (pgTAP), luego la invitación por correo desde la consola del administrador, después el campo de canje en el alta pública, y por último el alta pública autoservicio con verificación de correo. La página `servicios/acceso` del sitio describe solo lo que existe y marca el resto como en desarrollo hasta entonces.

## 5. Preguntas abiertas para el propietario

Qué roles externos se podrán invitar además de los de la empresa (gestoría, cliente final con lectura) y si quien invita puede delegar esa potestad. El texto legal de las invitaciones se consulta con abogado después de construir.
