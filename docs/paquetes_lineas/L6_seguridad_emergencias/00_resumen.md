# L6 Seguridad y emergencias: resumen

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Este paquete documenta la línea L6 completa y la deja **desactivada por defecto**. No es asesoramiento legal ni de seguridad laboral. Cada dato lleva su marca: **V** leído en la fuente oficial durante esta preparación, **R** fuente secundaria, **NV** sin verificar o propuesta propia. No existe código todavía, de modo que todo comportamiento descrito es diseño y no resultado medido.

## 1. Qué es

L6 es el apoyo de OpskrOn al trabajador solitario. Cuando una persona trabaja fuera de la vista y del oído de sus compañeros, L6 vigila que alguien esté pendiente de ella mediante cuatro mecanismos que el cliente puede combinar:

* **Aviso de inactividad** (temporizador de hombre muerto). El trabajador abre una sesión con una duración prevista y debe confirmar que está bien antes de que venza. Si no lo hace, el servidor avisa a las personas que el cliente designó.
* **Check in periódico**. Durante una sesión larga, la aplicación pide una confirmación cada cierto intervalo, y cada confirmación mueve el vencimiento hacia delante.
* **Botón SOS**. El trabajador pide ayuda de forma explícita, con una pulsación sostenida y una breve ventana de cancelación.
* **Aviso de caída**. Queda definido como modo reservado y no se implementa. Solo podría entrar como señal de un dispositivo de tercero ya certificado (modelo F). El motivo está en la sección 2.4 de `02_producto_y_roles.md`.

Detrás de los mecanismos hay una cadena de alerta: sesión, plazo en el servidor, notificación por varios canales, acuse de recibo de una persona y escalado a la siguiente si nadie responde. La cadena es la parte difícil del producto y el eje de todo el paquete.

## 2. Qué NO es

L6 no es una central receptora de alarmas, no es un sistema de alarma certificado, no llama a los servicios de emergencia y no verifica nada por sí misma. Tampoco sustituye a la evaluación de riesgos, al plan de emergencia ni a las medidas preventivas del cliente. La Ley 5/2014 reserva a las empresas de seguridad privada la explotación de centrales para recibir, verificar y transmitir señales de alarma y la monitorización de señales de dispositivos auxiliares para la seguridad de personas (art. 5.1.g y 5.2) **[V]**. OpskrOn no pretende ser esa empresa. Si un cliente exige una central, la vía es un tercero autorizado, descrito en `06_legal_y_datos.md`.

## 3. Quién compra y quién usa

| Rol | Papel en L6 | Motivo |
|---|---|---|
| Dirección o prevención del cliente | Compra y decide el perfil de riesgo | Es quien responde de la protección de sus trabajadores. El texto consolidado de la Ley 31/1995 dice que el recurso a servicios externos no exime al empresario de su deber (art. 14.4) **[V]** |
| Admin del tenant | Configura política, cadena de escalado y contactos | Mantiene los datos al día, que es la causa más probable de un fallo real |
| Trabajador solitario (operario) | Abre sesiones, confirma, pulsa SOS | Usa un móvil de empresa o un terminal; el art. 14.5 impide cargar sobre el trabajador el coste de las medidas **[V]** |
| Responsable de respuesta (supervisor, dispatcher o persona designada) | Recibe, acusa y resuelve alertas | Es el humano que cierra la cadena. Sin él, L6 solo genera ruido |
| Prevención de riesgos del cliente | Revisa informes de simulacro y falsas alarmas | Alinea L6 con la evaluación de riesgos |
| OpskrOn (SuperAdmin, soporte) | Opera la plataforma y la salud de los canales | Nunca responde a emergencias ni accede a datos de negocio |

## 4. Qué resuelve

Resuelve un problema acotado: que el silencio de un trabajador aislado se convierta en un aviso a una persona concreta con un plazo y con un registro inmutable de lo ocurrido. Resuelve también la trazabilidad posterior, porque cada sesión, confirmación, notificación intentada, acuse y cierre queda en el libro de eventos de solo inserción, con hash calculado en el servidor.

