# Descubrimiento de la subetapa 1.5a: flujos de L1 en la base de datos

Fecha: 01-12-2026. Cumple la regla «Descubrimiento antes de construir» (`CLAUDE.md`, sección 9) para la parte de base de datos de la subetapa 1.5 de `docs/PLAN_FASE_1.md`. El cliente, las pantallas, la cola local y la lectura de placa quedan fuera: esta nota cubre solo lo que vive en Postgres. Marcas: **V** leído en la fuente durante esta sesión, **R** tomado de una fuente secundaria o de un documento del repositorio sin releer su fuente, **NV** sin verificar. Toda cifra legal que aparece aquí es R o NV: ninguna fuente oficial se releyó hoy.

La nota no repite los estudios de software del 29-11-2026. Parte de `P_software_reglas_como_datos.md` y `P_software_ausencias_y_nomina.md`, que ya compararon motores de reglas, validadores de esquema, libros de ausencias y festivos, y añade tres cosas: lo que el repositorio ya tiene y se reutiliza, la relectura de las licencias que deciden algo, y la decisión de esta subetapa para cada pieza.

## 1. Qué hay que construir

Siete piezas, todas en el servidor y con datos sintéticos.

1. Política de presencia en tres niveles (plataforma, cliente y sede) como datos versionados, con suelos de plataforma que ningún nivel inferior puede rebajar, herencia explícita, resolución de la política vigente en una fecha y documentos validables. Requisitos L1-F-18, F-20, F-21, F-33 y S-33.
2. Emparejado de jornada a partir de los eventos del libro: entrada y salida, salida de turno por eventualidad (D-043), jornada abierta, registros de duración cero o casi cero como sospechosos y salida automática marcada como automática. Requisitos L1-F-01 a F-06 y F-09.
3. Correcciones por adición con segunda aprobación de otra persona, en estados propuesta, aprobada y rechazada. Requisitos L1-F-10 a F-13.
4. Trabajadores temporales con pases de 1 a 24 horas, caducidad y autorizante inmutable (`CLAUDE.md`, sección 6). Requisito L1-F-15.
5. Libro de ausencias de solo inserción con saldo como suma (D-057), indisponibilidad que no consume saldo frente a ausencia solicitada que sí lo consume, aviso de choque con un turno asignado y adjuntos tratados como dato de salud reforzado.
6. Cuadrantes con borrador y publicación, publicación registrada como evento, ofertas e intercambios con comprobación de descanso antes de aceptar (RQ-L4-06, RQ-L4-08).
7. Registro de rechazos reutilizando el existente.

## 2. Lo que ya existe en el repositorio y se reutiliza

| Pieza existente | Dónde | Cómo se reutiliza |
|---|---|---|
| Función única del claim y ayudas de rol | `app.current_tenant_id()`, `app.current_rol()`, `app.soy_admin_con_mfa()` (1.1) | Todas las funciones y políticas nuevas leen el cliente y el rol de ahí, y confirman el rol contra `core.rol_usuario` como hace `ledger.ingerir_evento` |
| Ingestión interna del libro | `ledger.ingerir` (1.2) | Las salidas automáticas y las correcciones aprobadas entran en el libro como eventos de origen `servidor`, con el hash calculado por la misma fórmula `sha256-v1`. El libro no cambia |
| Contrato del evento | `ledger.extraer` (1.2 y 1.3) | Se usa `corrige_event_id` para enlazar la corrección con el evento original y la salida automática con su entrada. No se añade ninguna clave al contrato |
| Seudónimo del autor | `ledger.seudonimo_autor` (D-036) | Autores de políticas, pases, correcciones, cuadrantes y ausencias, sin cuentas en claro |
| Auditoría inmutable | `ledger.registrar_auditoria` y `dispositivos.auditar` (1.2 y 1.3) | Publicar una política, emitir un pase, decidir una corrección y publicar un cuadrante quedan en la cadena de auditoría del cliente |
| Registro de rechazos | `core.registro_seguridad` con `ledger.registrar_rechazo` y su tope de cien por hora y autor (1.1 y 1.2) | Punto 7 del encargo: los rechazos de esta subetapa van ahí, no a una tabla nueva |
| Bloqueo por cliente | `ledger.bloquear_tenant` (1.2) | Serializa la cadena de ausencias como serializa el libro |
| Codificación sin ambigüedad del hash | `ledger.uuid_bytes`, `ledger.micros`, `ledger.campo`, `ledger.opt_uuid` (1.2) | La cadena de ausencias y la de versiones de cuadrante usan las mismas piezas con otra etiqueta de dominio |
| Exigir administrador con segundo factor | `dispositivos.exigir_admin` (1.3) | Publicar políticas y emitir pases |
| Valores pendientes de pasar a política | Ritmo (60 por minuto), tope de retenidos (50), salto de contador (50) y antigüedad (12 horas), `INFORME_SUBETAPA_1_3.md`, riesgo 7 | Entran como parámetros de la plantilla de plataforma. Conectarlos a `dispositivos.borde_ingerir` exige reescribir esa función, y se deja para un cambio aparte (sección 6) |
| Parámetros de la plantilla «Presencia reforzada v1» | `paquetes_lineas/L1_presencia_jornada/02_producto_y_roles.md`, sección 6.3 | Son la plantilla de plataforma que siembra la migración, con sus valores marcados NV como en el paquete |
| Reglas estándar de descanso | `paquetes_lineas/L4_turnos_cuadrantes/02_producto_y_roles.md`, sección 3.2 | Descanso mínimo entre jornadas de 12 horas, que el paquete atribuye al artículo 34.3 del Estatuto. Aquí es R, porque el texto oficial no se releyó hoy |
| Modelo de ausencias | `P_software_ausencias_y_nomina.md`, sección 9, y D-057 | Libro de solo inserción, saldo como suma, categorías neutras, cadena propia separada de la de presencia |
| Banco de pruebas | `scripts/db-test.sh`, `fixtures/nucleo.sql`, la matriz de `04_dispositivos.test.sql` y `scripts/db_mutantes_1_3.py` | La suite nueva reutiliza el cliente simulado A y B, la ayuda `tests.actuar` y el patrón de mutantes |

