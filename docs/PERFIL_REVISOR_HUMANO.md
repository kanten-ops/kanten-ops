# Perfil del programador revisor humano y cómo encontrarlo

28 de noviembre de 2026. Marcas: **R** conocimiento previo o fuente secundaria sin releer, **NV** propuesta sin verificar. Este documento no recomienda a ninguna persona ni empresa concreta: describe a quién buscar y cómo filtrar.

## Cuándo hace falta

El propietario aceptó el 28-11-2026, con carácter provisional, la revisión de IA del libro inmutable como visto bueno para seguir construyendo (D-034). **Una persona técnica hace falta antes de usar datos reales de trabajadores**, y también antes de abrir un piloto. No hace falta para seguir desarrollando con datos inventados. Lo que sí conviene es que la lea antes de llegar a la subetapa 1.8, que prepara el paso a producción.

## Qué características debe tener

1. **PostgreSQL a fondo.** Que haya escrito políticas de seguridad por fila (RLS), funciones `SECURITY DEFINER`, disparadores y particiones, y que sepa qué hace un propietario de la base que un usuario normal no puede.
2. **Supabase en producción.** Que conozca Auth, el gancho de claims, PostgREST y qué se expone y qué no. No basta con saber PostgreSQL en general.
3. **Seguridad y criptografía aplicada.** Que haya revisado cadenas de hash, registros de auditoría o sistemas de solo inserción, y que sepa explicar con sus palabras cómo rompería una fórmula de hash y qué no cubre.
4. **Sensibilidad al RGPD.** Que entienda por qué un libro que no se puede borrar choca con el derecho de supresión y qué soluciones existen (seudónimos y borrado de claves). No tiene que ser abogado.
5. **Independencia.** Que no haya participado en el diseño, que firme un acuerdo de confidencialidad y que entregue un informe escrito, no una opinión de palabra.
6. Deseable: que lea español y que esté en la Unión Europea o en una zona horaria compatible.

## Qué se le pide y qué entrega

Una lectura de entre cuatro y ocho horas [NV], con el paquete `docs/PAQUETE_REVISION_LIBRO.md` y la guía `docs/GUIA_PROGRAMADOR_REVISOR.md`. Entrega un documento corto con tres listas: lo que hay que cambiar antes de construir encima, lo que puede esperar al final y lo que leyó sin objeciones diciendo qué intentó para romperlo. Cierra diciendo si firmaría el contrato del evento y la fórmula del hash tal cual.

## Cómo filtrar a los candidatos

* Pídele **un ejemplo anonimizado de una revisión anterior** parecida.
* Pídele que **explique, sin leer nada todavía**, cómo atacaría un libro de solo inserción con un propietario de la base malicioso. Si no habla de cabeceras publicadas fuera de la base, de copias o de sellado de tiempo, no tiene el perfil.
* Desconfía de quien promete revisar todo en una hora o no pregunta qué amenazas importan.
* Fija por escrito el alcance, el plazo y el precio **antes** de darle acceso. El gasto lo aprueba el propietario.

## Dónde buscarlo [R, sin verificar]

* El **directorio de expertos y socios de Supabase**, que lista a consultoras y profesionales con experiencia en la plataforma.
* **Consultoras de PostgreSQL** de la Unión Europea que ofrecen revisiones de seguridad y rendimiento.
* **Plataformas de profesionales independientes** (Malt en Europa, Upwork, Toptal), con el filtro «PostgreSQL», «Supabase» y «security review».
* **Empresas de auditoría de seguridad de aplicaciones**, si se prefiere un informe con el sello de una firma. Suele costar más.
* Una persona de **confianza del propio círculo** que cumpla los puntos anteriores y no esté implicada.

No he verificado la disponibilidad, los precios ni la calidad de ninguna de esas vías, y no doy cifras de tarifas porque no las he leído en una fuente.

## Qué hacer mientras no haya revisor humano

Seguir con datos inventados, mantener el registro de cada revisión de IA y de sus límites, y no tocar datos reales. Los informes de cada subetapa declaran que no ha intervenido una persona técnica.
