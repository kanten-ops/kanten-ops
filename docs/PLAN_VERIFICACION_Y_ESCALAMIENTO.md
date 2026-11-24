# Plan de verificación y mapa de escalamiento

Versión 0.1, borrador para revisión, 24 de noviembre de 2026. Quedan fuera nómina, finanzas y contabilidad. Marcas: [V] leído en fuente, [R] secundaria, [NV] sin verificar o propuesta. Las pruebas de validación salen del informe de auditoría de mercado, sin sus partes financieras.

## 1. Dónde estamos, sin adornos

Hay un diseño amplio y cuidado, y no hay nada más. Es como tener los planos de una torre y ningún cimiento. Eso no es un fracaso, es el punto de partida normal de un producto de campo, pero el riesgo real aparece si se siguen añadiendo plantas en papel antes de comprobar el terreno.

| Está sólido | No existe todavía |
|---|---|
| Diseño de seis líneas y ocho modelos de captura | Una sola línea de código |
| Seguridad pensada por capas y límites declarados | Un solo cliente de pago ni un piloto |
| Mapa legal y de normas, con lo que hay que revisar | Entidad jurídica, contratos y marca despejada |
| Chip NTAG 424 DNA reverificado contra NXP [V] | Ninguna de las 563 pruebas ejecutada |
| Catálogo de lo que ya existe para no reinventar | Una persona con perfil técnico que apruebe lo crítico |

## 2. La idea: construir por plantas, con una rebanada completa

No se trata de hacer algo mínimo ni de prometer. Se trata de **estrechar el alcance y no la calidad**. La primera rebanada es una línea, un tipo de cliente y un modelo de captura, terminada de punta a punta, segura y probada.

* **Sector:** el de los clientes que ya piden esto al propietario, que debemos confirmar. Si no hay otro, la limpieza con muchos centros pequeños, que es el primer caso de validación acordado.
* **Línea:** L1 Presencia y jornada, con L2 Rondas solo si lo piden los clientes reales.
* **Captura:** placa NFC con móvil Android, el modelo C, que ya tiene paquete completo.
* **Dentro:** aislamiento entre clientes, libro de eventos íntegro, dispositivos registrados, funcionamiento sin red e informe de presencia con su nivel de garantía.
* **Fuera por ahora:** L3 a L6, los otros modelos de captura, hardware a medida, otros sectores y otros países.

## 3. Verificar antes de construir (de cuatro a seis semanas)

Lo que más reduce el riesgo es hablar con quien compra y probar con las manos. Las hipótesis, de las más baratas a las menos:

| # | Hipótesis | Prueba más barata | Señal de que sigue en pie |
|---|---|---|---|
| V1 | Existe un dolor real de prueba de presencia o de trabajo | Conversar con los clientes que ya se lo piden al propietario y con otros del mismo tipo, preguntando por casos concretos del último año, no por intención | Casos concretos con consecuencia real, no opiniones |
| V2 | El cliente final o el pliego lo exige | Revisar licitaciones y pliegos del sector buscando control de presencia o de ronda | Una proporción relevante lo exige o lo puntúa |
| V3 | Sabemos quién compra | Preguntar quién firmó y quién paga el sistema actual de fichaje o de partes | Un patrón claro |
| V4 | Los sistemas actuales no cubren el caso | Pedir fichas y demostraciones como cliente a los sistemas que ya usan, y anotar los huecos | Huecos documentados que el cliente reconoce |
| V5 | El NFC con móvil propio es aceptable | Probar con unos diez trabajadores y etiquetas baratas, midiendo cuántos usan Android y cuántos lo aceptan | Mayoría Android y aceptación |
| V6 | Se instala en poco tiempo | Instalar unos diez centros de una persona de confianza y cronometrar | Instalación sencilla sin visita técnica en la mayoría |
| V7 | La evidencia pesa ante terceros | Consultar con abogados laborales si un informe con nivel de garantía cambia el peso probatorio | Opinión escrita favorable o matizada |

Quién hace qué: el propietario habla con la gente y observa el campo, que es lo que nadie más puede hacer. Los agentes preparan guiones, formularios y la comparativa de sistemas. Los especialistas externos opinan sobre lo legal.