## 3. Código abierto y comercial consultado

Las licencias marcadas V se releyeron hoy en el archivo LICENSE de la rama principal, descargado de `raw.githubusercontent.com`. Las demás proceden de los estudios del 29-11-2026, que las leyeron entonces.

| Pieza | Qué aporta | Licencia | Decisión |
|---|---|---|---|
| `supabase/pg_jsonschema` | Validación de `jsonb` contra JSON Schema dentro de Postgres (`jsonb_matches_schema`, README leído hoy) | Apache-2.0 [V] | **Vigilar.** El PostgreSQL de pruebas no la trae y su disponibilidad en el proyecto alojado sigue NV. Se construye una comprobación equivalente en PL/pgSQL con el mismo vocabulario (sección 4), de modo que el esquema guardado se pueda pasar después a `jsonb_matches_schema` sin reescribirlo |
| `ajv-validator/ajv` | Validación JSON Schema en el cliente y en Node | MIT [V] | **Adoptar en el cliente** cuando exista el editor. No entra en esta subetapa, que es solo base de datos |
| `ChromeGG/cel-js` y CEL | Lenguaje de condiciones no Turing-completo | MIT [V] | **Aplazar.** Los parámetros de esta subetapa son valores con tipo, mínimo, máximo y listas, sin expresiones, de modo que no hace falta un motor. Las condiciones expresadas por el cliente llegan con las reglas de convenio |
| `jwadhams/json-logic-js` | Reglas como JSON | MIT [V] | **Descartar** como motor, igual que el estudio P |
| `arkhipov/temporal_tables` | Historial temporal de tablas | BSD-2-Clause [V] | **Descartar** como base: no modela estados, aprobación ni hash. La vigencia se resuelve con filas de solo inserción y `valid_from` |
| `substrat-run/substrat`, motor de ausencias | Libro de solo inserción, saldo como suma, máquina de estados | AGPL-3.0 [V] | **Estudiar y reimplementar sin copiar.** No se abrió su código en esta sesión; el diseño sale del resumen del estudio P |
| `frappe/hrms` | Apuntes de ausencia, asignación y caducidad | GPL-3.0 [V] | **Estudiar y reimplementar**, como dice el estudio P. No se incorpora nada |
| `OrangeHRM/orangehrm` | Derechos de ausencia con vigencia | GPL-3.0 [V] | **Estudiar**. No se incorpora nada |
| `odoo/odoo`, `hr_holidays` | Devengo por hitos y arrastre | LGPL-3.0 [V] | **Estudiar**. No se incorpora nada. El devengo por hitos queda fuera de esta subetapa |
| `TimefoldAI/timefold-solver` | Optimización de cuadrantes | Apache-2.0 [V] | **Vigilar.** Resuelve la asignación automática, que no se pide. La comprobación de descanso de un intercambio es una consulta simple |
| Sesame, Factorial, Personio, Skello (comerciales) | Ofertas e intercambios de turno con aprobación, avisos legales antes de publicar | Propietarias [R, capturas y búsquedas citadas en `SINTESIS_CAPTURAS_COMPETENCIA.md` y en el paquete L4] | **Referencia de producto.** No se leyó su documentación técnica |

No se incorpora código AGPL, GPL, LGPL ni BSL. Ninguna dependencia nueva entra en `package.json`.

## 4. Decisión por pieza

