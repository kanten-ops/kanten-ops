# Visión de hardware: la escalera completa

Versión 0.1, 26 de noviembre de 2026, borrador. El propietario señaló que atarse al piloto limita la previsión de hasta dónde puede llegar OpskrOn. Este documento ordena el hardware por horizontes de producto y no por lo que necesita el piloto. No repite el estudio: se apoya en `docs/estudios_sector/hardware_estudio_exhaustivo.md` y en `docs/descubrimiento/K_modelos_de_propiedad.md`. Marcas: [V] leído en la fuente, [R] documento del repositorio, [NV] propuesta de OpskrOn sin comprobar.

## 1. Idea central

El producto no se construye pensando en un piloto. La primera prueba con aparatos reales responde a una sola pregunta, si la placa y el móvil funcionan juntos, y cuesta unos 200 euros de hardware (D-016). El producto responde a otra: qué nivel de garantía y de aparato necesita cada tipo de cliente. Por eso se separan los horizontes. Cada uno tiene su propio criterio de entrada, y ninguno depende de que exista un piloto.

## 1 bis. El aparato es una modalidad, no una dependencia

Esto va más allá del piloto: ningún aparato fija el techo ni el suelo del sistema. El iPhone, el Android, la tableta, la PDA, el terminal fijo, el quiosco, el nodo local y los que aún no existen son modalidades de captura que entran por una misma interfaz y declaran su nivel de garantía. Un cliente combina las que quiera y apaga las demás con los interruptores de `INTERFACES_POR_PERFIL.md`. Para que sea cierto en el código, el contrato del evento no lleva campos propios de un aparato (D-022).

## 2. Los cuatro horizontes

| Horizonte | Qué es | Garantía | Aparatos | Quién lo paga | Estado |
|---|---|---|---|---|---|
| H0, prueba de protocolo | Comprobar placa, lectores y móviles reales | Sin medir | Placas y dos lectores comprados (D-016), móviles del propietario | OpskrOn | Aprobado |
| H1, reventa y alquiler certificado | Ofrecer aparatos de terceros ya certificados, con contrato de custodia | G3 a G4 | Móviles y tabletas Android con NFC, PDAs, terminales fijos con NFC y escáner, lectores | Cliente, o alquiler | A probar con aparato real antes de ofrecer [NV] |
| H2, componente propio sobre piezas de terceros | Placa personalizada fabricada por un tercero y nodo de ancla local definido por OpskrOn | G5 | Nodo del centro con almacenamiento cifrado y reloj fiable, placa con antimanipulación | Cliente | Por definir. No se encontró ningún nodo de ancla como producto [V, estudio 4.8] |
| H3, aparato propio | Terminal con marca de OpskrOn | G5 con atestación | Diseño propio | OpskrOn, con financiación | Sin fecha. Exige asumir obligaciones de fabricante [R] |

## 3. Qué aparatos caben en H1, con lo que ya se ha leído

Todos con la condición de que su NFC lea el NTAG 424 DNA con su firma y de que corra Chrome, algo que ninguna ficha leída confirma [V, estudio sección 10].

| Aparato | Uso previsto | Precio de listado leído | Nota |
|---|---|---|---|
| Móvil o tableta Android con NFC y Chrome | Fichar con placa, modelo C | 300 a 750 euros el terminal Android con NFC [V, estudio] | El móvil personal sigue siendo el camino sin coste |
| Sunmi V3 MIX | Recepción con impresora, quiosco de visitas, lista de evacuación impresa | Sin precio en la ficha leída | Trae servicios de Google, de modo que Chrome es probable [NV] |
| Datalogic Memor 12 | Puesto de trabajo duro con escáner, modelo H | 1.665 euros | Sin stock en la ficha leída. Caro frente a las alternativas de la sección 5 del estudio |
| Lector ACR1555U | Preparar placas y, con aplicación nativa, tabletas Apple | 95 euros, 83,60 desde 10 | Compatibilidad con NTAG 424 DNA sin confirmar [NV] |
| Terminales profesionales del estudio | Modelos D y H | De 299 a 743 euros según el estudio | Samsung XCover7, Tab Active5, Sunmi L3, M3 y CPad, Chainway P100 BC [V] |

## 4. Qué se decide ahora y qué después

**Ahora, porque condiciona lo que se construye.** El software no debe depender de un aparato concreto: la interfaz de métodos de presencia ya es intercambiable (D-019 y plan 7), de modo que sumar un terminal nuevo es un módulo y no una reescritura. Eso permite apuntar a H3 sin pagarlo hoy.

**Después, porque exige dinero, abogado o fabricante:**
1. Reventa o marca propia del hardware, que condiciona CE, directiva de equipos radioeléctricos, ciberresiliencia, garantía y la inscripción como productor. El estudio recomienda revender terminales y lectores y limitar la marca propia a la placa [R]. Esta decisión necesita consulta al ministerio competente y no se toma sin ella.
2. Definir o no el nodo de ancla local de H2, que solo compensa donde la exigencia máxima lo justifica [R].
3. Contenedor nativo para iPhone y atestación, con el criterio numérico de la proporción de iPhone en los clientes [R, estudio decisión 5].

## 5. Condiciones de paso entre horizontes

De H0 a H1: una placa real firma un toque, el servidor lo verifica y el aparato lo hace sin aplicación en cada modelo que se vaya a ofrecer. De H1 a H2: al menos un cliente pide garantía G5 y acepta pagar el nodo. De H2 a H3: demanda demostrada, declaración UE de conformidad y financiación, sin lo cual un aparato propio solo añade obligaciones.

## 6. Lo que este documento no es

No fija precios de instalación, de soporte ni de un nodo propio, porque ninguna fuente leída los da. Los horizontes y sus condiciones son propuesta de OpskrOn [NV] y no sustituyen la revisión de un abogado sobre la propiedad de los equipos (D-007).
