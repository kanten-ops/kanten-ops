# Activos y riesgos de seguridad de la información de OpskrOn

Versión 0.1, 19 de diciembre de 2026. Estado: **borrador de trabajo, pendiente de aprobación por la dirección**. Contiene la metodología de evaluación de riesgos y los criterios (cláusulas 6.1.2 y 8.2), el registro inicial de activos (control 5.9), el registro de proveedores (control 5.19), el registro de riesgos y el plan de tratamiento (cláusulas 6.1.3 y 8.3). Los niveles de probabilidad e impacto los asigna el equipo a partir de lo que el repositorio muestra; **ninguna persona externa los ha contrastado y la dirección todavía no ha aceptado ningún riesgo residual**.

**Marcas.** V: leído en el archivo o documento citado el 19-12-2026. R: lo afirma un documento del repositorio o una fuente secundaria que no se ha vuelto a leer. NV: sin verificar o estimación del equipo. Los valores de probabilidad e impacto son estimaciones (NV) y se calibrarán con la primera revisión.

## 1. Metodología

Se usa una evaluación cualitativa de cinco niveles por cinco, en la línea de la familia ISO/IEC 27005 (NV: la norma no se ha leído). El método es deliberadamente sencillo porque lo opera una persona. Cada riesgo se describe como un activo, una amenaza que explota una debilidad y la consecuencia sobre confidencialidad, integridad o disponibilidad.

1. **Identificar.** Se parte de los activos del apartado 3, de los incidentes y defectos que ya ocurrieron (`docs/APRENDIZAJES.md` sección 4, D-071 y D-073), de los avisos de proveedores y de las revisiones de seguridad.
2. **Estimar el riesgo actual.** Probabilidad por impacto, **con los controles que operan hoy**, no con los previstos. La columna «Controles actuales» de la tabla remite a la declaración de aplicabilidad.
3. **Decidir el tratamiento.** Reducir, aceptar, transferir o evitar. Todo riesgo Alto o Crítico necesita un plan con responsable y fecha.
4. **Fijar el riesgo objetivo** tras el plan y comprobar que los controles elegidos existen en `04_declaracion_de_aplicabilidad.md`.
5. **Aceptar el residual.** La dirección firma el riesgo residual de cada riesgo en la revisión por la dirección (P-09).
6. **Revisar.** Al menos una vez al año, al cambiar un proveedor, tras un incidente y antes de abrir a clientes reales.

### Escala de probabilidad (próximos doce meses)

| Nivel | Nombre | Criterio |
|---|---|---|
| 1 | Rara | No se espera en cinco años o más. |
| 2 | Improbable | Una vez cada dos a cinco años. |
| 3 | Posible | Una vez cada uno a dos años. |
| 4 | Probable | Una vez al año. |
| 5 | Casi segura | Varias veces al año o ya ocurre. |

### Escala de impacto

| Nivel | Nombre | Criterio |
|---|---|---|
| 1 | Insignificante | Sin efecto en clientes ni en datos. |
| 2 | Menor | Molestia a un cliente, sin pérdida de datos ni de evidencia. |
| 3 | Moderado | Afecta a una empresa; se restablece en un día; incumplimiento legal leve. |
| 4 | Grave | Afecta a varias empresas o a datos personales; posible notificación a la autoridad; pérdida de confianza. |
| 5 | Crítico | Fuga o pérdida de datos de muchas empresas, pérdida o alteración de evidencia, inviabilidad del servicio o sanción relevante. |

### Niveles de riesgo y criterios de aceptación

| Riesgo (P por I) | Nivel | Criterio |
|---|---|---|
| 1 a 4 | Bajo | Se acepta con la aprobación de la dirección. Se revisa cada año. |
| 5 a 9 | Medio | Se acepta si hay al menos un control que opera y que se vigila. Se revisa cada año. |
| 10 a 14 | Alto | Exige plan de tratamiento con responsable y fecha. La dirección puede aceptarlo solo de forma temporal y por escrito. |
| 15 a 25 | Crítico | Exige tratamiento inmediato. No se abre a clientes reales con un riesgo crítico sin tratar. |

**Umbral objetivo.** Ningún riesgo residual por encima de 9 salvo aceptación expresa de la dirección. Este umbral es una propuesta del equipo (NV) y lo fija el propietario.

