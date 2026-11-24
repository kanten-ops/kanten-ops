# Línea L5, Visitantes y accesos: resumen

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para variantes por país. Nada de lo descrito está implementado. No es asesoramiento jurídico.

## Cómo leer las marcas

* **V** leído en la fuente oficial o en el archivo LICENSE durante esta sesión.
* **R** fuente secundaria, resumen de buscador o documento interno del repositorio sin reverificar.
* **NV** sin verificar, propuesta de Kanten o conocimiento general. Todos los umbrales, plazos y precios de este paquete son NV salvo que se indique otra marca.

## 1. Qué es L5

L5 es la línea de Kanten Ops que registra quién entra a una sede, a quién visita, cuándo y cuándo sale, y que emite pases temporales de 1 a 24 horas para trabajadores sustitutos. Estos pases se conocen internamente como «Fantasmas» (CLAUDE.md, sección 6). Cada pase deja en el libro de eventos un registro inmutable de la persona del cliente que lo autorizó. L5 reutiliza el motor común: aislamiento por `tenant_id` con RLS, dispositivos registrados y revocables, cola offline cifrada y libro de solo inserción con hash calculado en el servidor.

L5 resuelve cuatro problemas concretos:

1. **Saber quién está dentro.** El cliente obtiene una lista de presentes por sede y zona, que incluye visitantes, contratistas y sustitutos con pase, y que sigue siendo consultable sin red en el último estado sincronizado.
2. **Dejar evidencia de las visitas** sin recopilar más datos de los necesarios de personas que no tienen relación laboral con el cliente.
3. **Cubrir suplencias urgentes** sin abrir una puerta trasera. El pase caduca por diseño, se revoca al instante cuando hay red y deja constancia de quién lo autorizó.
4. **Apoyar el recuento en una evacuación**, sin sustituir el plan de emergencia del cliente ni la línea L6, que está aplazada.

## 2. Quién compra y quién usa

| Rol | Compra o usa | Qué obtiene |
|---|---|---|
| Dirección o gerencia del cliente | Compra | Evidencia de accesos y control sobre las suplencias sin añadir carga administrativa. |
| Administrador del tenant | Usa y configura | Emite pases, define la política de visitas, ve el registro y atiende derechos de los visitantes. |
| Encargado de centro o recepción | Usa a diario | Registra y recibe visitantes, ve quién está dentro y lanza el pase de lista de emergencia. |
| Anfitrión | Usa a veces | Invita, confirma la llegada y cierra la visita. |
| Prevención de riesgos | Usa | Lista de presentes por zona y comprobación de requisitos previos del pase. |
| Visitante | Usa una vez | Registro rápido, con aviso de privacidad y sin cuenta. |
| Sustituto con pase | Usa 1 a 24 horas | Pantalla única de pase y fichaje de L1, sin acceso a otros datos de la sede. |
| Auditor o inspector temporal | Consulta | Vista de solo lectura del registro con verificador de hashes. |

Los segmentos donde L5 tiene mayor peso según el mapa de campos son obra con subcontratas, industria con contratistas, hospitales y centros sociosanitarios, hoteles y oficinas con zonas restringidas (matriz de sector y línea del repositorio, **R** interno). La limpieza multicentro, primer segmento comercial, usa L5 sobre todo para suplencias, que es el caso que los clientes potenciales ya han pedido.

## 3. Qué incluye y qué no

**Incluye:**

* Preregistro por parte del anfitrión, con invitación de un solo uso y ventana horaria.
* Registro en el momento (sin invitación) en una tablet de recepción o en el móvil del visitante.
* Identificación según política del tenant: nombre declarado por defecto, con exhibición de documento sin copia como opción.
* Motivo de la visita y anfitrión, entrada, salida y cierre automático con estado «salida no confirmada».
* Lista de presentes y modo de pase de lista de emergencia con vía manual.
* Pases temporales de 1 a 24 horas, con autorizante inmutable, caducidad, revocación y vínculo con L1.
* Entrega del pase por QR, enlace por correo, passkey o SMS, con límites de coste y de abuso.
* Aviso informativo versionado, retención configurable por tipo de dato y borrado que no rompe el libro.
* Configuración en tres niveles, con plantillas versionadas.

**No incluye (decisión de alcance):**

* **Reconocimiento facial y biometría.** No se ofrecen en L5. El artículo 9.1 del RGPD prohíbe en principio el tratamiento de datos biométricos para identificar de forma unívoca (**V**) y el plan de negocio los descarta (**R** interno).
* **Fotografía del visitante.** Desactivada por defecto. Solo se activa con una marca de plataforma y una declaración del cliente de que ha hecho su evaluación de impacto (apartado 7 de `03_datos_y_seguridad.md`).
* **Apertura de puertas, tornos o cerraduras.** El plan marca la integración con tornos como «Won't» por ahora (**R** interno). L5 registra y valida, no acciona.
* **Verificar altas en Seguridad Social, contratos o formación.** Kanten registra la declaración del cliente y la aceptación del sustituto, no comprueba la realidad laboral.
* **Lista de vigilancia o cribado de visitantes** frente a bases externas.
* **Pagos, nómina, facturación a terceros.** Fuera de alcance de este encargo.
* **Sistema de alarma o de evacuación certificado.** El recuento es una ayuda y no sustituye el plan de emergencia.

