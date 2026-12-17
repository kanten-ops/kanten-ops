# Avisos de terceros

Componentes de código abierto que Kanten Ops incorpora, con su licencia y aviso de copyright. Cada entrada se
añade al incorporarse el componente (`docs/descubrimiento/CATALOGO_REUTILIZACION.md` explica la decisión).

## Planificación completa (bloque rejilla)

- **Timefold Solver y Timefold Quickstarts** (Apache License 2.0), Copyright Timefold BV. https://github.com/TimefoldAI/timefold-quickstarts. Del ejemplo de turnos de empleados se tomó el conjunto de restricciones (duras y blandas) como modelo; `src/planificacion/solver/` es una reescritura en TypeScript, sin código copiado.
- **Jorani** (MIT), Copyright (c) Benjamin BALET. https://github.com/jorani/jorani. De su gestión de ausencias se tomó el modelo (tipos, derechos con arrastre, media jornada, festivos); está escrito de nuevo en SQL, sin código copiado.
- **@dnd-kit/core** (MIT), Copyright (c) 2021 Claudéric Demers. https://github.com/clauderic/dnd-kit. Dependencia ya existente que sigue usándose para arrastrar turnos.
- **PapaParse** (MIT), Copyright (c) 2015 Matthew Holt. Solo se estudió su regla para proteger fórmulas en CSV; reescrita.
