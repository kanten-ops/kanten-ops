# Fichap, Trowel y TrackingTime: tres fichas de competidores

Lectura del 29-11-2026 de las páginas principales (`https://fichap.com/`, `https://trowelapp.com/`, `https://trackingtime.co/`) con curl, sin crear cuentas ni rellenar formularios. Las cifras y afirmaciones de cada empresa son «declara» y quedan NV. No se probó ningún producto. Las grafías que dio el propietario son estas tres; las anteriores (fichad, trowelaap, trankinghtime) no existen.

## 1. Fichap (fichap.com), control horario para equipos operativos

Producto en español, portugués e inglés con versiones para México y Portugal, orientado a «pymes de hasta 200 personas» y a equipos operativos por sede. Declara más de 500.000 personas que registran su jornada cada día, más de 1.000 empresas activas y 97 % de NPS entre colaboradores (NV).

Funciones que presenta: marcación digital con **FaceID, GPS y QR desde el celular, también sin conexión**; biometría con lectores Hikvision; geolocalización y geocerca; planificación de turnos; flujo de aprobaciones; reportes; permisos y vacaciones con saldos; **órdenes de trabajo** asignadas y cerradas desde el celular; y un **motor de reglas visual** («cuando termina la jornada, si hubo horas extra, entonces avisa al líder») con flujos y fórmulas sin programar, con versiones numeradas, validar, probar, guardar, publicar y un **«modo sombra»** que permite probar una regla antes de aplicarla. También muestra un «pulso diario» de ánimo y una pantalla que estima el **riesgo de salida de una persona con porcentaje y fecha estimada**, que choca con la política de OpskrOn de no evaluar ni predecir a trabajadores (D-054).

Qué aprender (consejo): el motor de reglas visual con versiones, validación, prueba y modo sombra confirma la dirección de «reglas como datos versionados» (D-057 empieza con formulario mínimo) y aporta una idea concreta para OpskrOn: **ejecutar una regla nueva en modo sombra**, calculando su efecto sobre eventos reales de prueba sin aplicarlo, antes de publicarla. Es la competencia más cercana en reglas y en operaciones por sede, con órdenes de trabajo. No copiar el pulso de ánimo ni el riesgo de salida.

## 2. Trowel (trowelapp.com), gestión de obra con registro horario

No es un competidor directo: es un software de gestión de obra para constructoras, direcciones de obra, multiservicios, reformas, piscinas y jardinería, con presupuestos, compras, control de costes, facturación y certificaciones, actas de obra y control de calidad, y un bloque de **gestión del tiempo** con planificación, registro horario, vacaciones y ausencias, partes de trabajo e informe de horas. Declara más de 5.000 profesionales, más de 16.000 proyectos y 5,0 sobre 5 en Google (NV). Su mensaje central es proteger el margen de cada obra con la información en un solo sitio, con una demo gratuita de 45 minutos.

Qué aprender (consejo): es el ejemplo de un competidor **vertical** que incluye el fichaje como un módulo más dentro de otro producto. Confirma que en construcción y multiservicios el fichaje se vende unido al parte de trabajo y al coste de la obra, y que OpskrOn L3 (órdenes y mantenimiento) debe poder exportar horas por orden de trabajo. Su sector de multiservicios y reformas coincide con servicios de campo.

## 3. TrackingTime (trackingtime.co), tiempo para empresas que venden horas

Producto en inglés para agencias, consultoras y servicios profesionales: registro de horas por proyecto, hojas de horas con aprobación, retainers, facturación, ausencias, tarjetas de tiempo para nómina y reportes, con integraciones (entre ellas Factorial), cuatro formas de registrar (incluida una automática por actividad) y «AI Employees». Declara más de 15.000 equipos, 4,4 sobre 5 en G2 y un plan gratuito (NV). El flujo que describe es **registrar, aprobar y cerrar**: las entradas se revisan y se bloquean, y ese mismo dato alimenta factura, nómina e informes al cliente.

Qué aprender (consejo): no es un competidor de campo ni de evidencia, pero su flujo «registrar, aprobar, cerrar el periodo» es la misma lógica que OpskrOn necesita para variables de nómina y cierre de periodo (D-057), y su idea de bloquear lo aprobado encaja con el libro que no se altera. Su modo de registro automático por actividad no encaja con los suelos de OpskrOn.

## 4. Resumen para el alcance

Entra como idea al alcance: **modo sombra para reglas nuevas** (`ALCANCE_COMPLETO.md`), horas por orden de trabajo exportables, y cierre de periodo con aprobación y bloqueo. No entran el riesgo de salida ni el pulso de ánimo, ni el registro automático por actividad.
