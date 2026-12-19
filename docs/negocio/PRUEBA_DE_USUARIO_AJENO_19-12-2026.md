# Prueba de uso con lectores que no conocen el producto (19-12-2026)

Cuatro agentes sin acceso al repositorio ni al código recibieron solo la dirección `https://opskron.com/es/` y un papel: dueña de una empresa de limpieza (25 operarias, 6 centros), jefe de operaciones de vigilancia (40 vigilantes, rondas), gerente de mantenimiento técnico (12 técnicos) y electricista autónomo. Cada uno leyó entre 5 y 8 páginas con una herramienta de lectura web (su entorno limita los enlaces seguidos) y respondió si encontró lo que buscaba. Lo que sigue es lo que dijeron, no una medición con personas reales: sirve para detectar fricción, no para estimar conversión.

## Veredicto de los cuatro: parcial

Los cuatro entendieron qué es (control horario, cuadrantes, rondas y partes para equipos de campo) y los cuatro dijeron que pedirían hablar con una persona antes de contratar. Ninguno se fue; ninguno contrató.

## Lo que se repite

| Hallazgo | Quién lo dijo | Acción |
|---|---|---|
| La portada destaca «Gratis» y «1,49 €», pero partes, rondas, activos y rentabilidad solo están en Completo (5,20 €). | los cuatro | Mostrar en la portada qué módulo entra en qué plan y el precio real de cada caso de uso. |
| Frases que generan desconfianza: «La prueba en teléfonos y lectores reales está en curso», «En desarrollo», «Todavía no» (certificaciones), «solo con datos de ejemplo». | los cuatro | Sustituir por una tabla neutra de estado por función, con fecha, y redactar en positivo lo verificado. Mantener lo que la web no hace. |
| Falta un ejemplo de precio con cifras reales (25 personas, IVA, pago anual; un autónomo con el mínimo de 29 €). | limpieza, autónomo, mantenimiento | Ejemplos de precio por caso en la portada y en precios. |
| La FAQ se titula «sobre el plan gratis» y responde sobre todo el producto. No dice si un autónomo cuenta como trabajador ni cómo se sale de una permanencia. | mantenimiento, autónomo | Corregir título y añadir esas dos respuestas. |
| No hay precio de hardware ni de instalación junto a la calculadora (el agente de vigilancia sí vio el de placa NFC). | mantenimiento, autónomo | Enlazar la calculadora de hardware desde precios y la portada. |
| Falta una página de cumplimiento del registro de jornada en España (qué guarda, cuánto tiempo, quién responde) y del convenio. | limpieza | Nueva página enlazada desde seguridad y precios. |
| No hay referencias de clientes, SLA de soporte ni certificaciones. | vigilancia, mantenimiento | No inventar referencias. Publicar el compromiso de respuesta que decida el propietario y la hoja de ruta de certificaciones. |
| Lo que convence: precios públicos con calculadora, «Lo que no hace», «No hay reconocimiento facial ni identificación biométrica», «No hay seguimiento continuo», informe verificable, móvil personal no obligatorio. | todos | Conservar. |

## Hallazgos de producto, no de texto

- **Alertas de servicio sin cubrir.** La web dice que las alertas «se calculan cuando alguien abre el seguimiento». Un jefe de vigilancia necesita un aviso automático por correo o push. Falta construirlo (depende del SMTP y de las notificaciones push).
- **Autónomo de un solo trabajador.** Entra en el mínimo de 29 € al mes con permanencia de 12 meses. Es coherente con los planes, pero el visitante no lo encuentra y la regla de «sin autoaprobación» de correcciones puede bloquear a una empresa de una persona.
- **Evidencia de rondas.** Lo que prueba es que una cuenta leyó el código, no quién sostenía el teléfono. La web lo dice y los lectores lo valoraron, pero el cliente de vigilancia lo preguntará.

## Límites de la prueba

Los lectores no abrieron `/es/probar/`, el alta ni la comparativa, salvo uno. Leyeron entre 5 y 8 páginas. No son clientes reales. No miden si la web convence en móvil ni tras ver la demo.
