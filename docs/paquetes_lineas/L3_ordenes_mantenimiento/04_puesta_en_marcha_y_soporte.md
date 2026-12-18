# L3, puesta en marcha y soporte

Versión 0.2, 24 de noviembre de 2026. Cómo se da de alta a un cliente, se cargan sus activos y plantillas, se etiqueta, se forma, se da soporte, se mantiene el parque de equipos y etiquetas y se sale. Los plazos, las duraciones y los reparos son propuestas **NV** que se validan en el piloto. Muchos documentos que aquí se citan, como los contratos y la política de uso aceptable, no existen todavía y figuran como requisitos previos al primer cliente de pago (plan, sección 7).

## 1. Fases de la implantación

0. **Cualificación** (comercial con operaciones): encaje por los ejes E01 a E17 del marco y clasificación simple, compleja o combinada.
1. **Contrato** (dirección y abogado): términos de servicio, contrato de encargo, política de uso aceptable, garantía y soporte, con la aceptación registrada por tenant.
2. **Alta del tenant** (operaciones de OpskrOn): empresas, sedes, zonas, roles y módulos por flag.
3. **Activos** (cliente con apoyo): importación y etiquetas QR.
4. **Plantillas y reglas** (administrador del cliente): adopción de las estándar y adaptación con prevención.
5. **Cualificaciones y manuales** (administrador y prevención): carga, huellas y verificación.
6. **Dispositivos y usuarios**: registro, passkeys y alternativa al móvil personal.
7. **Etiquetado** (instalador): placas NFC en activos si el plan las incluye, con acta de instalación.
8. **Formación** por rol y registro de quién se formó.
9. **Piloto** en uno o dos centros con órdenes reales e informe contra los criterios de aceptación.
10. **Despliegue** del resto de sedes por lotes.

## 2. Alta del cliente

Antes de crear datos, se cierran: los términos de servicio, que establecen que OpskrOn es proveedor de herramientas de trazabilidad y que la responsabilidad laboral y legal del trabajo es del cliente (`CLAUDE.md`, sección 6); el contrato de encargo del tratamiento con anexo de seguridad, subencargados y plazo de aviso de brecha; el kit de evaluación de impacto para el cliente y la información previa a trabajadores, que se reutilizan de L1; y una política de uso aceptable que incluya no fotografiar personas ni objetos personales, no compartir credenciales y no usar L3 para trabajo sin alta. OpskrOn no escribe esos textos en este paquete.

El tenant se crea con el módulo L3 activado por flag. El administrador del cliente recibe una invitación y registra su passkey. Se configuran empresas (si hay subcontratas), sedes y zonas, y los roles. En operaciones multiempresa se decide antes de importar nada si habrá un tenant con empresas hijas o tenants federados (decisión abierta 6), porque no se puede cambiar después sin migrar datos.

## 3. Carga de activos

La plantilla de importación es un CSV con una fila por activo: identificador del cliente, nombre, sede, zona, activo padre, categoría, número de serie, fabricante, modelo, criticidad, plantilla de mantenimiento asociada y observaciones. La importación valida, antes de guardar: sede y zona existentes, jerarquía sin ciclos, identificadores del cliente sin duplicados y campos obligatorios. Muestra un informe de errores por fila y no guarda nada si el tenant elige "todo o nada". Cada activo recibe un identificador opaco aleatorio que es el que aparece en el QR, de modo que el código no revela nombre, sede ni cliente y solo resuelve para un usuario autenticado con alcance. Una hoja imprimible por sede reúne los QR con el nombre del activo y la zona.

Se recomienda empezar por los activos críticos de una sede piloto, validar la jerarquía y las plantillas, y ampliar después por lotes. La baja de un activo es un estado, conserva todo su historial y retira su etiqueta del servicio.

## 4. Plantillas, cualificaciones y manuales

**Plantillas.** El administrador adopta las estándar (PL-L3-01 a PL-L3-06), las duplica y las adapta con el servicio de prevención del cliente. Cada plantilla pasa por un entorno de ensayo con órdenes ficticias antes de publicarse. Las de seguridad y las que exigen cualificación requieren una segunda persona que apruebe. La versión publicada es la que verán los operarios; las órdenes ya asignadas conservan la suya.

