# L6: puerta de activación

Versión 0.2, 24 de noviembre de 2026. Define la lista de condiciones que deben cumplirse antes de ofrecer L6 a un cliente real, quién responde de cada una y qué evidencia la demuestra. Todas las condiciones están hoy **no cumplidas**: no hay código, ni pruebas, ni dictámenes, ni póliza. Los plazos y umbrales son propuestas **NV**.

## 1. Cómo funciona la puerta

La puerta tiene dos niveles. La **puerta de producto** habilita la línea en la plataforma y se cierra una vez, o de nuevo ante un cambio relevante. La **puerta de cliente** habilita a un tenant concreto y se cierra cliente por cliente. Sin ambas, el flag no se enciende (`00_resumen.md`, sección 6).

Las condiciones son verificables: cada una tiene evidencia concreta y un responsable con nombre. Una condición se marca como cumplida solo cuando la evidencia está archivada y la firma quien no la produjo, para que nadie verifique su propio trabajo. La decisión final de cada puerta la toma el propietario de OpskrOn con el abogado, el responsable de seguridad y el responsable de producto presentes y por escrito. Ningún agente automático puede cerrarla.

### Fases

| Fase | Quién usa L6 | Condición de entrada |
|---|---|---|
| F0 Documentada | Nadie | Este paquete aprobado |
| F1 Interna | Personal de OpskrOn con dispositivos propios, sin clientes | G-06, G-09, G-20 y G-26 |
| F2 Piloto controlado | Un cliente con pocos trabajadores, en paralelo con su procedimiento vigente | Puerta de producto completa salvo G-23 a G-25, y puerta de cliente |
| F3 Disponibilidad limitada | Clientes que superen la puerta de cliente, paquete L6 Inactividad | Piloto cerrado con criterios cumplidos |
| F4 SOS | Los clientes que pidan SOS con dispositivo de empresa | G-08 con prueba externa, y resultados del piloto de F2 con SOS |
| F5 Con central de terceros | Clientes con central autorizada | G-01 con la arquitectura de central, G-23 y G-24 |

El plan solo admite F1 a F3 en la primera salida. F4 y F5 requieren una decisión posterior y expresa.

## 2. Puerta de producto

| Id | Condición | Evidencia verificable | Responsable | Estado |
|---|---|---|---|---|
| G-01 | Opinión jurídica escrita sobre la Ley 5/2014 para las arquitecturas previstas (solo notificación, con central de terceros, con pulsador) | Dictamen firmado que responda las preguntas de `06`, sección 3, puntos 1 y 2 | Abogado externo | No cumplida |
| G-02 | Opinión jurídica sobre la Directiva 2024/2853 aplicada a L6 y estado de su transposición en España | Dictamen firmado | Abogado externo | No cumplida |
| G-03 | Contrato específico de L6 y Términos revisados, con los temas de `06`, sección 6 | Contrato revisado y plantilla aprobada | Abogado externo | No cumplida |
| G-04 | Evaluación de impacto de protección de datos de L6 y plantilla de texto informativo | Documento del DPO o abogado de datos | DPO | No cumplida |
| G-05 | Revisión de un técnico de prevención sobre el ámbito de riesgo admisible, la guía aplicable al trabajo en solitario y los tiempos | Informe firmado | Técnico de prevención | No cumplida |
| G-06 | Pruebas F, O, S, U, D y R ejecutadas con todos los criterios CA-L6-01 a 10 cumplidos | Hoja de aceptación del plan firmada, con evidencia | Responsable de pruebas | No cumplida |
| G-07 | Pruebas de entrega medidas, con 300 alertas por perfil C0, C1, C2 y C6 y 0 alertas completas perdidas | Hoja 8.3 y resumen por canal y perfil | Responsable de pruebas | No cumplida |
| G-08 | Prueba de penetración externa del flujo de SOS y de la cadena, sin hallazgos críticos abiertos, y ronda automática sin críticos en las versiones de pruebas | Informe de la prueba externa | Responsable de seguridad | No cumplida |
| G-09 | Pruebas de aislamiento entre dos tenants en integración continua para todas las tablas de L6, y Advisors de Supabase sin hallazgos | Registro de integración continua e informe | Ingeniería | No cumplida |
| G-10 | Segundo proveedor de SMS y de voz con conmutación probada durante una caída simulada | L6-O-14 apta | Ingeniería | No cumplida |
| G-11 | Canario y guardián externo operando durante al menos 30 días seguidos sin fallos no detectados **[NV]** | Registro del guardián y del canario | Ingeniería | No cumplida |
| G-12 | Guardia de OpskrOn para incidencias de entrega, con contacto 24 horas y procedimiento de aviso a clientes | Calendario de guardia y procedimiento firmado | Propietario | No cumplida |
| G-13 | Procedimiento de notificación de vulnerabilidades e incidentes (art. 14 del Reglamento 2024/2847, vigente desde el 11 de septiembre de 2026 **[V]**) y plan de brechas | Documento aprobado y simulacro | Responsable de seguridad | No cumplida |
| G-14 | Póliza con cobertura confirmada por escrito de responsabilidad civil de producto y de explotación para lesiones derivadas de L6, y revisión de las exclusiones | Carta del corredor y póliza | Propietario con corredor | No cumplida |
| G-15 | Lista de dispositivos y versiones admitidos y excluidos | Matriz de la hoja 8.6 | Responsable de pruebas | No cumplida |
| G-16 | Decisión de dispositivo: móvil de empresa o terminal dedicado, sin uso obligatorio de móvil personal | Decisión registrada | Propietario | No cumplida |
| G-17 | Objetivos de entrega publicados con su metodología, y materiales comerciales y pantallas revisados frente a la lista de términos prohibidos | Revisión firmada por abogado y por producto | Responsable de producto | No cumplida |
| G-18 | Textos de estados y de «NO ENVIADO» validados con usuarios (L6-U-04, 08) | Hoja U | Responsable de producto | No cumplida |
| G-19 | Plan de salida y exportación verificables probados con un tenant de prueba | Prueba y verificador de hashes | Ingeniería | No cumplida |
| G-20 | Doble aprobación del flag y registro de activación implementados y probados | L6-F-13 y L6-S-11 aptas | Ingeniería | No cumplida |
| G-21 | Proceso de revisión posterior y criterios de pausa y retirada acordados | Documento aprobado | Responsable de producto | No cumplida |
| G-22 | Retención decidida por el abogado, implementada y probada, y política de uso aceptable que prohíbe el uso de L6 para rendimiento y vigilancia | Dictamen, prueba y documento | Abogado y DPO | No cumplida |
| G-23 | Solo si hay central: lectura de BS 8484, BS 9518 y EN 50518 en fuente oficial y decisión sobre qué requisitos se exigen a la central | Notas de lectura V | Responsable de seguridad | No aplica hasta F5 |
| G-24 | Solo si hay central: contrato con una central autorizada, comprobación de su autorización y seguro del conjunto | Contratos y comprobación | Abogado y propietario | No aplica hasta F5 |
| G-25 | Solo si hay hardware de pulsador: marcado CE y declaración de conformidad, residuos de aparatos, pilas, registro de lote y de firmware | Documentación del fabricante revisada | Abogado y responsable de producto | No aplica sin hardware |
| G-26 | Retirada de las páginas públicas del texto «aviso de inactividad y botón de emergencia» hasta cumplir esta puerta | Captura de las páginas corregidas | Responsable de producto | No cumplida |

