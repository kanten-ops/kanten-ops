# Plan de la subetapa 1.0: repositorio e integración continua

Versión 0.1, 25 de noviembre de 2026, borrador para aprobación del propietario. Este documento propone y no ejecuta: según la sección 9 de `CLAUDE.md`, no se escribe código ni se ejecuta ningún comando de construcción hasta que el propietario apruebe esta subetapa. Marcas: [V] leído en la fuente, [R] fuente secundaria, [NV] sin verificar o propuesta de este plan. Todo lo que el plan propone es [NV] aunque la frase no lo repita. No incluye precios, porque ninguno se ha leído todavía en una fuente.

## 1. Qué es y qué no es la subetapa 1.0

La subetapa 1.0 deja preparado el terreno donde se construirá todo lo demás: un repositorio con reglas que impiden fusionar un cambio defectuoso, una integración continua que revisa cada cambio de forma automática, un inventario de licencias y un esqueleto de la aplicación que carga en el navegador. Su tamaño es pequeño [NV]. No incluye base de datos, usuarios, libro de eventos ni ninguna función de negocio, que empiezan en la 1.1. La puerta de salida es la que fija el plan de la fase 1: un cambio de prueba que mete a propósito un secreto, una dependencia AGPL y un error de tipos debe fallar en la integración continua con el mensaje esperado (prueba L1-S-37), y debe quedar registrada la duración de las pruebas rápidas del nivel A.

## 2. Hallazgo sobre el repositorio

El repositorio `kanten-ops/kanten-ops` es privado y pertenece a la organización [V, leído en GitHub el 25-11-2026]. Al pedir la protección de la rama `main`, GitHub responde que esa función exige un plan de pago o hacer el repositorio público [V]. Hacerlo público no es una opción, porque contiene los planes, el dossier para abogados y los estudios de mercado. Como el plan de la fase 1 exige ramas protegidas y revisión obligatoria en los cambios críticos (sección 5.1), esto convierte un plan de pago de GitHub en un gasto imprescindible antes de 1.0. Cuál es el plan que corresponde a una organización y cuánto cuesta lo leeré en la página oficial antes de pedirle que apruebe nada. Tampoco he podido ver desde esta sesión el plan actual de la organización, si exige doble factor ni los permisos de Actions, porque el acceso de la sesión está limitado al repositorio.

## 3. Herramientas con coste y cuándo hacen falta

La aprobación 14 del plan agrupa las herramientas con coste. Solo una parte hace falta antes de empezar 1.0, y el resto puede esperar a su subetapa. El coste de todas está por leer en la fuente oficial.

| Herramienta | Para qué sirve | Cuándo hace falta | Estado |
|---|---|---|---|
| Plan de pago de GitHub para la organización | Ramas protegidas y revisión obligatoria en el repositorio privado | Antes de 1.0, imprescindible | Aprobado (D-013), 4 USD por usuario y mes con un puesto [V, vía agente de lectura]. Falta que el propietario lo compre |
| Alojamiento de la PWA en Vercel, funciones en la UE | Publicar la aplicación y sus previsualizaciones | Antes de 1.0 | Aprobado (D-012): plan Pro, 20 USD al mes con un puesto [V, vía agente de lectura], tope de 20 USD sobre el crédito incluido y equipo `VisualizaStudio`. Falta elegir el subdominio |
| Dominio `kantenops.com` | Dirección de la aplicación | Antes de 1.0 | Ya comprado, sin coste nuevo. El registro DNS se añade cuando exista el proyecto en Vercel |
| Proyecto de Supabase de desarrollo | Base de datos de pruebas | Antes de 1.1, no en 1.0 | Es la aprobación 3. Se pide tras comprobar el coste |
| Copia externa de los volcados cifrados | Retención legal de cuatro años | Antes de cerrar 1.2 | Destino por definir |
| Sentry en región UE | Registro de errores con filtros de privacidad | Antes del piloto, tras revisión legal | No hace falta en 1.0 |
| Servicio de dispositivos reales | Probar en móviles físicos | Hacia 1.3 y 1.5 | No hace falta en 1.0 |
| Tope de gasto de Strix | Ronda informativa de seguridad con IA | Nivel B, desde 1.2 | No hace falta en 1.0 |
| Hardware del piloto (aprobación 5) | Placas NTAG 424 DNA, lectores y móviles de prueba | Al empezar 1.2, según la tabla de aprobaciones | Ver el aviso siguiente |

