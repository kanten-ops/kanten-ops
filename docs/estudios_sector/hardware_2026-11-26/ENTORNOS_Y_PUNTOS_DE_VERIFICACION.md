# Entornos que OpskrOn puede abordar y puntos de verificación observados

26 de noviembre de 2026, borrador. El propietario pidió abordar todos los entornos que se pueda y aportó cinco fotografías de puntos de verificación reales. Marcas: [V] observación directa del propietario en las fotos, [R] documento del repositorio, [NV] inferencia de OpskrOn. No se copian las fotos al repositorio, porque muestran locales de terceros.

## 1. Lo que muestran las fotos

| N.º | Qué se ve | Qué enseña para OpskrOn | Marca |
|---|---|---|---|
| 1 | Una tableta de firma con pantalla y lápiz atado con cable, de la marca Wacom según su rótulo, en un mostrador de atención al público, tras una mampara de metacrilato, con un adhesivo con QR para hacer una pre-solicitud desde el móvil | Captura de firma en un puesto fijo, con el lápiz atado para que no se pierda, protegida y por cable. Sirve para firmar actas, consentimientos y recepciones. El QR adelanta el trámite desde el móvil del usuario. Modelo exacto no legible | V lo visible, NV el modelo |
| 2 | Un cartel de cartón con dos QR impresos, uno para descargar una aplicación y otro para escribir por WhatsApp, cubiertos con soportes de plástico transparente | Un QR fijo impreso es lo más barato y lo que todo el mundo entiende, y es nuestro método A, de garantía baja porque se puede fotografiar y reenviar. Un canal de mensajería como puerta de entrada es otra modalidad posible | V |
| 3 | A la salida de un supermercado, un poste con el rótulo «Escanea tu ticket para salir» y un pictograma de cómo presentarlo, junto a una columna con la marca eGate y una barrera de cristal con luz azul en el borde | Un punto de verificación con lector, barrera y luz de estado. Muestra tres cosas útiles: la instrucción es un dibujo y no un texto, la luz da respuesta inmediata, y el lector y la barrera pueden ser piezas separadas. Es la modalidad de acceso con barrera que la línea L5 podría usar | V lo visible, NV el funcionamiento interno |
| 4 y 5 | En la entrada del mismo local, un pórtico antihurto con un panel publicitario con QR, y una pantalla curva de plástico transparente protegiendo la base entre postes cromados | El QR se coloca sobre cualquier superficie del recorrido. La protección física, con postes y pantallas, forma parte del punto. Hay arañazos y desgaste por el tráfico, de modo que los soportes deben resistirlo | V |

**Lo que se desprende, como inferencia [NV]:** un punto de verificación real combina cuatro cosas, el lector o el QR, la protección contra golpes y vandalismo, la indicación visual para el usuario y la respuesta inmediata. Los aparatos baratos solos no resuelven las tres últimas, y esas tres son las que aparecen en el estudio como sin precio ni proveedor: soportes antivandálicos, indicadores y barreras.

## 2. Entornos que se pueden abordar

Se aborda todo lo que OpskrOn pueda cubrir con garantía y con las certificaciones del caso, sin descartar por coste. Quedan fuera por decisión del propietario la paquetería masiva y la logística de última milla [R, CLAUDE.md sección 1].

| Entorno | Ejemplos | Qué cambia para el hardware | Modalidades que encajan [NV] |
|---|---|---|---|
| Oficina y atención al público | Administración, bancos, mostradores | Firma en mostrador, QR previo, mamparas | Tableta de firma, QR, placa en puesto |
| Comercio y supermercado | Entradas y salidas, trastienda, almacén | Público mezclado con empleados, vandalismo, desgaste | Punto con lector y barrera, placa antimanipulación |
| Limpieza y servicios a edificios | Muchos centros pequeños con pocas personas | Coste por centro, placas baratas y móviles | Placa con móvil, QR |
| Industria y planta | Fábricas, talleres | Polvo, guantes, metal, ruido | PDA rugerizada, lector IP67, disco antimetal |
| Logística interior y almacén | Naves y muelles | Zonas sin cobertura, estantería metálica | PDA con escáner, balizas |
| Sanidad y residencias | Hospitales, clínicas | Desinfección diaria, privacidad, turnos | Placa sellada IP68, terminal fijo con tarjeta |
| Hostelería y turismo | Hoteles, restaurantes | Rotación alta, personal temporal | Pase temporal, placa con móvil |
| Obra y construcción | Obras, subcontratas | Exterior, polvo, cobertura escasa, personal cambiante | Geocerca, PDA, lector exterior |
| Exterior y espacios públicos | Parques, instalaciones deportivas, vías | Sol, lluvia, vandalismo, sin red | Placa IP68, GPS, nodo con batería |
| Mantenimiento técnico y activos | Rondas, inspección de instalaciones | Sótanos sin red, identificar activos | PDA con escáner, placas en activos |
| Seguridad y vigilancia | Rondas, puestos remotos | Trabajador solitario, emergencias | Dispositivo de trabajador, balizas, L6 con su puerta |
| Transporte y talleres | Cocheras, flotas | Vibración, lector en cabina | Lector fijo, placa en vehículo |
| Educación, cultura y eventos | Colegios, museos, recintos | Acreditaciones temporales, aforo | Pases temporales, QR, barrera |

Los entornos con atmósferas explosivas y los muy regulados, como los ascensores, exigen certificaciones específicas o un socio del sector antes de ofrecerse [R, PLAN_VERIFICACION sección 4].

## 3. Qué añade esto al estudio

Tres categorías del estudio de hardware quedan reforzadas y deben tener su propia ficha: tabletas de firma para puestos fijos, soportes y protecciones antivandálicas con indicación visual, y puntos de acceso con lector y barrera. Las tres entran en las peticiones de presupuesto y en la repetición de las búsquedas de mañana.
