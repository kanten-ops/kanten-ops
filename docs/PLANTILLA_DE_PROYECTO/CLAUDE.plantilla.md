# CLAUDE.md: [nombre del proyecto]

Reglas del proyecto para cualquier agente. Si una instrucción puntual las contradice, se pregunta antes de actuar.

## 1. Qué es el proyecto
[Una frase: qué hace, para quién, y qué queda fuera.]

## 2. Cómo se trabaja
* **Español**, párrafos cohesionados, voz activa, sin retórica inflada.
* **Modo plan.** Un proyecto o una tarea entra en modo plan si toca datos de personas, dinero, seguridad o bases de datos, si afecta a más de tres archivos o a varios días, o si es difícil de deshacer. En modo plan se propone, el propietario aprueba y solo entonces se ejecuta. El resto se hace directamente. Se activa con Mayús+Tab antes de empezar.
* **Reutilizar y no inventar.** Antes de construir se mira lo que ya existe, con su licencia. No se inventan datos, plantillas, resultados ni experiencia. Cada dato lleva su marca: V leído en la fuente, R fuente secundaria, NV sin verificar.
* **Decisiones.** Toda decisión de arquitectura se anota en `docs/REGISTRO_DE_DECISIONES.md` con su razón.

## 3. Límites que no se cruzan sin orden del propietario
Nunca push forzado. Nada se une a la rama principal ni se publica en producción. No se gasta dinero. No se piden secretos por el chat: las claves van en variables de entorno o en el gestor del sistema y nunca en el repositorio. No se usan datos reales de personas hasta que el sistema esté probado.

## 4. Continuidad
* Al final de cada respuesta se dicen las preguntas y acciones del propietario que siguen pendientes.
* Se mantiene al día `docs/ESTADO_Y_PENDIENTES.md`.
* **Cuándo cambiar de conversación.** El agente avisa si el contexto supera el 60 por ciento según `/context`, si termina una etapa, o si la conversación acumula más de un tema. Antes de avisar guarda el estado, hace commit y da el mensaje de arranque que está en el archivo de estado.

## 5. Commits
No se hacen commits ni solicitudes de fusión sin que el propietario lo pida, salvo en la rama de trabajo cuando lo ha autorizado.
