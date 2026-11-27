# Estado y pendientes

Este archivo se actualiza al final de cada tanda de trabajo y sirve para retomar el hilo en otra conversación sin perder nada. Última actualización: 27 de noviembre de 2026. Las decisiones están en `docs/REGISTRO_DE_DECISIONES.md` (D-001 a D-029), el alcance completo del producto en `docs/ALCANCE_COMPLETO.md` y el plan de la fase 1 en `docs/PLAN_FASE_1.md`.

## 1. Dónde estamos

La fase 1 trabaja en modo continuo (D-019) en la rama `fase1/1-0-repositorio-e-integracion-continua`, que no se ha unido a `main`. La subetapa 1.0 está cerrada (esqueleto, integración continua A1 a A4, licencias). La 1.1 está cerrada con su informe (`docs/INFORME_SUBETAPA_1_1.md`): migración multi-tenant, 308 comprobaciones de aislamiento y revisión independiente con seis hallazgos corregidos. Su bloque A6 de la integración continua no se ha visto pasar en GitHub tras el último cambio. La siguiente subetapa de construcción es la 1.2, el libro de eventos inmutable.

Además se escribieron, sin tocar código de aplicación: el inventario de interfaces por perfil con interruptores (D-021, `docs/diseno_paneles/INTERFACES_POR_PERFIL.md`), el alcance completo del producto (D-025), la visión de hardware por horizontes, los requisitos de dispositivos y la plantilla de proyecto (`docs/PLANTILLA_DE_PROYECTO/`). El aparato es una modalidad y no una dependencia (D-022), y el piloto es solo una etapa de prueba (D-023).

**Estudio de hardware sin tope de precio (D-024).** Hay cinco informes parciales en `docs/estudios_sector/hardware_2026-11-26/`. Se repite con datos completos a partir de las 06:44 UTC del 27-11-2026, cuando se reponen los créditos de Firecrawl. No se compra ni se configura ningún hardware hasta que el propietario apruebe las fichas de qué, cómo, con qué, para qué y por qué.

## 2. Acciones que dependen del propietario

1. **Instalación en el Mac.** Paso 1 hecho: las herramientas de Apple ya estaban instaladas. Falta confirmar `git --version`. Siguen Homebrew, Node 22, Claude Code, OrbStack y la herramienta de Supabase, uno por uno.
2. **Borrar dos ramas en GitHub desde el Mac**, cuando el terminal esté listo. Mientras existan, la comprobación de secretos falla en todas las ramas.
3. **Conectar el repositorio con Vercel y fijar el tope de gasto.** Vercel no tiene hoy ningún proyecto de Kanten en el equipo `VisualizaStudio` [V, 26-11-2026].
4. **Dominio.** Vercel ve `kantenops.com` mal configurado: usa los servidores de nombres de Bluehost y no hay registro A ni CNAME hacia Vercel [V, 26-11-2026].
5. **Enviar las siete peticiones de presupuesto.** Están como borradores en su Gmail. Cinco tienen destinatario puesto el 26-11-2026 (ShopNFC, Identiv, ACS, Wacom y Seritag) con direcciones de fuente secundaria, por confirmar. Faltan Beontag y Confidex (formulario web) y los terminales (distribuidor de Zebra, Honeywell o Datalogic, o ShopNFC para Sunmi).
6. **Equipo de agentes (D-029).** Los cinco agentes están en `.claude/agents/` y el plan en `docs/PLAN_OPERATIVO_AGENTES_Y_AHORRO.md`. El programador revisor del propietario interviene al terminar el desarrollo (27-11-2026); mientras tanto cada informe declara que no hubo revisión humana. Quedan por decidir si el plan de Vercel cubre uso comercial y qué tarea cronometrada mide la facilidad de uso. Proyectos de Vercel renombrados el 26-11-2026: `viveplayer` y `viverelay`; falta quitar `conexiovive.como` en el panel.
7. Dominios permitidos de la sesión: ampliados con catorce de fabricantes el 26-11-2026 (D-027). No queda nada pendiente.
8. Pendientes menores: cuándo se une la rama de trabajo a `main`, que se propone al cerrar la 1.2. El plan Team de GitHub no se paga (D-028): se mantiene la organización gratuita y `main` se protege con una regla escrita y un gancho local de Git.

## 3. Decisiones confirmadas el 26-11-2026 (D-027)

D-025 (puertas técnicas en lugar de puertas de demanda) y las condiciones de Vercel (regiones solo de la UE sin Londres, sin analítica de terceros, precio por escrito). Como se quiere vender en todo el mundo, el modelo de datos incorporará una región de datos por cliente, con Europa al inicio.

## 4. Reglas de continuidad

Al final de cada respuesta se dice qué preguntas y acciones del propietario siguen sin responder. Cuando conviene abrir otra conversación, el agente guarda este archivo y entrega el mensaje de arranque de la sección 5.

## 5. Mensaje de arranque para una conversación nueva

> Seguimos con Kanten Ops en el repositorio `kanten-ops/kanten-ops`. Lee `CLAUDE.md` (sección 9, modo continuo D-019), `docs/ESTADO_Y_PENDIENTES.md`, `docs/REGISTRO_DE_DECISIONES.md` (hasta D-029), `docs/ALCANCE_COMPLETO.md` y `docs/PLAN_OPERATIVO_AGENTES_Y_AHORRO.md`. Usa los agentes de `.claude/agents/` (director, investigador de diseño y reutilización, y los revisores de seguridad, de funcionalidad y de lógica de negocio), con el modelo más barato que sirva. El programador revisor humano interviene al terminar el desarrollo, y hasta entonces cada informe declara que no hubo revisión humana. Estamos en la rama `fase1/1-0-repositorio-e-integracion-continua`, con las subetapas 1.0 y 1.1 cerradas; sigue la 1.2, el libro de eventos inmutable. Trabaja de forma continua con datos sintéticos, reutilizando lo que el repositorio ya contiene y respetando que el producto es completo, las fases solo ordenan, el aparato es una modalidad y el piloto no orienta el diseño. No compres ni configures hardware hasta que apruebe las fichas del estudio. Mantén mis cinco límites: nunca push forzado, nada a `main` ni a producción sin mi orden, no gastar dinero sin mi aprobación, no pedirme secretos por el chat y no usar datos reales de personas. Cada subetapa cierra con un informe de lo que garantizas, lo que no pudiste comprobar y el riesgo que queda. Al final de cada respuesta dime solo las preguntas o acciones mías que sigan pendientes.
