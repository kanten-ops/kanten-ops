# Hardware propio: qué es ser fabricante y cómo se puede escalar

Fecha: 19-12-2026. Pregunta del propietario: si puede proveer y construir hardware, qué se considera ser creador o fabricante, qué porcentaje de construcción por partes y ensamblado propio permite considerarlo suyo, si hay algún modelo que no lo permita, y si esto mejora la garantía y la calidad del servicio.

**Marcas.** Todo lo de este documento es conocimiento general del equipo y no se leyó en el texto oficial, salvo donde se indica (NV). Es un borrador de trabajo para el abogado y para un organismo de ensayos. No es asesoramiento. Lo que se lee en `docs/guias/NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md` (RAEE, pilas y baterías, garantías) sigue valiendo como punto de partida y allí consta qué se leyó en el BOE.

## 1. Respuesta corta

Sí, se puede diseñar, ensamblar y vender hardware propio. No está prohibido por ningún modelo de negocio de OpskrOn. Lo que cambia es el papel legal: quien pone un producto en el mercado con su nombre o su marca pasa a ser **fabricante**, con las obligaciones que eso trae. **No existe un porcentaje mínimo de piezas propias** que decida quién es fabricante. Lo que decide es quién lo diseña o lo hace diseñar, quién lo comercializa con su nombre o marca y quién lo modifica de forma sustancial.

## 2. Qué se considera fabricante (NV)

En el marco europeo de productos, es fabricante quien fabrica un producto, o lo hace diseñar o fabricar, y lo comercializa con su nombre o con su marca. Por eso:

- Si una fábrica ajena lo hace con tu diseño o con tu logotipo (marca blanca, OEM u ODM), **tú eres el fabricante** a efectos legales, aunque no pongas ni una pieza.
- Si compras componentes ya certificados (una tableta, un módulo lector) y los integras en un producto nuevo que vendes con tu marca, **tú eres fabricante del producto final**. La certificación de los componentes no te exime de la del conjunto.
- Si revendes un equipo de otra marca sin cambiarlo, eres **distribuidor**: verificas que lleva el marcado y la documentación, pero no eres el fabricante.
- Si modificas de forma sustancial un equipo ajeno (otra función, otro uso previsto, otro firmware que cambia su cumplimiento), puedes pasar a ser fabricante.

Los porcentajes que sí existen son otros: el **origen aduanero** («Made in») se decide por la última transformación sustancial o por reglas de valor añadido de cada acuerdo comercial. No define quién es el fabricante y no hay que confundirlo con él.

## 3. Niveles posibles, de menos a más obligación

| Nivel | Qué es | Papel legal probable (NV) | Obligaciones principales | Efecto en garantía y calidad |
|---|---|---|---|---|
| 1. Reventa de equipos de terceros (hoy) | Tabletas, PDAs y terminales de marca, con la garantía del fabricante | Distribuidor | Comprobar marcado y documentación, trazabilidad, atender reclamaciones | La garantía es la del fabricante; el control de calidad no es tuyo |
| 2. Preconfiguración con tu servicio | Se compran las piezas, se instala la app, se registran en OpskrOn y se programan las etiquetas con tus claves. La marca de los equipos sigue siendo la del fabricante | Distribuidor que presta un servicio, siempre que no pongas tu marca en el aparato | Las del nivel 1 más la responsabilidad por la parte de servicio y de claves | Mejora el servicio de arranque; la garantía física sigue siendo del fabricante |
| 3. Producto propio sencillo y pasivo | Placa antimetal o tarjeta con etiqueta NTAG 424 DNA y soporte con tu marca y tu QR | Fabricante del conjunto (NV: una etiqueta pasiva puede tener menos carga regulatoria que un equipo activo, a confirmar) | Seguridad general del producto, trazabilidad, instrucciones, etiquetado; comprobar si entra en RAEE y en radiocomunicaciones | Control total del lote, de la programación de claves y de la reposición; garantía propia y uniforme |
| 4. Producto propio activo | Terminal con lector, pantalla y batería con tu marca, aunque lo construya una fábrica ajena | Fabricante con todo: marcado CE, compatibilidad electromagnética, radiocomunicaciones, seguridad eléctrica, restricción de sustancias, residuos de aparatos y baterías, ciberresiliencia | Expediente técnico, declaración de conformidad, ensayos en laboratorio, registro como productor, seguro de producto, actualizaciones de seguridad durante años | Mayor control de calidad, firmware y reposición; también mayor coste y responsabilidad |

