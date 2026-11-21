# Mapa de campos de Kanten Ops

Versión 0.1, borrador de trabajo, 21 de noviembre de 2026. Reúne 55 sectores donde puede aplicarse el sistema, agrupados en tres bloques (edificios e instalaciones, salud y servicios a personas, industria y exteriores), con el marco para clasificar cualquier operación como simple, compleja o combinada. Está apoyado en los códigos oficiales NACE y CNAE.

| Archivo | Contenido |
|---|---|
| `mapa_de_campos.json` | Todos los datos: sectores y marco de dimensiones |
| `matriz_sector_modelo.csv` | Encaje de cada modelo de presencia (A a H) en cada sector: ideal, posible o evitar |
| `matriz_sector_linea.csv` | Papel de cada línea de servicio (L1 a L6) en cada sector: núcleo, apoyo o no |
| `sectores_resumen.csv` | Resumen por sector: complejidad, tipo de operación, modelos ideales y líneas núcleo |
| `marco_dimensiones.md` | Los 17 ejes de variación, la rúbrica de complejidad, 11 casos combinados, roles, variantes por país y preguntas para clasificar a un cliente |
| `fuentes/` | Fuentes y criterios de cada grupo de sectores |

Los separadores de los CSV son punto y coma, para abrirlos en Excel en español.

## Cómo leerlo
Cada dato legal lleva una marca: V leído en la fuente oficial, R fuente secundaria, NV sin verificar. Los pesos, los umbrales y los casos combinados son propuesta propia, sin calibrar con clientes.
