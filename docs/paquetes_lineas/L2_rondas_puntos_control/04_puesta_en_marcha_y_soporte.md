# L2 Rondas y puntos de control: puesta en marcha, soporte y ciclo de vida

Versión 0.2, 24 de noviembre de 2026. Marcas **[V]**, **[R]**, **[NV]**. Los tiempos y los plazos son propuestas **[NV]** que se miden en el piloto. La instalación física de cada placa, la provisión por lotes, la sustitución y el mantenimiento son los del paquete del modelo C, en `docs/paquetes/modelo_c/fuentes_editables/02_guia_instalacion.md` y `04_garantia_soporte_normativa.md`. Este documento no los repite y añade lo propio de una línea con rutas: el diseño de la ruta, los criterios de colocación por punto, la formación de destinatarios de alertas y el soporte de incidencias de aviso.

## 1. Alta del cliente

Una secuencia de ocho pasos, por orden. Los tres primeros son comerciales y legales, y ninguno de los siguientes arranca sin ellos.

1. **Cualificación.** Con las preguntas del marco de dimensiones (E01 a E17) se clasifica la operación como simple, compleja o combinada, y se decide si L2 es núcleo o apoyo. Se pregunta de forma expresa qué se pretende hacer con las rondas: demostrar servicio al cliente final, controlar plantilla, o prestar vigilancia. La respuesta condiciona la plantilla y la frontera legal del documento 06.
2. **Contrato y encargo de tratamiento.** Términos de servicio con la exclusión de promesa de respuesta, contrato de encargo de tratamiento y, si el tenant elige la plantilla de vigilancia, la declaración de empresa de seguridad privada autorizada. Estos documentos están pendientes de redacción y de revisión por un abogado en España **[NV]**.
3. **Kit de cumplimiento del cliente.** Texto informativo versionado para los trabajadores, plantilla de evaluación de impacto de rondas, guion de consulta a la representación y política de uso aceptable. Cada documento lleva versión y fecha.
4. **Alta del tenant.** Creación del tenant, flag de L2, administrador con factor de acceso reforzado, texto informativo y plantillas estándar. Aceptación de los términos registrada por tenant.
5. **Alta de sedes y de trabajadores.** Importación masiva con país, huso horario y lengua por sede. Se registran dispositivos y se asigna cada dispositivo a su trabajador.
6. **Diseño de rutas y reglas** (sección 2).
7. **Provisión y colocación de las placas** (sección 3).
8. **Aceptación en sitio y piloto de la sede.** Se ejecuta el subconjunto del plan L2 marcado como aceptación en sitio y se activa la ruta con alertas a un solo destinatario durante la primera semana, antes de abrir el escalado completo.

## 2. Diseño de la ruta

Es la tarea que más influye en la calidad de la evidencia y en la tasa de falsas alertas, y se hace con la persona que conoce el recorrido real.

**Paso 1: recorrer la ruta con un cronómetro.** Con el responsable de la sede se recorre el itinerario completo, caminando al ritmo normal y anotando el tiempo entre cada par de puntos, con el trabajo que se realiza en cada uno. Se hace dos veces, en horario real, y se anota si hay obstáculos: puertas con llave, ascensores, accesos que cambian por hora.

**Paso 2: elegir los puntos.** Un punto debe estar donde el trabajo exige que alguien esté, no donde sea cómodo tocar. Se busca un punto por zona relevante, con una densidad que permita demostrar el servicio sin convertir la ronda en una carga. Para limpieza, un punto por zona. Para mantenimiento, un punto junto a cada activo con lista de comprobación. Para vigilancia, los puntos pactados en el plan de seguridad del cliente, que lo define el cliente y no OpskrOn. Se evita el exceso de puntos: cada punto añade un toque, un coste mensual y una posible fuente de falsos avisos.

**Paso 3: fijar el orden.** Estricto solo cuando el orden tiene sentido físico o de seguridad. Flexible por grupos cuando hay plantas. Libre cuando no importa. Un orden estricto innecesario genera alertas A5 sin valor.

**Paso 4: calibrar los tiempos.** El mínimo entre puntos se fija a una fracción prudente del tiempo medido, de modo que un trabajador a buen ritmo no lo incumpla, y que una visita en ráfaga sí. El máximo se fija con margen para el trabajo y los imprevistos habituales. Un punto de partida es un mínimo de la mitad del tiempo medido y un máximo de entre dos y tres veces **[NV]**. La permanencia mínima solo se activa en puntos con tarea y se mide también con prueba. Los tiempos se revisan tras las primeras dos semanas con los datos reales: una tasa alta de A6 o A7 indica un tiempo mal calibrado antes que un mal comportamiento.

