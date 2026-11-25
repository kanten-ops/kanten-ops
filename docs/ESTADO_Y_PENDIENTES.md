# Estado del proyecto y pendientes

Este archivo se actualiza al final de cada tanda de trabajo. Sirve para retomar el hilo en otra conversación sin perder nada. Última actualización: 25 de noviembre de 2026. Las decisiones detalladas están en `docs/REGISTRO_DE_DECISIONES.md` y los planes en `docs/PLAN_FASE_1.md` y `docs/PLAN_SUBETAPA_1_0.md`.

## 1. Dónde estamos

La fase 1 trabaja en modo continuo (D-019): las subetapas 1.1 a 1.7 se construyen en la rama `fase1/1-0-repositorio-e-integracion-continua` sin pedir aprobación de cada plan. La 1.0 está cerrada: esqueleto de la aplicación, integración continua A1 a A4 y política de licencias. La 1.1 está construida y subida (commit `f0a63ea`): migración `supabase/migrations/20261125000100_nucleo_multitenant.sql`, pruebas pgTAP en `supabase/tests/database`, script `scripts/db-test.sh` y bloque A6 de la integración continua. Las 297 comprobaciones pasan en local, y dos mutaciones deliberadas de las políticas hicieron fallar las pruebas, como debía. Decisiones técnicas en D-020.

Falta para cerrar la 1.1: (a) comprobar que A6 pasa en GitHub, porque aún no se ha visto; (b) leer el informe de la revisión adversarial independiente que se lanzó sobre la migración, aplicar sus hallazgos reproducidos y registrar los demás como no verificados; (c) escribir `docs/INFORME_SUBETAPA_1_1.md` con lo que garantiza, lo que no pudo comprobar y el riesgo residual. Límites que deben constar en el informe: la base de pruebas es PostgreSQL con un entorno simulado de Supabase y no un proyecto real, de modo que el registro del hook en Auth y los claims reales del JWT quedan [NV]; las tablas no usan FORCE ROW LEVEL SECURITY, así que las funciones SECURITY DEFINER de 1.2 en adelante deben comprobar el cliente de forma explícita; no hay aún función de alta de cliente ni de usuario; el cifrado de datos personales y la gestión de sus claves no están construidos; el rendimiento con volumen y la concurrencia no se han medido.

Después sigue la subetapa 1.2, libro de eventos inmutable (esquema `ledger`, cadena doble, decisiones de la sección 7 del plan ya adoptadas por D-019), reutilizando los paquetes L1 y el catálogo de reutilización. Al final de la fase se prepara el dosier de hechos para los abogados.

## 2. Acciones que dependen del propietario

0. **Borrar en GitHub las ramas `prueba-desechable/puerta-a` y `prueba-desechable/puerta-b`.** La sesión no puede borrarlas. Mientras existan, la comprobación de secretos falla en todas las ramas, porque la A contiene un secreto falso a propósito. Se borran desde la página de ramas del repositorio con el icono de papelera. Después se sube cualquier cambio real y la integración continua vuelve a pasar.
1. **Plan Team de GitHub.** Aplazado por falta de fondos (D-017). Sin él `main` no tiene protección, y la regla es que nadie sube a `main` sin orden expresa del propietario.
2. **Conectar el repositorio con Vercel** y fijar el tope de gasto de 20 USD en el panel de facturación de `VisualizaStudio`.
3. **Dominio.** `kantenops.com` sigue sin apuntar a Vercel según Vercel. Revisar los registros en Bluehost y enviar el archivo de zona de nuevo.
4. **Hardware (D-016).** Comprar la lista aprobada y consultar al vendedor dos cosas: claves de fábrica y compatibilidad de los lectores con el NTAG 424 DNA.
5. **Móvil Android propio.** Comprobar que tiene NFC y Chrome.

## 3. Preguntas sin responder