## 4. Modelos de captura y garantía que usa L5

L5 usa los modelos A a H como puntos de registro, pero el visitante no lleva un dispositivo registrado ni una tarjeta propia. Por eso la garantía de L5 se define sobre el evento de acceso, con la misma escala G1 a G5 (propuesta, **NV**). El detalle está en `02_producto_y_roles.md`, sección 6.

| Situación | Modelo | Garantía del evento |
|---|---|---|
| Visitante en tablet de recepción de la sede | D con tablet o H, con QR de visita de un solo uso (variante del B) | G2 a G3 |
| Visitante con autodeclaración en su móvil por QR fijo | A | G1, solo zonas de bajo riesgo |
| Sustituto con pase en su móvil Android, tocando placa | C | G4 |
| Sustituto con pase y tarjeta del cliente en terminal | D o H | G4 |
| Zonas críticas con ancla local y corroboración del control de accesos del cliente | E y F | G5 |
| Recogida de eventos de una cuadrilla por el supervisor | G | G3 |

## 5. Paquetes comerciales (NV)

Los planes siguen el plan de negocio: Esencial (G1 a G2), Reforzado (G3 a G4) y Crítico (G5). La referencia de precio del plan para L5 es de 15 a 40 euros por sede al mes con cuota de pases incluida, y de 0,30 a 0,60 euros por pase adicional, con una cuota igual al 15 % de los trabajadores activos de la sede, mínimo 5 (**NV**, estimación de un agente sin respaldo de clientes). Ninguna de estas cifras está validada.

| Plan | Contenido de L5 | Hardware |
|---|---|---|
| Esencial | Preregistro por correo con QR, registro en tablet o móvil, aviso al anfitrión por correo o notificación, lista de presentes, pases por QR o correo con vinculación a dispositivo | Ninguno propio, tablet del cliente |
| Reforzado | Lo anterior más QR de visita con ventana corta, terminal fijo con tarjeta de pase NFC, aprobación del anfitrión por zona, doble aprobación opcional de pases y retención configurable | Terminal de recepción, tarjetas de pase |
| Crítico | Lo anterior más ancla local, corroboración externa, sello de lote, pase de lista de emergencia con vía manual y auditor temporal | Terminal gestionado, ancla local por sede |

**Riesgo de producto, coste de SMS.** El plan estima el SMS en España entre 0,07 y 0,09 euros por mensaje (**R** interno) y señala que, con todos los visitantes por SMS, el margen de L5 se vuelve negativo (**R** interno). No se analiza aquí el margen. Se trata como riesgo de producto: el diseño usa correo, QR y passkey como canales por defecto, limita el SMS a los pases de sustitutos y a un tope por tenant, y define qué ocurre cuando se agota (`02_producto_y_roles.md`, sección 5).

## 6. Decisiones abiertas

| N.º | Decisión | Dueño propuesto | Efecto |
|---|---|---|---|
| 1 | Qué cuenta como autorizante válido: solo el Administrador del tenant o también administradores de sede delegados. | Producto con el cliente piloto | Define el permiso `emitir_pases` por defecto. |
| 2 | Política por defecto de identificación del visitante: nombre declarado o exhibición de documento. | Producto y abogado | Minimización y valor probatorio. |
| 3 | Plazo de conservación por defecto de los datos del visitante, propuesto 30 días. | Abogado y DPO | Plantilla de política. No hay plazo legal general localizado. |
| 4 | Si el hash del libro con compromiso de datos personales es dato personal tras borrar la clave. | DPO o abogado | Validez del borrado criptográfico. |
| 5 | Cuándo exigir doble aprobación de pases, y si es obligatoria en Crítico. | Producto | Fricción frente a riesgo de suplantación del administrador. |
| 6 | Proveedor de SMS, país de tratamiento y tope por defecto. | Operaciones y abogado | Coste y transferencias. |
| 7 | Mecanismo exacto de vinculación del pase al dispositivo en iPhone (clave WebCrypto o passkey). | Arquitectura | Nivel de garantía en iOS. |
| 8 | Sistema de cierre de visitas sin salida y su efecto en el recuento. | Producto | Fiabilidad de la lista de presentes. |
| 9 | Tenants federados o un tenant con varias empresas, para contratistas con evidencia compartida. | Arquitectura | Modelo de datos y RLS. Ya abierta en el mapa de campos. |
| 10 | Revisión jurídica de las implicaciones de Seguridad Social y de prevención del pase a sustitutos. | Abogado laboral | Cláusulas de los Términos y texto de atestación. |