**Paso 5: ventanas y tolerancias.** La ventana de inicio refleja el horario pactado. La tolerancia de inicio y la de fin se fijan con el cliente. Las ventanas se definen en la hora local de la sede, con tratamiento del cambio horario.

**Paso 6: destinatarios y escalado.** Se pide al cliente una persona de nivel 1 con teléfono y correo, una de nivel 2, una de nivel 3 y un horario de cobertura. **Una ronda sin al menos dos destinatarios con acuse posible no se activa en zonas críticas.** Se hace la prueba de entrega a cada uno antes de la activación. Se documenta qué ocurre fuera del horario de cobertura de cada persona.

**Paso 7: vista previa y activación.** El administrador revisa la vista previa de impacto y activa con vigencia futura. La ruta queda versionada y la versión inicial lleva comentario y autor.

**Resultado:** ficha de ruta con puntos, orden, tiempos, ventanas, destinatarios y versión, firmada por el responsable del cliente.

## 3. Colocación de los puntos

Se aplican las reglas del paquete del modelo C: altura de 0,80 a 1,20 m como criterio de buena práctica por analogía con los mecanismos accesibles del CTE DB SUA **[V para el texto leído en la versión de 2019, NV para su aplicación a una placa de fichaje, según la guía de instalación]**, 35 cm a rincones, superficie limpia y seca, separador antimetal en metal, cubierta transparente, sellado y precinto numerado. Lo que L2 añade:

1. **Una etiqueta por punto, y un punto por etiqueta.** El código del punto se escribe en el plano y en el registro de provisión, y nunca en la placa. La placa no lleva nombre del cliente ni de la sede.
2. **Separación entre puntos cercanos.** Dos puntos a menos de 10 cm pueden confundirse en la lectura y la guía de instalación recomienda separar entrada y salida al menos 30 cm **[NV]**. Para puntos de ronda se aplica la misma cautela: no se coloca más de una placa dentro del alcance de lectura de un móvil. Las pruebas de ambiente del modelo C (bloque C-A) lo confirman con móviles reales.
3. **Visibilidad desde el exterior.** Dentro del local, no visible desde la calle ni accesible desde una ventana, como en el modelo C. Para puntos exteriores obligados, cubierta con visera, tornillería antivandálica y mayor frecuencia de inspección, compensando con geocerca reciente y reglas de anomalía, como en el modelo C sección 11 de la guía.
4. **Punto cerca del trabajo.** La placa se coloca donde se hace la tarea. Si una placa de punto de inspección de un extintor está lejos de él, la ronda pierde valor como evidencia.
5. **Precinto y foto.** Cada placa de punto se cierra con foto de instalación y número de precinto en el alta, y esos datos forman parte del registro de provisión como en el modelo C.
6. **Repuesto.** Por sede, una etiqueta de repuesto por tipo, ya provisionada, como en el modelo C.
7. **Metal y exterior.** Separador antimetal en metal y placa sellada en exterior, como en el modelo C. No se encontró una NTAG 424 DNA antimanipulación mecánica en ShopNFC ni en rfid.it, y la protección física se resuelve con cubierta, ocultación y reglas de anomalía **[R, paquete modelo C, con la salvedad del informe G: la variante TagTamper existe como chip distinto y NXP solo la vende en oblea]**. Identiv lista inlays NTAG 424 DNA TT y Tageos ofrece sellos antimanipulación con un chip sin contrastar con SUN **[R]**: hay que pedirles presupuesto.

**Comprobaciones al instalar.** Se añade al conjunto del modelo C: toque correcto abre el punto y la ruta esperados, el punto aparece en la ruta, el siguiente punto se indica correctamente y la ronda de prueba se cierra con estado completa. La ronda de prueba se hace con un trabajador distinto al instalador.

## 4. Formación

Cuatro grupos, con materiales cortos por rol, imprimibles y accesibles desde la aplicación. Operarios, 20 a 30 minutos presenciales con una ronda real y una hoja de una página. Supervisores, 45 a 60 minutos sobre tablero, alertas, acuse, saltos y prórrogas. Dispatchers y destinatarios de alertas, 30 minutos sobre qué alertas existen, cómo acusar y qué no promete el sistema. Administradores, 60 a 90 minutos de práctica con rutas, versiones, vista previa y auditoría **[NV]**. Dos mensajes se repiten en todos: L2 es un apoyo y no una alarma, y los tiempos de ronda sirven para revisar el servicio y no para clasificar personas.

## 5. Soporte

Se sigue la estructura de cuatro niveles del modelo C: autoservicio, remoto, escalado técnico e in situ **[NV, el modelo C deja horarios y tiempos por definir]**. Lo específico de L2 es la clase de incidencia.

