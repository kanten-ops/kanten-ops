# Agentes de IA con función clara: patrones de Netiv Solutions y tres candidatos libres (8-12-2026)

Análisis pedido por el propietario a través de la sesión de gerencia. Es estudio, no construcción: no se copia texto ni diseño de Netiv, no se nombra a Netiv como aval de OpskrOn y no se incorpora ningún código. **Marcas:** V leído hoy en la fuente, M propuesta o inferencia del equipo de OpskrOn, S sin verificar, e «identificar» lo que queda pendiente. Se apoya en `NOTA_DISENO_CAPA_IA.md` y en la política de «IA que no evalúa personas» (CLAUDE.md, sección 11).

## 1. Qué dice la fuente (V)

La página de agentes de IA de Netiv Solutions, leída hoy, describe agentes diseñados alrededor de una función clara que pueden consultar documentación autorizada, recuperar datos, clasificar solicitudes, preparar respuestas, activar flujos y usar APIs, siempre con permisos, registro de decisiones y paso a una persona cuando la situación lo exige o la confianza es baja. Su proceso tiene cuatro etapas: definir misión y límites, conectar conocimiento y herramientas, probar escenarios y salvaguardas, y medir y mejorar, empezando por una primera versión pequeña. Es un servicio de consultoría a medida, no un producto con licencia que OpskrOn pueda adoptar, y no se leyeron sus precios, que la página no da.

## 2. Candidatos libres: licencia leída en el archivo LICENSE el 8-12-2026 (V)

| Repositorio | Licencia leída | Titular | Qué se leyó | Qué no se leyó |
|---|---|---|---|---|
| `melgarafael/DeskcommCRM` | MIT | Rafael Melgaço, 2026 | Solo el archivo `LICENSE` | Código, dependencias, activos y madurez |
| `AleBrito124356/whatsapp-ai-agent` | MIT | Alejandro Brito, 2026 | Solo el archivo `LICENSE` | Código, dependencias, activos y madurez |
| `muhammadsami987123/chatforge` | MIT | Muhammad Sami Asghar Mughal y colaboradores, 2026 | Solo el archivo `LICENSE` | Código, dependencias, activos y madurez |

Las tres son MIT y D-045 las admite, pero la licencia es una condición necesaria y no una razón para adoptar: no se miró qué hacen por dentro, de modo que **no se propone adoptar ninguna**. Todas son proyectos de 2026 de un solo autor o de pocos (S), y la fecha del derecho de autor sugiere poca trayectoria (M).

## 3. Las cuatro columnas