## 2. Resumen del resultado

De 28 riesgos, 4 son críticos (R-02, R-05, R-07 y R-10), 12 son altos y 12 son medios. El mapa completo está en el apartado 5. Tras el plan de tratamiento ninguno queda por encima de 9, y el más alto queda en 8. Los cuatro riesgos críticos de partida tienen causa común: operación inmadura (copias, claves y accesos) y dependencia de una sola persona. Son problemas de proceso y no de arquitectura, y se tratan en las fases 0 y 1 del plan de implantación.

## 3. Registro de activos

**Clasificación.** Cuatro niveles, propuestos para aprobar: **Pública** (se publica sin riesgo), **Interna** (uso del equipo, sin daño si se conoce), **Confidencial** (daña a OpskrOn o a un cliente si se conoce) y **Restringida** (datos personales de personas trabajadoras de los clientes, claves y secretos: su divulgación causa daño grave o infringe la ley). Criticidad: C confidencialidad, I integridad y D disponibilidad, de 1 a 3.

**Propietario de activo.** Mientras no exista otra persona, el propietario del negocio es dueño de todos los activos. La columna indica quién los opera cuando es distinto.

| ID | Activo | Tipo | Clasificación | C I D | Dónde está | Controles principales |
|---|---|---|---|---|---|---|
| A-01 | Eventos del libro de cada empresa (fichajes y demás) | Información | Restringida | 3 3 3 | Supabase, esquema `ledger` | 5.33, 8.3, 8.15; `20261127000100_libro_inmutable.sql` |
| A-02 | Datos personales cifrados de las personas trabajadoras (nombres, contactos) | Información | Restringida | 3 3 2 | Supabase, esquemas `core` y `secure` | 8.3, 8.11, 8.24; D-ALTA-03 |
| A-03 | Nóminas y finiquitos en PDF con huella | Información | Restringida | 3 3 2 | Supabase, esquema `nomina` | 8.3, 5.33; D-NOM-11 |
| A-04 | Fotos y firmas de evidencia | Información | Restringida | 3 3 2 | Supabase, almacenamiento privado | 8.10, 8.3; D-FICH-15 |
| A-05 | Auditoría de administración y sesiones de soporte | Información | Confidencial | 2 3 2 | Supabase, `ledger.auditoria_admin` | 8.15, 5.28 |
| A-06 | Manuales y base de conocimiento de cada empresa | Información | Confidencial | 2 2 2 | Supabase, esquema `kb` | 8.3 |
| A-07 | Datos de cobro y suscripción (identificadores de Stripe) | Información | Confidencial | 2 3 2 | Supabase, esquema `cobro`; Stripe | 8.3, 5.19 |
| A-08 | Registros de seguridad (accesos, dispositivos, rechazos) | Información | Confidencial | 2 3 2 | Supabase, esquemas `acceso` y `dispositivos` | 8.15, 8.16 |
| A-09 | Clave de envoltura de placas `OPS_KEK_SDM` y claves maestras por cliente | Clave | Restringida | 3 3 3 | Secretos de funciones; `secure.clave_maestra_sdm` | 8.24, 7.10; D-NFC-02 |
| A-10 | Claves por cliente y por trabajador (`secure.clave_autor`, `secure.clave_trabajador`, `secure.clave_huella`) | Clave | Restringida | 3 3 3 | Supabase, esquema `secure` | 8.24, 8.3 |
| A-11 | Clave de servicio, secreto JWT y credenciales de los roles `ops_borde` y `ops_cobro` | Secreto | Restringida | 3 3 3 | Panel de Supabase y secretos de funciones | 5.17, 8.2, 8.18 |
| A-12 | Secretos de funciones (`OPS_*`, claves de Stripe, `IA_EXTERNA_KEK`) | Secreto | Restringida | 3 3 2 | Secretos de funciones de Supabase | 8.24, 5.17 |
| A-13 | Credenciales de firma de aplicaciones y de las tiendas de Apple y Google | Secreto | Restringida | 3 3 2 | Equipo del propietario; cuentas de desarrollador (D-065) | 8.24, 5.17 |
| A-14 | Código fuente, migraciones y pruebas | Software | Confidencial | 2 3 2 | Repositorio de GitHub y copias locales | 8.4, 8.32 |
| A-15 | Integración continua y su configuración | Software | Confidencial | 1 3 2 | `.github/workflows/ci.yml` | 8.25, 8.29 |
| A-16 | Consola y aplicación web instalable (PWA) | Software | Pública | 1 3 3 | Vercel, `app.opskron.com` | 8.20, 8.9 |
| A-17 | Aplicación nativa (Capacitor) | Software | Pública | 1 3 2 | Android, iOS; tiendas | 8.1, 8.7 |
| A-18 | Funciones de borde (acceso, cobro, fichaje con NFC, alta, asistente y otras) | Software | Confidencial | 2 3 3 | `supabase/functions/` | 8.26, 8.27 |
| A-19 | Sitio informativo `opskron.com` | Software | Pública | 1 3 2 | Vercel | 8.20 |
| A-20 | Proyecto de Supabase (base de datos, autenticación, almacenamiento) | Servicio | Restringida | 3 3 3 | Proveedor, `eu-west-1` en el ensayo | 5.23, 8.13 |
| A-21 | Alojamiento en Vercel | Servicio | Interna | 1 3 3 | Proveedor, región `fra1` | 5.23, 8.14 |
| A-22 | Cobro en Stripe (modo de prueba) | Servicio | Confidencial | 2 3 2 | Proveedor | 5.19, 8.18 |
| A-23 | Dominio `opskron.com`, DNS y correo | Servicio | Confidencial | 2 3 3 | Bluehost | 5.19, 8.9 |
| A-24 | Cuenta de GitHub y repositorio | Servicio | Confidencial | 2 3 2 | Proveedor | 8.4, 5.17 |
| A-25 | Proveedor de modelos de lenguaje del asistente externo | Servicio | Confidencial | 2 2 1 | Proveedor elegido por la empresa o por OpskrOn | 8.12, D-IA-5 |
| A-26 | Monitorización de errores (Sentry, sin instalar) | Servicio | Confidencial | 2 2 2 | Organización en la UE | 8.16 |
| A-27 | Herramientas de agentes de IA para construir y revisar | Servicio | Confidencial | 2 3 1 | Proveedores de asistentes | 8.30, 5.10 |
| A-28 | Ordenador de provisión de placas y equipos del propietario | Equipo | Restringida | 3 3 2 | Propietario | 7.9, 8.1, 6.7 |
| A-29 | Placas NFC, tarjetas y lectores en almacén | Hardware | Interna | 1 2 2 | Por decidir (compra pendiente) | 7.10, 7.14 |
| A-30 | Tabletas, PDAs y terminales de campo de terceros o en alquiler | Hardware | Interna | 2 2 2 | Clientes | 8.1, 7.13, 7.14 |
| A-31 | El propietario: conocimiento y accesos | Persona | Restringida | 3 3 3 | No aplica | 5.2, 6.3 |
| A-32 | Revisor humano, abogado y consultores | Persona | Confidencial | 2 2 1 | Por contratar | 6.6, 5.19 |
| A-33 | Documentación del producto y del sistema de gestión | Información | Interna | 1 3 2 | `docs/` | 5.12, 5.37 |
| A-34 | Marca y nombre OpskrOn | Intangible | Pública | 1 2 2 | Sin solicitud de marca | 5.32 |

