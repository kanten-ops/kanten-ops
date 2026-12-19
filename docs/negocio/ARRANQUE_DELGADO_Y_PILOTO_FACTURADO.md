# Arranque delgado y piloto facturado

Fecha: 19-12-2026. Responde a tres preguntas del propietario: si el negocio funciona solo con la aplicación y el software, por qué el presupuesto de entrada se ve tan alto cuando no hay ese dinero, y cómo se hace un piloto cuando una empresa no paga sin factura. Las cifras salen de `PRESUPUESTO_DE_INVERSIONES.md` y de `PLAN_DE_LANZAMIENTO_DE_MINIMA_INVERSION.md` (mezcla de V, R y NV, sin IVA). Nada de lo legal y fiscal de este documento es asesoramiento: son preguntas ordenadas para la gestoría y el abogado, y la decisión es del propietario.

## 1. Corrección al plan anterior

El plan de lanzamiento describía la etapa E1 como un piloto cerrado «sin cobrar». Esa idea no sirve: una empresa seria no entrega sus datos de plantilla a un proveedor sin contrato ni factura, y el propietario ya fijó que solo se factura con la constitución legal apropiada. El piloto se rehace como **piloto de pago facturado**, con un precio reducido o pleno según se pacte, y con la primera factura emitida el día en que exista el alta. Hasta ese día no se factura ni se cobra nada, pero se puede firmar antes una carta de pedido que fije precio, plazo y condiciones. La carta de pedido sirve a la vez como prueba de demanda para la puerta de entrada del plan.

## 2. ¿Funciona solo con aplicación y software? Sí

El producto de Nivel 1 (cada trabajador ficha con su propio teléfono, con código QR o geocerca) no necesita hardware ninguno, ni del cliente ni de OpskrOn. Las placas NFC, los quioscos y las PDA son opciones de pago aparte que se añaden cuando un cliente las pide. Las placas cuestan de uno a cinco euros y se venden con margen. Por eso el hardware pesa solo 697 euros de los 4.657 del mínimo del plan anterior, un 15 %.

## 3. Por qué el presupuesto se veía tan caro

Lo que encarece el presupuesto no es el hardware. Es lo prudente y lo legal: el abogado en dos olas (2.600 euros, el 56 % del total), el revisor humano de seguridad, la prueba de intrusión, el seguro y la marca. Esa lista responde a lo que **pedirá un cliente mediano o un auditor** y a lo que conviene tener antes de manejar datos laborales a gran escala. No describe lo que hace falta para empezar con dos o tres empresas pequeñas conocidas.

Los gastos se clasifican en tres niveles, que es lo que el propietario necesita para decidir:

| Nivel | Qué contiene | Cuándo |
|---|---|---|
| Obligatorio por ley | Alta fiscal y de Seguridad Social del titular; facturas conformes con el reglamento de facturación; protección de datos básica (contrato de encargo del artículo 28, información de privacidad, registro de actividades, medidas de seguridad, aviso de brecha en 72 horas); aviso legal de la web | Antes del primer dato real y de la primera factura |
| Lo piden algunos clientes | Seguro de responsabilidad civil y ciberriesgo; informe de prueba de intrusión; ISO 27001 | Cuando un cliente concreto lo exija por escrito. Las empresas pequeñas casi nunca lo piden |
| Prudencia | Abogado en olas, revisor humano, registro de marca, hardware de pruebas amplio | Con los primeros ingresos |

El seguro y la prueba de intrusión **no son obligatorios por ley** (NV; es consulta para el abogado). Sin ellos queda una exposición real: como autónomo, el titular responde con su patrimonio de lo que falle. Por eso se financian con los primeros ingresos y se contratan antes de que el volumen de datos o el tamaño del cliente lo hagan imprudente.

## 4. Arranque delgado

El arranque delgado quita al piloto todo lo que no necesita y lo difiere hasta que haya ingresos. Se acota el alcance a **fichaje y registro de jornada, cuadrantes, horas e incidencias**. Quedan apagados con las banderas por empresa, sin construir nada nuevo, la nómina, las bajas y ausencias por salud, la firma de documentos, el asistente de inteligencia artificial y la API con webhooks. Cuanto menos dato sensible se trate, menos exigente es lo que hay que tener contratado.