**Cualificaciones.** Se cargan por tipo, con vigencia y documento, y se verifican por una persona distinta a la que las registró. Hasta que haya verificación, el trabajador no podrá ser asignado a trabajos que las exijan. El cliente decide qué documentos acepta como prueba.

**Manuales y fichas.** Cada documento se sube, recibe su huella y, si es de tipo crítico, necesita la aprobación de dos administradores. Se vincula a activos y plantillas. La prueba de aceptación comprueba que un dispositivo sin red abre el documento y que una versión modificada a mano se bloquea.

## 5. Etiquetado de activos

El etiquetado reutiliza el paquete del modelo C, que es la referencia para la visita previa, la ubicación, las superficies, la antimanipulación, la provisión, la prueba y la sustitución (`docs/paquetes/modelo_c/`, guía de instalación, secciones 1 a 8). L3 cambia el objeto etiquetado, que ya no es una puerta sino un equipo, y eso modifica varias decisiones:

* **Dónde:** en el propio equipo o su soporte, a una altura de trabajo. La franja de 0,80 a 1,20 m del paquete es un criterio por analogía y solo aplica si el activo es de uso público.
* **Superficie:** muy a menudo metal, con separador de ferrita obligatorio y prueba de lectura antes de fijar. Con calor, vibración o humedad, soporte y adhesivo según la ficha del fabricante **[NV]**.
* **Antimanipulación:** cubierta o soporte atornillado. No se encontró una etiqueta NTAG 424 DNA antimanipulación en ShopNFC ni en rfid.it, y NXP solo vende el chip TagTamper en oblea **[V, informe G]**. Identiv lista inlays NTAG 424 DNA TT y Tageos ofrece sellos antimanipulación con un chip sin contrastar con SUN, sin distribución europea ni stock confirmados **[R]**: hay que pedirles presupuesto.
* **Herramienta de provisión:** el tipo de etiqueta pasa de entrada, salida y ronda a incluir "activo" (propuesta), vinculado al identificador del activo y con la lista de activos del lote.
* **Respaldo:** un QR resistente junto a la placa, porque el iPhone no lee NFC desde el cliente web (un contenedor nativo lo resolvería) y una placa dañada no debe parar el trabajo.

Del chip importa lo verificado: UID de 7 bytes, contador de 24 bits y uno solo por chip, MAC truncado a 8 bytes, clave de fábrica de ceros, y contador que al llegar a su máximo deja de permitir lecturas sin autenticar **[V, informe G]**. La verificación la hace el servidor, la herramienta de OpskrOn es la única que escribe claves y no se usan aplicaciones de terceros. Una etiqueta no se reasigna a otro activo: sustituir un equipo exige revocarla y provisionar otra, para no mezclar historiales. Cada instalación se cierra con una foto del punto con la placa colocada, enlazada al registro, y una prueba de lectura con el dispositivo de un operario real. Sin foto, el alta no se cierra.

## 6. Formación

OpskrOn forma en el uso de la herramienta y no sustituye a la formación preventiva que el empresario debe dar a cada trabajador **[V, Ley 31/1995, artículo 19]**. Propuesta **[NV]**: el operario hace una práctica de unos 60 minutos con una orden de ensayo (descarga, identificar activo, tarjeta única, foto de seguridad, dosificación, incidencia, firma, qué hacer sin red y ante un conflicto) y recibe una tarjeta de bolsillo; el supervisor, una sesión de unos 90 minutos sobre revisión, conflictos, cierres sin firma y puente de cuadrilla; el dispatcher y el administrador, sesiones prácticas con acompañamiento en las primeras semanas; y el encargado del cliente, una guía de una página sobre qué firma. La evaluación es completar una orden de ensayo sin ayuda, y se registra quién se formó y cuándo.

## 7. Soporte e incidencias

Los niveles de soporte, la reposición y la garantía siguen la estructura del paquete del modelo C (documento 04, apartado C), con plazos **por definir**. Severidades propuestas: **S1**, acceso cruzado entre tenants, acta con huella que no verifica, cualificación que bloquea a todos los trabajadores de un cliente o eventos perdidos, con atención inmediata y aviso al cliente en menos de 24 horas si hay brecha **[R, plan]**; **S2**, un centro no puede iniciar o cerrar órdenes, fotos que no suben o manual bloqueado; **S3**, conflictos sin resolver, lectura intermitente de etiquetas o ficha dudosa; **S4**, consultas y mejoras.

