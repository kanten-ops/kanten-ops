# Preselección de nombres alternativos a Kanten Ops (19-12-2026)

Nota: cuando se hizo esta preselección, el repositorio ya había adoptado el nombre OpskrOn (cambio del 18-12-2026). Este documento queda como referencia por si se vuelve a cambiar de nombre y no sustituye la decisión vigente.

El propietario aprobó que el equipo buscara alternativas a KANTEN que no empiecen por KANT-, tras las tres búsquedas de TMview que mostraron marcas activas de KANTAN (España, clase 9) y KANTAR (Unión Europea y América Latina, clases 35 y 42). Esto es una preselección técnica, no un dictamen: solo una oficina de marcas decide si hay riesgo de confusión.

## Método

1. Se generaron 27 nombres inventados, sin significado de diccionario, inspirados en jornada, turno, marcar, ronda y cuadrante.
2. Se comprobó con RDAP si su dominio `.com` seguía libre. Solo 4 de los 27 lo estaban.
3. Para los nombres que pasaron un primer filtro se leyó la búsqueda directa de TMview (`.../tmview/results?page=1&pageSize=30&criteria=C&basicSearch=NOMBRE`) con un extractor externo. TMview incluye las oficinas de España (OEPM), la Unión Europea (EUIPO), Colombia (SIC), México (IMPI), Chile, Perú y Argentina, entre otras. La búsqueda es por coincidencia del texto, de modo que los resultados con más de 30 filas solo se leyeron en la primera página.
4. Para los dos mejores se buscó además el comienzo del nombre, para ver vecinos fonéticos.

## Resultados

| Nombre | Resultados en TMview | Hallazgo relevante | Dominio `.com` | Veredicto |
|---|---|---|---|---|
| **JORNORA** | 0 (vecinos: solo JORNORPOSI, menaje, Reino Unido y EE. UU.) | Ninguno | Libre (también `.app` e `.io`) | **Preferido** |
| CUADRIKA | 0 | Vecino «Cuadrik», OEPM N0414299, clase 42, registrada en 2020, con una letra de diferencia | Libre | Descartado en España |
| FICHORO | 0 | Vecinos sin comprobar; suena a «fichero» | Libre | Reserva débil |
| JORNUVA | 0 | Vecinos sin comprobar | Libre | Reserva débil |
| JORNIA | 1 (cosméticos en China) | Ninguno en software | Ocupado desde 2012 | Limpio en marcas, sin dominio |
| MARCORA | 11 | Ninguno propio en 9, 35 o 42 | Ocupado desde 2004 (`.app` libre) | Limpio en marcas, sin `.com` |
| CUADRIX | 3 | Ninguno en 9 o 42; una solicitud en clase 35 en Cuba | Ocupado | Aceptable, sin `.com` |
| TEMPIA | 44 | Clases 35 y 42 en China, Corea y Suiza | n/c | Moderado |
| HORIX | 139 | HORIXE registrada en España en clases 35 y 42 (2006) y HORIX solicitada en clase 9 en Tailandia (2026) | n/c | Descartado |
| TURNIX | 29 | TURNIX registrada en clase 42 en Argentina (2026) | n/c | Descartado |
| TURNIA | 255 | Solicitudes de 2026 en clases 9 y 42 en España, Chile, Argentina y República Dominicana | n/c | Descartado |
| RONDIA | 73 | RONDIA solicitada en clases 9 y 42 en México (octubre de 2026) | n/c | Descartado |
| JORNEX | 2 | JORNEXA solicitada en clase 42 en México (octubre de 2026) | n/c | Descartado |

Observación: varias solicitudes de 2026 en software con terminación -IA indican una moda de nombres «con IA» que satura TMview. Conviene evitar esa terminación.

## Lo que no se comprobó

- No es un estudio fonético completo: solo se miró el texto exacto y el comienzo. Faltan variantes como JORNURA o YORNORA y la cercanía con la palabra común «jornada».
- Los resultados con más de 30 filas solo se leyeron en parte.
- Un dominio libre hoy puede dejar de estarlo; conviene reservarlo cuanto antes si se elige el nombre.
- Los nombres no se evaluaron en otros idiomas ni en redes sociales.

## Siguiente paso

Si el propietario elige JORNORA: reservar `jornora.com`, `jornora.app` y `jornora.io`, repetir la búsqueda de TMview con variantes fonéticas filtrando por las clases 9, 35 y 42, y decidir cómo se convive con la marca Kanten Ops en lo ya construido (nombre del repositorio, identificador de la app, textos del sitio y avisos legales).
