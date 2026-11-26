# Plantilla de proyecto para trabajar con Claude Code

26 de noviembre de 2026, borrador. Sirve para arrancar cualquier proyecto nuevo, o para ordenar uno que ya existe, con las mismas reglas que usa Kanten Ops. No es una regla oficial de Claude Code: es la organización que recomienda Kanten. Los formatos de los archivos de agente y de comandos son los de Claude Code [NV hasta probarlos en el Mac, donde se confirman con la documentación oficial].

## Qué contiene

| Archivo | Para qué sirve | Dónde se copia en el proyecto nuevo |
|---|---|---|
| `CLAUDE.plantilla.md` | Reglas del proyecto que Claude lee al empezar | `CLAUDE.md` en la raíz |
| `ESTADO_Y_PENDIENTES.plantilla.md` | Dónde va el proyecto y qué falta | `docs/ESTADO_Y_PENDIENTES.md` |
| `director-de-proyecto.plantilla.md` | Agente que lee el estado, propone el siguiente paso y vigila las reglas | `.claude/agents/director-de-proyecto.md` |
| `comando-estado.plantilla.md` | Comando `/estado` que resume el proyecto | `.claude/commands/estado.md` |

## Cómo se usa

1. Crear la carpeta del proyecto en `~/Proyectos/<nombre>` y un repositorio en GitHub.
2. Copiar los cuatro archivos a sus lugares y rellenar los datos entre corchetes.
3. Abrir el terminal en esa carpeta, escribir `claude` y decir: «Usa el agente director de proyecto y dime el estado».
4. Al terminar cada tanda, pedir: «Actualiza el estado y haz commit y push».
5. Si la sesión se alarga, el agente guarda el estado y le da un mensaje de arranque para abrir una sesión nueva en la misma carpeta.

## Lo que el agente puede y no puede hacer

Puede leer el estado, proponer pasos, vigilar el tamaño de la conversación con `/context`, guardar el estado y redactar el mensaje de arranque. No puede abrir por sí solo una sesión nueva: eso lo hace usted con `claude` en la misma carpeta. Claude Code resume la conversación automáticamente cuando se llena, pero es mejor cerrar antes con el estado guardado.