| Síntoma | Causa probable | Acción |
|---|---|---|
| No puede iniciar una orden | Cualificación caducada o revocada, o caché vencida | Comprobar vigencia y descargar de nuevo; si falta la cualificación, reasignar. No hay forma de saltar el bloqueo |
| Las fotos no suben | Sin red, cuota llena o huella distinta | Ver la cola; con cuarentena, revisar con el supervisor sin descartar |
| Manual bloqueado | Huella distinta a la del manifiesto | Incidente de seguridad: no desbloquear a mano y volver a la última versión válida |
| El QR o la placa no leen | Etiqueta dañada, metal sin separador, NFC apagado | Limpiar, reimprimir, usar la otra vía; si falla, revocar y reponer (bloque A del modelo C) |
| El acta no se genera | D no coincide o faltan fotos | Revisar el conflicto; no editar el acta |
| iPhone sin NFC | Limitación del navegador | QR y, si se necesita G4, móvil Android de empresa o contenedor nativo más adelante |

Cada incidencia tiene registro con tenant, gravedad, evidencia y cierre. Un soporte que necesite ver datos de negocio abre un acceso con motivo que queda en el libro.

## 8. Ciclo de vida de equipos y etiquetas

**Equipos.** Móviles, tabletas de firma y PDA pasan por los estados en stock, entregado, activo, en reparación, revocado y retirado. El alta registra la clave pública y el titular; la baja revoca la clave y ordena el borrado local, y si el equipo es alquilado se recoge con acta y borrado certificado. Un equipo perdido se revoca de inmediato (Kill Switch). Residuos, garantía y custodia siguen el paquete del modelo C, pendientes de abogado.

**Etiquetas.** Estados: reserva, activa, revocada y retirada. Una de repuesto se provisiona con antelación y se activa sin provisión en campo. El responsable del centro comprueba cada mes que está en su sitio, limpia, con un toque de prueba; las revisiones trimestral, semestral y anual del paquete del modelo C se adaptan a equipos con desgaste **[NV]**. OpskrOn vigila etiquetas sin lecturas durante varios días en un activo en servicio y las que acumulan lecturas rechazadas, y las trata como posible daño o manipulación. Hasta que NXP aclare si los incrementos del contador cuentan como ciclos de escritura, el horizonte prudente es de 200.000 lecturas **[R, informe G]**, y en activos de uso muy intensivo conviene prever la sustitución. Las plantillas y manuales retirados por seguridad avisan al sincronizar, y las claves de firma se rotan conservando las antiguas.

## 9. Plan de salida

La baja de un cliente es un proceso definido en el contrato:

1. **Aviso y congelación.** Se suspenden nuevas órdenes y se fija una fecha de salida.
2. **Exportación.** El cliente recibe, en formatos abiertos, sus activos, plantillas, reglas, cualificaciones, órdenes, actas PDF, fotos, huellas, la prueba de cadena, los sellos de tiempo y el verificador de hashes. Un cliente que migra a otro sistema tiene CSV y JSON de activos, plantillas y órdenes.
3. **Verificación.** El cliente comprueba el paquete con el verificador, sin OpskrOn.
4. **Revocación.** Se revocan todos los dispositivos y etiquetas, con borrado local ordenado, y se cierran los accesos.
5. **Custodia.** Un periodo de solo lectura hasta cumplir el plazo que el cliente haya fijado o hasta la entrega documentada.
6. **Borrado.** Se borran los datos personales y los objetos (borrado criptográfico si aplica) y se conservan solo hashes y metadatos sin datos personales cuando el cliente lo pida, para que la cadena siga siendo verificable. Se expide un certificado de borrado.
7. **Equipos.** Se recoge el hardware alquilado con acta; las etiquetas vendidas quedan del cliente, revocadas en el servicio.
8. **Retención legal.** Si el cliente declara una retención, se suspende el borrado de lo afectado.

**Salida de un trabajador.** Se revoca su dispositivo, sus cualificaciones pasan a inactivas y su historial se conserva atribuido a su identificador interno. Si pide supresión de sus datos, se anonimiza la tabla personal sin romper los eventos.
