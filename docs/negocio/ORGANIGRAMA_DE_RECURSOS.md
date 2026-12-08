# Organigrama empresarial de recursos de Kanten Ops

Versión 0.1, 8 de diciembre de 2026, borrador para decisión del propietario. Ordena **con qué cuenta y qué le falta** la empresa: recursos financieros, humanos, tecnológicos, técnicos, logísticos, legales, comerciales, de información y de calidad y seguridad. Es complementario a `ORGANIGRAMA_DEL_NEGOCIO.md` (qué se vende) y al organigrama funcional por fases de `docs/presentacion/organigrama/Kanten_organigrama_operacional.md`, de donde salen los códigos de rol.

**Marcas.** V leído en el repositorio. R fuente secundaria. S estimación de agente sin respaldo de clientes. NV propuesta de este documento. **Cobertura:** P persona, A agente de IA con revisión, E especialista externo. Regla de todo el organigrama: el agente propone y la persona aprueba, y lo crítico lo firman dos personas, la segunda siempre humana (V).

## 1. Vista general

```
RECURSOS DE KANTEN OPS
│
├── 1. FINANCIEROS ....... capital, gasto, ayudas, cobro y fiscalidad
├── 2. HUMANOS ........... dirección, producto, técnica, soporte, instalación, personas
├── 3. TECNOLÓGICOS ...... plataforma, repositorio, entornos y servicios en la nube
├── 4. TÉCNICOS .......... laboratorio de pruebas, protocolos, hardware de prueba y revisión
├── 5. LOGÍSTICOS ........ almacén de equipos, instalación, envíos, devoluciones y custodia
├── 6. LEGALES ........... entidad, contratos, protección de datos, marca, seguros, normativa
├── 7. COMERCIALES ....... sitio, canales, pilotos, materiales y precios
├── 8. DE INFORMACIÓN .... decisiones, estado, catálogo de reutilización y estudios
└── 9. CALIDAD Y SEGURIDAD  pruebas, revisiones independientes, claves y brechas
```

## 2. Resumen del estado de cada recurso

| Recurso | Hoy | Lo que falta | Prioridad |
|---|---|---|---|
| Financieros | El propietario no puede pagar servicios hasta el 15 de diciembre de 2026 (V) | Capital, forma jurídica, plan de ayudas leído en convocatoria oficial | Alta, tras el 15-12 |
| Humanos | Una persona y veinte funciones, todo lo técnico con agentes (V) | Responsable técnico humano, producto y cliente, instalación y soporte | Alta antes del piloto |
| Tecnológicos | Plataforma, aplicación, sitio y CI funcionando con datos sintéticos (V) | Proyecto de base de datos de pago y cuentas de tienda | Media |
| Técnicos | Verificador y provisión construidos sin aparato (V) | Placas y lectores reales probados en móviles reales | Alta |
| Logísticos | Sin rol ni almacén | Proveedor de placas, stock, instalación y custodia | Media, antes del piloto |
| Legales | Sin entidad, contratos, seguro ni procedimiento de brechas (V) | Todo lo de la sección 7 | Alta antes de datos reales |
| Comerciales | Sitio prototipo privado, sin publicar por D-068 (V) | Precios, mensaje, buzón de contacto, dominio | Media |
| De información | Registro de decisiones hasta D-074 y estado al día (V) | Mantener | Continua |
| Calidad y seguridad | 1123 comprobaciones, mutantes y revisiones de IA (V) | Revisor humano independiente | Alta |

## 3. Recursos financieros

```
FINANCIEROS
├── Capital y forma jurídica ........ sociedad limitada recomendada, capital por decidir con el abogado (V)
├── Gasto fijo .......... infraestructura, herramientas, seguros, asesores
├── Ayudas .............. ENISA, CDTI y NEOTEC, Kit Digital, apoyos andaluces
├── Ingresos ............ cuota base, por sede, por trabajador, módulos, hardware
└── Fiscalidad .......... IVA de software y de hardware, VeriFactu, facturación electrónica
```

