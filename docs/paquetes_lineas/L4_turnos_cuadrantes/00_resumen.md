# Línea L4, Turnos y cuadrantes: resumen del paquete

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Nada de lo descrito está implementado. Este paquete documenta la línea con el detalle necesario para construirla, instalarla, venderla y darle soporte.

## 0. Cómo leer este paquete

Cada dato lleva una marca. **V** significa leído hoy en la fuente oficial o primaria, con fecha y ruta. **R** significa fuente secundaria. **NV** significa sin verificar o propuesta propia, y es la marca de todos los umbrales, tiempos, precios y parámetros por defecto de este paquete salvo que se diga otra cosa. **Por definir** marca una decisión pendiente de negocio o de un abogado. Cuando una marca V procede de una auditoría anterior del repositorio y no de una lectura de hoy, se indica. El vocabulario es neutro: sede (lo que otros documentos llaman centro), zona, trabajador, turno, evento.

Archivos del paquete: `00_resumen.md` (este documento), `01_descubrimiento.md` (qué existe y qué se decide), `02_producto_y_roles.md` (flujos, pantallas, configuración, requisitos), `03_datos_y_seguridad.md` (datos, RLS, versionado, amenazas, retención), `04_puesta_en_marcha_y_soporte.md` (alta, importación, soporte, salida), `05_plan_pruebas.md` (pruebas L4-F, L4-O, L4-S, L4-U, L4-D, L4-R y hojas), `06_legal_y_datos.md` (marco legal con fuente y marca), `07_imagenes_propuestas.md` (ocho imágenes) y `diagramas/` (flujo del cuadrante, roles, versionado de reglas y edición sin red).

## 1. Qué es la línea L4

L4 permite planificar quién trabaja dónde y cuándo. Su pieza central es el **cuadrante**: una rejilla con una fila por trabajador y una columna por día, donde cada celda contiene un tipo de turno, una ausencia o nada. Alrededor del cuadrante hay cuatro mecanismos. Los **tipos de turno** describen cada horario, incluidos los nocturnos que cruzan la medianoche y los partidos con varios tramos. Las **reglas de descanso y jornada** avisan al planificador cuando un cuadrante se aparta de límites configurados. El **cruce con L1** compara lo planificado con los fichajes reales y muestra las diferencias. Las **sustituciones y cambios de turno** gestionan las permutas, las ausencias imprevistas y las suplencias con pase temporal.

Tres rasgos definen la línea y salen de decisiones de producto confirmadas en `CLAUDE.md`, sección 11.

* **El módulo es opcional.** Se activa por tenant con un feature flag y el administrador del tenant decide si lo usa.
* **Las reglas son datos versionados, no código.** OpskrOn publica una configuración estándar con tipos de turno y reglas de descanso por defecto. El administrador puede modificarla, ajustarla por centro o pedir mejoras. Cada cambio crea una versión nueva e inmutable.
* **Los avisos son orientativos.** Ningún aviso certifica cumplimiento legal ni bloquea la publicación de un cuadrante. Tampoco el cruce con L1 bloquea ni condiciona un fichaje.

## 2. La frontera con la nómina

L4 no calcula salarios, pluses, horas extraordinarias pagadas ni vacaciones devengadas. Planifica turnos, avisa de reglas de descanso y cruza con fichajes. La exportación entrega **cantidades** (horas planificadas, horas fichadas, horas en franja nocturna, diferencias) y nunca **importes**. Las ausencias son etiquetas del calendario sin saldo ni devengo. Esta frontera está confirmada como decisión de producto y se vigila con una prueba específica (L4-F-49).

## 3. Quién la compra y quién la usa

| Papel | Quién es | Qué espera de L4 |
|---|---|---|
| Comprador | Dirección de una empresa con turnos rotativos o varias sedes (primer caso, limpieza multicentro; después residencias, seguridad, hostelería, mantenimiento) | Publicar cuadrantes sin hoja de cálculo, saber cuándo un cuadrante roza un límite de descanso y cruzarlo con lo fichado |
| Administrador del tenant | Responsable de operaciones o de personas del cliente | Elegir plantillas, ajustarlas con la fuente del convenio y ver quién cambió qué |
| Supervisor y dispatcher | Encargado de sede, de zona o de cobertura | Montar el cuadrante, cubrir ausencias, resolver cambios y discrepancias |
| Operario | Trabajador del cliente | Ver su turno sin red, pedir un cambio, recibir avisos sin invadir su descanso |
| Responsable del tratamiento | La empresa cliente | Información previa, consulta a la representación, base jurídica |
| OpskrOn | SuperAdmin de plataforma | Publicar y mantener la configuración estándar sin acceso a datos de negocio |

## 4. Qué resuelve

