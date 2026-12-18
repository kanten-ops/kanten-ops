# L2 Rondas y puntos de control: resumen del paquete

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Nada de lo descrito está implementado: es documentación de producto previa al código. No es asesoramiento jurídico.

## Cómo leer las marcas

Cada dato lleva su marca, con la leyenda de CLAUDE.md. **[V]** leído en la fuente, con su ruta y su fecha. **[R]** fuente secundaria. **[NV]** sin verificar, propuesta o inferencia. Los valores numéricos de configuración (tolerancias, tiempos, plazos) son siempre valores de partida **[NV]** que se calibran en el piloto. Las cifras comerciales del plan de negocio se tratan como **[NV]**, porque el propio plan las declara hipótesis sin respaldo de clientes.

## Qué es L2

L2 permite que una empresa defina rutas de puntos de control, que sus trabajadores las recorran tocando una placa NFC en cada punto, y que el sistema guarde la evidencia de cada visita, compare lo ocurrido con lo planificado y avise a las personas responsables cuando una ronda no se hace, se hace tarde o se hace de forma sospechosa. Una ronda es una secuencia de puntos con un orden, unas ventanas de tiempo y unos tiempos mínimos y máximos entre puntos. La unidad física es la misma placa NTAG 424 DNA del modelo C: una etiqueta por punto, con mensaje firmado y contador, validada en el servidor. Por eso la línea reutiliza casi todo el motor de L1: dispositivos registrados, libro de eventos encadenado, cola offline, motor de política y alertas. Lo nuevo es el modelo de ruta, el planificador de rondas, el evaluador de plazos y el circuito de avisos con acuse.

## Quién la compra y quién la usa

Compra el administrador o la dirección de una empresa de servicios con trabajo repartido en varias sedes, que necesita demostrar a su cliente final que el servicio se prestó en las zonas y a las horas pactadas. Los perfiles de compra más claros son las empresas de limpieza multicentro que ya usan L1, las de mantenimiento preventivo, las de seguridad privada, los operadores de facility y los hoteles con cierres programados. El mapa de sectores sitúa L2 como núcleo en vigilancia y como apoyo en limpieza, mantenimiento e inspecciones **[R, mapas_de_campos/matriz_sector_linea.csv]**.

Usan la línea cinco roles internos. El operario recorre la ruta. El supervisor ve las rondas en vivo, atiende las alertas y revisa los puntos saltados. El dispatcher cubre rondas no atendidas y reasigna. El administrador del tenant diseña rutas, reglas y destinatarios. El superadministrador de plataforma opera el servicio y mantiene las plantillas estándar. Fuera de la empresa, el encargado de centro del cliente final y un auditor temporal consultan informes de solo lectura.

## Qué resuelve

Resuelve tres problemas. El primero es la prueba de cumplimiento ante el cliente final: un informe de ronda con cada punto, su hora, su nivel de garantía y los motivos de cualquier salto, con la integridad del registro verificable. El segundo es la detección temprana: la ronda que no empieza, la que se interrumpe y la que se hace en ráfaga se marcan para un humano mientras todavía se puede actuar. El tercero es la trazabilidad interna: quién autorizó un salto, quién cambió una regla de alerta y cuándo.

No resuelve, y el producto no debe prometer, que alguien responda a tiempo a una emergencia. L2 informa y avisa. No es un sistema de alarma, no es una central receptora de alarmas y no sustituye a un servicio de vigilancia. El documento 06 explica por qué esta frontera importa.

## Qué incluye

El paquete funcional incluye el editor de rutas y puntos, las plantillas estándar de ronda versionadas, el planificador que materializa las rondas del día, la ejecución guiada en móvil con cola offline, el evaluador de plazos en el servidor, las alertas con destinatarios, escalado y acuse, la revisión de saltos y de baja confianza, la evidencia por punto (toque validado, foto opcional, lista de comprobación opcional, lectura numérica opcional), el informe de ronda para el cliente final con huella verificable y la consola de plataforma con el estado del evaluador. Incluye la integración con L1 (ronda dentro de una jornada abierta) y con L3 (punto ligado a un activo o a una lista de comprobación, incidencia que abre una orden), y el uso de L4 como fuente opcional de quién debe hacer cada ronda.

El paquete físico incluye placas NFC por punto del modelo C, soportes y cubiertas, y repuestos por sede. Para el modelo H, una PDA rugerizada con lector NFC nativo. La instalación y el soporte siguen el paquete del modelo C y esta línea añade el diseño de la ruta y los criterios de colocación por punto (documento 04).

## Qué no incluye

No incluye seguimiento continuo de posición, respuesta a emergencias, botón SOS ni trabajo solitario (L6, aplazado). No incluye monitorización de alarmas, comunicación a las fuerzas y cuerpos de seguridad ni atención por OpskrOn de las alertas del cliente. No incluye vídeo, reconocimiento de imágenes, biometría, ranking individual de trabajadores ni nómina o facturación del cliente.