| Concepto | Dato | Marca |
|---|---|---|
| Capacidad de pago | El propietario no puede pagar servicios hasta el 15-12-2026. Hasta entonces se decide y se documenta sin gastar | V |
| Regla de gasto | Nunca se gasta sin su aprobación, y cualquier plan de pago de herramientas se le consulta antes | V |
| Infraestructura | Supabase Pro 25 dólares al mes. Vercel Pro 20 dólares al mes | R |
| Costes fijos no salariales del primer año | Unos 42.000 euros. Un equipo de tres personas añadiría 180.000 | S |
| Equilibrio sin adquisición | Unos 15 clientes de 40 trabajadores con costes fijos de 42.000 euros | S |
| Escenario de 10 clientes | Ingresos anuales de 35.500 euros y resultado de menos 13.000 antes de adquisición | S |
| Márgenes brutos | Del 93 al 95 % en L1 a L4 y del 83 al 94 % en L6 | S |
| ENISA | Préstamos participativos y certificación de empresa emergente, que resuelve en tres meses con silencio positivo | V |
| NEOTEC | Programa del CDTI. La convocatoria de 2026 figura como cerrada desde el 14 de mayo | V |
| Kit Digital | Posible canal de ventas. Sin convocatoria abierta confirmada para empresas de 10 a 49 empleados | V |
| VeriFactu | Aplazado a 2027, con fechas del 1 de enero y del 1 de julio según el contribuyente | V |
| Hardware en alquiler | Terminal de 250 euros con cuota de 25: recuperación en unos 18 meses, de ahí la permanencia de 24 | S |

**Qué falta:** capital y forma jurídica, ofertas de seguro, gestoría para VeriFactu e IVA de hardware dentro de la Unión, y una lectura oficial de las convocatorias de 2027. Todo se prepara sin gastar y se ejecuta solo con la orden del propietario.

## 4. Recursos humanos

```
HUMANOS
├── Dirección .......... DIR propietario (P)
├── Producto y cliente . PRD (P + A), IMP implantación y éxito (P), COM comercial (P + E)
├── Técnica ............ ARQ responsable técnico (A + E hoy, P en piloto), DAT, WEB, MOV (A)
├── Calidad y seguridad  QA (P + A), SEG seguridad (P + A + E), DPD protección de datos (E + A)
├── Campo .............. INS instalación (P + E), LOG logística (P), CIC ciclo de vida (P + A)
├── Soporte ............ N1 (P), N2 (P + A), N3 ingeniería (P + A), GRD guardia (P)
└── Personas y legal ... PER gestión de personas y prevención (P + E), LEG legal y cumplimiento (E)
```

Es el organigrama funcional del documento operacional, resumido. Una misma persona puede cubrir varios roles si no viola la separación de funciones: quien produce una pieza crítica no la aprueba y nadie custodia solo una clave maestra.

| Fase | Quién trabaja | Salto |
|---|---|---|
| 0, hoy | El propietario, agentes con revisión y especialistas externos por encargo | Solo hay persona en dirección, producto, comercial y en la designación provisional de seguridad |
| 1, piloto | Responsable técnico humano, persona de producto y cliente, persona de instalación y soporte, guardia y asesores | Aparecen las primeras personas con rol propio |
| 2, estable | Equipo ampliado en instalación, soporte y logística según los centros activos, con externos para canal | El soporte y la instalación escalan con los centros y no con los clientes |

**Carencia más grave:** nadie con perfil técnico aprueba hoy las piezas críticas. El perfil, los criterios de filtro y cómo buscarlo están en `docs/PERFIL_REVISOR_HUMANO.md`. Mientras no exista, rigen las reglas de `CLAUDE.md`, sección 9, y los cuatro revisores independientes. Elegir al revisor es una acción del propietario que no se le vuelve a preguntar (D-069).

## 5. Recursos tecnológicos

```
TECNOLÓGICOS
├── Aplicación ......... Next.js 16.4.6 y React 19.3.1, PWA ligera y contenedor Capacitor
├── Servidor ........... Supabase: Postgres con RLS, Auth, Storage cifrado, funciones de borde
├── Cliente sin red .... cola cifrada con Dexie e IndexedDB, almacén detrás de una interfaz
├── Sitio .............. Next.js estático en sitio/, prototipo privado
├── Consola ............ shadcn/ui y Tailwind, armazón adaptado de Studio Admin (MIT)
├── Entornos ........... local, prueba y producción separados; producción solo con orden del propietario
├── Automatización ..... CI con pruebas de base de datos, mutantes, licencias y e2e
└── Agentes ............ director de proyecto, investigador, revisores y comprobador
```

