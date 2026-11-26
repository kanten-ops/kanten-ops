# Estado y pendientes

Este archivo se actualiza al final de cada tanda de trabajo y sirve para retomar el hilo en otra conversación sin perder nada. Última actualización: 26 de noviembre de 2026. Las decisiones están en `docs/REGISTRO_DE_DECISIONES.md` (D-001 a D-026), el alcance completo del producto en `docs/ALCANCE_COMPLETO.md` y el plan de la fase 1 en `docs/PLAN_FASE_1.md`.

## 1. Dónde estamos

La fase 1 trabaja en modo continuo (D-019) en la rama `fase1/1-0-repositorio-e-integracion-continua`, que no se ha unido a `main`. La subetapa 1.0 está cerrada (esqueleto, integración continua A1 a A4, licencias). La 1.1 está cerrada con su informe (`docs/INFORME_SUBETAPA_1_1.md`): migración multi-tenant, 308 comprobaciones de aislamiento y revisión independiente con seis hallazgos corregidos. Su bloque A6 de la integración continua no se ha visto pasar en GitHub tras el último cambio. La siguiente subetapa de construcción es la 1.2, el libro de eventos inmutable.

Además se escribieron, sin tocar código de aplicación: el inventario de interfaces por perfil con interruptores (D-021, `docs/diseno_paneles/INTERFACES_POR_PERFIL.md`), el alcance completo del producto (D-025), la visión de hardware por horizontes, los requisitos de dispositivos y la plantilla de proyecto (`docs/PLANTILLA_DE_PROYECTO/`). El aparato es una modalidad y no una dependencia (D-022), y el piloto es solo una etapa de prueba (D-023).

**Estudio de hardware sin tope de precio (D-024).** Hay cinco informes parciales en `docs/estudios_sector/hardware_2026-11-26/`. Se repite con datos completos a partir de las 06:44 UTC del 27-11-2026, cuando se reponen los créditos de Firecrawl. No se compra ni se configura ningún hardware hasta que el propietario apruebe las fichas de qué, cómo, con qué, para qué y por qué.

## 2. Acciones que dependen del propietario

1. **Instalación en el Mac, paso 1.** Escribir `xcode-select --install` y después `git --version`, y decir el resultado. Siguen Node 22, Claude Code, OrbStack y la herramienta de Supabase, uno por uno.
2. **Borrar dos ramas en GitHub.** Mientras existan, la comprobación de secretos falla en todas las ramas. Se pueden borrar desde el Mac cuando el terminal esté listo.
3. **Conectar el repositorio con Vercel y fijar el tope de gasto.** Vercel no tiene hoy ningún proyecto de Kanten en el equipo `VisualizaStudio` [V, 26-11-2026].
4. **Dominio.** Vercel ve `kantenops.com` mal configurado: usa los servidores de nombres de Bluehost y no hay registro A ni CNAME hacia Vercel [V, 26-11-2026].
5. **Firma de las peticiones de presupuesto.** Decir con qué nombre se firman y si se envían desde su correo o se dejan como borradores.
6. **Confirmar o rechazar D-025** y **la recomendación de condiciones de Vercel** (sección 3).
7. Pendientes menores: el modelo de su iPhone, el plan Team de GitHub (aplazado) y cuándo se une la rama de trabajo a `main`.

## 3. Decisiones por confirmar

1. **D-025, puertas técnicas en lugar de puertas de demanda.** Recomendación: confirmar. Implica construir el producto completo en el orden de sus dependencias sin esperar a que un cliente lo pida. Cuesta más trabajo por adelantado y arriesga construir algo que nadie use. Se mantienen las puertas que protegen a las personas y al dinero.
2. **Condiciones de Vercel.** Recomendación: aceptar. Regiones solo de la UE, incluidas las de respaldo y nunca Londres; ninguna analítica ni script de terceros que envíe datos fuera de la UE; precio y contrato por escrito. Como se quiere vender en todo el mundo, el modelo de datos incorporará una región de datos por cliente, con Europa al inicio y otras regiones después.

## 4. Reglas de continuidad

Al final de cada respuesta se dice qué preguntas y acciones del propietario siguen sin responder. Cuando conviene abrir otra conversación, el agente guarda este archivo y entrega el mensaje de arranque de la sección 5.

## 5. Mensaje de arranque para una conversación nueva

> Seguimos con Kanten Ops en el repositorio `kanten-ops/kanten-ops`. Lee `CLAUDE.md` (sección 9, modo continuo D-019), `docs/ESTADO_Y_PENDIENTES.md`, `docs/REGISTRO_DE_DECISIONES.md` y `docs/ALCANCE_COMPLETO.md`. Estamos en la rama `fase1/1-0-repositorio-e-integracion-continua`, con las subetapas 1.0 y 1.1 cerradas; sigue la 1.2, el libro de eventos inmutable. Trabaja de forma continua con datos sintéticos, reutilizando lo que el repositorio ya contiene y respetando que el producto es completo, las fases solo ordenan, el aparato es una modalidad y el piloto no orienta el diseño. No compres ni configures hardware hasta que apruebe las fichas del estudio. Mantén mis cinco límites: nunca push forzado, nada a `main` ni a producción sin mi orden, no gastar dinero sin mi aprobación, no pedirme secretos por el chat y no usar datos reales de personas. Cada subetapa cierra con un informe de lo que garantizas, lo que no pudiste comprobar y el riesgo que queda. Al final de cada respuesta dime solo las preguntas o acciones mías que sigan pendientes.
