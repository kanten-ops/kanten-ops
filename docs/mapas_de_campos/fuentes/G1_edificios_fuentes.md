# G1 Servicios a edificios e instalaciones: fuentes, criterios y dudas

Fecha de consulta: 2026-11-21. El archivo G1_edificios.json contiene 19 sectores: los 17 pedidos más legionela y tratamiento de aguas, e instalaciones de gas y energía térmica.

## Fuentes leídas ahora [V]
* BOE, Real Decreto 475/2007 (CNAE-2009), PDF A18572-18593: tabla de clases con su correspondencia NACE Rev. 2. Confirma 33.12, 33.14, 33.20, 35.3, 37.00, 38.11, 38.12, 38.21, 38.22, 39.00, 43.21, 43.22, 43.29, 43.99, 68.32, 71.20, 80.10, 80.20, 81.10, 81.21, 81.22, 81.29, 81.30, 82.99, 93.11. En todas la columna NACE repite el mismo código.
* BOE, Real Decreto 10/2025 (CNAE-2025): su existencia y título. La tabla de correspondencia 2025 con 2009 no se ha leído.
* Títulos confirmados en boe.es (página de la norma): Ley 31/1995 (PRL), RDL 8/2019 (registro de jornada), RDLeg 2/2015 (Estatuto de los Trabajadores), Ley 7/2022 (residuos), LO 3/2018 (protección de datos), Ley 5/2014 (seguridad privada), RD 2364/1994, RD 1027/2007 (RITE), RD 842/2002 (REBT), RD 513/2017 (PCI), RD 487/2022 (legionela), RD 742/2013 (piscinas), RD 88/2013 (derogado con efectos desde el 1 de julio de 2024 por el RD 355/2024, que aprueba la nueva ITC AEM 1; corrección leída en boe.es el 24 de noviembre de 2026, BOE-A-2013-1969 y BOE-A-2024-7258) (ITC AEM 1 ascensores), RD 614/2001 (riesgo eléctrico), RD 171/2004 (CAE), RD 830/2010 (biocidas), RD 1215/1997 y RD 2177/2004 (equipos y alturas), RD 314/2006 (CTE), Ley 49/1960 (propiedad horizontal), Ley 9/2017 (contratos públicos).

## Fuentes secundarias [R] (resultados de búsqueda web, texto del convenio sin leer)
* Convenio estatal de seguridad 2023-2026 (BOE-A-2022-21175) y nuevo convenio 2026-2030 publicado el 18/04/2026.
* Convenio estatal de jardinería 2025-2030 (BOE-A-2026-2227, 30/01/2026).
* Acuerdo marco sectorial estatal de limpieza de edificios y locales (BOE-A-2013-5424) y abundantes convenios provinciales; su vigencia actual no se ha confirmado.

## Criterios de clasificación
* Se clasifica por clase CNAE-2009 y NACE Rev. 2, que coinciden en estos sectores. Como desde 2025 rige la CNAE-2025, queda pendiente cruzar cada sector con ella.
* Un código se marca [V] solo cuando el nombre de la clase se ha leído en el BOE. Qué actividades concretas incluye una clase (por ejemplo, si 81.29 abarca DDD o piscinas) se marca [NV] porque no se leyeron las notas explicativas del INE.
* Normas con título leído: [V]. Todo lo demás, [NV]. No se ha leído el contenido de ninguna norma, solo su título y existencia.
* Complejidad: simple, compleja o combinada según si hay un solo tipo de tarea con evidencia sencilla, protocolos reglamentarios o ambos.
* Encaje de modelos de presencia: criterio de análisis propio, sin validar con clientes.

## Dudas y límites
* Hosts bloqueados: ec.europa.eu (Eurostat RAMON) devolvió 403; ine.es no se intentó por no estar en la lista. Algunas peticiones a boe.es se cortaron y se repitieron.
* Los convenios aplicables de ascensores, PCI, DDD, multiservicios, fincas urbanas y deportivas no se pudieron comprobar: quedan [NV].
* Las notas de otros países de Europa y América son generales y [NV], salvo la sentencia del TJUE de 2019 sobre registro de jornada [R, de memoria].
* Vigencia del RD 2364/1994 tras la Ley 5/2014 sin comprobar.
* Normativa autonómica (piscinas, residuos, gas, ascensores) no revisada; varía mucho.
* Los nombres de software son ejemplos del sector, no una selección verificada.
* Los motivos de encaje y las variables son hipótesis a validar en pilotos.
