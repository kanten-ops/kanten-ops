# L3, Órdenes y mantenimiento: resumen del paquete

Versión 0.2, borrador del 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Nada está implementado y esto no es asesoramiento jurídico. Cada dato lleva su marca: **V** leído en la fuente en esta sesión, **R** fuente secundaria o dato de otro documento del repositorio, **NV** sin verificar o propuesta propia, **por definir** decisión pendiente. Todo umbral, plazo, precio y regla de este paquete es **NV** salvo que se diga otra cosa.

## 1. Qué es

L3 convierte un trabajo técnico en un expediente verificable. Una orden nace de una solicitud, una alerta o un plan preventivo, se asigna a una persona con la cualificación exigida, se ejecuta paso a paso con fotos, mediciones y dosificaciones, y termina en un acta PDF que el cliente firma en pantalla. Cada paso es un evento firmado por el dispositivo y encadenado con SHA-256 en un libro donde solo se puede añadir. El operario descarga al empezar la jornada órdenes, manuales y datos del día, y trabaja igual sin red. Cualquiera puede comprobar la integridad del expediente sin fiarse de OpskrOn, aunque la cadena prueba que nadie alteró los registros y no que el trabajo estuviera bien hecho.

El vocabulario es neutro (sede, zona, trabajador, activo, evento, orden). La limpieza es el primer caso de validación y no el alcance: la misma línea sirve a una planta, a una revisión de instalaciones, a una ronda de limpieza con productos o a una avería en un hotel.

## 2. Quién compra, quién usa y qué resuelve

Compra la empresa de facility, mantenimiento o limpieza multicentro (administrador del tenant y dirección de operaciones), a menudo porque su cliente final, como un hospital, un centro comercial o una planta, le exige evidencia (E08 del marco de dimensiones). Usan a diario el operario o técnico, el supervisor y el dispatcher, y firma el encargado del cliente. El plan sitúa a L3 como núcleo en mantenimiento técnico y facility, donde compite con productos maduros **[R]**. El hueco no está en tener órdenes y actas, que todos tienen, sino en la evidencia verificable, el bloqueo por cualificación y el funcionamiento sin red como diseño **[NV]**.

Resuelve actas en papel que se pierden o se discuten; trabajos con riesgo hechos por quien no tiene la cualificación; manuales alterados o desactualizados en el móvil; fotos de las que no se sabe cuándo ni para qué orden se hicieron; dosis calculadas de cabeza; ediciones sin red que pisan el trabajo de otro; y órdenes cerradas que se reabren sin dejar rastro.

## 3. Qué incluye

1. Órdenes correctivas, preventivas, de inspección y de seguimiento, con prioridad y objetivo de respuesta, sin costes.
2. Nueve estados con puertas validadas en el servidor (`diagramas/ciclo_vida_orden.svg`).
3. Asignación condicionada a sede y cualificación.
4. Tarjeta de acción única, fotos con marcadores, mediciones y calculadora de dosificación (`diagramas/tarjeta_accion_unica.svg`).
5. Cualificaciones obligatorias que impiden iniciar el trabajo, también sin red.
6. Incidencias vinculadas a orden y activo.
7. Activos con QR y, según plan, placa NFC NTAG 424 DNA (modelo C).
8. Manuales y fichas descargados, cifrados y con huella SHA-256 comprobada.
9. Lectura en voz alta de pasos y valores, solo lectura.
10. Acta PDF firmada, resguardo provisional sin red, paquete de evidencia y verificador independiente (`diagramas/flujo_acta_firma.svg`).
11. Conflictos de edición sin red resueltos sin perder eventos.
12. Reglas en tres niveles (plataforma, tenant, centro) con plantillas estándar versionadas.

## 4. Qué no incluye

Queda fuera, por decisión de producto, todo lo que sea dinero: nómina, finanzas y contabilidad, contabilidad de costes y facturación de las órdenes del cliente. L3 documenta el trabajo y su evidencia, no el precio. Tampoco entran en esta fase:

* inventario avanzado, compras y repuestos con valoración (un material se anota como cantidad);
* mantenimiento predictivo con sensores y chat interno;
* visión por ordenador, ni análisis por IA de cómo ejecuta el trabajo cada operario;
* reconocimiento de voz, dictado y clonación de voces;
* firma cualificada propia: se compra a un prestador si el cliente la exige;
* seguimiento continuo de posición, que solo se toma en el instante de un evento;
* certificar el cumplimiento de ninguna norma.

## 5. Relación con las otras líneas

L3 hereda de L1 la identidad, el dispositivo registrado, la calidad del tiempo y el modelo offline. Reutiliza de L2 las placas NFC y su provisión por lotes. Usa L4 solo como contexto de disponibilidad, porque un cuadrante no bloquea una orden, y L5 para que un técnico de una subcontrata entre con pase temporal. L6 no interviene: un trabajo en solitario de riesgo alto se anota en la plantilla, pero el producto no promete respuesta a emergencias.