## 4. Registro de proveedores

Ningún proveedor tiene hoy sus certificados ni su acuerdo de tratamiento archivados (NV). La columna «Evidencia de seguridad a archivar» es la tarea de P-06.

| Proveedor | Qué presta | Datos que trata | Criticidad | Ubicación | Evidencia de seguridad a archivar | Acuerdo de tratamiento |
|---|---|---|---|---|---|---|
| Supabase | Base de datos, autenticación, almacenamiento y funciones | Todos los datos de la cuenta | Alta | UE (`eu-west-1` en el ensayo) | Informe de cumplimiento, página de confianza y acuerdo de tratamiento | Sin archivar |
| Vercel | Alojamiento de la PWA y del sitio | Tráfico; no guarda datos de fichaje | Alta | Región `fra1` | Informe de cumplimiento y acuerdo | Sin archivar |
| Stripe | Cobro y portal de cliente | Identificadores de cliente y suscripción; no guarda la tarjeta en OpskrOn | Media | Fuera de la UE posible (NV) | Informe de cumplimiento y acuerdo; la página de Stripe ofrece sus informes a petición (V, https://stripe.com/legal/dpa, según `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`) | Sin archivar |
| Bluehost | Dominio, DNS y correo corporativo | Correo de contacto | Alta por el dominio | Por confirmar (NV) | Condiciones del registrador y bloqueo de transferencia | Sin archivar |
| GitHub | Repositorio e integración continua | Código; secretos de CI si existieran | Media | Por confirmar (NV) | Condiciones y configuración de seguridad de la cuenta | Sin archivar |
| Proveedor de modelos de lenguaje | Asistente externo y modelo pequeño de riesgo | Consultas ya depuradas de datos personales (D-IA-7) | Baja | Por confirmar (NV) | Términos de uso y de datos; Gemini solo con clave de pago (D-IA-3) | Sin archivar |
| Sentry | Monitorización de errores | Errores sin datos personales, cuando se instale | Baja | Alemania (R, `docs/ESTADO_Y_PENDIENTES.md`) | Acuerdo de tratamiento | No aplica hasta instalarlo |
| Apple y Google (programas de desarrollo) | Distribución de la app nativa | Datos de la cuenta de desarrollador | Media | Fuera de la UE | Condiciones de los programas | Sin archivar |
| Proveedor de placas NFC | Suministro de etiquetas con claves de fábrica | Ninguno | Baja | Por confirmar (NV) | Hoja técnica y cadena de suministro (D-078) | No aplica |
| Proveedores de contenidos y de investigación (generación de imágenes, búsqueda) | Herramientas de apoyo | Ninguno de clientes | Baja | Por confirmar (NV) | Términos de uso | No aplica |

## 5. Registro de riesgos

La tabla da el riesgo con los controles que **operan hoy** (columnas P, I y nivel), y el objetivo tras el tratamiento (columnas final). Los números de controles remiten a `04_declaracion_de_aplicabilidad.md`.

| ID | Riesgo (activo, amenaza, debilidad, consecuencia) | Activos | P | I | Nivel | Controles actuales | Tratamiento | P final | I final | Nivel final |
|---|---|---|---|---|---|---|---|---|---|---|
| R-01 | Un fallo de política o una función con privilegios permite leer o escribir datos de otra empresa (C, I) | A-01, A-02, A-03 | 2 | 5 | 10 Alto | RLS en toda tabla con prueba por migración, `search_path` fijado, funciones mínimas (8.3, 8.27), tres revisiones de IA con ataques (5.35) | Reducir | 1 | 5 | 5 Medio |
| R-02 | Se compromete la clave de servicio o el secreto JWT, que permiten saltarse el aislamiento (C, I, D) | A-11 | 3 | 5 | 15 Crítico | La clave no llega al navegador (regla de `.semgrep/ops.yml`), roles de borde acotados (8.18) | Reducir | 1 | 5 | 5 Medio |
| R-03 | Se pierde o se filtra `OPS_KEK_SDM`: se falsifican lecturas de placas o dejan de servir todas (C, D) | A-09 | 2 | 5 | 10 Alto | Clave envuelta en la base, nunca en el cliente (D-NFC-01 y D-NFC-02), épocas | Reducir | 1 | 5 | 5 Medio |
| R-04 | Quien controla la base altera o sustituye el libro sin que se note (I) | A-01 | 2 | 4 | 8 Medio | Cadena SHA-256, verificador independiente, cabeceras externas, tabla de solo inserción (5.33, 8.24) | Reducir | 1 | 4 | 4 Bajo |
| R-05 | Se pierden datos por falta de copias comprobadas, o por la pausa del plan gratuito (I, D) | A-01 a A-04, A-20 | 4 | 5 | 20 Crítico | Prueba de restauración lógica en CI (8.13); sin copias del servicio alojado de pago | Reducir | 1 | 5 | 5 Medio |
| R-06 | Cae Supabase o Vercel o cambian sus condiciones y el servicio queda indisponible (D) | A-20, A-21 | 3 | 4 | 12 Alto | Cola cifrada sin red en el cliente (5.29); sin redundancia propia (8.14) | Reducir y transferir | 2 | 3 | 6 Medio |
| R-07 | Una sola persona: su ausencia o la pérdida de acceso a las cuentas críticas detiene el servicio (D, C) | A-31, A-11, A-23, A-24 | 3 | 5 | 15 Crítico | Documentación abundante y reproducible; ningún segundo custodio | Reducir | 2 | 4 | 8 Medio |
| R-08 | Se pierde, caduca o es secuestrado el dominio `opskron.com`, grabado en las placas (D, I) | A-23, A-29 | 2 | 5 | 10 Alto | Nota de registrar a varios años y con segundo administrador (manual, apartado 3.2) | Reducir | 1 | 5 | 5 Medio |
| R-09 | Abuso del alta pública: altas falsas o correos no verificados (I, D) | A-20, A-18 | 4 | 3 | 12 Alto | Topes contra abuso e interruptor de cierre (D-099, D-PRE-25); en el ensayo todo correo cuenta como confirmado | Reducir | 2 | 2 | 4 Bajo |
| R-10 | Compromiso de una cuenta de administración (GitHub, Supabase, Vercel, Bluehost, Stripe) por correo fraudulento o contraseña débil (C, I, D) | A-11, A-14, A-23, A-24 | 3 | 5 | 15 Crítico | Segundo factor del producto obligatorio para administradores (5.17); no consta el segundo factor de las cuentas de proveedores (NV) | Reducir | 2 | 4 | 8 Medio |
| R-11 | Una dependencia vulnerable o maliciosa entra en la compilación (I, C) | A-14, A-16 | 3 | 4 | 12 Alto | OSV-Scanner, licencias, `npm ci`, acciones fijadas por hash, inventario CycloneDX (5.21, 8.8) | Reducir | 2 | 3 | 6 Medio |
| R-12 | Un secreto aparece en el repositorio, en un chat o en el entorno de un agente (C) | A-11, A-12, A-13 | 3 | 4 | 12 Alto | gitleaks en CI, `.gitignore`, regla de no pedir secretos por el chat (8.4, 5.10) | Reducir | 2 | 3 | 6 Medio |
| R-13 | Un agente de IA introduce un defecto plausible, envía datos a su proveedor o actúa con credenciales de más (I, C) | A-14, A-27 | 3 | 4 | 12 Alto | Revisión por otro modelo, puertas de CI, límites de `CLAUDE.md`, datos sintéticos (8.25, 8.30, 8.33) | Reducir | 2 | 3 | 6 Medio |
| R-14 | Datos reales de personas llegan a un entorno de prueba (C) | A-02 | 2 | 3 | 6 Medio | Solo datos sintéticos (D-044, 8.33); los 2.026 contactos reales sin cargar | Aceptar | 1 | 3 | 3 Bajo |
| R-15 | Se pierde o roba un dispositivo con sesión o con cola de eventos (C) | A-17, A-30 | 4 | 2 | 8 Medio | Clave de dispositivo no exportable, cola cifrada, revocación inmediata y borrado de datos de la app (8.1, 5.26) | Aceptar | 3 | 2 | 6 Medio |
| R-16 | Se clona o se repite una lectura de placa NFC (I) | A-29, A-01 | 3 | 3 | 9 Medio | SDM con contador, retención de repetidas, revocación (D-NFC-04, D-NFC-06); nunca se probó con placa real | Reducir | 2 | 3 | 6 Medio |
| R-17 | Una brecha o una vulnerabilidad explotada no se notifica a tiempo (72 horas del RGPD; 24 horas y 72 horas del Reglamento de Ciberresiliencia) (legal) | A-01, A-02 | 3 | 4 | 12 Alto | Plantilla de brechas para clientes (5.24); sin procedimiento propio ni contactos | Reducir | 2 | 3 | 6 Medio |
| R-18 | Se incumple una obligación legal por falta de titular, de acuerdos con proveedores o de revisión del abogado (legal) | A-33 | 4 | 3 | 12 Alto | Dossier y preguntas para el abogado (5.31) | Reducir y transferir | 2 | 3 | 6 Medio |
| R-19 | Configuración de Auth insuficiente: contraseñas filtradas sin vigilar, sin recuperación del segundo factor (C) | A-20 | 3 | 3 | 9 Medio | Contraseña mínima de 10 y límites de intentos en `supabase/config.toml` (8.5) | Reducir | 1 | 3 | 3 Bajo |
| R-20 | Un incidente no se detecta ni se avisa: sin Sentry, correo ni notificaciones (D, I) | A-20, A-18 | 4 | 3 | 12 Alto | Panel de plataforma y alertas dentro de la consola (8.16); los avisos solo se encolan | Reducir | 2 | 3 | 6 Medio |
| R-21 | Se pierde o se compromete el ordenador de provisión con claves de placas (C) | A-28, A-09 | 2 | 4 | 8 Medio | Uso exclusivo y disco cifrado según el manual (NV: sin comprobar) (7.9) | Reducir | 1 | 4 | 4 Bajo |
| R-22 | Datos personales llegan al proveedor del modelo de lenguaje (C, legal) | A-25, A-02 | 2 | 3 | 6 Medio | Retirada de datos personales antes de enviar, orden fijo, caché con la consulta ya limpia, clave por empresa cifrada (8.11, 8.12) | Aceptar | 2 | 3 | 6 Medio |
| R-23 | Un evento de cobro falso o repetido activa módulos sin pago (I) | A-22, A-07 | 2 | 3 | 6 Medio | Webhook firmado, `livemode` verdadero rechazado, idempotencia, rol `ops_cobro` (D-COBRO-1 a D-COBRO-4) | Aceptar | 2 | 3 | 6 Medio |
| R-24 | Abuso o enumeración de los enlaces públicos de visita y de ronda (C) | A-06, A-16 | 2 | 3 | 6 Medio | Token de 144 bits revocable, límite de frecuencia por dirección (D-ACT-4, D-ACT-12, 8.3) | Aceptar | 2 | 3 | 6 Medio |
| R-25 | Un cambio de producción introduce un fallo o rompe datos (I, D) | A-18, A-20 | 3 | 4 | 12 Alto | Migraciones atómicas con prueba de humo, CI, compilación limpia antes de publicar (8.32); sin entorno de producción separado ni plan de reversa | Reducir | 2 | 3 | 6 Medio |
| R-26 | Manipulación de la aplicación cliente o de su almacenamiento local para falsear eventos (I) | A-16, A-17 | 2 | 3 | 6 Medio | El servidor decide hash, garantía y geocerca; cola cifrada; service worker sin copia de otros orígenes (8.24, 8.26) | Aceptar | 2 | 3 | 6 Medio |
| R-27 | Terminales de terceros sin actualizar (PDAs de gama baja, tabletas económicas) (C, I) | A-30 | 3 | 3 | 9 Medio | Revocación y borrado remoto (8.1); sin requisitos mínimos de parches | Reducir | 2 | 3 | 6 Medio |
| R-28 | Una afirmación pública de seguridad no está sustentada o aparece un estado interno en el sitio (legal, reputación) | A-19, A-33 | 3 | 3 | 9 Medio | Regla del 19-12-2026 en `CLAUDE.md` sección 9, prohibición de «certificado» e «ISO 27001» en lo público (`docs/PLAN_SITIO_WEB.md`) | Reducir | 1 | 3 | 3 Bajo |

**Recuento.** Críticos: R-02, R-05, R-07 y R-10, cuatro riesgos. Altos: R-01, R-03, R-06, R-08, R-09, R-11, R-12, R-13, R-17, R-18, R-20 y R-25, doce riesgos. Medios: R-04, R-14, R-15, R-16, R-19, R-21, R-22, R-23, R-24, R-26, R-27 y R-28, doce riesgos. Ninguno es bajo hoy.

## 6. Plan de tratamiento de riesgos

Las fechas son las fases de `06_plan_de_implantacion.md`: **F0** hasta el 31-01-2027, **F1** hasta el 30-04-2027, **F2** hasta el 30-06-2027 y **F3** hasta el 30-09-2027. Todas son propuestas (NV) y dependen de que el propietario apruebe cada gasto. Los números entre corchetes son pendientes de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`.

| Riesgo | Acciones | Controles del Anexo A | Responsable | Fecha | Decisión o gasto del propietario |
|---|---|---|---|---|---|
| R-01 | Revisión humana externa del esquema, de las políticas y de las funciones con privilegios; prueba de intrusión externa que ataque el aislamiento entre dos empresas [25] | 5.35, 8.3, 8.29 | Propietario contrata; equipo prepara el paquete | F2 | Gasto: revisor humano (D-037) y prueba de intrusión |
| R-02 | Rotar la clave de servicio, la secreta y la clave JWT del ensayo antes de cualquier dato real; crear las de producción en un proyecto nuevo; tokens de gestión con caducidad y mínimo privilegio; registrar la rotación [16, 31] | 5.17, 8.2, 8.9 | Equipo ejecuta; propietario aprueba | F0 | Ninguno |
| R-03 | Segundo custodio y copia cifrada de `OPS_KEK_SDM` con acceso de dos personas; procedimiento de rotación por época ensayado en el ensayo [27] | 7.10, 8.24 | Propietario | F1 | Decisión: quién es el segundo custodio; posible gasto de soporte seguro |
| R-04 | Publicar cabeceras del libro fuera de la base y sellar con una autoridad de sellado (FreeTSA, ya decidida por el propietario el 17-12-2026) | 8.15, 8.24, 5.28 | Equipo | F1 | Ninguno (servicio externo gratuito, NV) |
| R-05 | Contratar la base de pago con copias y restauración a un punto en el tiempo; ejecutar y registrar una restauración en el servicio alojado; definir objetivos de recuperación [9] | 8.13, 5.30 | Propietario contrata; equipo prueba | F0 | Gasto: plan de pago de Supabase |
| R-06 | Plan de continuidad escrito; decidir el nivel de disponibilidad; página de estado; evaluar la recuperación en otra región | 5.29, 5.30, 8.14, 5.22 | Propietario decide; equipo redacta | F1 | Decisión de gasto según el nivel elegido |
| R-07 | Segundo administrador de las cuentas críticas con segundo factor y llaves físicas; sobre sellado de recuperación; plan de ausencia del fundador; contratar el revisor humano [25, 27] | 5.2, 5.3, 5.30 | Propietario | F1 | Decisión: persona de confianza; posible gasto |
| R-08 | Registrar `opskron.com` a varios años, activar el bloqueo de transferencia y el segundo factor del registrador, nombrar un segundo administrador y fijar la titularidad con el abogado (N99) | 5.19, 8.9 | Propietario con el abogado | F0 | Gasto menor: renovación plurianual |
| R-09 | Configurar el servidor de correo de Auth y apagar la confirmación automática; mantener los topes y el interruptor de cierre [2] | 8.5, 8.9 | Propietario (buzones) y equipo (Auth) | F0 | Decisión: proveedor de correo transaccional |
| R-10 | Segundo factor con llaves de seguridad en todas las cuentas de proveedores; gestor de contraseñas; formación contra correo fraudulento; revisión trimestral de accesos [26] | 5.17, 5.18, 6.3, 8.5 | Propietario | F0 | Gasto menor: dos llaves de seguridad físicas |
| R-11 | Mantener las puertas de CI; activar avisos de dependencias; revisar mensualmente el resultado de OSV-Scanner (P-05) | 5.7, 5.21, 8.8 | Equipo | F0 | Ninguno |
| R-12 | Sustituir los tokens de larga duración que usan los agentes por tokens acotados y caducables; análisis de secretos antes de cada envío; política de secretos [31] | 5.10, 8.4, 8.12 | Equipo | F0 | Ninguno |
| R-13 | Aprobar la política de uso de IA en el desarrollo; revisor humano del código crítico; registro de las revisiones independientes | 8.25, 8.30, 5.35 | Propietario aprueba; equipo registra | F1 | Gasto: revisor humano |
| R-14 | Mantener la regla; añadir una comprobación automática de que los entornos no reciben datos reales antes de cargar los contactos | 8.33, 8.31 | Equipo | F1 | Ninguno |
| R-15 | Mantener los controles; ensayar la revocación y el borrado en un teléfono real | 8.1, 5.26 | Equipo, con teléfonos del propietario | F1 | Posible compra de teléfonos de prueba [3] |
| R-16 | Probar con placas reales y lector: lectura, contador, repetición, clonado y revocación [3] | 8.24, 8.29 | Propietario compra; equipo ejecuta | F1 | Gasto: lector y placas de prueba, según `docs/guias/INVENTARIO_DE_COMPRA.md` |
| R-17 | Redactar y aprobar el procedimiento propio de incidentes y vulnerabilidades con los plazos del RGPD y del Reglamento de Ciberresiliencia; verificar contactos; ensayar un simulacro; cerrar la pregunta N101 del abogado [17] | 5.5, 5.24, 5.26, 6.8 | Equipo redacta; abogado confirma | F0 a F1 | Ninguno |
| R-18 | Constituir la sociedad y fijar el titular; archivar acuerdos de tratamiento de los proveedores; contrastar este registro de requisitos con el abogado [1, 5] | 5.20, 5.31, 5.34 | Propietario con el abogado | F1 | Decisión y gasto: sociedad y abogado |
| R-19 | Activar la protección contra contraseñas filtradas con el plan de pago; pantalla y procedimiento de recuperación del segundo factor [12] | 8.5, 8.9 | Equipo; propietario contrata plan | F1 | Gasto: plan de pago |
| R-20 | Instalar Sentry sin datos personales, correo transaccional y notificaciones; definir las alertas que avisan al propietario [7, 16] | 8.16, 5.25, 6.8 | Equipo | F1 | Decisión: proveedor de correo y de notificaciones |
| R-21 | Verificar el cifrado y el bloqueo del ordenador de provisión; ordenador de uso exclusivo; sin copia de claves en él | 7.9, 8.1, 6.7 | Propietario | F0 | Posible compra de un equipo dedicado |
| R-22 | Mantener la retirada de datos y el asistente apagado por defecto; revisar el proveedor del modelo | 8.11, 8.12, 5.19 | Equipo | F1 | Ninguno |
| R-23 | Completar el pago de prueba de punta a punta y el ciclo de vida de la suscripción [4] | 8.26, 8.29 | Propietario prueba; equipo repasa | F1 | Ninguno |
| R-24 | Añadir una regla de frecuencia en el borde del alojamiento | 8.20, 8.21 | Equipo | F1 | Ninguno, según el plan de Vercel (NV) |
| R-25 | Crear el proyecto de producción separado del ensayo; fallar la compilación de producción si falta la URL de Supabase; plan de reversa por migración; formalizar R-CAM [28] | 8.31, 8.32 | Equipo | F0 | Gasto: segundo proyecto de Supabase |
| R-26 | Mantener los controles; ejecutar la atestación de la app cuando esté disponible | 8.24, 8.26 | Equipo | F2 | Ninguno |
| R-27 | Requisitos mínimos de sistema operativo y de parches para terminales; cláusula en el contrato de hardware | 7.13, 8.1 | Equipo redacta; abogado revisa | F1 | Ninguno |
| R-28 | Revisar el sitio y la documentación pública contra la regla de no divulgación; la política de comunicación pública de seguridad | 5.1, 5.31 | Equipo | F0 | Ninguno |

## 7. Riesgos aceptados que se proponen al propietario

Se proponen para aceptación formal los seis riesgos cuyo tratamiento es «Aceptar»: R-14, R-15, R-22, R-23, R-24 y R-26, todos con nivel final de 6 o menos, porque sus controles ya operan o se han diseñado con defensa en profundidad. La aceptación se registra en la revisión por la dirección (P-09) con fecha y firma. Hasta entonces, ninguno está aceptado.

## 8. Cómo se mantiene

* El registro se revisa cada trimestre en la revisión de accesos (P-02), al cierre de cada incidente (P-04) y antes de cada publicación importante.
* Cada pendiente de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md` con alerta que reduzca un riesgo lleva su identificador `R-xx` en la columna de detalle.
* El inventario de componentes de software se genera en cada ejecución de la integración continua (`npm run sbom`) y se archiva como evidencia del control 5.9.

## 9. Lo que este documento no pudo comprobar

* Las probabilidades e impactos son una estimación del equipo y no están contrastados con un tercero.
* La tabla de proveedores no se ha contrastado con sus certificados ni contratos, que no se han leído.
* No se evaluaron riesgos de continuidad de negocio con un análisis de impacto formal (control 5.30).
* El segundo factor de las cuentas de proveedores del propietario no consta: se supone ausente hasta comprobarlo.