**Política en tres niveles: construir.** Ninguna pieza leída modela suelos, delegación por parámetro y origen visible (estudio P, sección 4). Una sola tabla de versiones de solo inserción guarda los tres niveles, con la plataforma sin cliente. La versión vigente en una fecha es la última con `valid_from` anterior o igual a esa fecha, de modo que una versión con vigencia futura no toca el pasado (L1-F-18) y nunca hace falta modificar una fila. Cada versión declara de qué versión del nivel superior parte (herencia explícita). Los suelos se comprueban dos veces: al publicar, que rechaza el documento, y al resolver, que impone el suelo vigente aunque la plataforma lo endurezca después. La validación estructural usa un subconjunto de JSON Schema implementado en PL/pgSQL (tipos, propiedades, requeridos, propiedades adicionales, enumeraciones, mínimos, máximos, patrones, listas) con tope de profundidad y de tamaño, que es la comprobación equivalente que permite el encargo; la semántica (tipo del parámetro, mínimo, máximo, listas permitidas y prohibidas, nivel que puede cambiarlo) la comprueba una segunda función contra la plantilla de plataforma.

**Emparejado de jornada: construir.** Es una función derivada y recalculable sobre el libro, sin tabla de jornadas guardada: la jornada se recalcula siempre desde los eventos y las correcciones aprobadas, ligada a la versión de política con la que se evaluó. La salida automática entra en el libro como evento de origen `servidor` sin autor, con método `cierre_automatico`, y no computa horas hasta que alguien la corrija [NV, a validar con el laboralista].

**Correcciones: construir.** Propuesta y decisión en dos tablas de solo inserción. La aprobación añade un evento al libro que referencia el original con `corrige_event_id`; el original no cambia.

**Pases temporales: construir.** Tabla de solo inserción con el autorizante seudonimizado y la cadena de auditoría. La caducidad la marca ya `ledger.ingerir` (D-030, octavo) y el emparejado no computa lo que cae fuera del pase.

**Libro de ausencias: reimplementar el modelo leído.** Cadena SHA-256 propia por cliente, con génesis distinta de la del libro de presencia (D-057, punto 1), saldo como suma de apuntes y máquina de estados por inserción.

**Cuadrantes, ofertas e intercambios: construir.** Borrador editable solo por funciones, publicación como versión numerada con hash encadenado y anotación en la auditoría, turnos asignados que solo existen tras publicar, y comprobación de descanso y solapamiento antes de aceptar un intercambio.

## 5. Cifras y reglas legales que aparecen en el código

| Valor | Uso | Origen | Marca |
|---|---|---|---|
| 4 años de conservación del registro de jornada | Suelo de `retencion_evento_anios` y de `retencion_ausencias_anios` | Artículo 34.9 del Estatuto de los Trabajadores, citado en el paquete L1 y en D-057 | R |
| 12 horas de descanso entre jornadas | Suelo de `descanso_min_entre_jornadas_h` | Artículo 34.3 del Estatuto, citado en el paquete L4 | R; los regímenes reducidos del RD 1561/1995 quedan fuera y son NV |
| Pases de 1 a 24 horas | Límite de la tabla de pases | `CLAUDE.md`, sección 6 | Decisión del propietario, no cifra legal |
| Categorías de ausencia neutras, sin motivo médico | Lista cerrada | D-057, punto 2 | Decisión del gerente técnico |
| Resto de valores (tolerancias, umbral de duración mínima, plazos) | Plantilla de plataforma | Paquete L1, sección 6.3, o propuesta de esta nota | NV |

## 6. Lo que no se construye aquí y por qué

1. **Conectar los umbrales de la 1.3 a la política.** `dispositivos.borde_ingerir` lee constantes. Reescribirla en una migración posterior anularía los mutantes de la 1.3, que apuntan a su archivo, y cambiarla en su sitio mezcla dos subetapas. Los valores ya están en la plantilla; el enlace es un cambio aparte.
2. **Texto libre en correcciones y salidas.** El motivo es un código de lista cerrada. El texto libre iría a una tabla borrable aparte, como propone el estado (sección 14), y no se construye ahora.
3. **Devengo automático, festivos y arrastre.** El saldo de ausencias se alimenta con asignaciones del administrador. El calendario de festivos (librería `holidays`, MIT según el estudio P) entra con la exportación de variables.
4. **Ejecución programada.** La detección de jornadas abiertas y de eventualidades sin regreso es una función interna que llamará `pg_cron` en la 1.8; las pruebas la llaman con una hora fija.
5. **Almacenamiento de adjuntos.** Se guarda la huella y la referencia del objeto cifrado; el archivo y su almacén son de la 1.6.

## 7. Dudas que quedan

1. Si la salida automática debe computar horas hasta su corrección o no (aquí no computa). Pregunta para el laboralista, con el sistema ya construido.
2. Si «el servidor rechaza» de L1-F-15 debe leerse como rechazo en la ingestión, lo que contradice D-030 (un evento sin red de un pase caducado no se pierde), o como «no computa y alerta», que es lo que se construye.
3. Si `pg_jsonschema` está activo en el proyecto alojado. Si lo está, el esquema guardado se puede validar también con ella como segunda comprobación.
