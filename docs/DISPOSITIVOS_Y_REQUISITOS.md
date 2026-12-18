# Dispositivos admitidos y requisitos generales del negocio

Versión 0.1, 25 de noviembre de 2026, borrador. Reúne qué dispositivos sirven para OpskrOn, con qué condiciones, y qué necesita una empresa cliente para poder usarlo. Marcas: [V] leído en la fuente, [R] fuente secundaria, [NV] sin verificar o propuesta de OpskrOn. Lo que no ha sido probado en un aparato real lleva [NV]. Este documento se entrega al propietario junto con la documentación del kit del cliente, en la subetapa 1.8 del plan de la fase 1, o antes si lo pide.

**Cómo leer este documento.** Ningún aparato de esta lista es una dependencia de OpskrOn. Cada uno es una modalidad de captura, un camino por el que llega al sistema la evidencia de que alguien estuvo en un lugar, y cada modalidad declara el nivel de garantía que alcanza. El núcleo recibe eventos de cualquier modalidad por una interfaz común y no sabe qué aparato los produjo. Si un aparato no sirve, o desaparece del mercado, se apaga esa modalidad y el resto sigue. Los mínimos que se anotan abajo, por ejemplo los del iPhone, dicen qué modalidad se puede ofrecer con ese aparato y no lo que el sistema necesita para funcionar (D-022).

## 1. Respuesta corta: ¿sirve una tableta Android?

Sirve si el modelo exacto trae NFC integrado y se usa con Chrome. Muchas tabletas Android económicas no llevan NFC, de modo que hay que mirarlo en la ficha del modelo y no dar por hecho que lo tiene por ser Android. En el móvil o la tableta se comprueba en los ajustes: si existe la opción NFC, el aparato lo tiene. Con la tableta Apple no se puede leer la placa NFC: las tabletas de Apple, hasta donde se sabe, no incorporan lector NFC [NV]. La tableta Apple sí sirve para ver los paneles de supervisor y administrador y para escanear el QR con la cámara.

## 2. Qué dispositivo sirve para cada uso

| Uso | Dispositivo | ¿Sirve? | Condición | Marca |
|---|---|---|---|---|
| Fichar con la placa NFC | Móvil Android con NFC | Sí | Chrome, porque la lectura web de NFC solo funciona en Chrome para Android | [R] |
| Fichar con la placa NFC | Tableta Android con NFC | Probablemente | Comprobar el NFC del modelo exacto. No está probada con placas reales | [NV] |
| Fichar con la placa NFC | iPhone | Con límites | Desde el iPhone XS el sistema lee la placa en segundo plano y abre su dirección en Safari, no en la aplicación instalada. Del iPhone 7 al X, con iOS 14 o posterior, la lectura está en el Centro de Control. Con aplicación nativa mejora, lo que queda para la etapa E2 | [R, ShopNFC, página «NFC y iPhone», leída el 26-11-2026] |
| Fichar con la placa NFC | Tableta Apple | No | No lee NFC | [NV] |
| Fichar con QR fijo, el método de respaldo | Cualquier móvil o tableta con cámara y navegador | Sí | Es el método que cubre al iPhone y a quien no tiene NFC. Garantía menor que la placa | [R] |
| Paneles de supervisor, dispatcher y administrador | Ordenador, tableta o móvil con navegador actual | Sí | La compatibilidad exacta se fija en la subetapa 1.7 | [NV] |
| Preparar las placas, solo OpskrOn | Lector de provisión, el uTrust 3700 F o el ACR1252U | Por probar | Ninguna ficha leída nombra el NTAG 424 DNA entre los chips compatibles | [V] |

Terminales profesionales con NFC que aparecen en el estudio de hardware, como referencia y no como recomendación [V, fichas leídas el 24-11-2026]: Samsung Galaxy XCover7 Enterprise Edition, Samsung Galaxy Tab Active5 5G Enterprise Edition, Sunmi L3, Sunmi M3, Sunmi CPad de 11 pulgadas y Chainway P100 BC. Ninguno forma parte de la fase 1.

## 3. Requisitos mínimos propuestos para los dispositivos

Son propuestas de producto que se validan con pruebas propias en aparatos reales y, más adelante, con clientes, y por eso llevan [NV].

