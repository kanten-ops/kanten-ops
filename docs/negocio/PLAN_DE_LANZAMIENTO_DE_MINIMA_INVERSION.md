# Plan de lanzamiento de mínima inversión y pérdida acotada

Fecha: 19-12-2026. Pregunta del propietario: si se puede iniciar el negocio sin riesgo de pérdida y con la mínima inversión, cuál es esa mínima inversión, qué recomendación real hay sobre la prueba de intrusión sin retrasar el inicio, cómo se avanza con los importes mínimos hacia los recomendados con metas y estrategias, y si la factura electrónica es alcanzable y cómo. Todas las cifras de gasto salen de `PRESUPUESTO_DE_INVERSIONES.md` (mezcla de V, R y NV, sin IVA). Las cifras de ingreso salen de los casos de precio del sitio (130 euros al mes para 25 personas en plan Completo, 1.300 al año). Las probabilidades y las metas son propuestas del equipo (NV).

## 1. Respuesta corta

> **Corrección del 19-12-2026.** El piloto «sin cobrar» de la etapa E1 se sustituye por un **piloto de pago facturado** y se añade un arranque delgado de unos 1.130 a 1.825 euros y unos 140 euros al mes. Ver `ARRANQUE_DELGADO_Y_PILOTO_FACTURADO.md`. Las cifras de este plan describen la versión prudente completa.

**Riesgo cero no existe, pero la pérdida se puede acotar a una cifra conocida y escalonar.** Ningún negocio nuevo garantiza que no se pierda lo invertido. Lo que sí se puede hacer es decidir de antemano la pérdida máxima que se acepta, gastar por puertas y no pasar a la siguiente hasta que se cumpla una meta que demuestre demanda.

**Mínima inversión por etapa (sin IVA):**

| Etapa | Qué permite | Una vez | Al mes | Qué parte se recupera si se para |
|---|---|---|---|---|
| E0, simulación (hoy) | Seguir construyendo y probando con datos de ejemplo | 0 euros adicionales | 0 | No hay gasto nuevo |
| E1, piloto cerrado de pago facturado con datos reales de pocas empresas (puerta G1) | Operar con personas ajenas con contrato y seguro | 4.657 euros | 146 euros | Los 697 euros de hardware son stock reutilizable |
| E2, cobrar (puertas G2 y G3) | Facturar y cobrar con Stripe real, con prueba de intrusión | 8.957 euros acumulados | 164 euros acumulados, más comisiones de Stripe de 2,3 a 3 % | El hardware; el resto es gasto |

**Pérdida máxima si se abandona en E1 sin haber vendido nada:** unos 3.960 euros puntuales perdidos (4.657 menos los 697 de hardware) más 146 euros por mes de permanencia: 4.398 euros si se para al tercer mes y 4.836 al sexto. Esa es la cifra que debe aceptar el propietario antes de abrir E1. En E2 la pérdida máxima sube a unos 8.260 euros más 164 por mes (8.957 menos los 697 de hardware).

**Se puede bajar más, con una condición de la gestoría.** La cuota de autónomo (88,64 euros al mes) y la gestoría (35 euros al mes) suman 123,64 euros de los 146 mensuales de E1. Si la gestoría confirma que un piloto gratuito y cerrado no exige todavía el alta, se pueden aplazar hasta el primer cobro (NV, es consulta para el asesor y el abogado, y el propietario dijo que solo se facturará cuando exista la constitución legal apropiada).

## 2. Cómo se acota la pérdida: puertas, metas y criterios de parada

Cada etapa se abre solo cuando se cumple la meta de la anterior. Las cifras de meta son propuestas (NV) que el propietario ajusta.

| Puerta | Meta que se debe cumplir antes de gastar | Evidencia | Si no se cumple |
|---|---|---|---|
| Entrar en E1 | Tres empresas conocidas dispuestas por escrito a un piloto cerrado de 90 días, con al menos 30 trabajadores activos entre todas | Cartas de intención o acuerdos de piloto firmados | No se gasta la fase A; se sigue en simulación y se busca demanda |
| Salir de E1 hacia E2 | Al menos dos de las tres empresas usan el servicio cada semana durante 60 días y al menos dos aceptan pagar el plan por escrito o con una preventa anual | Registro de uso semanal, y cartas de pedido o primera factura proforma | No se paga la prueba de intrusión estándar ni el contrato definitivo; se corrige el producto |
| Cobrar (G2) | Constitución legal apropiada hecha y gestoría con programa de facturación elegido | Escritura y alta censal, programa de facturación en marcha | No se factura (regla del propietario) |
| Escalar (G4 a G6) | Criterios de `PRESUPUESTO_DE_INVERSIONES.md` sección 3 | Los de cada puerta | No se gasta |

