# Modelo de oferta de OpskrOn contrastado con la ciencia de negocios del hosting

Fecha: 19-12-2026. Fuente: el texto que aportó el propietario sobre la economía del hosting cuando respalda productos y servicios (R, texto propio del propietario, sin fuente externa citada). Marcas: V leído en el repositorio, R razonamiento del equipo, NV sin verificar. Esta nota propone, no decide: ninguna propuesta se aplica sin la orden del propietario, salvo lo ya construido.

## 1. Cómo encaja cada principio con lo que ya existe

| Principio | Lo que OpskrOn ya hace (V) | Hueco | Propuesta |
|---|---|---|---|
| Métrica de valor alineada con el cliente | Se cobra por trabajador activo y mes, no por disco (`precios.json`) | La métrica no se explica en el sitio con un ejemplo vivo | Mantenerla y mostrar siempre el cálculo en el configurador, que ya existe |
| Escalera de tres anclas | Gratis, Esencial, Profesional y Completo | Cuatro peldaños diluyen la decisión y no hay un plan «recomendado» | Presentar tres anclas: Gratis como entrada, Profesional como núcleo destacado y Completo como crítico, con Esencial como peldaño intermedio discreto |
| Topes estrictos en lugar de «ilimitado» | Gratis tiene 5 trabajadores, 1 centro, fotos 90 días y un cupo de preguntas al asistente | Los topes de los planes de pago no están todos escritos en el sitio | Publicar una tabla de límites de uso por plan: fotos, conservación, preguntas al asistente, almacenamiento de manuales y exportaciones |
| Costo de soporte, el impuesto oculto | Asistente de ayuda en el sitio, instalación guiada y valores por defecto seguros | No se mide cuántos tickets genera cada cuenta | Medir tickets por cuenta y mes desde el primer cliente y usarlo para decidir qué documentar o automatizar |
| Densidad y vecinos ruidosos | Multi-tenant con aislamiento por RLS; cuentas durmientes a los 60 días como valor por defecto | Nunca se probó carga contra el servicio alojado (`ESTADO_REAL_19-12-2026.md`). Los fichajes se concentran en las horas de entrada y salida | Prueba de carga con picos de entrada antes del primer piloto y límites de ritmo por tenant |
| Coste de cambio y confianza | Libro inmutable, exportación a Excel y CSV, Kill Switch | La salida de datos no está prometida en el sitio | Prometer y construir la exportación completa de datos al terminar el contrato |
| Responsabilidades por escrito (RACI) | Las páginas de seguridad y de términos dicen que el cliente responde de sus obligaciones laborales | No existe una tabla plataforma frente a cliente | Añadir la página «Quién responde de qué» con esa tabla, revisada con abogado |
| Observabilidad como producto | El libro permite verificar; el verificador público existe | No hay página de estado del servicio | Construir una página de estado con datos medidos, no con cifras escritas a mano |
| Cumplimiento y soberanía como parte del precio | Datos en la Unión Europea, cifrado y retención configurable | Hay que comprobar la región real del proyecto alojado antes de repetir «Datos en la UE» en cada página | Verificar la región y citarla con su fecha de lectura |
| Estandarizar antes que personalizar | Configuración en tres niveles con reglas como datos versionados | Las excepciones por cliente aún no tienen una regla | Todo lo que un cliente pida se resuelve como opción de configuración, nunca como código a medida |
| Expansión adyacente | Instalación guiada y completa, hardware, correo de avisos, rentabilidad | Se ofrecen como texto, no como complementos con precio | Presentar los complementos como tarjetas con precio y condiciones dentro de `servicios/` |

## 2. Lo que no se debe copiar del texto

Un acuerdo de nivel de servicio con cifras de disponibilidad, objetivo de recuperación y punto de recuperación solo se promete cuando existe infraestructura probada que lo respalda. Hoy no la hay: nada se ha probado en teléfonos ni contra el servicio alojado. El nivel «crítico» se puede describir por lo que ya aísla (datos separados por tenant, copias, Kill Switch) y marcar como en desarrollo el compromiso numérico. Tampoco se copia el sobrevendido de capacidad como palanca de margen: el aislamiento por tenant y la regla de «una tabla sin política de seguridad no se fusiona» pesan más que ese ahorro.

## 3. Lectura de «una sola OpskrOn»

El propietario propone «una sola OpskrOn». Se lee como una sola marca y una sola oferta de cara al cliente: una cuenta, un catálogo de módulos y una escala de precios, sin presentar Flow, Pulse y Veritas como productos separados, que quedan como nombres internos de capas. Esa lectura ya coincide con el sitio, que habla de módulos de OpskrOn. Si el propietario se refería a un solo plan en lugar de una escala, la propuesta cambia: un plan único por trabajador con todos los módulos reduciría la complejidad de venta, pero perdería la entrada barata del fichaje y obligaría a cobrar a todos por funciones que no usan.

## 4. Propuestas ordenadas

Primero, la matriz de plan por función y la tabla de límites de uso en la página de precios, que cierran la duda de compra sin añadir código nuevo. Segundo, las páginas «Quién responde de qué» y «Estado del servicio», la segunda solo cuando haya medición real. Tercero, los complementos como tarjetas con precio. Cuarto, la prueba de carga y la medición de tickets por cuenta, que no se ven en el sitio pero sostienen el margen.