| Qué le sirve a OpskrOn | Qué aplicaría | Qué implementaría | Qué no implementaría y por qué |
|---|---|---|---|
| **Misión y límites escritos por agente** (V, etapa 1 de Netiv) | Ficha por agente con misión, fuentes autorizadas, acciones permitidas y cuándo debe pasar a una persona. Es la forma que ya usa OpskrOn en `.claude/agents/` (V) | Una ficha de misión por cada función de IA del producto, versionada como dato igual que las reglas de turnos (M) | Un agente «general» con acceso amplio: choca con el mínimo privilegio y con la política de IA (V) |
| **Consultar documentación autorizada** (V) | Asistente sobre manuales locales del tenant, ya diseñado por peldaños (V, `NOTA_DISENO_CAPA_IA.md`) | Consulta de procedimientos y manuales del cliente con **cita de la fuente y huella del manual** y paso a un responsable si no hay respuesta (M) | Responder desde conocimiento general del modelo: en campo una respuesta sin fuente es un riesgo de seguridad laboral (M) |
| **Clasificar solicitudes** (V) | Triaje de incidencias y no conformidades de L3: sugerir categoría, urgencia y destinatario | **Sugerencia** de clasificación que un supervisor confirma, sin alterar ningún evento y sin escribir en el libro (M) | Clasificar o puntuar **a personas**, prioridad por trabajador o ranking: lo prohíbe la política de IA (V) |
| **Resumir y preparar borradores** (V) | Resumen de partes de trabajo, de rondas y de incidencias del día para el supervisor | Resumen **siempre rotulado como generado** y con enlace a los eventos que lo sustentan; el resumen nunca sustituye al acta firmada (M) | Resúmenes que sustituyan evidencia o que se firmen como actas (V, «ninguna salida de IA altera la evidencia») |
| **Guiar una tarea en campo** (M) | Guía paso a paso desde la tarjeta de acción única de L3, con lectura en voz alta (V, módulo de voz) | La guía sale de **pasos definidos por el cliente**, no inventados por el modelo; la voz solo lee (V) | Órdenes de voz abiertas y agentes que decidan el siguiente paso: quedan para más adelante y sujetas a puertas (V) |
| **Usar APIs y ejecutar acciones con permisos** (V) | Acciones acotadas con rol y registro: crear una orden, avisar a un destinatario, preparar una exportación | Un servidor MCP de **solo lectura** por tenant (ya incluido, D-048) y, más tarde, acciones de baja gravedad con confirmación de una persona (M) | Acciones de escritura sobre evidencia, correcciones, aprobaciones, revocaciones o pases: exigen decisión humana (V, `CLAUDE.md`, secciones 5 y 6) |
| **Paso a una persona y registro de decisiones** (V) | Es el patrón más afín a OpskrOn: «el agente propone, la persona aprueba» ya rige el proyecto (V) | Cada sugerencia de IA guarda quién la vio, qué aceptó y qué rechazó, **fuera del libro de evidencia** y con retención definida (M) | Medir al trabajador por cuánto acepta o rechaza sugerencias: sería evaluación automatizada de personas (V) |
| **Probar escenarios y medir** (V, etapas 3 y 4) | Pruebas de escenarios con datos ficticios, casos ambiguos y de baja confianza antes de activar nada | Un banco de escenarios de IA con datos sintéticos, igual que las pruebas de base de datos y los mutantes (M) | Entrenar con datos de clientes en el arranque: no se hace (V) |
| **Canal de WhatsApp para avisos** (V en los candidatos, «para después» en D-058) | Avisos a operarios y supervisores por un canal que ya usan | **Solo avisos de salida** desde reglas del servidor, con plantilla aprobada y acuse; el trabajador no «habla con la IA» por ese canal (M) | Un agente conversacional por WhatsApp con paso a persona: exige antes dictamen de protección de datos, por el reparto de datos personales con un tercero y la gestión de transferencias (S) |

## 4. Candidatos libres: decisión por cada uno

* **DeskcommCRM (MIT):** **estudiar y no adoptar.** Es un CRM con agentes de IA y WhatsApp para varias empresas (V, descripción de gerencia). OpskrOn no es un CRM y tiene su propio aislamiento por tenant con RLS, de modo que un esquema ajeno de varias empresas chocaría con el modelo de `tenant_id` (V, `CLAUDE.md`, sección 4). Sirve, como mucho, para ver cómo organiza las conversaciones por empresa.
* **whatsapp-ai-agent (MIT):** **estudiar el patrón de paso a persona.** Usa la API oficial de Meta y traspasa a una persona (V, descripción de gerencia). La parte útil es el traspaso, que es una idea y no un código. Reimplementar si se llega al canal de WhatsApp, tras dictamen de protección de datos.
* **chatforge (MIT):** **sin información suficiente.** Solo se leyó la licencia y el nombre, así que no hay base para recomendar nada. Pendiente de identificar qué hace.

Antes de cualquier adopción hace falta leer el código, revisar sus dependencias con `npm run licenses`, comprobar activos y madurez, y pasar la nota de descubrimiento que exige CLAUDE.md, sección 9. Nada de eso se hizo hoy.

## 5. Lo que ya está resuelto en OpskrOn y no hay que construir

* La separación entre sugerir y decidir: la IA propone, la persona aprueba (V).
* La regla de que ninguna salida de IA altera la evidencia y de que no hay decisiones automatizadas sobre trabajadores (V).
* El asistente sobre manuales locales, el dictado y la lectura en voz alta, con sus peldaños y puertas (V).
* El servidor MCP de solo lectura por tenant, a falta de la nota con la licencia del SDK (V, D-048).

## 6. Pendiente de identificar

* El código, las dependencias y la madurez de los tres repositorios.
* El coste real de la API oficial de WhatsApp, sus condiciones de plantilla y dónde se tratan los datos (S).
* Qué proveedor de modelos y en qué región cumple con alojamiento en la UE y retención cero (S, ya anotado en la nota de capa de IA).
* Si Netiv Solutions ofrece producto o solo servicio: la página solo describe consultoría.

Quien tome una decisión de adoptar debe pedir antes el dictamen de protección de datos del canal y del proveedor de modelos. Nada de esto cambia el alcance ni se construye hasta entonces.