## Modelos de captura y garantía

El modelo prioritario es C, placa NFC y móvil Android, con nivel de garantía G4. El modelo H, PDA rugerizada, sirve a vigilancia nocturna, guantes y entornos hostiles, también en G4 y con lectura NFC nativa que permite validaciones más ricas. El modelo A, QR fijo, es el respaldo de nivel G1 para trabajadores con iPhone o para puntos donde no se pueda colocar placa. El modelo B, QR que cambia, aplica solo a puntos con pantalla, como un puesto con tableta. El modelo D, terminal fijo con tarjeta, puede marcar el inicio y el fin de la ronda en un puesto fijo. Los modelos E, F y G se describen en el documento 02 como refuerzos y puentes opcionales. La razón de fondo es que una placa en un punto fijo es exactamente el escenario para el que el modelo C está diseñado, y que el límite de iPhone del modelo C se mantiene: sin NFC web no hay lectura de punto en iPhone.

## Paquetes comerciales del plan **[NV]**

El plan agrupa los grados de garantía en tres paquetes que se aplican por zona: Esencial para G1 y G2, Reforzado para G3 y G4, y Crítico para G5. La orientación de precio de L2 es de 1,50 a 3 euros por punto y mes, con un mínimo de 10 puntos **[NV, PLAN_NEGOCIO_Y_PRODUCTO.md sección 5, hipótesis sin respaldo de clientes]**. Aplicado a esta línea, la propuesta de contenido es la siguiente, también **[NV]**.

| Paquete | Garantía | Puntos | Contenido propuesto |
|---|---|---|---|
| Esencial | G1 a G2 | QR fijo en papel o NFC en Android | Rutas con secuencia y ventanas, alerta de ronda tardía a un destinatario por correo y aplicación, informe de ronda, reglas de anomalía básicas |
| Reforzado | G3 a G4 | Placa NFC con cubierta | Todo lo anterior más escalado con acuse, evidencia por punto con foto y lista de comprobación, revisión de saltos, informe firmado con huella, integración con L1 y L3 |
| Crítico | G5 | Placa NFC más ancla local y corroboración externa | Todo lo anterior más doble aprobación de cambios de reglas, corroboración independiente, sello externo del lote, PDA y soporte prioritario |

Hardware, instalación y soporte in situ se facturan aparte según el paquete del modelo C. Un detalle que sí es operativo: cada punto necesita una placa y una de repuesto por sede, y el coste de tres etiquetas por centro medido en el paquete del modelo C es de 2,4 a 3,2 euros sin IVA **[R, paquete modelo C, que lo marca V]**.

## Decisiones abiertas de esta línea

1. **Frontera con la seguridad privada.** Quién puede activar la plantilla de vigilancia y qué declaración firma. Requiere revisión jurídica (documento 06).
2. **Fiabilidad de los avisos.** Canales, SMS en el escalado y texto contractual que evite una promesa de entrega. El diseño no puede garantizar que un aviso llegue.
3. **Contadores fuera de orden.** Heredada del modelo C (C-O-15 y C-O-19). Pesa más en L2, porque varios trabajadores leen el mismo punto sin red.
4. **PWA o contenedor nativo.** Sin contenedor, iPhone no lee puntos y la PWA no valida nada sin red. La PDA nativa es la salida en zonas críticas.
5. **Datos personales de la ruta.** Una ruta con puntos frecuentes reconstruye el itinerario del trabajador: qué se conserva, cuánto y con qué información previa.
6. **Vista del cliente final.** Usuario del tenant con alcance restringido o tenant federado (decisión 19 de la auditoría).
7. **Relevo y prórroga.** Quién puede ampliar una ventana o relevar sin abrir una puerta para falsear plazos.
8. **Retención de la evidencia de ronda**, distinta de los cuatro años del registro de jornada, por definir.

## Contenido del paquete

| Archivo | Contenido |
|---|---|
| `01_descubrimiento.md` | Qué existe ya, de código abierto y comercial, y la decisión de adoptar, adaptar o construir |
| `02_producto_y_roles.md` | Flujos por rol, pantallas, reglas en tres niveles, modelos de captura y casos |
| `03_datos_y_seguridad.md` | Modelo de datos, RLS, libro de eventos, amenazas, datos personales, auditoría y retención |
| `04_puesta_en_marcha_y_soporte.md` | Alta, diseño de ruta, colocación, formación, soporte, ciclo de vida y salida |
| `05_plan_pruebas.md` | Pruebas L2-F, L2-O, L2-S, L2-U, L2-D y L2-R, criterios de piloto y hojas imprimibles |
| `06_legal_y_datos.md` | Marcas y resumen legal con fuente, y qué debe revisar un abogado |
| `07_imagenes_propuestas.md` | Siete imágenes con descripción e indicación de generación |
| `diagramas/` | `diagrama_flujo_ronda.svg`, `diagrama_mapa_roles.svg` y `diagrama_arquitectura_eventos.svg` |