| Incidencia | Primer paso | Quién actúa | Resultado esperado |
|---|---|---|---|
| Una alerta no llegó a un destinatario | Revisar el registro de avisos de la alerta: enviado, entregado, acuse | Nivel 1 | Se identifica el canal que falló. Si fue un proveedor, se registra como incidencia de proveedor. Si fue un destinatario, se corrige el dato |
| No llegó el resumen de turno | Comprobar el latido del evaluador y el estado del vigilante externo | Nivel 2 con guardia | Causa y plan de corrección. Aviso al cliente si hubo ventana sin evaluación |
| Etiqueta sin lecturas A10 | Llamada al responsable de la sede | Nivel 1 | Inspección in situ, posible sustitución con revocación |
| Lectura rechazada A9 | Revisar motivo y etiqueta | Nivel 2 | Incidente de seguridad si es clonado o instalación errónea |
| Cambio de regla sospechoso | Revisar el historial de versiones | Nivel 2 y seguridad | Restitución y revisión |

El horario de soporte y los tiempos de respuesta por severidad son decisiones comerciales aún abiertas **[NV]**. El informe de operaciones de la auditoría recomienda limitar el soporte a administradores del cliente, con ventana laboral y guardia ampliada solo para revocación y kill switch **[R, auditoría C]**. Para L2 se añade un tercer motivo de guardia: el evaluador sin latido, que es la única avería de la línea que deja a todos los clientes sin avisos a la vez.

**Incidente de aviso no entregado.** Si se confirma que una alerta no llegó por fallo de plataforma, se trata como incidente de severidad alta. El procedimiento es abrir registro, notificar al cliente por un canal distinto al que falló, recomponer la cronología con los eventos del libro y emitir un informe posterior. Esto enlaza con el plan de respuesta a incidentes que el informe de operaciones echa en falta y que sigue sin escribirse **[R, auditoría C, hallazgo C3]**. El texto contractual debe decir que no hay garantía de entrega, y la revisión del abogado debe confirmar que ese texto es eficaz.

## 6. Ciclo de vida de etiquetas y equipos

**Etiquetas.** Estados: en reserva, activa, revocada, retirada y destruida. Una etiqueta pasa de reserva a activa al asignarse a un punto. Pasa a revocada cuando se sospecha de manipulación o clonado, o al retirarla. Una etiqueta destruida se anota. El UID de una etiqueta retirada no se reasigna. Los eventos de cada etiqueta se conservan con su historial de asignaciones. La sustitución sigue el paquete del modelo C: revocar antes de instalar la nueva, activar un repuesto, foto y registro, pruebas rápidas y retención del historial. Durante el intervalo sin placa, el punto queda «sin etiqueta» y la ruta lo trata con el método de contingencia definido: QR fijo temporal en G1 o salto justificado, ambos marcados. La auditoría de ciclo de vida recomienda revocar al abrir la incidencia si hay sospecha de manipulación, y al activar el repuesto si es una avería **[R, auditoría B]**.

**Mantenimiento.** Inspección mensual por el responsable de la sede con un toque de prueba y comprobación visual de cubierta y precinto, y revisión trimestral o semestral por OpskrOn o el instalador, con comparación con la foto original, como en el modelo C. Tras una reforma o una pintura se repite la prueba de aceptación y se revisan los tiempos de ruta si cambió el recorrido.

## 7. Plan de salida

Un cliente que cancela L2 debe poder llevarse la evidencia sin depender de OpskrOn. El plan de salida incluye cinco cosas.

1. **Exportación completa** de rutas, puntos, plantillas con sus versiones, eventos, alertas, avisos, incidencias y evidencia, en formatos abiertos, con el manifiesto de huellas.
2. **Verificador de hashes** independiente que permita comprobar la cadena del tenant y el sello externo sin la plataforma, en línea con la vista de auditor temporal.
3. **Informe de cierre** con el estado de las rondas abiertas, las alertas abiertas y las etiquetas activas.
4. **Devolución del hardware** en alquiler con acta y borrado remoto de dispositivos, y revocación de todas las etiquetas del tenant o su transferencia con reprovisión de claves si el cliente se queda con ellas. Una etiqueta provisionada con claves de OpskrOn no funciona con otro sistema si no se transfieren las claves, y transferirlas es una decisión de seguridad que debe quedar escrita **[NV]**.
5. **Conservación y borrado.** El cliente conserva sus obligaciones, entre ellas los cuatro años del registro de jornada si las rondas forman parte de ella. OpskrOn borra los datos al terminar el plazo pactado, con el hash pseudonimizado conservado en el libro, según el diseño propuesto.