## 4. Qué hay que hacer para fabricar, por partes (NV)

1. **Marcado CE y expediente técnico** con las directivas y reglamentos aplicables según el producto: radiocomunicaciones si emite o recibe, compatibilidad electromagnética, seguridad eléctrica, restricción de sustancias peligrosas.
2. **Seguridad general de los productos** y **responsabilidad por productos defectuosos** (la directiva nueva ya está en transposición): trazabilidad, avisos, retirada y seguro.
3. **Residuos de aparatos eléctricos y electrónicos** y **pilas y baterías**: registro como productor, sistema de gestión y financiación de la recogida, etiquetado. El agente de las guías leyó en el BOE el RD 110/2015 y el RD 106/2008 (V, `docs/guias/NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`); la aplicación a un producto propio es NV.
4. **Ciberresiliencia** para productos con elementos digitales: seguridad desde el diseño, gestión de vulnerabilidades, actualizaciones y notificación desde el 11-09-2026 (V en las páginas de la Comisión, pregunta N101).
5. **Registro industrial** del fabricante en España y registro de productor de aparatos (NV).
6. **Colombia y otros países:** cada país tiene su régimen de homologación eléctrica y de equipos de radio. Se estudia con el abogado local antes de vender allí (NV).

## 5. ¿Hay algún modelo de negocio que no lo permita?

No hay un modelo de OpskrOn que impida ser fabricante. Lo que sí hay son tres límites:

- Con el modelo actual (D-106: equipos de terceros con la garantía de su fabricante, sin marca propia) no eres fabricante y no tienes esas obligaciones. Si pones tu marca en un aparato, cambias de papel.
- El alquiler con permanencia, la custodia y el borrado remoto siguen igual, pero el hardware propio alquilado te hace responsable de su seguridad y de su reposición.
- Si algún día un sector (por ejemplo seguridad privada) exige equipos homologados, el producto propio debería cumplirlo. En el control horario y los quioscos no consta (NV).

## 6. ¿Mejora la garantía y la calidad del servicio?

Sí, y también eleva el riesgo. Ventajas: control del lote y de la programación de claves de fábrica, una garantía uniforme, reposición propia, firmware alineado con la app, mejor margen. Costes: ensayos y expediente, seguro de producto, stock de reposición, atención de reclamaciones, actualizaciones de seguridad durante años, financiación de la recogida de residuos. Hoy un fundador solo no debería asumir eso en equipos activos.

## 7. Camino recomendado

1. **Ahora:** niveles 1 y 2, que ya están en el modelo. Las etiquetas se compran a proveedores con las claves de OpskrOn y el servicio de provisión remota evita enviar nada al extranjero.
2. **Después, con volumen y presupuesto:** nivel 3, la placa o tarjeta propia, que es sencilla, pasiva, y da control de calidad, marca y margen sin los costes de un aparato activo.
3. **Mucho más adelante:** nivel 4, solo si hay cientos de unidades por año, un socio fabricante serio y presupuesto de ensayos y seguro.

## 8. Preguntas para el abogado y para el organismo de ensayos

1. Si la placa antimetal con etiqueta NTAG 424 DNA y soporte con marca propia es producto con elementos digitales a efectos del Reglamento de Ciberresiliencia y si le aplica la normativa de radiocomunicaciones y de residuos de aparatos.
2. Si preconfigurar equipos ajenos con software y claves propios te convierte en fabricante.
3. Si basta con poner el nombre de OpskrOn en una etiqueta del embalaje sin marcar el aparato.
4. Qué cambia en Colombia para un producto fabricado o ensamblado por OpskrOn y vendido allí.
5. Qué seguro de producto cubre el nivel 3 y cuánto cuesta (NV).
6. Plazos y costes de ensayo de un terminal propio con un laboratorio acreditado (NV).

Estas preguntas se añaden al paquete del abogado cuando se decida pasar del nivel 2.