**Criterio de parada.** Si a los 6 meses de E1 no hay dos empresas dispuestas a pagar, se pausa el gasto fijo mensual y se decide con los datos del piloto: cambiar de mercado, de oferta o parar, habiendo perdido como máximo la cifra aceptada de 4.836 euros.

## 3. Estrategia de importes: mínimos para avanzar, recomendados como meta

El propietario quiere los importes recomendados y avanzar con los mínimos. Se hace así:

1. **Se avanza con los mínimos imprescindibles** de cada puerta (columna «Imprescindible» del presupuesto) y no se compra lo recomendado hasta que un ingreso lo cubra.
2. **Cada recomendado tiene su disparador de ingreso.** Se pasa del mínimo al recomendado cuando los ingresos recurrentes de un mes superan tres veces el coste mensual acumulado de la fase siguiente, o cuando una cuenta concreta lo exige por escrito.
3. **Los recomendados que protegen frente a un daño grave sí se adelantan**, aunque cuesten más: la prueba de intrusión de alcance reducido antes de datos reales de terceros (sección 5) y el seguro antes del primer contrato.

**Cuánto hay que vender para cubrir la inversión mínima.** Con el ejemplo de 130 euros al mes por 25 personas y unas comisiones de Stripe de unos 3 euros por cobro, cada empresa de ese tamaño deja unos 127 euros netos al mes:
- Los costes mensuales acumulados de 164 euros se cubren con 2 empresas.
- Recuperar los 8.957 euros puntuales en 12 meses, además de los 164 mensuales, exige unos 910 euros netos al mes, es decir, 8 empresas de ese tamaño.
- Con contratos anuales (1.300 euros por adelantado cada uno, unos 1.261 netos), 9 contratos cubren en el primer año los 8.957 euros puntuales y los 12 meses de costes fijos (10.925 euros).
- Con el plan Esencial (1,49 euros por trabajador y mes, 37,25 euros para 25 personas) harían falta unas 25 empresas para recuperar la inversión en 12 meses; por eso la meta comercial es vender el plan Completo y el anual.

**Preventa como financiación.** El contrato anual paga por adelantado 10 meses de 12. Pedir preventa anual a las dos o tres empresas del piloto que quieran seguir es la forma de financiar la fase B sin capital propio adicional. La cláusula de permanencia y el prepago plurianual quedan pendientes del abogado por el Reglamento de Datos (`REQUISITOS_DE_ENTRADA_Y_DEFINICION_DE_TERMINADO.md`, D11).

**Hardware sin stock.** Se compra bajo pedido (el paquete 1 de 697 euros es lo único que se compra antes). La tableta y la PDA se revisan más adelante, como decidió el propietario.

## 4. Qué impide publicar para comprobar y apagar después

Nada impide publicar y comprobar. La app está en producción en `app.opskron.com` con el ensayo y datos ficticios, y se puede abrir o cerrar al público cuando el propietario decida. Dos medidas de control, ya aplicadas el 19-12-2026: la app no se indexa (`noindex` y `robots.txt` que prohíbe todo) y las cuentas de la empresa de ejemplo son de prueba. Queda pendiente, y no impide comprobar, el alta pública abierta: mientras `mailer_autoconfirm` siga activo en el ensayo, cualquiera que llegue a la dirección podría crear una cuenta sin confirmar el correo, con datos de prueba; se apaga antes de abrir a personas reales (pendiente 2 del tablero).

## 5. Prueba de intrusión: recomendación real sin retrasar el inicio

**Lo que ya está hecho y no cuesta:** una revisión de seguridad independiente de las tres últimas migraciones (2 altos y 4 medios corregidos, `docs/seguridad/REVISION_SEGURIDAD_19-12-2026_PROVISION_API_NOMINA.md`), pruebas de aislamiento entre empresas en la base de datos (7.579 comprobaciones en verde) y un recorrido de integraciones en el ensayo alojado (22 comprobaciones). Eso reduce el riesgo, pero no sustituye a una prueba humana externa.

