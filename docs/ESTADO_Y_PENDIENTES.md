# Estado del proyecto y pendientes

Este archivo se actualiza al final de cada tanda de trabajo. Sirve para retomar el hilo en otra conversación sin perder nada. Última actualización: 25 de noviembre de 2026. Las decisiones detalladas están en `docs/REGISTRO_DE_DECISIONES.md` y los planes en `docs/PLAN_FASE_1.md` y `docs/PLAN_SUBETAPA_1_0.md`.

## 1. Dónde estamos

La fase 1 está en la subetapa 1.0, repositorio e integración continua. El repositorio es `kanten-ops/kanten-ops`, privado, y `main` es la rama oficial de los documentos. El trabajo de la aplicación vive en la rama `fase1/1-0-repositorio-e-integracion-continua`, que no se ha unido a `main`. Tiene el esqueleto de la aplicación (Next.js, Serwist, castellano), la integración continua con los bloques A1 a A4 y la comprobación de licencias. Las cuatro comprobaciones pasan en GitHub. La prueba de la puerta, un cambio malo que debe fallar, se hizo en local y en GitHub con dos ramas desechables, y las comprobaciones fallaron como se esperaba (D-017).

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

> Seguimos con Kanten Ops en el repositorio `kanten-ops/kanten-ops`. Lee `CLAUDE.md`, `docs/ESTADO_Y_PENDIENTES.md` y `docs/REGISTRO_DE_DECISIONES.md`. Estamos en la subetapa 1.0 del plan de la fase 1, en la rama `fase1/1-0-repositorio-e-integracion-continua`. No escribas código ni ejecutes comandos de construcción sin mi aprobación expresa de la subetapa, no hagas commit a `main` ni solicitudes de fusión sin que yo lo pida, nunca hagas push forzado, y dime al final de cada respuesta qué preguntas o acciones mías siguen pendientes.