| Concepto | Importe una vez | Nota |
|---|---|---|
| Abogado a tarifa cerrada para tres documentos estándar: términos, contrato de encargo y política de privacidad | 600 a 1.000 euros | Presupuesto cerrado por escrito antes de empezar |
| Asesor fiscal (hoja de hechos y alta) | 300 euros | La hoja de hechos para el asesor está preparada |
| Llaves de seguridad FIDO2 para las cuentas críticas | 60 euros | Dos llaves |
| Hardware mínimo de pruebas: un Android con NFC y placas | unos 170 euros | El móvil puede ser el que ya se tenga |
| **Total sin seguro** | **1.130 a 1.530 euros** | |
| Seguro de responsabilidad civil, opcional al primer cliente que lo pida | 199 a 295 euros al año | Weecover (R); prima mínima viable, NV |
| **Total con seguro** | **1.330 a 1.825 euros** | |

**Gasto mensual.** Cuota de autónomo con tarifa plana, unos 80 euros; gestoría, 35; Supabase, 22,50; programa de facturación, de 0 a 10. En total, unos 140 euros al mes. Con dos empresas de 25 personas en el plan Completo (130 euros al mes cada una, 260 en total) los ingresos cubren ese gasto mensual con margen.

**Qué se difiere hasta que haya ingresos.** El revisor humano de seguridad, la prueba de intrusión, el registro de marca y la ola 2 del abogado (laboralista, ausencias y nómina). Ninguno de los tres presupuestos pedidos cuesta nada por pedirlo: los borradores están en el correo del propietario sin enviar.

**Pérdida máxima aceptada en este arranque.** Unos 1.800 euros puntuales y unos 140 por mes de permanencia, frente a 4.836 euros del plan anterior a seis meses. Si a los seis meses no hay dos empresas dispuestas a pagar, el gasto fijo se pausa y se decide con los datos.

## 5. Cómo se hace un piloto que se pueda facturar

Hay tres caminos y la decisión es del propietario con la gestoría, el abogado y lo que diga el SEPE:

1. **Carta de pedido ahora, factura el día del alta.** Se firma con cada empresa un pedido con precio, plazo de 90 días y condiciones, y se emite la primera factura cuando exista el alta. Es el camino más rápido y no obliga a nada antes de tiempo.
2. **Autónomo primero.** El alta como autónomo es rápida (días) y permite facturar desde ese día. Es lo más barato y se puede ceder a una sociedad más tarde. Hay que decidir con el abogado cómo ceder contratos y marca.
3. **Sociedad desde el principio.** Más cara y lenta, y más limpia para clientes medianos. Se elige si la demanda ya lo justifica.

**Pregunta para la gestoría antes de dar ningún paso.** Si se va a pedir el pago único de la prestación por desempleo, el SEPE suele exigir solicitarlo **antes** de iniciar la actividad (NV). Dar de alta o facturar antes de esa solicitud podría perder esa opción. Es la primera pregunta de la lista de diez que están en `DECISION_DEL_TITULAR_AUTONOMO_O_SOCIEDAD.md`.

## 6. Cuándo dejar de ser delgado

Se sube al plan completo de `PRESUPUESTO_DE_INVERSIONES.md` cuando se cumple cualquiera de estas cuatro condiciones: un cliente exige por escrito el seguro, la prueba de intrusión o la ISO 27001 para firmar; se activa la nómina o la firma; se superan unas 200 personas trabajadoras en total; o los ingresos mensuales cubren el gasto del siguiente escalón. Hasta entonces, el arranque delgado es suficiente y el riesgo está acotado a la cifra que acepte el propietario.

## 7. Pendientes del propietario

1. Elegir entre los tres caminos de la sección 5, con la respuesta de la gestoría sobre el SEPE.
2. Enviar o no los tres borradores de presupuesto que están en su correo, y a quién.
3. Aceptar la pérdida máxima de la sección 4.