**Recomendación en dos pasos:**
1. **Prueba de alcance reducido antes del piloto con datos reales de terceros.** Aislamiento entre empresas, autenticación y segundo factor, API pública y webhooks, de 3 a 5 días de trabajo. Se solicita ya, porque el seguro (tres semanas), el abogado de la ola 1, la producción separada y la constitución llevan semanas y la prueba cae en ese mismo tiempo: no retrasa el inicio porque no está en el camino crítico. Su precio se concreta con los presupuestos cerrados (`OPCIONES_VIABLES_PENTEST_SEGUROS_Y_MARCA.md`, que prepara un agente); el estudio de opciones da de 2.000 a 4.500 euros para el alcance reducido (planificación 3.500) y de 4.500 a 9.000 para el estándar (NV, sin presupuestos cerrados todavía). Dos condiciones que cambian el plan: Vercel solo autoriza pruebas de intrusión en los planes Pro y Enterprise, así que el Pro de 18 euros al mes debe estar activo antes de la primera fecha, y Supabase prohíbe los ataques entre inquilinos, así que el aislamiento entre empresas se prueba entre dos empresas de ensayo dentro del propio proyecto de OpskrOn (V, `OPCIONES_VIABLES_PENTEST_SEGUROS_Y_MARCA.md`).
2. **Prueba estándar antes del primer cobro (G2),** con el entorno de producción separado y el alcance congelado, incluida la provisión de placas si ya hay hardware real.

**Si no hay dinero para el reducido antes del piloto,** se abre solo con estas condiciones: tres empresas conocidas como máximo, acuerdo de piloto por escrito con límite de responsabilidad, categorías de datos mínimas (sin datos de salud, que son la categoría de ausencia `baja`), la API con webhooks apagada, producción separada con copias, seguro en vigor y capacidad de cierre inmediato. Esta opción acepta un riesgo mayor, y la decisión es del propietario.

## 6. Factura electrónica: sí es alcanzable, y cómo

**Qué obliga y cuándo (V y R de `REQUISITOS_DE_ENTRADA_Y_DEFINICION_DE_TERMINADO.md`, B03 y B04).** La factura electrónica entre empresarios y profesionales con sede en España obliga a OpskrOn como emisora, y los plazos que se leyeron cuentan desde la Orden HAC/1028/2026: 6-10-2027 para quien factura más de 8 millones y 6-10-2028 para el resto (R en la fecha literal, V en el RD 238/2026). Los sistemas de facturación con registro encadenado y QR (VERI*FACTU) pasan al 6-10-2028 por el Real Decreto-ley 43/2026 (V el título y el preámbulo, R la fecha literal, NV la convalidación en el Congreso).

**Por qué es alcanzable sin desarrollar nada.** OpskrOn no emite las facturas de sus clientes y no necesita ser un sistema de facturación. Para sus propias facturas solo necesita un programa conforme:
1. **Elegir con la gestoría un programa de facturación que cumpla** el reglamento de facturación, el formato electrónico (Facturae o UBL) y, cuando llegue la fecha, VERI*FACTU. Coste orientativo del presupuesto: de 0 a 40 euros al mes (línea «Facturación y banca», NV).
2. **Conectar Stripe con ese programa** (cobro por Stripe, factura del programa), o usar solo recibos de Stripe como justificante de cobro y el programa como factura oficial. No usar Stripe Invoicing como oficial mientras no conste su conformidad (B06).
3. **Dejar por escrito que ningún módulo de OpskrOn genera facturas** (cierre de nómina, rentabilidad, cobro, exportaciones): así OpskrOn no se convierte en productor de un sistema de facturación (B05). Es una comprobación de equipo y abogado, sin coste.
4. **Habilitar la recepción** de facturas electrónicas de proveedores españoles y archivarlas con copia fuera del servicio (B10).
5. **Probar cada tipo de cliente** antes de cobrar: empresa en España, empresa de otro Estado miembro con NIF-IVA, cliente en Canarias, fuera de la UE y consumidor (B07).

**Cuándo.** Nada de esto bloquea el piloto sin cobro. Sí bloquea el primer cobro (puerta G2). Las fechas de obligación llegan en 2027 y 2028, así que elegir el programa en el momento de constituir la entidad evita rehacer nada.

## 7. Siguiente paso

El orden de pasos de la entidad y de la gestoría está en `DECISION_DEL_TITULAR_AUTONOMO_O_SOCIEDAD.md`. Los presupuestos cerrados de pentest, seguros y marca los prepara `OPCIONES_VIABLES_PENTEST_SEGUROS_Y_MARCA.md`. Las decisiones de importes y de metas de la sección 2 quedan para el propietario.
