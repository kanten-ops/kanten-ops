# SAP Access Control: patrones de control de acceso útiles para OpskrOn (7-12-2026)

Análisis de una sola página pública, pedido por el propietario: `https://www.sap.com/spain/products/financial-management/access-control.html`. Es estudio, no construcción: no se copia ningún texto, imagen ni componente de SAP, no se usa su marca en nada de OpskrOn y esta nota no sugiere que SAP avale a OpskrOn ni que OpskrOn sea compatible con SAP. Marcas: V leído hoy en la propia página, NV sin comprobar. Solo se leyó esa página; las otras páginas de SAP que mencionó otra sesión de Claude (apps móviles, Fiori, oficinas, IA) no se han leído aquí y quedan fuera de esta nota.

## 1. Qué es

Un producto de gobierno de accesos para empresas que ya usan sistemas SAP, dentro de su línea de gestión financiera, gobierno, riesgo y cumplimiento (V). Gestiona quién tiene acceso a qué aplicaciones y datos, y avisa cuando una persona acumula permisos que no deberían ir juntos (V). Declara cinco capacidades y tres beneficios (V), que se resumen aquí con palabras propias.

## 2. Qué ofrece y qué equivale en OpskrOn

| Capacidad de SAP (V) | Estado en OpskrOn | Lectura |
|---|---|---|
| Análisis de riesgos de acceso y segregación de funciones: detectar combinaciones de permisos incompatibles | Ya resuelto en parte. Nadie aprueba su propia corrección ni la de su propia jornada, nadie acepta y aprueba su propia oferta de turno, y quien decide una ausencia no es quien la pide, todo con pruebas (1.5a, D-072 y D-073). | Es la idea más cercana a lo que OpskrOn ya hace. Falta un informe que liste, para un cliente, qué personas reúnen roles que juntos romperían esas separaciones. |
| Gestión de acceso de usuarios: asignar y retirar accesos de forma automática | Parcial. El alta de dispositivo es con código de un solo uso y la baja de un trabajador se registra, pero la gestión de roles de los usuarios del cliente aún no tiene pantalla (1.7). | Pendiente de diseño en la 1.7. |
| Solicitudes de acceso por autoservicio con aprobación en un flujo | No existe. Hoy el administrador asigna directamente. | Útil como patrón para supervisores que piden acceso a una sede, con aprobación del administrador y registro inmutable. Va tras la 1.7. |
| Control de acceso por roles definidos en lenguaje de negocio | Ya resuelto en el modelo: cinco roles, política por sede y plantillas versionadas. La plantilla de roles en lenguaje de negocio queda pendiente de la pantalla de administración. | Sin acción nueva. |
| Revisiones periódicas de acceso, en las que alguien certifica quién debe seguir teniendo cada permiso | **No existe y es el hueco real.** OpskrOn no obliga al administrador a revisar cada cierto tiempo quién tiene qué rol, qué dispositivos siguen activos y qué pases temporales han caducado. | Es lo más útil de la página. Se propone una revisión trimestral con alerta, que el administrador firma y que queda como evento inmutable. |
| Acceso de emergencia: superusuario temporal, controlado y auditable | Es la misma idea que los pases temporales de CLAUDE.md, sección 6 (de 1 a 24 horas, autorizante registrado) y la revocación inmediata de dispositivos. | Confirma el diseño. OpskrOn ya es más estricto en un punto: no hay superusuario con acceso a la evidencia de otro cliente, y el SuperAdmin de plataforma no escribe en el libro. |

## 3. Lo que NO sirve a OpskrOn

* **El producto en sí.** Se vende por bloques de 100 «recursos», con precio solo bajo petición, y exige tener antes una edición de las suites de SAP (V, en la tabla de precios de la página). Es incompatible con la regla de no gastar sin orden del propietario y con la propuesta de OpskrOn, que es un servicio ligero para empresas pequeñas y medianas sin sistema SAP.
* **El supuesto de que el sistema protegido es un ERP financiero instalado en la empresa.** OpskrOn protege evidencia de presencia, no cuentas contables.
* **Los controles preventivos por transacción**, como bloquear una operación antes de ejecutarla según una política de riesgo. En OpskrOn la evidencia es de solo inserción y no se bloquea un evento por política, porque no se puede perder un evento registrado sin red (D-030). Lo que OpskrOn hace es marcarlo y alertar.

## 4. Qué se propone para OpskrOn

Todas son propuestas del equipo, sin construir, a decidir en la 1.7:

1. **Revisión periódica de accesos del cliente.** Cada trimestre, aviso al administrador con la lista de usuarios, roles, dispositivos y pases, y evento inmutable «revisión certificada» con quién, cuándo y qué cambió. El cuerpo legal no la exige a una pyme, pero responde a la pregunta «quién podía hacer qué» ante una inspección (NV, a validar con el abogado).
2. **Informe de separación de funciones por cliente.** Lista de personas cuyos roles combinados romperían alguna de las separaciones que el sistema ya impone, y aviso al asignarlos.
3. **Solicitud de acceso con aprobación**, como la de las ausencias: pide el supervisor, decide otra persona, todo conservado.
4. **Acceso de emergencia del administrador del cliente**, solo si hace falta, con doble aprobación, caducidad corta y registro. No se propone ningún acceso de emergencia que permita leer o cambiar evidencia (CLAUDE.md, sección 5).

## 5. Lo que queda por identificar

* Si la página resume bien lo que hace el producto: no se leyó su documentación técnica ni los términos, y los precios y requisitos son los que muestra la página hoy (NV).
* Qué esperan las inspecciones de trabajo españolas sobre revisión de accesos a registros de jornada (NV, pregunta para el abogado).
* Las otras cuatro páginas de SAP que citó la otra sesión: no leídas por este equipo.
