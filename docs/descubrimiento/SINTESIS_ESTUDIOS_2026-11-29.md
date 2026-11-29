# Síntesis de los diez estudios del 29-11-2026

Esta nota reúne lo que dicen los cinco estudios de software (P_) y los cinco estudios amplios (Q_). No sustituye a ninguno: sirve para decidir con una sola lectura y para saber qué falta. Todo lo que dice «decisión» es una propuesta del equipo de construcción, salvo lo que ya figure en el registro de decisiones. Una «regla» es solo lo que tiene fuente en `docs/REGLAS_Y_CONSEJOS.md`; lo demás es consejo.

## 1. Límite común a los diez estudios

Los créditos de búsqueda se agotan hasta el 30-11-2026 a las 06:44 UTC, y el proxy de la sesión rechazó todos los sitios oficiales y comerciales relevantes (BOE, EUR-Lex, AEPD, CEPD, Red.es, ENISA, CDTI, OEPM, EUIPO, SAT, Zapier, Make, Factorial, Sesame y otros). Por eso solo se leyeron con marca V las licencias de repositorios públicos. Toda cifra, fecha o norma procede del repositorio (marca R) o queda sin verificar (NV). Ninguna cifra legal o de precio de estos estudios debe citarse hacia fuera.

## 2. Decisión por pieza de software

| Pieza | Decisión | Base | Nota |
|---|---|---|---|
| Condiciones de reglas | Adaptar CEL (spec Apache-2.0), elegir motor tras prueba de paridad servidor y navegador | V licencias | Si falla, subconjunto propio |
| Validación de documentos de reglas | Adoptar ajv (MIT), pg_jsonschema si el proyecto lo permite | V | |
| Resolución sede, tenant, plataforma | Construir | Ninguna pieza lo modela | Suelos y herencia no delegable |
| Versiones de reglas | Construir tabla propia | | temporal_tables solo como referencia |
| Libro de ausencias y saldos | Construir en Postgres, solo inserción, saldo como suma | V licencias GPL, AGPL, LGPL: solo estudiar | Frappe HRMS, OrangeHRM, Odoo, Substrat no se incorporan |
| Festivos | Adoptar la librería `holidays` (MIT) como fuente de partida con revisión | V | Datos de `date-holidays` (CC BY-SA) no se copian |
| Exportación a nómina | Construir formato neutro con tabla de códigos por cliente | NV: no hay especificación pública | México (CFDI) fuera del primer año |
| Sellado de tiempo y pruebas | Adoptar openssl ts y pyHanko para verificación externa; adaptar pkijs con asn1js y asn1-tsp; @signpdf para actas | V licencias | LICENSE de @peculiar/asn1-tsp sin leer |
| Formato del paquete verificable y su verificador | Construir | | |
| Contrato de webhooks | Adoptar Standard Webhooks, OpenAPI, Redocly CLI, Scalar | V | Licencia de `standardwebhooks` en conflicto |
| Despachador de eventos | Construir sobre pgmq y pg_cron | | Svix como plan B |
| SCIM | Construir tras leer RFC 7643 y 7644 | | |
| Entorno de pruebas sin pagar | Seguir con Supabase CLI local, Docker, Postgres local y túnel rápido de cloudflared | V licencias | Descartar PocketBase, localtunnel, ngrok y CockroachDB |

Descartadas por licencia o mantenimiento: n8n, Nango, Speakeasy, Windmill, Form.io, Unleash, expr-eval, json-logic-js, json-rules-engine, pgcel, timestamp-authority, Trillian, Rekor como servicio, node-forge como cliente de sello. El SDK de Sesame (`@sesamehr/sdk`) apunta a su API privada y no debe usarse.

## 3. Correcciones a documentos existentes que piden los estudios