**Aviso sobre una contradicción del plan.** La sección 6 lista «compra del hardware en curso» entre los entregables de 1.0, mientras que la tabla de aprobaciones de la sección 11 sitúa la aprobación 5 «al empezar 1.2». Propongo seguir la tabla y pedir el hardware al empezar 1.2, salvo que usted prefiera adelantarlo porque los plazos de envío sean largos. Lo decide usted.

Las herramientas de la integración continua no tienen coste de licencia: ESLint, gitleaks, OSV-Scanner, license-report, el motor de Semgrep CE, zizmor y CycloneDX tienen licencias abiertas leídas en el descubrimiento previo [V, no releídas hoy]. Lo que sí puede tener coste es el tiempo de cálculo que GitHub incluye para Actions en repositorios privados, y su límite no lo he leído [NV].

## 4. Pasos de la subetapa

1. **Preparar el repositorio.** Con el plan de GitHub decidido, proteger `main` con revisión obligatoria, comprobaciones obligatorias, sin empuje forzado y sin borrado. Crear `CODEOWNERS` con el propietario como responsable de todo, y reservar las rutas críticas (migraciones, libro, criptografía, autenticación) al revisor técnico cuando se contrate. Comprobar en la organización que el doble factor es obligatorio, algo que solo usted puede ver.
2. **Archivo de decisiones de arquitectura.** El plan dice que no había ninguno, pero ahora existe `docs/REGISTRO_DE_DECISIONES.md`. Propongo mantener un solo archivo y añadir una sección de arquitectura, y separar una carpeta de decisiones técnicas solo si crece.
3. **Esqueleto de la aplicación.** Next.js con TypeScript estricto, Serwist para el funcionamiento sin red, next-intl con castellano, sin lógica de negocio ni base de datos. Se anota el peso inicial frente al objetivo de menos de 5 MB de `CLAUDE.md`. Next.js y Vercel no figuran en la tabla de descubrimiento del plan, de modo que antes de escribir código leo su LICENSE y registro la decisión de adoptar, como exige la regla de descubrimiento.
4. **Integración continua con los bloques A1 a A4.** Un flujo de GitHub Actions con tipos y estilo, secretos con gitleaks, vulnerabilidades y licencias con OSV-Scanner y license-report, y análisis estático con Semgrep CE y zizmor. Las acciones se fijan por su huella, con permisos mínimos. Los bloques A5 a A7 se añaden en 1.1 y 1.2, cuando existan sus pruebas.
5. **Inventario de licencias y SBOM.** Lista de licencias permitidas y prohibidas (AGPL, SSPL, GPL, BSL y sin licencia) y un inventario CycloneDX generado en cada cambio.
6. **Previsualización en Vercel.** Es una adición mía a la lista de entregables del plan, y la decide usted. Un proyecto en Vercel con las funciones en la UE, y el subdominio que elija conectado cuando el proyecto exista, de modo que no apunte a un destino vacío.
7. **Prueba de la puerta.** En una rama de usar y tirar que nunca se fusiona, un cambio con un secreto falso, una dependencia AGPL y un error de tipos, que debe fallar con los mensajes esperados. Se registra la duración de las pruebas del nivel A.

## 5. Cómo trabajaré

Trabajo en una rama propia, `fase1/1-0-repositorio-e-integracion-continua`, y no toco `main` sin que usted lo pida. Los secretos y las credenciales se piden por el formulario seguro de la sesión, nunca por el chat. No tengo ni pediré acceso a producción, que además todavía no existe. Cada decisión técnica nueva se anota en el registro antes de aplicarla. La integración continua revisa mis cambios, y los cambios críticos los revisará una persona técnica cuando se contrate, según la aprobación 6.

## 6. Decisiones que necesito del propietario

1. Comprar el plan Team de GitHub, ya aprobado en D-013, como propietario de la organización.
2. Elegir el subdominio de la aplicación o el dominio raíz. Sigue pendiente.
3. Contratar el plan Pro de Vercel en el equipo `VisualizaStudio` y fijar el tope de gasto, ya aprobados en D-012.
4. Decidir si la previsualización en Vercel entra en 1.0 y si el hardware se compra antes de 1.2.
5. Autorizar los commits en la rama de trabajo y decir si quiere que abra una solicitud de fusión al terminar, porque `CLAUDE.md` exige que lo pida usted.
6. Dar la orden de empezar, una vez resueltos los puntos anteriores.

## Límites de este plan

Es un diseño sin código ni datos reales. No he leído ningún precio ni los límites de Actions. No he podido comprobar el plan de la organización de GitHub ni su doble factor. Que Vercel permita fijar la región de las funciones en la UE es [NV] hasta leerlo en su documentación.
