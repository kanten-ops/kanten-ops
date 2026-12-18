# L5, nota de descubrimiento

Fecha: 21 de noviembre de 2026. Cumple la regla de descubrimiento de `CLAUDE.md`, sección 9: antes de definir nada se averigua qué existe, con qué licencia leída del archivo LICENSE, y se decide adoptar, adaptar o construir. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa.

## 1. Método y límites

Se leyeron los informes A a F de `docs/descubrimiento/` y el catálogo de reutilización. Después se hicieron búsquedas web para visitantes y control de acceso y se descargó el archivo de licencia de cada candidato desde `raw.githubusercontent.com`. La API de GitHub no estaba disponible, así que no hay fechas de último commit ni estrellas. Los sitios comerciales no se pudieron abrir: lo que se dice de ellos viene de resultados de búsqueda y se marca **R** o **NV**. Una licencia leída en el archivo LICENSE lleva **V**, pero eso no sustituye la revisión jurídica de la política de licencias, que el catálogo ya reserva a un abogado.

## 2. Código abierto de gestión de visitantes

| Proyecto | Qué hace | Licencia leída | Lo que le falta frente a L5 | Decisión |
|---|---|---|---|---|
| `tcedi/tcedi-ovms` | Registro de visitantes con check-in e impresión de badge. | Apache-2.0, LICENSE de la rama `master` leído **V** (la rama `main` no existe). | Una sola organización, sin multi tenant, sin offline, sin pases temporales ni libro inmutable. Pila de otro ecosistema. | **Adaptar**: se toman los campos y el flujo como referencia y se reimplementa. No se importa código. |
| `djsincla/visitas` | Registro de visitantes para talleres, Node y SQLite, quiosco para iPad, hosts locales o de Active Directory, un solo contenedor. | Apache-2.0, LICENSE de la rama `main` leído **V**. | Un solo sitio, sin tenants, sin RLS, sin offline ni pases. Versión 1.7.0 según su README. | **Adaptar** como referencia del flujo mínimo de quiosco. |
| `neozhu/visitormanagement` | Entrada y salida con historial, aplicación .NET con demostración pública. | Apache-2.0, LICENSE leído **V**. | Pensado para instituciones con guardia en portería, sin offline ni multi tenant. | **Vigilar**, sin uso. |
| `ozzi-/EasyVisit` | Visitantes recurrentes, badges, identificadores asignables, contacto elegible, correo y SMS, registro por syslog como pista de auditoría, copia y restauración. | No existe archivo LICENSE en `main` ni `master` (404). El README enlaza `EULA_READ_ME.txt`, un acuerdo de licencia de usuario final fechado el 20 de abril de 2020 con Suiza como país **V** (leídas las primeras líneas). No es una licencia de código abierto reconocida. | Sin permiso claro de reutilización. | **No usar.** Solo se conserva como referencia de funciones: asignar un identificador físico al visitante y dejar traza de auditoría. |
| Frappe HRMS y ERPNext | Módulos de personal, asistencia y visitas de mantenimiento. | GPL v3, `license.txt` de HRMS leído **V**. | Es un ERP completo. | **Solo estudio**, nada de código. |
| Odoo | Kiosco de asistencia como dispositivo con token. | El archivo LICENSE de la rama `master` declara LGPLv3 **V**. El catálogo decía «licencias propias» **R**, por lo que hay que unificar esa fila. La edición Enterprise es propietaria **NV**. | No se ha verificado que traiga un módulo de visitantes. | **Solo estudio** del patrón de dispositivo con token, que OpskrOn ya tiene en su diseño. |

Conclusión del apartado: existe código abierto permisivo para el caso más simple, pero ninguna pieza cubre multi tenant con RLS, offline con cola, ledger inmutable, pases con autorizante inmutable ni vínculo con presencia de trabajadores. Reutilizar una de ellas obligaría a aceptar su modelo de datos y su pila. El hueco lo confirma el catálogo: «pases temporales de contratas y suplentes con autorizante» solo se cubre de forma parcial en obra y contratistas (**NV**, informe C).

## 3. Producto comercial de referencia

Ninguna de estas fichas se pudo leer en el sitio del fabricante. Se recogen como benchmark para decidir qué funciones son habituales.

| Producto | Origen | Lo que declara según resultados de búsqueda | Marca |
|---|---|---|---|
| Envoy Visitors | Estados Unidos | Registro del visitante, firma de documentos, aviso al anfitrión al llegar. En su documentación trata a los proveedores de este tipo de software como encargados del tratamiento y anunció funciones de privacidad con la entrada en vigor del RGPD. | **R** |
| Eptura Visitor (antes Proxyclick) | Proxyclick fue adquirida por Condeco en enero de 2022, que se integró después en Eptura. Desde 2025 el producto lleva el nombre Eptura Visitor. | Preregistro, lectura de documento, listas de vigilancia, integración con control de acceso. | **R** |
| Vizito | Bélgica | Presenta como diferencial el alojamiento en la UE. Es material del propio proveedor. | **R** |
| Sign In App, The Receptionist | Varios | Registro en tablet, listas de evacuación y avisos. | **NV** |

