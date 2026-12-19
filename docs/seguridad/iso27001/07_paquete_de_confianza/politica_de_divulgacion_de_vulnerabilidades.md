# Política de divulgación de vulnerabilidades de OpskrOn

> **Nota interna, retirar este bloque antes de publicar.** Este archivo contiene el texto público que irá en el sitio (desde la línea «Política de divulgación» hasta el final del apartado «Cambios de esta política») y un modelo de `security.txt`. **No se publica todavía.** Antes hay que cerrar estos puntos, que dependen del propietario o de terceros:
> 1. El buzón de seguridad y el alias `seguridad@opskron.com` no existen (pendiente 2 de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`). Publicar una dirección que no recibe correo es peor que no publicarla.
> 2. El titular legal no existe (pendiente 1). La política debe nombrarlo cuando exista.
> 3. Los plazos entre corchetes son propuestas del equipo (NV) y los aprueba el propietario.
> 4. El texto de puerto seguro para investigadores debe revisarlo el abogado: no puede excluir la aplicación de la ley penal ni los derechos de terceros. Se añade a las preguntas del abogado (pendiente nuevo de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`).
> 5. Un canal de recepción exige poder tratar y responder: debe existir P-05 y quien lo ejecute.
> 6. La página la añade el equipo del sitio en la rama de trabajo del sitio y se publica por orden del propietario. Esta tarea no tocó `sitio/`.
> 7. No se escribe en la página nada de lo que `CLAUDE.md` sección 9 prohíbe: ni certificaciones ni «en proceso de».
>
> **Marcas.** V: leído en el archivo del repositorio el 19-12-2026. R: conocimiento previo del formato `security.txt` de la RFC 9116, que no se ha vuelto a leer (el nombre y los campos obligatorios `Contact` y `Expires` son R). NV: propuesta sin verificar.

---

## Política de divulgación de vulnerabilidades

Versión 0.1. Fecha: [fecha de publicación, rellenar]. Titular del servicio: [razón social, rellenar].

En OpskrOn protegemos datos de empresas y de sus personas trabajadoras. Si encuentra un fallo de seguridad en nuestro servicio, queremos saberlo para corregirlo. Esta política explica qué sistemas cubre, cómo avisar y qué puede esperar de nosotros.

### Qué sistemas cubre

* El sitio informativo en `opskron.com`.
* La aplicación y la consola en `app.opskron.com`.
* Las funciones de servidor y la interfaz de datos que usa el producto.
* La aplicación nativa de OpskrOn cuando esté publicada en las tiendas.

### Qué queda fuera

* Los servicios de nuestros proveedores (base de datos, alojamiento, cobro, tiendas de aplicaciones). Avise directamente a ellos; si nos afecta, también a nosotros.
* La denegación de servicio, el envío masivo de peticiones y las pruebas de carga.
* La ingeniería social contra personas y las pruebas físicas.
* Los datos reales de clientes. Pruebe solo con cuentas y datos que sean suyos.
* Informes automáticos de un escáner sin prueba de un impacto real.
* Vulnerabilidades de programas de terceros sin impacto demostrable en OpskrOn.

### Cómo avisar

Escriba a **[seguridad@opskron.com]**. Si lo prefiere, puede cifrar el mensaje con la clave pública que se publica en [dirección de la clave, rellenar]. Incluya:

1. Qué ha encontrado y dónde.
2. Los pasos para reproducirlo.
3. El impacto que cree que tiene.
4. La versión o la fecha en que lo vio.

No incluya datos personales reales ni envíe copias de datos de otras personas. Si accedió a datos que no eran suyos sin querer, deje de explorar y cuéntenoslo.

### Qué puede esperar

Son plazos objetivo y no compromisos contractuales.

| Paso | Plazo objetivo |
|---|---|
| Acuse de recibo | [5 días laborables] |
| Valoración de la gravedad y primera respuesta | [10 días laborables] |
| Información sobre el avance de la corrección | Cada [15] días hasta cerrar |
| Corrección según gravedad | Crítica en [7 días]; alta en [14 días]; media en [30 días]; baja en [90 días] |

Si lo desea, le mencionaremos como autor del hallazgo una vez corregido. No ofrecemos recompensas económicas.

### Qué le pedimos

* Actúe de buena fe y evite degradar el servicio o dañar datos.
* Acceda solo a lo mínimo necesario para demostrar el fallo.
* No divulgue el hallazgo antes de que lo hayamos corregido o hayan pasado [90 días] desde su aviso, lo que ocurra primero, salvo que acordemos otro plazo.
* No nos pida pagos ni condiciones a cambio de no divulgarlo.

### Qué le garantizamos

[Texto de puerto seguro: Si actúa de buena fe y según esta política, consideraremos su investigación autorizada y no emprenderemos acciones contra usted por ella. Revisar con el abogado.]

### Cómo tratamos sus datos

Tratamos su nombre, su correo y el contenido del aviso para gestionar la vulnerabilidad y responderle. Los conservamos mientras sea necesario para cerrar el caso y por [tres años] como registro de seguridad. Puede ejercer sus derechos en [correo de privacidad, rellenar].

### Cambios de esta política

La revisamos al menos una vez al año. La versión vigente es la que figura en esta página.

---

## Modelo de `security.txt`

Se publica en `https://opskron.com/.well-known/security.txt`. Los campos `Contact` y `Expires` son obligatorios en el formato (R, RFC 9116). La fecha de caducidad se renueva cada año.

```
Contact: mailto:[seguridad@opskron.com]
Expires: [fecha un año después de la publicación, en formato 2027-12-31T23:59:00.000Z]
Preferred-Languages: es, en
Canonical: https://opskron.com/.well-known/security.txt
Policy: https://opskron.com/[ruta de esta política, rellenar]
```

## Cómo se trata un aviso por dentro

1. Se registra en R-VUL con su fecha de recepción (P-05).
2. Se acusa recibo dentro del plazo.
3. Se valora la gravedad y si se está explotando. Una explotación real es un incidente S1 (P-04).
4. Se corrige con P-01, con una prueba que falla antes y pasa después.
5. Si la vulnerabilidad se explota activamente y OpskrOn es fabricante a efectos del Reglamento de Ciberresiliencia, corre el reloj de 24 horas, 72 horas e informe final (V para los plazos, `docs/abogado/PREGUNTAS_NUEVAS.md` N101; la calificación jurídica no está confirmada).
6. Se avisa al investigador del cierre y se acuerda la divulgación.
7. Se actualiza el registro de riesgos si el hallazgo cambia un riesgo.

## Lo que este documento no pudo comprobar

* No se leyó la RFC 9116. Los campos del archivo `security.txt` son R.
* Los plazos son propuestas del equipo y no están aprobados.
* El texto de puerto seguro no lo ha leído ningún abogado.
* El buzón y la clave pública no existen.