**Qué cambiaría el plan** (criterios de parada, a calibrar): si casi nadie pierde nada hoy por falta de prueba, si la mayoría de los trabajadores usa iPhone y no acepta otra cosa, si el comprador real resulta ser otro y no tenemos acceso a él, o si los sistemas actuales ya cubren lo esencial con un coste que nadie quiere cambiar.

## 4. Mapa de escalamiento por etapas

Cada etapa se abre solo cuando se cumple la puerta de la anterior. Los umbrales están por definir con los datos de la verificación.

| Etapa | Qué se hace | Puerta para entrar |
|---|---|---|
| E0 Verificación | V1 a V7 y decisiones de empresa y marca | Ahora |
| E1 Rebanada completa | Núcleo, libro, L1 con modelo C en Android, panel mínimo. Piloto con tres a cinco clientes controlados y datos reales solo con consentimiento | V1 a V5 favorables, persona técnica que apruebe, entidad y contratos mínimos, plan de la base de datos aprobado |
| E2 Profundizar | L2 Rondas, informe para el cliente final, iPhone con contenedor nativo o terminales para quien no use móvil, modelos D y H | Los pilotos de E1 usan el producto cada semana y piden esto |
| E3 Más líneas | L3, L4 y L5, en el orden que pida la demanda real | Clientes de E2 que renuevan y piden la siguiente línea |
| E4 Más sectores | Sectores clasificados como simples o complejos del mapa de 55, empezando por los que ya piden. Sectores muy regulados, como ascensores, solo con un socio del sector | Una receta de implantación repetible y soporte que no se desborda |
| E5 Madurez | Segundo país, certificaciones de seguridad, hardware como servicio, L6 con su puerta de activación | Operación estable, revisión legal por país, pentest externo y seguro |

**Propuesta pendiente de aprobación del propietario.** El estudio del panorama competitivo (24 de noviembre de 2026) observa que el libro verificable por terceros solo se sostiene con un sellado externo de tiempo, y que la hoja de ruta técnica de la descripción ampliada deja el sellado y el contenedor nativo en la fase 4. Se propone adelantar un sellado básico de tiempo del libro a E1 o E2, y confirmar el contenedor nativo para iPhone en E2, donde este plan ya lo sitúa. Es una propuesta y no una decisión tomada: hasta que el propietario la apruebe, no cambia ninguna hoja de ruta, y la descripción ampliada (sección 14.2) y el plan de negocio la recogen con la misma reserva.

## 5. Los cinco ejes de crecimiento

| Eje | Cómo se amplía | Señal que lo activa |
|---|---|---|
| Líneas | L1, luego L2, L3, L4 y L5, y L6 al final | Un cliente real pide la siguiente y la usa |
| Sectores | Del primer sector a los vecinos con la misma operación | Casos repetidos y una plantilla que funciona |
| Captura y hardware | Del modelo C a D, H y los demás | Trabajadores sin móvil o con iPhone |
| Países | España, luego otros países de Europa y América con variantes | Un cliente con operación fuera y revisión legal local |
| Madurez | Pruebas, seguridad, certificaciones, equipo | Cada puerta de E1 a E5 |

## 6. Qué no se hace ahora

Las líneas L3 a L6, los otros siete modelos de captura, los ascensores y sectores muy regulados, las imágenes nuevas, la identidad definitiva y cualquier promesa comercial de funciones que no existen.

## 7. Qué necesito del propietario

1. **Los clientes que ya piden esto:** de qué sector son, cuántos centros y trabajadores tienen y qué pidieron con sus palabras. Es lo que más cambia todo.
2. **Cinco a diez conversaciones** con personas que compran o usan el sistema actual, con las preguntas de descubrimiento del marco de dimensiones, apartado 6.
3. **Un móvil Android con NFC y unas etiquetas** para la prueba física V5, y una persona de confianza donde probar V6.

## 8. Límites de este plan

Es un borrador sin datos reales: ningún umbral está calibrado y la verificación todavía no ha empezado. La demanda de los clientes del propietario es cualitativa. Las normas y los plazos que se citan en otros documentos deben revisarlos un abogado.
