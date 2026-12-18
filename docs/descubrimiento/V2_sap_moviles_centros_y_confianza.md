# SAP: móviles, centros de trabajo, diseño por roles, IA gobernada y centro de confianza (8-12-2026)

Análisis de páginas públicas de SAP pedido por el propietario y por la sesión de gerencia. Es estudio, no construcción: no se copia ningún texto, imagen ni componente de SAP, no se nombra a SAP como aval de OpskrOn y ningún nombre, dominio ni logotipo de OpskrOn lleva «SAP» ni «Fiori». **Marcas:** V leído hoy en la propia página, M propuesta o inferencia del equipo de OpskrOn, S sin verificar o pendiente de identificar. Complementa `V_sap_access_control_patrones.md`.

**Páginas leídas el 8-12-2026:** apps móviles (`/spain/products/mobile/applications.html`), SAP Fiori, oficinas, plataforma de IA, seguridad del centro de confianza y certificaciones y cumplimiento (estas dos últimas aparecieron en las búsquedas de otra sesión y se añadieron aquí). No hubo extracción masiva: una lectura por página.

## 1. Lo que dicen las páginas

* **Apps móviles (V).** Una suite de apps nativas por línea de negocio, más experiencias responsivas de Fiori en el navegador del móvil. Para mantenimiento y servicio de campo, una app que muestra el activo y permite seguir trabajando sin conexión. Para almacén, preparación de pedidos guiada paso a paso y escaneo de códigos con la cámara del móvil. Un único punto de entrada móvil que reúne tareas y apps por rol, y la opción de usar el dispositivo propio, incluidos teléfonos y relojes.
* **Diseño por roles (V).** Un sistema de diseño con componentes, patrones y plantillas reutilizables, acceso a las aplicaciones según el rol del usuario, y pantallas responsivas que se adaptan a escritorio, tableta y móvil con una experiencia uniforme.
* **Oficinas (V).** Una página por país, agrupadas por regiones, y una web regional por mercado. La página trata de contacto y presencia local, no de producto.
* **IA gobernada (V).** Una plataforma que promete IA con seguridad, privacidad y cumplimiento incorporados en cada acción del agente, con gobernanza y supervisión humana, y un documento propio sobre el Reglamento europeo de IA.
* **Seguridad (V).** Un marco de ocho bloques: seguridad del producto, identidad y acceso, infraestructura y plataforma, aislamiento y seguridad de datos de tenencias, monitoreo y respuesta ante incidentes, resiliencia y recuperación, seguridad física, y cultura de seguridad. Incluye un **modelo de responsabilidad compartida** entre SAP, el cliente y el proveedor de nube pública, con la frase de que los clientes conservan la gestión de acceso de sus usuarios y SAP presta el servicio sin acceder a los datos de los clientes.
* **Certificaciones (V).** Una lista de certificaciones y informes con buscador de documentos de cumplimiento, y la declaración de que los informes SOC 1 se publican dentro de los 90 días siguientes a cada periodo de desempeño. Lista ISO 27001, ISO 9001 e ISO 42001 como certificados que se descargan.

## 2. (a) Qué patrones de móvil sirven a OpskrOn

| Patrón | Equivalente en OpskrOn | Marca | Lectura |
|---|---|---|---|
| Trabajar sin conexión y seguir completando tareas | Cola cifrada sin red y manuales descargados al dispositivo (CLAUDE.md, secciones 3 y 8) | V y M | Ya es principio de OpskrOn. Confirma que el mercado lo espera en mantenimiento y campo. |
| Mostrar el activo antes de trabajar | Activos con QR o placa y manual local en L3 | M | Sirve como orden de pantalla: identificar el activo, ver su manual, ejecutar. |
| Escaneo con la cámara como alternativa al lector | QR fijo y rotativo como respaldo del modelo C | M | Ya está previsto como método A y B. No hace falta más. |
| Preparación guiada paso a paso | Tarjeta de acción única y ejecución guiada de L3 | V y M | Ya diseñado, con la puerta de seguridad que bloquea el avance sin la foto. |
| Un único punto de entrada móvil por rol | Pantalla de inicio de la app según rol: operario, supervisor, dispatcher y administrador | M | **Propuesta nueva para la 1.5b y 1.7:** una sola entrada que muestra las tareas del rol, con las demás ocultas. |
| Dispositivo propio | Móvil personal como camino sin coste, con alternativa para quien no pueda usarlo | V y M | Ya decidido. Se mantiene la alternativa al móvil personal como requisito. |
| Relojes y dispositivos espaciales | No aplica | M | No se persigue, y la cobertura de NFC y de seguridad en relojes no está verificada. |