1. ¿Quiere las condiciones adicionales de Vercel que llegaron en un mensaje de la sesión principal? Serían regiones solo de la UE incluidas las de respaldo y nunca Londres, sin analítica ni scripts de terceros que envíen datos fuera de la UE, y precio y contrato comprobados por escrito antes de contratar. La condición de un equipo propio de la empresa ya no aplica, porque eligió `VisualizaStudio`.
2. ~~Número de centros de cada empresa del piloto.~~ Resuelta en D-018: no es un requisito del desarrollo. La compra de placas ya cubre unos 33 centros.
3. ¿Cuándo se une la rama de trabajo a `main`, y quiere solicitud de fusión?
4. ¿Acepta mover la revisión técnica humana de «antes de 1.1» a «antes de usar datos reales» (D-018)? Con eso la subetapa 1.1 empieza sin esa persona. Sigue haciendo falta antes de cualquier dato real.

## 4. Próximas aprobaciones del plan de la fase 1

| N.º | Qué | Cuándo |
|---|---|---|
| 6 | Contratar la revisión técnica humana | Antes de 1.1 |
| 4 | Experimento de sincronización sin red, tres días | Al cerrar 1.1 |
| 7 | Sellado de tiempo RFC 3161 | Al empezar 1.2 |
| 9 | Enmiendas a `CLAUDE.md` y decisiones de arquitectura de la sección 7 del plan | Antes de 1.2 |
| 10 | Entidad jurídica, dominio de las placas y custodia de claves | Antes de 1.3 con placas finales |
| 11 | Abogado y laboralista | Antes de 1.6 |
| 12 y 13 | Proyecto de producción y clientes piloto | En 1.8 |
| 14 | Resto de herramientas con coste: Sentry, servicio de dispositivos reales, tope de Strix, destino de las copias | Cuando haga falta |

## 5. Alternativa para seguir sin pagar Supabase todavía

El propietario resolverá el pago en las próximas semanas, y mientras tanto el trabajo sigue con datos sintéticos [NV, propuesta de Kanten]:
- **Base de datos local con Docker** para escribir y probar las migraciones y las pruebas de aislamiento entre clientes, sin coste. En la sesión de trabajo no está probado, porque la descarga de las herramientas de Supabase está bloqueada ahí.
- **Pruebas en GitHub** con una base efímera por cambio, que es lo que pide el bloque A6 del plan.
- **El proyecto gratuito Rhema** (D-009), solo para desarrollo con datos sintéticos, aceptando que se pause por inactividad. La conexión de la sesión no lo ve, porque está en otra organización.
- **Datos reales o piloto:** exigen un proyecto de pago propio de la empresa. Hasta tenerlo, la validación del negocio se hace con datos sintéticos y demostraciones.

## 6. Reglas de continuidad

Estas reglas las pidió el propietario el 25-11-2026 y están en `CLAUDE.md`:
- Al final de cada respuesta, el agente dice qué preguntas y acciones del propietario siguen sin responder.
- El agente avisa cuando conviene abrir otra conversación para no perder el hilo, deja este archivo al día y da un mensaje de arranque.

## 7. Mensaje de arranque para una conversación nueva

> Seguimos con Kanten Ops en el repositorio `kanten-ops/kanten-ops`. Lee `CLAUDE.md` (sección 9, modo continuo D-019), `docs/ESTADO_Y_PENDIENTES.md` y `docs/REGISTRO_DE_DECISIONES.md`. Estamos en la rama `fase1/1-0-repositorio-e-integracion-continua`, con la subetapa 1.1 construida y subida y pendiente de cierre (sección 1 del estado). Trabaja de forma continua hasta terminar las subetapas 1.1 a 1.7, sin pedirme aprobación de cada plan, con datos sintéticos y reutilizando lo que el repositorio ya contiene. Mantén mis cinco límites: nunca push forzado, nada a `main` ni a producción sin mi orden, no gastar dinero sin mi aprobación, no pedirme secretos por el chat y no usar datos reales de personas. Cada subetapa cierra con un informe de lo que garantizas, lo que no pudiste comprobar y el riesgo que queda. No inventes resultados ni delegues decisiones fuera del equipo. Al final de cada respuesta dime solo las preguntas o acciones mías que sigan pendientes.
