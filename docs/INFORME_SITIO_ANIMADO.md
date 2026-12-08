# Informe del sitio animado (8-12-2026)

Mejora visual y de movimiento de `sitio/`, pedida por el propietario. No se publicó ni desplegó nada, no se añadió ninguna dependencia y el sitio sigue en modo prototipo privado con `noindex`. Marcas: V comprobado en esta sesión, NV sin comprobar.

## 1. Qué se hizo

* **Héroe vivo.** Red de nodos en SVG con pulsos que viajan por las líneas (`FondoRed.tsx`, solo CSS), halo que se desplaza, titular con brillo suave y entrada escalonada del texto y de la maqueta del fichaje. El teléfono de la maqueta no flota: probé a moverlo y la prueba de extremo a extremo detectó que el botón de fichar dejaba de ser estable, de modo que lo retiré.
* **Revelado al hacer scroll** en todas las secciones, con retardo escalonado entre hermanos (`Movimiento.tsx`, un solo componente que usa IntersectionObserver). Sin JavaScript o con movimiento reducido el contenido se ve completo y quieto, porque los estados ocultos solo existen con `html[data-mov]`.
* **Cabecera** que se compacta y se eleva al desplazarse, con una barra de progreso de lectura (CSS `animation-timeline: scroll()`, que en navegadores sin soporte simplemente no aparece).
* **Familia de productos** (nueva): las capas Flow, Pulse y Veritas, los módulos que cada cliente enciende o apaga y los métodos de presencia intercambiables.
* **Cadena de evidencia** (nueva, sobre fondo oscuro): cuatro eventos que se iluminan en secuencia, cada uno con la huella del anterior y la propia. Datos ficticios, con el rótulo «Ilustración con datos ficticios».
* **Sin red** (nueva): ciclo de 8 segundos de «Sin señal, pendiente de envío» a «Con señal, enviado», con barra de progreso y código de recibo ficticio.
* **Cifras comprobables** (nueva): 1123 comprobaciones de la base de datos y 66 de 66 alteraciones de prueba detectadas (`docs/INFORME_CORRECCIONES_SEGURIDAD_1_5A.md`), más cero cookies y cero peticiones a terceros (lo comprueba la prueba de extremo a extremo). Cuentan al verse, y el HTML ya trae el valor final. No hay ninguna cifra comercial ni de clientes.
* Tarjetas de línea y de perfil con micro-interacciones, modo oscuro cuidado y textos nuevos en `messages/es.json`. `es.publico.json` no necesita cambios: solo superpone lo que difiere y hereda las claves nuevas.

## 2. Comprobado

* `npm run typecheck`, `npm run lint`, `npm run licenses`: pasan (V).
* `npm test`: 15 pruebas unitarias, términos vigilados, peso y extremo a extremo, todas en verde, incluidos movimiento reducido, cero peticiones a terceros y 390 px sin desplazamiento horizontal (V).
* `npm run test:publico`: pasa en las dos variantes (V).
* Capturas de escritorio y móvil, claro y oscuro, y de cuatro secciones, en `docs/negocio/capturas_sitio/` (V).

## 3. Sin comprobar y riesgo

* **Peso.** La página de inicio pasa de unos 191 KB a 198,8 KB comprimidos, con presupuesto de 200 KB. Queda menos de 1,2 KB de margen: la siguiente sección que se añada al inicio lo rompería. No toqué el umbral. Opciones cuando llegue el momento: sacar la red del héroe a una imagen, o dividir el CSS por página.
* El contraste de los pares nuevos (por ejemplo las huellas sobre fondo oscuro) usa colores ya medidos, pero no he añadido pares nuevos a `contraste.json` (NV).
* No se probó en Safari ni en iPhone ni Android reales (NV). El progreso de lectura depende de `animation-timeline`, que no existe en todos los navegadores y degrada a nada.
* Las cifras de las pruebas internas pueden quedar viejas; hay que actualizarlas al cerrar cada subetapa.
* Los textos «Familia de productos» describen lo diseñado, no un servicio en marcha, y la banda de estado de la página lo sigue diciendo.