Sustituye hojas de cálculo y mensajes por una rejilla con historial, donde un cuadrante publicado es una versión numerada que solo otra versión sustituye. Reduce los incumplimientos de descanso por descuido, porque cada celda se evalúa con la regla vigente en la fecha del turno y el aviso cita versión y fuente. Da trazabilidad: quién propuso, quién aprobó, cuándo se notificó y cuándo se vio. Permite trabajar sin red, con publicación siempre en el servidor. Y cierra el círculo con L1: el cuadrante aporta contexto a la puntuación de confianza (G2) y el cruce muestra entradas tarde, ausencias sin avisar y fichajes sin turno.

## 5. Qué incluye y qué no

| Incluye | No incluye |
|---|---|
| Rejilla persona por día, plantillas de rotación, tipos de turno con tramos y cruce de medianoche | Cálculo de nómina, pluses, horas extra pagadas, vacaciones devengadas o saldos |
| Reglas de descanso y jornada como datos versionados en tres niveles | Certificación de cumplimiento de ley o convenio |
| Avisos orientativos con versión y fuente, sin bloqueo | Bloqueo de publicación o de fichaje por una regla |
| Cambios, permutas y sustituciones con aprobación | Contratación, alta en Seguridad Social o gestión laboral de la suplencia, que son del cliente |
| Notificaciones al trabajador con acuse y ventana de silencio | Notificaciones por SMS (reservados a alta, recuperación y L6 según el plan) |
| Cruce con L1 sin bloquear | Descuentos o sanciones automáticos a partir del cruce |
| Lectura en voz alta de turnos, solo lectura | Reconocimiento de voz, clonación de voces, órdenes por voz |
| Exportación de cantidades y portabilidad completa | Optimización automática del cuadrante en la primera versión |
| Importación de cuadrantes existentes con vista previa | Integración directa con programas de nómina, que queda como exportación |

La optimización automática se excluye porque el reglamento europeo de IA sitúa el empleo en su anexo III de alto riesgo, aplicable desde el 2 de diciembre de 2027 según el plan (R, texto del anexo NV), y porque el comité de empresa tiene derecho a conocer los parámetros de algoritmos que afecten a las condiciones de trabajo (art. 64.4 d ET, V). Se estudiaría como módulo posterior con revisión jurídica.

## 6. Paquetes comerciales propuestos (NV)

Los precios del plan son hipótesis de un agente sin respaldo de clientes: L4 se sitúa entre 1 y 2 euros por trabajador activo al mes, sin IVA, y la plataforma base entre 39 y 79 euros por tenant (S, plan sección 5). Los grados Esencial, Reforzado y Crítico del plan se definen por el nivel de garantía de presencia, de modo que en L4 expresan hasta dónde llega el cruce con L1 y qué garantías tiene el historial.

| Paquete | Contenido propuesto | Orientación NV |
|---|---|---|
| L4 Esencial | Rejilla, tipos de turno, reglas estándar de plataforma con ajustes del tenant, notificación en la aplicación, exportación CSV | Desde el precio base de L4 |
| L4 Reforzado | Esencial más cruce con L1, solicitudes de cambio y sustituciones con aprobación, tres niveles de configuración, push y correo, vista previa de impacto | Suplemento por trabajador activo, por definir |
| L4 Crítico | Reforzado más aprobación a cuatro ojos de reglas, vista temporal de auditor, sello externo del lote de versiones, retención ampliada | Suplemento por sede, por definir |

Un suplente con pase de 24 horas o menos no cuenta como activo salvo que repita más de tres veces al mes (plan, NV). Queda abierto si el trabajador activo de L4 se mide por evento de L1 o por turno publicado.

## 7. Decisiones abiertas y riesgos principales

1. **Interpretación de las reglas del Estatuto.** El descanso semanal acumulable en 14 días y el promedio nocturno de 8 horas en 15 días admiten lecturas distintas. Se exponen como parámetros y exigen revisión de un abogado laboral antes de fijar valores por defecto.
2. **Convenios.** La primera versión no incluye contenido de convenios, solo plantillas de parámetros que el cliente rellena con su fuente. Ofrecer plantillas por convenio haría a OpskrOn responsable de su exactitud.
3. **Aviso o bloqueo.** La decisión confirmada es aviso orientativo. Queda abierta una confirmación reforzada con motivo escrito al publicar con avisos.
4. **Consulta a la representación.** El art. 64.5 f del Estatuto sobre sistemas de organización y control del trabajo puede afectar a la implantación (V el texto, NV la interpretación). El kit del cliente incluye un guion.
5. **Conflictos sin red.** La política de edición concurrente no usa "gana el último" y debe validarse con supervisores reales.
6. **Sincronización.** Depende del experimento con PowerSync y el plan B de cola propia sobre Dexie.
7. **Valor probatorio.** Un cuadrante publicado es evidencia de lo planificado, no del trabajo realizado, y los textos comerciales no deben mezclarlos.

Este paquete no es asesoramiento legal. Cualquier cláusula, aviso o texto informativo debe revisarlo un abogado en España antes de usarse.