## 6. Paquetes comerciales (todo NV)

Los planes son Esencial, Reforzado y Crítico. El bloqueo por cualificación y el libro de eventos van en los tres, porque la seguridad no se negocia.

| | Esencial (G1 a G2) | Reforzado (G3 a G4) | Crítico (G5) |
|---|---|---|---|
| Base | Órdenes, tarjeta única, fotos con huella, dosificación, cualificaciones, manuales offline | Igual | Igual |
| Activo | QR (G1) | Placa NFC con mensaje firmado (G4 en Android) y QR de respaldo | Placa NFC, PDA con escáner, ancla local |
| Firma | Manuscrita simple | Más código al correo del cliente | Más opción cualificada de un prestador |
| Sellado | Hash en el libro | Sello RFC 3161 por lote | Sello cualificado, por definir |
| Evidencia | PDF y huella | Paquete con verificador y vista de auditor | Más custodia ampliada y corroboración externa |
| Hardware | Ninguno obligatorio | Etiquetas NTAG 424 DNA de 0,79 a 1,08 € **[V, lista del modelo C]** | Terminales y PDA de 100 a 450 € **[R, plan]** |

Orientación del plan, sin respaldo de clientes: de 4 a 8 € por sede y mes, de 1 a 2 € por trabajador activo y de 10 a 15 € por usuario de gestión, más una base de 39 a 79 € por tenant al mes. El incremento por grado para L3 queda **por definir**. Compararlo con productos de mantenimiento (de 20 a 75 USD por usuario y mes según plan **[R]**) engaña, porque ellos cobran sobre todo al usuario completo. Los márgenes deben recalcularse con el coste de fotos y almacenamiento, que es el que crece peor.

## 7. Límites de la información

Las licencias de `01_descubrimiento.md` se leyeron del archivo LICENSE el 21 de noviembre de 2026, y los sitios comerciales no se pudieron consultar. Los datos del chip NTAG 424 DNA vienen del informe G de la auditoría, contrastado con NXP. Web NFC (cuya exclusividad en Chrome para Android figura como R hasta releer MDN y caniuse), cámara en directo y almacenamiento persistente en iPhone no se han probado. Los textos legales se leyeron en el BOE cuando fue posible (V) y no sustituyen a un abogado.

## 8. Decisiones abiertas

| N.º | Decisión | Propuesta de este paquete |
|---|---|---|
| 1 | Tipo y valor probatorio de la firma del cliente | Simple en Esencial, reforzada con código al correo en Reforzado, cualificada por prestador en Crítico, tras revisión jurídica |
| 2 | PWA pura o contenedor nativo (cámara en directo y almacenamiento en iPhone, NFC en iOS, procedencia de fotos) | PWA primero; contenedor cuando un piloto lo exija |
| 3 | Cualificación sin red: caducidad de la caché y quién verifica el documento | 24 h por defecto, configurable a la baja; verifica el cliente |
| 4 | Retención de fotos, firma y actas frente a un libro inmutable; firma dinámica como posible dato biométrico | Datos personales separados del hash, estado bloqueado antes de borrar, firma solo como forma |
| 5 | Motor de sincronización y política de conflictos | Seguir lo que decida L1 tras el experimento de tres días |
| 6 | Un tenant con varias empresas o tenants federados | Tenant con empresas hijas y alcance por empresa como segunda condición de RLS |
| 7 | Responsabilidad sobre dosis y fichas de producto | La ficha la carga y valida el cliente; OpskrOn solo calcula y registra |
| 8 | Sello gratuito o cualificado | Gratuito al empezar, cualificado como opción de pago |
| 9 | Autenticación del cliente que firma | Enlace de vida corta y código al correo registrado |
| 10 | Mecanismo de voz | Web Speech API con voces locales únicamente |
| 11 | Reapertura de órdenes cerradas | Nunca; orden de seguimiento y acta rectificada |
| 12 | Texto y responsabilidad del acta | Plantilla del tenant con descargo estándar revisado por abogado |

## 9. Contenido del paquete

`01_descubrimiento.md` (qué existe y qué se adopta, adapta o construye), `02_producto_y_roles.md` (flujos, pantallas y reglas), `03_datos_y_seguridad.md` (datos, RLS, libro, amenazas, retención), `04_puesta_en_marcha_y_soporte.md` (alta, etiquetado, formación, soporte y salida), `05_plan_pruebas.md`, `06_legal_y_datos.md`, `07_imagenes_propuestas.md` y cinco diagramas SVG en `diagramas/`: ciclo de vida, mapa de roles, arquitectura de eventos y documentos, tarjeta de acción única y flujo del acta.