## 5. Qué promete y qué NO promete

**Promete**, y solo tras superar las pruebas de `05_plan_pruebas.md` y la puerta de `07_puerta_de_activacion.md`:

* Que el servidor tendrá un plazo vivo por cada sesión y que su vencimiento abre una alerta, aunque el móvil del trabajador no vuelva a conectar (principio de fallar avisando y no en silencio).
* Que cada alerta se intentará por más de un canal y a más de una persona, con un acuse que ningún recibo de entrega sustituye.
* Que el estado de la protección se muestra con claridad al trabajador y al responsable, incluida su degradación, y que no se inicia una sesión si la comprobación previa falla.
* Que se publican los objetivos de entrega medidos, con su metodología, y no como garantía.

**No promete**:

* Que una alerta llegue. Las redes móviles, los operadores de SMS, los servicios de notificación del sistema operativo y el propio teléfono del trabajador o del responsable no están bajo control de OpskrOn.
* Que alguien responda ni en cuánto tiempo. La respuesta es del cliente.
* Que no haya falsas alarmas ni falsos silencios.
* Que el producto detecte caídas, accidentes, pérdida de conciencia o ubicación precisa.
* Cobertura de zonas sin red: en ellas L6 degrada de forma declarada y no inventa protección.
* Ningún efecto jurídico: ni cumplimiento de la Ley 31/1995, ni de normas de trabajo solitario, ni de seguridad privada.

### Lenguaje comercial

| Prohibido | Motivo | Alternativa aceptable |
|---|---|---|
| «Garantizado», «100 % fiable», «sin fallos» | Promesa que ningún proveedor sostiene | «Objetivos de entrega medidos y publicados» |
| «Sistema de alarma», «central de alarmas», «alarma certificada» | Evoca la Ley 5/2014 y certificaciones que no se tienen | «Apoyo al procedimiento de trabajo solitario del cliente» |
| «Le salva la vida», «protección 24/7», «siempre vigilado» | Promesa de resultado y de vigilancia | «Avisa a las personas que usted designa si no hay confirmación» |
| «Respuesta inmediata», «tiempo real» aplicado a la respuesta | La respuesta es humana | «Aviso inmediato a su equipo» solo si la prueba lo respalda |
| «Detecta caídas», «hombre caído» | Modo no implementado | No usar mientras no exista dispositivo integrado |
| «Llama al 112», «contacta con emergencias» | OpskrOn no lo hace | «El responsable decide si llama al 112» |
| «Cumple la normativa de trabajador solitario» | Sin norma leída que lo permita | «Complemento de su evaluación de riesgos» |
| «Sin falsas alarmas» | Imposible de sostener | «Doble confirmación configurable y registro de falsas alarmas» |
| «Localización permanente» | Contradice la decisión de producto | «Posición solo al iniciar la sesión y al activar un SOS» |

Estas reglas se repiten en la puerta de activación como condición de la revisión de materiales. Las páginas públicas del repositorio que hoy presentan L6 como «aviso de inactividad y botón de emergencia» deben retirar esa redacción hasta que la puerta se cumpla, como ya señaló la auditoría de coherencia (hallazgo C3).

## 6. Estado: desactivada por defecto

L6 está apagada y se enciende solo con cuatro llaves a la vez, ninguna al alcance del cliente por sí sola:

1. Flag de plataforma `l6_enabled` en el tenant, que solo cambia el SuperAdmin con un segundo aprobador.
2. Registro de activación del tenant con la puerta de `07_puerta_de_activacion.md` cerrada y firmada.
3. Contrato específico de L6 aceptado y registrado por tenant, junto con la aceptación de los Términos de Servicio.
4. Política de protección publicada con cadena de escalado de al menos dos canales y dos personas verificadas.

Sin cualquiera de las cuatro, la API rechaza la apertura de sesiones y la interfaz no muestra los mandos de L6. Los ajustes por defecto de la plantilla estándar no activan ningún modo.

## 7. Paquetes comerciales (NV)