| Recurso | Estado | Nota |
|---|---|---|
| Base de datos | Esquemas `core`, `ledger`, `l1` y `l4` con RLS y 1123 comprobaciones (V) | Falta confirmar en el Supabase local del Mac la suposición sobre el dueño de las tablas (NV) |
| Aplicación | Cola cifrada, transporte con reintentos y estados incluido `retenido` (V) | Pruebas en iPhone y Android reales pendientes |
| Contenedor nativo | Contenedor vacío creado (D-066) | Cuentas de Apple y Google solo con aprobación del propietario |
| Sitio | Prototipo con 13 páginas, noindex y sin cookies (V) | Publicación solo con orden expresa (D-068) |
| Proyecto de base de datos de pago | No existe | Obligatorio antes de datos reales |
| Licencias | Política D-045 y revisión de dependencias con `npm run licenses` | Sin AGPL, GPL ni BSL |

## 6. Recursos técnicos

```
TÉCNICOS
├── Laboratorio de pruebas ... placas NTAG 424 DNA, dos lectores y móviles del propietario (H0, D-016)
├── Protocolos .............. SDM y SUN, NDEF, CMAC, ECDSA P-256, SHA-256, WebCrypto, WebAuthn
├── Verificación ............ pgTAP, mutantes de prueba, oráculo de SDM, e2e de dispositivos
├── Revisión ................ seguridad, lógica de negocio, comprobación funcional
└── Estudios ................ hardware, competencia, sectores, reglas como datos, sellado y evidencia
```

| Recurso | Estado | Falta |
|---|---|---|
| Hardware de prueba | Placas y dos lectores aprobados y comprados (D-016) | Probarlos con móviles reales y comprobar que el lector acepta el NTAG 424 DNA |
| Pruebas de protocolo | Verificador SDM contra un oráculo propio (V) | Chips que lleguen con las claves de fábrica y prueba en iPhone |
| Pruebas de seguridad | Revisiones de IA con hallazgos corregidos, 31 y 66 mutantes superados (V) | Strix, ZAP, dispositivos reales y prueba de penetración externa antes del nivel Crítico |
| Dispositivos de referencia | Terminales profesionales leídos solo como referencia (V) | Ninguno probado |

## 7. Recursos logísticos

```
LOGÍSTICOS
├── Compras ............ proveedor de placas, lectores y terminales
├── Almacén ............ stock, reposición y etiquetado por lotes
├── Instalación ........ de 45 a 60 minutos por centro pequeño y hasta 24 horas de curado (NV)
├── Envíos ............. a centros y a instaladores
├── Custodia ........... contrato, acta de entrega, borrado remoto y seguro
└── Devoluciones ....... ciclo de vida, reciclaje y residuos con externo
```

**Estado:** sin rol ni almacén hasta la fase 1, con LOG y CIC previstos en el organigrama operacional. Dato leído de proveedor: la pegatina de 0,79 euros y el disco antimetal de 0,94 a 1,08 en el tramo de 100 unidades, sin stock el día de la consulta (V). La venta de hardware dentro de la Unión necesita gestoría por el IVA, y revender exige marcado CE y declaración de conformidad (V). Las etiquetas se venden y no se alquilan (S).

## 8. Recursos legales

```
LEGALES
├── Entidad ............ sociedad limitada recomendada, pendiente del abogado mercantil
├── Contratos .......... términos de servicio, encargo de tratamiento, custodia de hardware, piloto
├── Protección de datos  DPD externo, evaluación de impacto, texto informativo, registro de tratamientos
├── Propiedad intelectual  marca Kanten Ops, dominio kantenops.com, código y documentación
├── Seguros ............ responsabilidad civil y ciberriesgo
├── Normativa de producto  RGPD, Ley 5/2014, registro de jornada, Reglamento de IA, marcado CE
└── Certificaciones .... ISO 27001, ENS y SOC 2 solo cuando un cliente concreto las exija
```