- **NFC.** Integrado y comprobado en la ficha del modelo exacto.
- **iPhone.** Para fichar con placa, propuesta de mínimo: iPhone XS o XR en adelante, con lectura en segundo plano, o iPhone 7, 8 y X con iOS 14 o posterior y la lectura activada en el Centro de Control. El iPhone 6 y los anteriores no leen placas y usan el QR. La placa debe dar su mensaje en formato NDEF. Fuente: ShopNFC, página «NFC y iPhone» [R]. Sin probar en un aparato real [NV]. La generación del iPhone SE con lector no está comprobada. El teléfono del propietario es un iPhone 17, que cumple el mínimo de iPhone XS o posterior [R].
- **Sistema.** Android 10 o superior, con parches de seguridad vigentes, en terminales fijos y PDAs. Chrome actualizado en los móviles.
- **Batería.** Autonomía que cubra el turno completo con pantalla y NFC. En terminales de mano, batería sustituible.
- **Protección al agua y al polvo.** Grado IP54 en interior, IP65 donde se limpia con agua e IP67 o superior en exterior.
- **Golpes.** IK07 en zonas de paso e IK08 en acceso público, para soportes y cubiertas de pared.
- **Temperatura.** El chip de la placa trabaja de -25 a 70 °C [V]. En exterior hace falta un componente que cubra el sol y el frío del lugar.
- **Alimentación.** En terminales fijos, cargador continuo de tipo certificado o alimentación por cable de red (PoE).

## 4. Requisitos generales del negocio

### 4.1 Lo que debe tener o hacer la empresa cliente

- **Contrato de encargo de tratamiento** firmado, y una lista de subencargados, antes de usar datos reales. Lo prepara el abogado (aprobación 11 del plan).
- **Texto informativo** para los trabajadores y comunicación a su representación legal, antes de empezar. Trabajadores voluntarios y con consentimiento en el piloto.
- **Acta de préstamo del hardware** firmada, porque el piloto va en préstamo.
- **Administradores designados** por la empresa. Los administradores usan segundo factor de acceso.
- **Registro actual de jornada en paralelo.** El piloto no sustituye al registro legal de la empresa y corre al lado de su método actual.
- **Datos de partida:** sedes, zonas, lista de trabajadores en un archivo y, por sede y día de la semana, quién debe estar presente.
- **Una alternativa al móvil personal** para quien no quiera o no pueda usarlo, que el plan difiere a la etapa E2. Mientras tanto la participación es voluntaria.
- **Lugares donde colocar placas:** superficie limpia y seca, sin pintura gruesa ni metal bajo la placa salvo que sea un disco antimetal. De 45 a 60 minutos de instalación en un centro pequeño y hasta 24 horas de curado antes de la prueba final [NV].
- **Móviles con NFC y Chrome** en el personal que ficha con placa, o QR como respaldo.

### 4.2 Lo que necesita OpskrOn para poder ofrecerlo

- **Entidad jurídica, dominio dedicado a las placas y política de custodia de claves** escritos, antes de grabar placas de producción (aprobación 10).
- **Revisión técnica humana** de lo crítico, con una persona independiente de los agentes (aprobación 6).
- **Proyecto de base de datos de pago propio de la empresa** antes de cualquier dato real, tras comprobar el coste por escrito (aprobaciones 3 y 12).
- **Abogado y laboralista** para el contrato de encargo, el texto informativo, el borrado de datos frente al libro de eventos y la validez del informe de presencia.
- **Alojamiento de la aplicación en la UE,** que ya está aprobado.

## 5. Qué falta confirmar

- **Lector candidato ACR1555U** (ShopNFC, referencia LS-ACR1555U, 95,00 euros, 83,60 euros por unidad desde 10, leído el 26-11-2026 [R]). Funciona por Bluetooth 5.2 con cifrado AES-128 y por USB-C, con PC/SC y USB CCID, y declara compatibilidad con iPadOS 16 o posterior. Podría servir para que una tableta Apple lea placas, pero solo con una aplicación nativa, porque su emulación de teclado entrega solo el UID, que se puede copiar. La ficha no nombra el NTAG 424 DNA, y declara ISO 14443 tipo A, que es el protocolo del chip [NV]. No se compra. Se incluye en la consulta al vendedor de D-016, con dos preguntas: si trabaja con el NTAG 424 DNA incluida su autenticación, y si el fabricante ofrece un kit de desarrollo para iOS.
- Que una placa NTAG 424 DNA, con su mensaje de autenticación dinámico, funciona al tocarla con un iPhone. La página de ShopNFC dice que el iPhone admite los chips NFC Forum de tipo 1 a 5, con NTAG entre ellos, pero no nombra el NTAG 424 DNA ni su firma por toque. Fuente comercial y centrada en iOS 13 y 14, sin versiones posteriores [R]. La lectura del UID que menciona vale para aplicaciones nativas, no para Safari, y OpskrOn no se apoya en el UID, porque se puede copiar. Si el mensaje dinámico llega al servidor como dirección al tocar el iPhone, el iPhone podría fichar sin aplicación [NV, inferencia de OpskrOn]. Se prueba con un iPhone real y una placa real antes de prometerlo.
- Que los lectores de provisión admiten el NTAG 424 DNA y su autenticación.
- Que los chips llegan con las claves de fábrica.
- Que el Android del propietario tiene NFC, y qué móviles usará cada cliente.