## 3. Puerta de cliente

Antes de abrir el flag de un tenant se verifica, con evidencia, cada uno de P-01 a P-10 de `04_puesta_en_marcha_y_soporte.md`, más:

| Id | Condición | Evidencia | Responsable |
|---|---|---|---|
| C-01 | Aceptación del contrato L6, de los Términos y de la política de uso aceptable | Registro por tenant | Cliente y OpskrOn |
| C-02 | Medición de cobertura por zona y plan alternativo para las zonas sin cobertura | Informe | OpskrOn con el cliente |
| C-03 | Cadena publicada con mínimo dos canales y dos personas verificadas, y tres responsables | Captura A2 | Admin del tenant |
| C-04 | Formación registrada de trabajadores, responsables y admins | Firmas en el libro | OpskrOn y cliente |
| C-05 | Simulacro inicial superado en todas las zonas tipo | Informe de simulacro | Cliente |
| C-06 | Pruebas de sitio F-10, O-12 y D-05 aptas | Hojas firmadas | Responsable de pruebas |
| C-07 | Confirmación por escrito de que el procedimiento actual del cliente continúa vigente y que L6 no lo sustituye | Carta del cliente | Dirección del cliente |
| C-08 | Doble aprobación del flag | Registro | OpskrOn |

## 4. Piloto controlado (fase F2)

* **Alcance.** Un cliente con pocos trabajadores, en una o dos zonas de riesgo medio con cobertura conocida, paquete L6 Inactividad. Sin SOS en el primer piloto.
* **Duración.** Mínimo ocho semanas **[NV]**, apoyadas en la práctica del plan de pilotos de presencia de 8 a 12 semanas **[R]**.
* **Paralelo.** El procedimiento actual del cliente sigue en vigor y nadie reduce su protección por usar L6.
* **Simulacros.** Al menos tres, uno fuera de horario, y revisión semanal de falsas alarmas, contactos y canales.
* **Métricas.** Las de `04`, sección 8, más cualquier alerta real y su cronología completa.
* **Criterios de éxito.** CA-L6-10 y ausencia de incidentes de entrega no detectados por OpskrOn.
* **Responsable.** Un responsable de piloto en OpskrOn, con un homólogo en el cliente, y revisión por el técnico de prevención al final.

## 5. Pausa, retirada y nueva puerta

**Pausa inmediata del tenant** (la decide el responsable de producto y se informa al cliente por escrito) si ocurre cualquiera de estos hechos: una alerta real no entregada a pesar del diseño, un canal sin canario durante más tiempo del definido, un incidente de seguridad que afecte a alertas o a posición, una cadena inválida detectada, o el incumplimiento de los deberes del cliente (contactos caducados, falta de formación).

**Pausa de la línea** si dos tenants sufren la misma causa de fallo de entrega, o si el seguro se retira o cambia de condiciones.

**Nueva puerta.** Un cambio de proveedor de canal, de versión del motor de vencimientos, de dispositivo tipo, de país o de la arquitectura de central obliga a repetir las condiciones afectadas antes de reabrir. El cambio de una norma que afecte (por ejemplo, la transposición de la Directiva 2024/2853) obliga a revisar G-01 a G-03 y G-14.

## 6. Qué cambia la fecha

La puerta no tiene fecha: depende de la opinión jurídica, la póliza y la medición de entrega. La presión de clientes que ya han pedido algo similar se gestiona ofreciendo el aviso de inactividad solo cuando la puerta de producto esté completa. Si un cliente exige una solución inmediata de emergencia, se le recomienda un servicio acreditado de un tercero.
