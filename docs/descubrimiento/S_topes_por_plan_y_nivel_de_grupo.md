# Topes por plan y nivel de grupo: análisis financiero y de mercado

Fecha: 19-12-2026. Marcas: V leído en una fuente del repositorio, R razonamiento del equipo con cifras estimadas, NV supuesto sin medir. Esta nota decide, porque el propietario ordenó que estas definiciones salgan del análisis financiero y de la estrategia de mercado y no de preguntas al propietario (D-019, D-094 y D-095).

## 1. Qué tope cuesta de verdad

Las fotos de fichaje pesan unos 150 KB (NV). Un equipo de 20 personas con dos fichajes diarios y 22 días laborables genera unos 130 MB al mes, es decir 1,6 GB tras un año. Al precio de referencia del almacenamiento de objetos de Supabase, en torno a 0,02 dólares por GB y mes (NV, precio de lista no releído hoy), eso son centavos al mes. La conservación de fotos, por tanto, no es un coste que justifique topes estrechos: se acota por privacidad (cuanto menos tiempo, menos riesgo) más que por dinero.

El coste variable que sí importa es el asistente. Una pregunta con unos 3.000 tokens de contexto y 300 de respuesta cuesta del orden de 0,005 dólares con un modelo pequeño (NV, depende del modelo y del precio vigente). Con 60 preguntas al mes por trabajador son 0,30 dólares frente a un ingreso de 3,20 euros: un 9 %. Con 120 al mes en Completo son 0,60 frente a 5,20: un 12 %, antes de contar la búsqueda externa, que tiene su límite diario. En Gratis, cinco preguntas por trabajador cuestan unos 0,025 dólares y son asumibles como filtro de entrada.

El resto del coste (base de datos, correo, funciones de servidor) es casi fijo hasta que haya volumen, de modo que la cuenta gratuita cuesta poco mientras ficha y casi nada cuando duerme (D-088).

## 2. Qué hace el mercado (V, `comparativa` y estudios O_)

Sesame HR cobra de 4,75 a 8,00 euros por empleado y mes con mínimos de 71,25 a 120 euros al mes. MyControlHR cobra 4,50 euros por usuario en su plan Pro e incluye multiempresa, centros y departamentos. Kronjop empieza en 2,40 euros y pide formulario desde su plan Professional. Jibble ofrece usuarios ilimitados gratis. OpskrOn parte de 1,49 euros y mínimos de 15 y 29 euros: es la oferta más barata de las que publican precio, de modo que puede permitirse topes claros sin parecer tacaña, y no debe imitar el «ilimitado» de Jibble, que atrae abuso.

## 3. Decisión D-094: topes por plan (R)

| Concepto | Gratis | Esencial | Profesional | Completo |
|---|---|---|---|---|
| Trabajadores activos | hasta 5 | sin tope, se paga por trabajador | sin tope | sin tope |
| Centros | 1 | sin tope ni cargo por centro | sin tope | sin tope |
| Conservación máxima de fotos de fichaje | 90 días | 180 días | 12 meses | 24 meses |
| Preguntas al asistente por trabajador y mes | 5 | 30 | 60 | 120, más búsqueda externa con límite diario |
| Manuales y documentos propios por cuenta | 100 MB | 2 GB | 5 GB | 20 GB |

La conservación configurada por la empresa nunca supera el máximo de su plan y puede ser menor. Los topes son techos de uso justo: si una cuenta los supera de forma sostenida, se le avisa al 70, al 90 y al 100 % y se le propone el plan siguiente, sin cortar el fichaje (D-089). No se promete «ilimitado» en ningún concepto. Estado: decididos y publicados en el sitio; la aplicación de los topes en la base de datos está pendiente, salvo las cinco preguntas de Gratis, que ya tienen valor por defecto.

## 4. Decisión D-095: nivel de grupo (R)

Entra en el alcance como funcionalidad planificada, dentro del plan Completo. Razones. Primero, el mercado lo ofrece en planes de 4,50 euros o más (MyControlHR) y en grandes cuentas (Sesame, Woffu, Zucchetti), de modo que su ausencia dejaría fuera a un segmento con tickets altos. Segundo, la arquitectura lo permite sin rediseñar: cada empresa sigue siendo un tenant aislado y el grupo es una capa por encima que reúne vista, facturación y administración, sin mezclar datos entre empresas. Tercero, el coste de construirlo se amortiza con el primer grupo de varias decenas de trabajadores. Cuarto, prometerlo ya sin construirlo sería un riesgo, de modo que se publica como «Planificado» y no se vende hasta que exista.

Alcance previsto de la primera versión: una organización con varias empresas (cada una con su identificador fiscal, zona horaria y calendario), un administrador de grupo con vista agregada de horas y alertas, facturación consolidada con detalle por empresa, y un cambio de contexto rápido entre empresas para quien administra varias. Fuera de la primera versión: reparto de personal entre empresas y datos cruzados de personas. Requiere un diseño propio con prueba de aislamiento entre tenants antes de escribir una migración.

## 5. Lo que queda por medir

Todas las cifras de coste de este análisis son estimaciones. El primer piloto debe medir coste real por cuenta y mes (base de datos, almacenamiento, preguntas al asistente, correo y minutos de soporte) y los topes se revisan con esos datos.