Los resultados de búsqueda no confirmaron preregistro por QR ni listas de evacuación para ninguno de los tres primeros, así que esas funciones se consideran habituales en el sector pero no verificadas. El informe C ya situaba esos productos como benchmark (preregistro, QR, aviso al anfitrión, pase temporal, evacuación) y como «para obra y fábricas añaden documentación y formación previa» (**NV**).

**Qué no ofrecen o no se pudo comprobar que ofrezcan:** un pase de suplente atado a la fichada de presencia del mismo sistema, con autorizante inmutable, funcionamiento sin red con validación firmada y niveles de garantía visibles. Esta es la hipótesis de diferenciación de L5. Es una ausencia en las búsquedas, no una prueba de que no exista (mismo aviso que el plan, sección 1).

## 4. Componentes que L5 necesita y su decisión

| Necesidad | Pieza | Licencia leída | Decisión |
|---|---|---|---|
| Passkeys y vinculación del pase a un dispositivo | SimpleWebAuthn | MIT, `LICENSE.md` leído **V** | **Adoptar** (ya en el catálogo). |
| Lectura de QR en navegador | `qr-scanner` de Nimiq | MIT leído **V** | **Adoptar** como candidata tras prueba en los dispositivos del plan. |
| Lectura de QR, alternativa | `jsQR` (Apache-2.0 **V**) y `zxing-js/library` (Apache-2.0 **V**, el repositorio puede estar en modo de mantenimiento **NV**) | Leídas | **Reserva.** |
| Generación de QR | `node-qrcode` | No se pudo leer el archivo LICENSE (404 en la ruta probada) | **NV.** Leer la licencia antes de adoptar. Un QR sencillo no justifica una dependencia dudosa. |
| Normalizar teléfonos del sustituto | `libphonenumber-js` | MIT leído **V**. El repositorio de Google `libphonenumber` es Apache-2.0 **V** | **Adoptar** la primera. |
| Tareas programadas (caducidad, borrado, cierre de visitas) | `pg_cron` y `pgmq` de Supabase | Servicio de Supabase (catálogo) | **Adoptar.** |
| Correo transaccional con invitación | Resend y React Email | Catálogo: MIT y servicio | **Adoptar.** |
| SMS | Proveedor por elegir | No hay candidato verificado en el catálogo | **Comprar**, solo para pases y con tope. No se nombra proveedor porque no se ha comparado ninguno. |
| Cerraduras y control de accesos de terceros | Seam (SDK MIT, servicio comercial), catálogo: cobertura de marcas europeas por comprobar | Catálogo | **Vigilar.** Fuera de alcance de esta versión. |
| Ledger, autorizante inmutable, política versionada, aislamiento | Motor común de OpskrOn | n/a | **Construir**, ya decidido en el catálogo (sección 3). |
| Panel de presentes y tablas | shadcn/ui, TanStack Table | MIT | **Adoptar** (catálogo). |
| Actas o justificantes en PDF | pdfmake | MIT | **Adoptar** para la hoja de evacuación imprimible. |
| Sello de tiempo de lote | FreeTSA al empezar, proveedor cualificado de pago | Catálogo | **Adoptar** por lotes, no por evento. |

## 5. Qué se construye y por qué

1. **Flujo de visita con política configurable**, porque la política de identificación, retención y confirmación del anfitrión es lo que cambia entre sectores.
2. **Pase temporal con autorizante inmutable y vinculación a dispositivo.** No existe hecho en código abierto.
3. **Validación firmada sin red** de la invitación y del pase, que depende de las claves por dispositivo y por sede del motor común.
4. **Lista de presentes y pase de lista de emergencia** con indicación de antigüedad de los datos.
5. **Borrado de datos de terceros sin romper el ledger**, que el catálogo ya señala como pieza propia.
6. **Guardas anti abuso del canal de entrega** (cuotas, límites de tasa, SMS con tope).

## 7. Pendientes de descubrimiento

1. Leer el archivo LICENSE de `node-qrcode` o descartarlo.
2. Comparar al menos dos proveedores de SMS por coste, entrega en España, registro de remitente y región de tratamiento.
3. Abrir las fichas de Eptura Visitor, Envoy y Vizito desde un navegador autorizado y verificar preregistro, evacuación y retención configurable.
4. Revisar si Odoo Community incluye algún módulo de visitantes y con qué licencia.
5. Confirmar con el abogado que adaptar flujos de proyectos Apache-2.0 sin copiar código no exige más atribución que la del propio texto de la licencia.
