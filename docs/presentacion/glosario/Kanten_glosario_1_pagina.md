# Glosario de OpskrOn en una página

## Palabras del trabajo de campo

* **Fichaje.** Registrar la hora de entrada y de salida de un trabajador. «Fichar» es hacerlo. Viene de las antiguas fichas de los relojes de control.
* **Registro de jornada.** Obligación legal en España de anotar cada día cuándo empieza y termina la jornada de cada persona (artículo 34.9 del Estatuto de los Trabajadores).
* **Ronda y punto de control.** La ronda es un recorrido por lugares fijos, en orden y a tiempo. Cada lugar es un punto de control donde se toca una placa o se escanea un código.
* **Turno y cuadrante.** El turno es el horario de una persona. El cuadrante es la tabla que reparte los turnos entre todas.
* **Parte.** Informe corto de un trabajo hecho: qué, dónde, cuándo y con qué fotos.
* **Acta.** Documento firmado que deja constancia de un trabajo o de una revisión.
* **Orden de trabajo.** Encargo de una tarea que pasa por estados, de solicitada a cerrada.
* **Pliego.** Documento de una licitación pública con lo que se exige a quien presta el servicio.
* **Contrata y cliente final.** La contrata es la empresa que presta el servicio. El cliente final es quien lo recibe y lo paga.
* **Sede o centro.** Cada lugar de trabajo de un cliente.
* **Pase temporal.** Acceso por horas para quien cubre a otro con urgencia, con quién lo autorizó anotado.

## Lo que ofrece OpskrOn

* **Línea (L1 a L6).** Cada servicio que se vende: presencia y jornada, rondas, órdenes y mantenimiento, turnos, visitantes y seguridad.
* **Modelo de captura (A a H).** La manera de obtener la prueba: QR fijo, QR que cambia, placa NFC con móvil, terminal con tarjeta, ancla local, señales externas, puente de cuadrilla y terminal rugerizado.
* **Nivel de garantía (G1 a G5).** Cuánta confianza da un registro según cómo se obtuvo. Cuanto más alto, más difícil de falsear.
* **Evidencia.** Conjunto de datos que prueba que algo ocurrió.
* **Informe de presencia.** Documento que resume quién estuvo, cuándo y con qué nivel de garantía.
* **Cliente o tenant.** Cada empresa que usa OpskrOn, con sus datos separados de las demás.
* **Política.** Reglas que configura el cliente: métodos aceptados, pausas y avisos.
* **Piloto.** Prueba real con pocos clientes antes de vender de forma general.

## La tecnología

* **NFC y placa NFC.** Tecnología de contacto cercano, como el pago sin contacto. La placa es una etiqueta fija en la pared que el móvil lee.
* **NTAG 424 DNA.** Chip de la placa. Genera un mensaje distinto en cada toque.
* **Contador.** Número del chip que solo sube. Un mensaje con un contador repetido se rechaza.
* **CMAC.** Código que prueba que el mensaje lo creó esa placa. Es un código simétrico, no una firma con no repudio.
* **Libro de eventos.** Registro de solo añadir: nada se edita ni se borra.
* **Hash.** Huella digital de un dato. Si el dato cambia, la huella cambia.
* **Sello de tiempo.** Huella fechada por un tercero que prueba que existía antes de un momento dado.
* **Sin red.** Funciona sin conexión. El evento espera cifrado en el móvil y se envía al volver la red.
* **PWA.** Aplicación web que se instala desde el navegador, sin tienda de aplicaciones.
* **Contenedor nativo.** Aplicación instalada en el móvil. Permite lo que una PWA no puede, como atestar el dispositivo.
* **Atestación de dispositivo.** Comprobación de que el móvil es genuino y no está manipulado.
* **Modo kiosco y MDM.** Bloquear un dispositivo a una sola aplicación y gestionar muchos a distancia.
* **Biometría.** Huella o rostro. OpskrOn no la usa por defecto.
* **API y exportación.** Conexión con otros programas, por ejemplo con la nómina del cliente.
* **Aislamiento entre clientes.** Regla de la base de datos que impide ver datos de otro cliente.
* **SaaS.** Software que se alquila por internet.

## Normas y mercado

* **RGPD y LOPDGDD.** Normas europea y española de protección de datos personales.
* **AEPD.** Autoridad española de protección de datos.
* **PRL y CAE.** Prevención de riesgos laborales y coordinación de actividades entre empresas.
* **Ley 5/2014.** Ley de Seguridad Privada. Reserva ciertas actividades a empresas autorizadas.
* **Central receptora de alarmas.** Centro que recibe y atiende alarmas. Es una actividad regulada.
* **Empresa conservadora.** La autorizada para mantener ascensores.
* **GMAO o CMMS.** Programa para gestionar el mantenimiento.
* **V, R, NV.** Marcas de confianza. V es leído en una fuente oficial, R es fuente secundaria y NV es sin verificar o propuesta.