## 3. (b) Qué sirve para los centros de trabajo

* **Organización por región, país y centro (V y M).** SAP organiza por regiones y países, una página por país. OpskrOn ya organiza por tenant, sede y zona, y la política tiene tres niveles: plataforma, tenant y centro. **Propuesta:** añadir a la consola una agrupación opcional de sedes en «regiones» o «zonas de gestión» definidas por el administrador, para filtrar paneles y asignar supervisores, sin cambiar el modelo de aislamiento, que sigue siendo por `tenant_id`.
* **Información por rol y por centro (M).** El patrón de acceso por rol coincide con los cinco roles de OpskrOn. Lo que falta es que cada rol vea, en su pantalla de inicio, solo los centros que le tocan: el supervisor sus centros, el dispatcher la cobertura de todos y el administrador la configuración. Queda en la 1.7.
* **Presencia local en el sitio (M).** La página de oficinas de SAP no sirve a OpskrOn, que no tiene oficinas ni clientes que lo exijan. Hasta que exista entidad jurídica, el sitio solo mostrará el correo de contacto.

## 4. (c) Qué no sirve o ya está resuelto

* **Marcas y textos de SAP.** No se usan. «Fiori» es una marca registrada y solo podría mencionarse en texto, nunca en un nombre, dominio ni logotipo de OpskrOn (regla comunicada por la sesión de gerencia, V).
* **Una suite de apps por línea de negocio.** OpskrOn es una sola app por rol con las líneas activables por feature flag, para evitar una matriz amplia de aplicaciones que soportar (V, plan de negocio, sección 5).
* **IA conversacional como punto de entrada.** La capa de IA de OpskrOn es motor interno y no evalúa personas, con dictado y voz sujetos a sus propias puertas (V, nota de capa de IA).
* **Gemelos digitales, CAD 3D y realidad aumentada.** Fuera del alcance de OpskrOn.
* **Certificaciones.** OpskrOn no tiene ninguna ni debe afirmar ninguna. ISO 27001, ENS y SOC 2 se piden solo cuando un cliente concreto las exija (V, `Q_empresa_y_operaciones.md`, sección 9).

## 5. Qué se aprovecha del centro de confianza

Es lo más útil de lo leído hoy. La página de seguridad de SAP muestra tres patrones que OpskrOn puede aplicar sin copiar nada:

1. **Un marco de seguridad de pocos bloques, cada uno con un párrafo.** La página `seguridad-privacidad` del sitio de OpskrOn puede organizarse igual, con bloques propios y verificables: aislamiento entre clientes, identidad y acceso, libro inmutable, funcionamiento sin red, claves y dispositivos, y respuesta a brechas (M). Cada bloque solo afirma lo que OpskrOn ya construyó y probó.
2. **Una tabla de responsabilidad compartida** entre OpskrOn, el cliente y el proveedor de infraestructura (M). OpskrOn opera la plataforma y el libro, el cliente gestiona sus usuarios, su política y el texto informativo a sus trabajadores, y el proveedor de nube aloja los datos en la UE. Es la forma clara de no prometer lo que es del cliente.
3. **Un buscador de documentos de cumplimiento (M).** OpskrOn aún no tiene documentos que ofrecer. Cuando existan el contrato de encargo, la lista de subencargados y los informes de pruebas, podrá publicarlos en una página de confianza, sin sellos que no existan.

## 6. (d) Pendiente de identificar

* Si una página nombrada por otra sesión como «apps móviles por línea de negocio» tiene ficha propia por app con requisitos técnicos de trabajo sin conexión, que las páginas leídas hoy no detallan (S).
* Cómo gestiona SAP la sincronización sin red y los conflictos: las páginas no lo explican, de modo que no hay comparación técnica posible (S).
* Cualquier cifra de precios, de licencias o de resultados de clientes de SAP: las páginas no las dan o no se leyeron, y no se citan.