| Recurso | Estado | Fuente |
|---|---|---|
| Entidad jurídica | No existe. Se constituye tras el 15-12-2026 si el propietario lo decide y lo paga | V |
| Marca | «Kanten Ops» es la opción de menor riesgo en las búsquedas de la OMPI del 7-12-2026. Faltan EUIPO y OEPM, y no debe solicitarse antes del informe de anterioridades | V |
| Dominio | kantenops.com por confirmar a nombre de la sociedad con segundo administrador | V |
| Contratos | Sin redactar. Se preparan con hechos de lo construido, en paralelo y sin bloquear la construcción | V |
| Protección de datos | El RGPD obliga a designar delegado si hay observación habitual y sistemática a gran escala, valoración para el abogado | V |
| Seguros | Sin contratar. Hace falta lista de exclusiones revisada | V |
| Ley 5/2014 | Afecta a L2 y a L6. Kanten no pretende ser empresa de seguridad privada | V |
| Reglamento europeo de IA | El empleo es uso de alto riesgo, aplicable desde el 2 de diciembre de 2027 | V |
| Servicios de nivel | El plan Pro de Supabase no incluye SLA del 99,9 %, así que no se promete en contrato | V |
| Certificaciones | Costes de primer año entre unos diez mil y varias decenas de miles, según fuentes comerciales | R |

Todo lo jurídico lo dictamina un abogado. Un dictamen que no existe no se da por obtenido (V). Las preguntas están en `docs/PREGUNTAS_PARA_ABOGADOS.md`.

## 9. Recursos comerciales

```
COMERCIALES
├── Sitio y landing ........ prototipo privado, animado en proceso, sin publicar
├── Materiales ............. descripción ampliada, resumen de una página, presentación, glosario, dosier
├── Canales ................ venta directa, socios con contrato, Kit Digital
├── Pilotos ................ 30 días gratis hasta en 3 sedes, piloto de pago de 60 a 90 días
└── Precios ................ hipótesis de agente, sin validar con clientes
```

**Estado:** los materiales existen en `docs/presentacion/`. El sitio no se publica hasta que el propietario lo ordene y se cumplan las puertas de D-068. El buzón contacto@kantenops.com y los precios de ejemplo siguen pendientes de decisión del propietario. No se usan testimonios, cifras de clientes ni sellos de certificación que no existan (V).

## 10. Recursos de información

```
DE INFORMACIÓN
├── CLAUDE.md ............... memoria persistente y reglas del proyecto
├── Registro de decisiones .. D-001 a D-074, con razón y fecha
├── Estado y pendientes ..... docs/ESTADO_Y_PENDIENTES.md y mensaje de arranque
├── Catálogo de reutilización  licencias leídas y decisión de adoptar, adaptar o construir
├── Estudios ................ sector, competencia, hardware, legal, marca, SAP y GoodBarber
└── Paquetes de línea ....... documentación por L1 a L6
```

Toda cifra de un documento lleva su marca V, R o NV, y el agente informa al final de cada respuesta de lo que sigue sin responder (V, `CLAUDE.md`, sección 9).

## 11. Recursos de calidad y seguridad

```
CALIDAD Y SEGURIDAD
├── Pruebas ......... pgTAP, unitarias, e2e, mutantes
├── Revisión ........ seguridad, lógica de negocio y comprobación, independientes del constructor
├── Claves .......... política de custodia con dos personas, por escribir antes de grabar placas
├── Brechas ......... aviso al cliente en menos de 24 horas y notificación completa en 72
└── Garantías ....... cada subetapa cierra con informe de lo que garantiza, lo que no comprobó y el riesgo
```

## 12. Lo que este organigrama no resuelve

* **Importes definitivos.** Todas las cifras de coste e ingreso son estimaciones sin respaldo de clientes.
* **Quién ocupa cada rol de la fase 1.** Elegirlo es del propietario, con los perfiles de `PERFIL_REVISOR_HUMANO.md`.
* **Capital y forma jurídica.** Dependen del abogado y de la decisión de pago del propietario.
* **Logística real.** No hay proveedor elegido ni stock más allá del material de prueba.