1. pkijs 4.0.1 no trae módulo de sellado: el informe B debe corregirse para citar `@peculiar/asn1-tsp`.
2. El catálogo marcaba FreeTSA como «adoptar»; pasa a «condicional» hasta leer sus condiciones.
3. NEOTEC es del CDTI, no de ENISA (estudio de empresa).
4. Las marcas V del dossier sobre ciberresiliencia (art. 14 y su fecha, E5 y D11) deben rebajarse a R porque no se leyeron hoy.
5. `docs/PREGUNTAS_PARA_ABOGADOS.md` dice «puestos en servicio» donde el modelo C dice «puestos en el mercado» para la responsabilidad por productos: hay que unificar.

No se han aplicado todavía. Cada una se aplica en una subetapa de limpieza, sin tocar `CLAUDE.md` sin orden del propietario.

## 4. Contradicciones entre documentos (estudio de propósito)

Diez, de más a menos costosas: Pulse con «rutas» frente al plan de negocio que descarta seguir rutas; kill switch «inmediato» frente a la nota K (solo borra datos de la app y con conexión); D-023 frente a criterios comerciales del piloto; revisor humano como puerta de entrada frente a D-034 y D-037; «IA no se vende» frente al módulo Asistente IA; marca propia o reventa del hardware; «no calcula nómina» frente a D-041; `ESTADO_Y_PENDIENTES.md` y `CLAUDE.md` desfasados respecto a D-043 (WatermelonDB, HMAC); puertas de demanda de `PLAN_VERIFICACION_Y_ESCALAMIENTO.md` que D-027 sustituyó; y precios frente a «no vender al coste lo gratis». La resolución es del propietario.

## 5. Preguntas nuevas para abogados

No se ha editado `PREGUNTAS_PARA_ABOGADOS.md`. Los estudios proponen las siguientes, con su texto en cada archivo:

- Laboral y evidencia (`Q_legal_laboral_y_evidencia.md`, sección 12): T12 a T22, M18, M19 y X5 a X8. La central: valor probatorio de un registro con sello y cadena bajo la LEC consolidada tras la Ley 6/2020.
- Producto UE (`Q_legal_producto_ue.md`): 16 preguntas, con NL-02 a NL-05 como las más urgentes (sello externo y hash con sal destruida como dato personal; custodia de la clave de seudonimización; copias de seguridad tras destruir la clave) y NL-07 (libros electrónicos cualificados de la revisión de eIDAS).
- Sellado: valor jurídico de un sello gratuito, uno cualificado y una firma PAdES con certificado propio; LGPL de EU DSS y OpenTimestamps.
- Ausencias: datos de bajas por enfermedad bajo el RGPD; choque entre libro inmutable y supresión.
- Integraciones: contrato de encargo y ubicación cuando los datos de personal pasan por terceros.
- Empresa: forma y capital de la sociedad con abogado mercantil; informe de anterioridades de la marca.

La integración en el documento maestro de preguntas se hace en una pasada aparte, con numeración revisada, para no mezclar identificadores.

## 6. Huecos priorizados (estudio de propósito)

Los siete primeros: sociedad y titularidad de activos; presupuesto con tope; abogado de datos; brechas y guardia; continuidad y cese; seguros; VeriFactu (1-1-2027 para sociedades según fuente secundaria). Siguen gobierno ético, riesgos, soporte, comercial validado, personas, marca, accesibilidad, métricas, internacionalización, sostenibilidad y crecimiento o salida. NIS2 no aparece analizada en ningún documento del repositorio.

## 7. Lo que cada estudio dejó pendiente de lectura para el 30-11-2026

La lista exacta está en la sección final de cada archivo. En conjunto, depende de que se permitan los dominios oficiales en la red de la sesión o de que el propietario lea directamente los textos.

## 8. Consejos de estrategia que no son reglas

Precio base más módulos con equivalente por empleado publicado; sin plan gratuito permanente en L1; vender el hardware en lugar de alquilarlo al arrancar; 10 a 20 entrevistas sobre lo que las empresas hicieron en el pasado antes de abrir un programa de comisiones; Kit Digital no cuenta como canal hasta que se confirme una convocatoria. Todos son consejo y llevan marca R o NV.
