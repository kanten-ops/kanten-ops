# Decisión del titular: autónomo o sociedad limitada

Fecha: 19-12-2026. Documento corto para llevar a la gestoría y al asesor legal. No es asesoramiento. El propietario decide la figura con asesoría legal y con lo que digan las oportunidades del SEPE, y solo se factura cuando exista la constitución legal apropiada. Los datos salen de `REQUISITOS_DE_ENTRADA_Y_DEFINICION_DE_TERMINADO.md` (elementos A01 a A17, B03 a B10): V leído en la fuente oficial, R fuente secundaria, NV sin verificar o dato aportado por el propietario.

## 1. Qué se decide

La figura del titular determina quién contrata, quién cobra, quién responde de los daños, a nombre de quién quedan la marca, el dominio, el código y los contratos, y qué ayudas se pueden pedir. Los datos de la figura se escriben en `sitio/src/datos/entidad.json` y en el aviso legal antes de abrir a personas ajenas.

## 2. Comparación

| Asunto | Autónomo (persona física) | Sociedad limitada |
|---|---|---|
| Responsabilidad | Con todo el patrimonio personal, incluidos daños por brechas de datos, garantías de hardware y producto defectuoso (A01, NV) | Limitada al capital, salvo responsabilidad personal del administrador por actos propios (NV) |
| Puesta en marcha | Alta censal y alta en el RETA; días | Certificación de denominación, capital (mínimo 1 euro), escritura, NIF, inscripción, alta censal y titular real en el mes siguiente (A02, A03; coste de notaría y registro de unos 100 euros con estatutos tipo, R) |
| Seguridad Social | Cuota reducida de 80 euros durante 12 meses en el alta inicial y después por ingresos reales (A06, R) | Alta del socio administrador en el RETA (A06) |
| Impuestos | IRPF con pagos fraccionados y reducción del 20 % en el primer ejercicio con beneficio (art. 32.3 LIRPF, A12, R) | Impuesto sobre Sociedades al 15 % en los dos primeros periodos con base positiva para entidades de nueva creación (art. 29 LIS, A12, V leído en el repositorio) |
| Notificaciones | Opcionales salvo obligación | Obligatorias por vía electrónica, con plazos desde la puesta a disposición (A13, R) |
| Marca, dominio, código y contratos | A nombre de la persona | A nombre de la sociedad, lo que facilita ayudas, inversión y venta |
| Ayudas | Menos opciones | Certificación de empresa emergente gratuita, ENISA, MicroBank y CADE exigen sociedad o escritura (A16, V) |
| Cuentas de tienda y datos públicos | El nombre legal y el domicilio personales se publican en las fichas y en el aviso legal (A14, H03) | Figura la sociedad y su domicilio |

## 3. Orden de pasos propuesto (NV, lo ajusta la gestoría y el asesor legal)

1. **Antes de cualquier alta, factura o contrato:** consulta con la gestoría y con el asesor del SEPE o del CADE sobre el pago único de la prestación por desempleo. El propietario aportó que el pago único se pide antes de iniciar la actividad y se deniega si ya hay alta de autónomo, y que darse de alta en autónomos para ser socio de una mercantil puede excluir la compatibilidad (A07, NV). Un orden equivocado puede costar la prestación.
2. **Facturar o desarrollar como persona física antes de constituir** puede impedir el tipo del 15 % si esa persona tiene más del 50 % del capital (A12, V). Por eso la regla de no facturar hasta tener la figura legal es la correcta.
3. **Elegir la figura** con la gestoría, con los resultados del paso 1.
4. **Si es sociedad:** denominación, capital, escritura por la vía de CIRCE o con un Punto de Atención al Emprendedor, NIF, inscripción, alta censal, alta del socio administrador, titular real en el mes siguiente y certificado electrónico (A02, A03, A04, A13).
5. **Cuentas a nombre del titular legal:** banco, Stripe en modo real, Vercel, Supabase, correo y tiendas de aplicaciones (A17). El propietario indica que ya tiene cuentas de desarrollador de Apple y de Google; hay que ver con el asesor si están a nombre de persona física (se publican su nombre y su domicilio) y si conviene transferir las aplicaciones a la sociedad más adelante (NV).
6. **Programa de facturación elegido con la gestoría** antes del primer cobro (`PLAN_DE_LANZAMIENTO_DE_MINIMA_INVERSION.md`, sección 6).
7. **Rellenar `entidad.json`** y el aviso legal, y solo entonces abrir a personas ajenas con datos reales y facturar.

## 4. Preguntas para la gestoría y el asesor legal

1. ¿Qué orden de pasos evita perder el pago único del SEPE y mantiene el tipo del 15 %?
2. ¿Autónomo o sociedad para un piloto gratuito y cerrado de 90 días con tres empresas? ¿Exige alta un piloto sin cobro?
3. Si se elige sociedad, ¿constituir antes del piloto o antes del primer cobro, y con qué capital?
4. ¿Cómo y cuándo se traspasan marca, dominio, código y cuentas al titular legal si se empieza como persona física?
5. ¿Qué epígrafe del IAE y qué régimen de IVA corresponden (A04, A08)? ¿Hace falta el ROI para facturar a empresas de otros Estados (A09)?
6. ¿Qué programa de facturación cumple la factura electrónica entre empresas y VERI*FACTU, e integra con Stripe (B03, B04, B06)?
7. ¿Se vende solo a empresas y profesionales, o también a consumidores? Cambia el IVA, el desistimiento, la ventanilla única y el programa de facturación (A10, B07).
8. ¿Qué retenciones y modelos informativos aparecen al pagar a abogado, revisor e instaladores autónomos (A11)?
9. ¿Qué seguros pide cada figura y se puede asegurar al autónomo y endosar a la sociedad después?
10. ¿Qué cambia si el propietario no es ciudadano de la Unión (A15, NV, solo si aplica)?

## 5. Lo que no se sabe todavía

Ninguna cifra de honorarios, de notaría o de cuotas está contrastada con presupuesto; las de este documento son orientativas (R y NV). El propietario ya indicó que buscará la asesoría legal. Este documento no sustituye la consulta ni decide por el propietario.