El plan orienta el precio de L6 en 3 a 7 euros por trabajador protegido, más 2 a 4 euros si hay central receptora **[NV, el plan los marca como hipótesis de un agente]**. El coste variable estimado es de 0,20 a 0,70 euros por trabajador y mes según los SMS **[NV]**, con SMS en España de 0,07 a 0,09 euros por mensaje **[R]**. Los márgenes del plan suponen un precio simple por trabajador y hay que recalcularlos con la estructura híbrida. Ningún importe de esta tabla está validado con clientes.

| Paquete propuesto | Contenido | Condición |
|---|---|---|
| L6 Inactividad | Aviso de inactividad y check in; canales push, SMS y llamada automática; cadena de dos niveles como mínimo; informe de simulacros | Es el único paquete que el plan admite como primera salida |
| L6 Inactividad y SOS | Lo anterior más botón SOS | Solo con dispositivo de empresa y piloto superado |
| L6 con central de terceros | Integración con una central receptora de alarmas autorizada que presta el servicio con su propio contrato | Fuera de la primera ola. Exige revisión de la Ley 5/2014, contrato tripartito y seguro |

L6 no se vende por grado de garantía de presencia (Esencial, Reforzado, Crítico). Esos grados miden la evidencia de presencia de L1 y no la fiabilidad de una alerta. Mezclarlos confundiría al cliente, y «Crítico» ya tiene dos significados en la documentación. El hardware de pulsador, si llega, se revende de un tercero con marcado CE y no lleva marca de OpskrOn (ver `06_legal_y_datos.md`).

## 8. Contenido del paquete

Descubrimiento (`01`), producto y roles (`02`), datos y seguridad (`03`), puesta en marcha y soporte (`04`), plan de pruebas (`05`), legal y datos (`06`), puerta de activación (`07`), imágenes propuestas (`08`) y cuatro diagramas en `diagramas/`: cadena de alerta con modos de fallo, mapa de roles, flujo de escalado y estados sin red.

## 9. Decisiones abiertas

1. **Opinión jurídica sobre la Ley 5/2014.** Si recibir un SOS y notificarlo a personas designadas por el cliente cae en la monitorización de señales de dispositivos auxiliares del art. 5.1.g, y si el cliente que atiende esas alertas con su propio personal constituye una central de uso propio (art. 5.3). Sin esa opinión no se activa nada.
2. **Seguro.** Si existe una póliza que cubra lesiones derivadas de una alerta no entregada. La exclusión puede no cubrir lesiones ni dolo o negligencia grave **[NV]**, y la Directiva 2024/2853 impide limitar por contrato la responsabilidad frente a la persona perjudicada (art. 15) **[V]**.
3. **Dispositivo del trabajador.** Móvil de empresa obligatorio o terminal dedicado. El art. 14.5 de la Ley 31/1995 impide que el coste de las medidas recaiga en el trabajador **[V]**, y el art. 87 de la LOPDGDD solo regula los dispositivos facilitados por el empleador, lo que deja el móvil personal en zona gris **[R, según la auditoría D]**.
4. **Contenedor nativo.** La PWA no garantiza ejecución en segundo plano, y en iPhone Web Push exige la aplicación instalada **[R]**. Un contenedor nativo mejora la entrega pero cambia el alcance de producto y de certificación.
5. **Canal de voz y de SMS.** Proveedor, ruta y sustituto. Los conectores de Bird disponibles en la sesión son una candidata, no una decisión **[NV]**.
6. **Quién notifica el fallo de la plataforma.** Cómo se informa al cliente de que sus alertas no se están entregando, sin que OpskrOn asuma el papel de responsable de emergencias.
7. **Orden de la cadena con eventos creados sin red** (decisión abierta ya listada en `CLAUDE.md`, sección 12), que aquí afecta directamente al SOS emitido sin cobertura.
8. **Modo de caída.** Si se integra algún dispositivo de tercero o se descarta definitivamente.
9. **Hardware de pulsador.** Reventa sin marca o ningún hardware; marca propia queda descartada hasta tener recursos de cumplimiento (ver auditoría A y D).