## 9. Nivel 3 desde ya: riesgo, margen y solidez sin subir precios (19-12-2026)

Pregunta del propietario: si lograr el nivel 3 y proyectarlo desde ya es realmente un riesgo, qué margen financiero tiene y si se puede mostrar más solidez sin elevar precios. Los costes de partida son los del repositorio (`MODELO_HARDWARE_Y_LICENCIAS.md`); los costes propios futuros son supuestos (NV) hasta tener presupuestos.

**Corrección a la sección 7.** El nivel 3 no necesita esperar a tener volumen. Un lote piloto de 50 placas cuesta del orden de 206 euros con los costes actuales (50 por 4,12). Lo que sí exige volumen es cualquier utillaje propio, como un molde de soporte, y eso se decide con presupuestos reales. Se proyecta y se construye ya: diseño de la placa, número de serie y QR grabados, ficha técnica, hoja de instalación y pedido de presupuestos de 50, 500 y 1.000 unidades.

**Margen.** Hoy la placa antimetal con soporte y QR cuesta 4,12 euros y se vende a 10,50, es decir, 6,38 euros de margen bruto por unidad, el 61 %. Cada euro que baje el coste por diseño propio sube el margen en un euro con el mismo precio:

| Coste propio (NV) | Margen por placa | Margen sobre precio |
|---|---|---|
| 4,12 € (hoy) | 6,38 € | 61 % |
| 3,50 € | 7,00 € | 67 % |
| 3,00 € | 7,50 € | 71 % |
| 2,50 € | 8,00 € | 76 % |

**Peso real en las cuentas.** Es una línea pequeña. En el ejemplo de limpieza con 5 sedes y 20 placas, el margen de las placas es de 127,60 euros una sola vez, mientras que la suscripción de una empresa de 25 personas aporta 130 euros al mes, 1.560 al año: las placas pesan alrededor del 8 % del primer año de ese cliente. El valor del nivel 3 es de control de calidad, de marca y de permanencia del cliente (una placa con la marca y las claves del servicio es más cara de abandonar), no de margen.

**Riesgos financieros reales.**
- Costes fijos de ser fabricante, aún sin cotizar: seguro de producto, comprobaciones de normativa, impresión de etiquetas. Punto de equilibrio: `placas al año = costes fijos anuales / ahorro por placa`. Ejemplo ilustrativo, no un dato: con 600 euros de costes fijos y 1,50 euros de ahorro por placa, hacen falta 400 placas al año.
- Caja inmovilizada: 1.000 placas a 4,12 son 4.120 euros de stock parado, y menos si el coste baja.
- Fallos de lote: una placa defectuosa con la marca propia es una reclamación propia. Con una tasa supuesta del 3 %, la reposición cuesta unos 0,12 euros por placa vendida, que cabe holgadamente en los 6,38 de margen (supuesto, se mide con el lote piloto).
- Marca: antes de grabar OpskrOn en miles de placas conviene buscarla y registrarla (pendiente 46). El dominio `.com` ya va grabado por diseño.

**Qué riesgo legal tiene proyectarlo.** Proyectar, diseñar y pedir presupuestos no obliga a nada. El cambio de papel a fabricante ocurre al vender placas con marca propia. Lo que se debe confirmar antes de esa venta va a pendientes con alerta (47) y a las preguntas del abogado, sin frenar el diseño.

**Más solidez sin subir precios.** Se puede, con cosas que no cuestan casi nada y que el cliente ve y toca:
1. Número de serie y lote por placa, con QR que abre la comprobación de la lectura firmada que ya existe. Da trazabilidad y sirve de evidencia para la ISO 9001 y la 27001 más adelante.
2. Garantía escrita de reposición por defecto de fabricación, con coste absorbido por el margen (pendiente 49).
3. Embalaje con la marca, ficha técnica y hoja de instalación.
4. Servicio de arranque con las claves programadas por OpskrOn, que ya está en el modelo.
5. Mantener el precio de 10,50: el margen sube por menor coste, no por mayor precio.

Nada de esto se anuncia en lo público hasta que exista y esté verificado. Las decisiones de precio y de compra siguen siendo del propietario.
