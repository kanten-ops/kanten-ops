# D. Seguridad, calidad, pruebas y operación: descubrimiento "reuse-first"

Fecha: 2026-11-21. Método: licencias leídas con curl en raw.githubusercontent.com y versiones en registry.npmjs.org y pypi.org. Confianza: **[V]** leído en la fuente ahora, **[R]** fuente secundaria, **[NV]** no verificado. Esfuerzos ahorrados marcados [NV] porque son estimaciones. Nota de entorno: api.github.com no está habilitado en esta sesión, de modo que no se verificaron fechas de último commit ni estrellas; la actividad se mide con la fecha de la última publicación en npm o PyPI cuando existe.

Contexto del proyecto leído en CLAUDE.md: RLS en toda tabla de negocio con prueba de aislamiento entre dos tenants, ledger solo de inserción, regla de no incorporar AGPL, y flujo con aprobación explícita por fase. El plan de negocio ya prevé "pruebas de RLS generadas por tabla con dos tenants y cinco roles" y una consulta de CI que falla si una tabla carece de política.

---

## Parte 1. Strix y análisis de seguridad

### 1.1 Qué es Strix (lo que pidió el usuario)

Strix es un agente de pruebas de penetración con IA, de código abierto, de la organización usestrix. Ejecuta equipos de agentes que lanzan el código o la aplicación, buscan vulnerabilidades y las validan con pruebas de concepto reales **[V, README]**. Se instala con un script, necesita Docker en marcha y una clave de un modelo de lenguaje de cualquier proveedor soportado por LiteLLM (OpenAI, Anthropic, Google, OpenRouter, etc.) **[V]**.

| Dato | Valor | Confianza |
|---|---|---|
| Enlace | https://github.com/usestrix/strix, sitio https://strix.ai, paquete PyPI `strix-agent` | V |
| Licencia | Apache 2.0, leída en `raw.githubusercontent.com/usestrix/strix/main/LICENSE` | V |
| Última publicación | 1.7.0 en PyPI, subida el 2026-10-05, requiere Python 3.12 o superior | V |
| Modos de uso | CLI abierta y gratuita con tu propia clave de modelo; Strix Cloud (de pago, sin Docker ni clave propia); Enterprise (SSO, informes SOC 2, ISO 27001, PCI) | V, README |
| Salidas | `penetration_test_report.md`, `vulnerabilities.json`, `findings.sarif` (SARIF 2.1.0), `run.json` | V, AGENTS.md |
| Códigos de salida | 0 limpio, 1 error, 2 vulnerabilidades encontradas; `--fail-on high` limita el fallo a severidad alta y crítica | V |
| Control de coste | `--max-budget <USD>` y `--scan-mode quick` o `deep`; en CI se limita solo a los ficheros cambiados del PR | V |

**Integración en CI contra un entorno de pruebas.** El propio repositorio publica una receta de GitHub Actions: `actions/checkout` con `fetch-depth: 0`, instalación con el script, y `strix -n -t ./ --scan-mode quick --max-budget 10` con dos secretos (`STRIX_LLM` y `LLM_API_KEY`). Añade un paso que falla si `run.json` no tiene `status: completed`, porque una ejecución que agota el presupuesto sale con código 0 sin haber terminado **[V, skill ci-security-scanning-with-strix]**. Para OpskrOn, la forma sensata es una ejecución nocturna o previa a cada versión (no en cada PR) contra una URL de preview de Vercel y un proyecto Supabase de rama dedicado, con datos sintéticos de dos tenants, y no contra producción.

**Costes.** El software es gratis; se paga el modelo. La documentación de Strix Cloud indica que una revisión de código de solo fuente "empieza en 60 créditos" **[V, AGENTS.md]**, pero no encontré el precio por crédito ni un coste típico en euros por escaneo con la CLI **[NV]**. Se controla con `--max-budget`; una receta oficial usa 10 USD por ejecución, por lo que un uso nocturno rondaría como máximo 300 USD al mes en el peor caso, cifra de techo, no medida **[NV, estimación]**. Existe un riesgo adicional: el código y los datos de prueba viajan al proveedor del modelo.

**Riesgos de usarlo.**

| Riesgo | Detalle y mitigación |
|---|---|
| Ataque activo | Lanza exploits reales. Solo contra entornos propios y autorizados (el propio AGENTS.md lo dice). Nunca contra producción ni contra el proyecto Supabase real. |
| Fuga de datos | Envía código y respuestas al LLM. Usar datos sintéticos, secretos de prueba y un proveedor con acuerdo de no entrenamiento. Relevante con RGPD. |
| Falsa tranquilidad | Un 0 solo cubre lo que analizó. No sustituye una auditoría ni las pruebas de RLS deterministas. No puede citarse en contratos como "certificación". |
| Coste descontrolado | Obligatorio fijar `--max-budget` y comprobar `run.json`. |
| Cadena de suministro | Instalar con `curl | bash` desde strix.ai. Mejor fijar versión por pipx o uv (`strix-agent==1.7.0`) y revisar. |
| Madurez | La versión 1.x es reciente y los resultados de agentes LLM varían entre ejecuciones **[R]**. |

**Veredicto.** ADAPTAR como capa complementaria y no bloqueante al principio (nocturna, informativa), nunca como única puerta. Las puertas bloqueantes siguen siendo las deterministas. Ahorro: una prueba de penetración externa inicial cuesta miles de euros y semanas **[NV]**; Strix cubre una primera ronda barata de OWASP Top 10 y IDOR/BOLA entre tenants, que es justo el riesgo principal de OpskrOn.

### 1.2 Alternativas a Strix (agentes y escáneres dinámicos)

| Candidato | Qué resuelve | Licencia verificada | Actividad | Encaje | Recomendación |
|---|---|---|---|---|---|
| OWASP ZAP (zaproxy/zaproxy) | Escáner DAST clásico, con imágenes Docker para CI y escaneo de línea base contra una URL | Apache 2.0, LICENSE en rama main **[V]** | Sin verificar fecha **[NV]** | Muy alto: determinista, gratis, sin LLM. Cubre cabeceras, XSS, inyección reflejada. No entiende la lógica entre tenants | **ADOPTAR** como DAST de línea base contra la preview |
| Nuclei (projectdiscovery/nuclei) | Plantillas YAML de vulnerabilidades conocidas y malas configuraciones | MIT, LICENSE.md en main **[V]** | Sin verificar **[NV]** | Medio: bueno para exposición y configuraciones, poco para lógica propia | **VIGILAR** |
| Strix | Ver arriba | Apache 2.0 **[V]** | 1.7.0, 2026-10-05 **[V]** | Alto para lógica de autorización entre tenants | **ADAPTAR** |
| Otros agentes de pentest con IA (PentAGI, PentestGPT, Shannon) | Mismo concepto | No verificada, algunos podrían ser AGPL **[NV]** | **[NV]** | Estudiar solo si Strix falla | **VIGILAR**; si alguno es AGPL, solo ejecutarlo como herramienta externa, nunca incorporarlo |
| Prueba de penetración humana (empresa externa) | Evidencia para clientes y para el ledger como producto de seguridad | No aplica | No aplica | Necesaria antes de vender "Crítico" | **ADOPTAR** antes del lanzamiento comercial, presupuesto aparte |

### 1.3 Análisis estático, dependencias, secretos y SBOM

| Candidato | Qué resuelve | Licencia verificada (cómo) | Última publicación / actividad | Encaje y coste | Riesgos | Recomendación y ahorro [NV] |
|---|---|---|---|---|---|---|
| Semgrep CE (semgrep/semgrep) | SAST rápido con reglas para TypeScript, Next.js, JWT, SQL | Motor LGPL 2.1 **[V]**, LICENSE rama master. Las reglas del registro llevan "Semgrep Rules License v1.0" **[V]** en semgrep/semgrep-rules, con restricciones de uso comercial como servicio, a revisar | Sin verificar **[NV]** | Alto. Gratis en CI. Uso interno de la herramienta no incorpora código al producto | La licencia de reglas limita redistribución; no embeberlas en el producto | **ADOPTAR** como puerta SAST; 1 a 2 días de configuración frente a semanas escribiendo reglas |
| CodeQL (github/codeql, CLI en github/codeql-cli-binaries) | SAST profundo de GitHub, con consultas de flujo de datos | Términos de uso de GitHub CodeQL, no OSI **[V]**, LICENSE.md de codeql-cli-binaries. Gratis en repos públicos; en privados exige GitHub Code Security de pago **[R, NV]** | Sin verificar | Medio. Si el repositorio es privado, comprobar el coste por committer antes | Coste oculto en privado | **VIGILAR**; usar Semgrep primero |
| Trivy (aquasecurity/trivy) | Escaneo de dependencias, contenedores, IaC, secretos y SBOM | Apache 2.0 **[V]**, LICENSE en main | Sin verificar | Alto, una sola herramienta | Debe comprobarse el historial de incidentes de seguridad de su Action y fijar la acción por SHA **[NV]** | **ADOPTAR** (fijando por hash); pruebas de dependencias en 1 día |
| OSV-Scanner (google/osv-scanner) | Cruza el lockfile con la base OSV, incluidos avisos de npm | Apache 2.0 **[V]** | Sin verificar | Alto, sin falsos avisos de más; complementa a Trivy | Ninguno relevante | **ADOPTAR** (puede reemplazar a Trivy para dependencias si se quiere una sola pieza simple) |
| gitleaks (gitleaks/gitleaks) | Detecta secretos en commits y en el historial | MIT **[V]**, LICENSE en master | Sin verificar | Alto: pre-commit y CI. Imprescindible con claves de Supabase y de modelos | Falsos positivos manejables con lista de excepciones | **ADOPTAR** |
| Dependabot (GitHub) | Avisos y PR de actualización de dependencias | Servicio de GitHub, no es código que se incorpore **[R]** | Servicio | Alto, sin infraestructura propia | Solo funciona en GitHub | **ADOPTAR** |
| Renovate (renovatebot/renovate) | PR automáticos más configurables que Dependabot | **AGPL-3.0-only** en el paquete npm `renovate` (registry.npmjs.org, versión 44.257.6, modificada 2026-11-21) **[V]**; no localicé el LICENSE por ruta estándar | Muy activo: publicado el mismo día **[V]** | Medio. Se usaría como app alojada o acción, sin incorporar código. Encaje con la regla AGPL: solo como servicio externo, no como dependencia | Confusión con la regla "no AGPL". Consultar al abogado si se autoalojara | **VIGILAR**; preferir Dependabot por simplicidad |
| Syft (anchore/syft) | Genera SBOM (SPDX o CycloneDX) de repos e imágenes | Apache 2.0 **[V]** | Sin verificar | Medio. Útil para clientes que piden SBOM en licitaciones | Ninguno | **ADOPTAR** cuando haya primer cliente que lo pida; antes basta Trivy |
| CycloneDX/cdxgen | SBOM de proyectos Node, más específico | Apache 2.0 **[V]** | Sin verificar | Bajo si ya se usa Syft o Trivy | Solapamiento | **VIGILAR** |
| zizmor (zizmorcore/zizmor) | Análisis estático de los propios workflows de GitHub Actions (inyección de comandos, permisos excesivos) | MIT **[V]** | Sin verificar | Alto y barato: protege el CI | Ninguno | **ADOPTAR** |
| OpenSSF Scorecard (ossf/scorecard) | Puntúa buenas prácticas del repositorio (ramas protegidas, versiones fijadas) | Apache 2.0 **[V]** | Sin verificar | Medio: útil para evidencia a clientes | Ninguno | **VIGILAR** hasta tener repositorio público o auditoría |


---

## Parte 2. Pruebas de aislamiento multi-tenant, RLS y licencias

### 2.1 Pruebas de RLS

Regla del proyecto (CLAUDE.md sección 4): "una tabla sin política RLS no se fusiona; cada migración que crea tablas incluye sus políticas y una prueba de aislamiento entre dos tenants". Hay tres capas reutilizables, y las tres son gratuitas.

| Candidato | Qué resuelve | Licencia verificada (cómo) | Última publicación | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|---|
| pgTAP (theory/pgtap, https://pgtap.org) | Marco de pruebas unitarias en SQL para Postgres. Es el ejecutor oficial de `supabase test db` | Licencia PostgreSQL: `META.json` del repositorio la declara con enlace a postgresql.org/about/licence **[V]**. Versión 1.3.5 **[V]** | 1.3.5 (fecha no leída) | Muy alto. Ya viene con Supabase. Permite escribir "como el usuario del tenant A, `select` en la tabla X devuelve 0 filas de B" | Hay que escribir las pruebas por tabla, pero se pueden generar | **ADOPTAR**. Ahorra construir un arnés propio |
| Supabase CLI `supabase test db` | Ejecuta los `.sql` de `supabase/tests/database` con pgTAP en una base local desechable | Paquete npm `supabase` con licencia MIT, 3.2.0, modificado 2026-11-20 **[V]** | Muy activa | Alto. La guía oficial incluye un workflow de GitHub Actions con `supabase/setup-cli@v1`, `supabase db start` y `supabase test db` **[V, supabase.com/docs/guides/deployment/ci/testing]** | Ninguno | **ADOPTAR** |
| supabase-test-helpers de Basejump (usebasejump/supabase-test-helpers) | Funciones de ayuda: `tests.create_supabase_user`, `tests.authenticate_as`, `tests.clear_authentication`, `tests.rls_enabled`, para simular usuarios con JWT en pruebas | MIT, `LICENSE.md` en main **[V]**. Se instala con la extensión `dbdev` **[V, README]** | Fecha no verificada **[NV]**. Las versiones citadas en el README son antiguas (0.0.2 en el texto) | Alto: evita escribir a mano la simulación de claims. El README advierte no activarla en producción, solo en tests | Proyecto pequeño y posiblemente poco mantenido, y `dbdev` es una pieza más. Alternativa: copiar las pocas funciones al repositorio (MIT lo permite) y fijarlas | **ADAPTAR**: fijar versión y copiar a `supabase/tests/` si `dbdev` estorba |
| Basejump (usebasejump/basejump) | Plantilla SaaS multi-tenant con cuentas, miembros, roles y RLS ya hechos | MIT, `LICENSE.md` en main **[V]** | No verificada, estado "starter kit" **[NV]** | Medio: su modelo de equipos y roles es una referencia para `tenant_id`, pero OpskrOn ya definió claim firmado y función auxiliar única. No importar tal cual | Su esquema difiere del nuestro; riesgo de mezclar dos modelos | **VIGILAR** como referencia de patrones de políticas y de pruebas; no adoptar el esquema |
| Supabase Advisors (security y performance) | Comprobaciones deterministas: RLS desactivado, políticas permisivas, vistas con `security definer`, funciones con `search_path` mutable, índices que faltan | Servicio de plataforma. El motor `supabase/splinter` es licencia PostgreSQL, `LICENSE` en main **[V]** | La documentación oficial las describe hoy, accesibles desde Studio, MCP `get_advisors`, CLI `supabase db advisors` y API **[V, docs/guides/database/database-advisors]** | Muy alto: `supabase db advisors` en CI falla si hay una tabla pública sin RLS | Algunos avisos son intencionales y requieren lista de excepciones | **ADOPTAR** como puerta bloqueante en CI |
| Supabase `splinter.sql` en el repositorio | Consulta única con todos los lints, ejecutable contra la base local de pruebas | PostgreSQL license **[V]** | Mantenido por Supabase | Alto como alternativa si el CLI no expone el comando que se necesita | Los lints de API-exposure dependen de `pgrst.db_schemas`, que no existe en un `psql` plano **[V, README]** | **ADAPTAR** si hace falta |

**Patrón recomendado de prueba de aislamiento (a construir sobre lo anterior, mínimo propio).**

1. Una prueba pgTAP "generada" que recorre `pg_tables` del esquema público y falla si existe alguna tabla de negocio sin `relrowsecurity` o sin política. Es la "consulta de CI" que ya pide el plan de negocio.
2. Una prueba por tabla con dos tenants sembrados y los cinco roles (Operario, Supervisor, Dispatcher, Admin del Tenant, SuperAdmin): con el claim del tenant A no se leen, insertan ni modifican filas del tenant B.
3. Una prueba específica del ledger: `update` y `delete` fallan para todos los roles, incluido el admin, y el hash se calcula en el servidor.
4. Una prueba de que ningún cliente puede enviar su propio `tenant_id` como dato de confianza (la inserción con `tenant_id` ajeno debe fallar).
5. Pruebas de la función auxiliar única que lee el claim del JWT, con claims ausentes, mal formados o con otro tenant.

Lo que **no** existe, que yo haya encontrado, es un paquete reutilizable que genere automáticamente las pruebas por tabla para un esquema propio **[NV: no lo encontré, no es prueba de que no exista]**. Es la única parte que probablemente haya que construir, y es pequeña (un generador de SQL de unas decenas de líneas).

### 2.2 Cumplimiento de licencias de dependencias (regla: no incorporar AGPL)

| Candidato | Qué resuelve | Licencia verificada (cómo) | Última publicación | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|---|
| `license-checker` (npm) | Lista las licencias de todas las dependencias y falla si aparece una prohibida (`--failOn`) | BSD-3-Clause, registro npm **[V]** | 25.0.1, 2022-06-19 **[V]** | Medio: funciona pero lleva años sin publicar | Sin mantenimiento; puede fallar con licencias en formato SPDX nuevo | **VIGILAR**; mejor `license-report` |
| `license-report` (npm) | Genera informe de licencias en JSON o tabla, ejecutable en CI | MIT, registro npm **[V]** | 6.8.6, 2026-10-09 **[V]** | Alto: mantenido, fácil de combinar con una lista de licencias permitidas | Hay que escribir el filtro de "AGPL, SSPL, GPL prohibidas" (pocas líneas) | **ADOPTAR** |
| `@cyclonedx/cyclonedx-npm` | Genera SBOM CycloneDX de proyectos npm, que incluye licencias | Apache-2.0, registro npm **[V]** | 7.0.1, 2026-11-13 **[V]** | Alto: un solo artefacto sirve de SBOM y de fuente para auditar licencias | Ninguno | **ADOPTAR** |
| ScanCode Toolkit (aboutcode-org/scancode-toolkit) | Escaneo profundo de licencias y copyright en el código fuente (útil si se copia código ajeno) | Apache-2.0 con datos CC-BY-4.0, paquete PyPI 32.5.0 con `license_expression` "Apache-2.0 AND CC-BY-4.0 AND LicenseRef-scancode-other-permissive AND LicenseRef-scancode-other-copyleft" **[V]** | 32.5.0 **[V]** | Alto para una revisión puntual antes de vender; pesado para CI en cada PR | Requiere Python y tiempo de escaneo | **ADOPTAR** como revisión previa a lanzamiento, no en cada PR |
| Trivy modo licencias | Detecta licencias en lockfiles junto con las vulnerabilidades | Apache-2.0 **[V]** | Ver 1.3 | Alto si ya se usa Trivy: una sola herramienta | Cobertura de licencias menos fina que ScanCode **[NV]** | **ADOPTAR** como puerta rápida |
| LicenseFinder (pivotal/LicenseFinder) | Gestor de licencias con lista de decisiones aprobadas | MIT, LICENSE en master **[V]** | Sin verificar | Medio: útil si hubiera varios lenguajes; OpskrOn es sobre todo npm | Más complejidad que `license-report` | **VIGILAR** |
| FOSSA (fossas/fossa-cli y servicio) | Plataforma comercial de cumplimiento y SBOM | CLI con **CPAL-1.0** (Common Public Attribution License) en LICENSE de master **[V]**; el servicio es de pago | Sin verificar | Bajo para una fase inicial: coste y licencia de atribución | CPAL no es AGPL pero exige atribución; coste de plataforma | **DESCARTAR** por ahora |

**Hallazgo importante sobre la regla AGPL.** Varias herramientas operativas que suenan a opción natural son AGPL: Unleash (`Unleash/unleash`, LICENSE en main y paquete `unleash-server` con `AGPL-3.0-or-later`, versión 8.3.1) **[V]**, Grafana (`grafana/grafana`, AGPL-3.0, LICENSE en main) **[V]**, k6 (`grafana/k6`, AGPL-3.0, LICENSE.md en master) **[V]** y Renovate (`renovate`, AGPL-3.0-only) **[V]**. La regla del proyecto prohíbe *incorporar* código AGPL; ejecutar una de estas piezas como servicio o herramienta externa sin modificarla ni enlazarla no es lo mismo, pero **eso lo debe confirmar el abogado** (el propio plan lo marca así) **[R]**. Conviene fijar en la política: "AGPL solo como herramienta externa no modificada, nunca como librería ni dentro del producto ni del repositorio". Los SDK cliente de Unleash (`unleash-client`, Apache-2.0, 6.12.2, 2026-09-28) **[V]** sí son permisivos.

---

## Parte 3. CI/CD, observabilidad, feature flags, copias de seguridad, pruebas E2E y flujos de agentes

### 3.1 CI/CD, entornos y despliegue

| Candidato | Qué resuelve | Licencia / condiciones verificadas | Actividad | Encaje y coste | Riesgos | Recomendación |
|---|---|---|---|---|---|---|
| GitHub Actions + `supabase/setup-cli` | Pipeline estándar: migraciones, `supabase test db`, despliegue | `setup-cli` MIT, LICENSE en main **[V]**. Receta oficial de pruebas **[V, docs/guides/deployment/ci/testing]** | Oficial de Supabase | Alto: sin servidor propio. Coste de minutos de Actions **[NV]** | Secretos del repositorio; fijar acciones de terceros por SHA y analizarlas con zizmor | **ADOPTAR** |
| Supabase Branching | Un proyecto Supabase efímero por PR, clonado de la base, sin datos por defecto, borrado al cerrar el PR; ramas persistentes para staging | Documentación oficial **[V, docs/guides/deployment/branching]**. Es una función de plataforma con coste por rama activa en planes de pago **[NV: no leí la tabla de precios]** | Oficial | Alto: encaja con "datos sintéticos de dos tenants" y con DAST/Strix contra preview. Los secretos de autenticación llevan valores provisionales y hay que ponerlos como secretos de rama **[V]** | Coste por rama; no hay datos reales, bien para RGPD | **ADOPTAR** |
| Supabase "managing environments" (local, staging, producción con tres ramas de git) | Alternativa más barata a Branching: una base de staging fija | Documentación oficial **[V, docs/guides/deployment/managing-environments]** | Oficial | Alto como arranque barato | Menos aislamiento por PR | **ADAPTAR** si Branching resulta caro |
| Vercel (despliegue de Next.js, previews por PR) | Alojamiento nativo de Next.js con URL de preview por rama | Servicio comercial. Precios y condiciones de uso comercial del plan gratuito no verificados (vercel.com no está en los hosts permitidos) **[NV]** | Servicio | Alto por simplicidad para un dueño no programador | La región debe ser UE por RGPD y hay que revisar que el plan gratuito no admite uso comercial **[NV, comprobar]** | **ADOPTAR** tras verificar plan y región |
| Cloudflare (Workers/Pages, WAF, DNS) | Alternativa de alojamiento y protección en el borde, con WAF y limitación de tasa | Servicio comercial **[NV]** | Servicio | Medio: añadir como WAF y DNS delante de Vercel; soporte de Next.js completo en Workers requiere comprobar compatibilidad **[NV]** | Doble capa de despliegue | **VIGILAR** |
| `anthropics/claude-code-action` | Acción oficial para revisar PR y ejecutar tareas con Claude en CI | MIT, LICENSE en main **[V]** | Oficial | Medio: útil para revisión asistida | Debe configurarse con permisos mínimos | **ADAPTAR** (ver 3.5) |

### 3.2 Observabilidad, errores y analítica

| Candidato | Qué resuelve | Licencia verificada (cómo) | Última publicación | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|---|
| Sentry (SaaS) con `@sentry/nextjs` | Errores y rendimiento de Next.js, con soporte de PWA | SDK MIT, `@sentry/nextjs` 11.16.0 modificado 2026-11-20 **[V]** | Muy activa | Muy alto, es el estándar. El plan de negocio ya pide revisión jurídica de Sentry por datos personales | Enviar datos personales a Sentry: limpiar eventos antes de enviar (`beforeSend`) y elegir región UE **[R]** | **ADOPTAR** con filtros de privacidad |
| Sentry autoalojado (getsentry/self-hosted) | Mismo producto en servidor propio | **FSL-1.1-Apache-2.0** (Functional Source License), LICENSE.md en master **[V]**. No es OSI hasta que pasa a Apache a los dos años; prohíbe competir | Activa | Bajo: operar Sentry exige muchos servicios | Carga operativa y licencia FSL, que el plan ya marca para revisión | **DESCARTAR** para el inicio |
| GlitchTip (alternativa compatible con el SDK de Sentry) | Errores autoalojables y ligeros | No verificada (no encontré el LICENSE por ruta estándar) **[NV]** | **[NV]** | Medio como plan B | Hay que leer la licencia | **VIGILAR** |
| OpenTelemetry JS (`@opentelemetry/api`) | Estándar abierto de trazas y métricas, independiente del proveedor | Apache-2.0, npm **[V]**, versión 1.10.0 de 2026-10-20 | Activa | Alto como capa de instrumentación estándar; Next.js y Vercel lo soportan **[R]** | Complejidad: empezar solo con trazas de las rutas críticas (sincronización, ledger) | **ADAPTAR**, no en la primera fase |
| Grafana | Paneles y alertas sobre métricas | **AGPL-3.0**, LICENSE en main **[V]** | Activa | Bajo al principio. Si se usara, solo como servicio externo no modificado y con aval legal. Existe Grafana Cloud como servicio **[NV]** | Regla AGPL | **VIGILAR** |
| PostHog (analítica de producto, repetición de sesión, flags, experimentos) | Analítica y flags en un solo servicio | MIT fuera de `ee/`, y el contenido de `ee/` con otra licencia, LICENSE en master **[V]**. `posthog-js` (Apache-2.0 AND MIT) 1.453.2 y `posthog-node` MIT 6.0.5, ambos de 2026-11 **[V]** | Muy activa | Medio-alto: sirve para medir uso de módulos por tenant, pero capturar eventos de operarios abre cuestiones de RGPD y de control laboral | Datos personales de trabajadores; usar solo analítica agregada por tenant, región UE y sin repetición de sesión | **ADAPTAR** con minimización de datos |
| Registro de auditoría de plataforma | Registrar quién cambió qué en la administración (altas de tenant, flags, kill switch) | No aplica a una librería: es una tabla propia | No aplica | Es lógica de dominio de OpskrOn. El ledger inmutable de eventos de campo ya existe en el diseño; para acciones de administración reutilizar el mismo mecanismo de cadena SHA-256, no un producto nuevo | Mezclar ambos ledgers | **CONSTRUIR mínimo** (ver "Qué NO deberíamos construir") |
| Supabase Logs / `query_logs` y avisos de salud | Registros de API, Auth y base de datos, y "Health Advisor" | Servicio de plataforma; las comprobaciones de tasa de error están en docs de Advisors **[V]** | Oficial | Alto como primera línea sin instalar nada | Retención limitada según plan **[NV]** | **ADOPTAR** |

### 3.3 Feature flags por tenant (módulos NFC, IA, check-in, cuadrantes)

El requisito (CLAUDE.md secciones 2 y 11) es activar módulos por tenant con configuración versionada como datos. Es un caso de **interruptor por cliente comercial**, no de experimentación con porcentajes de usuarios.

| Opción | Licencia verificada (cómo) | Encaje con "módulo por tenant" | Coste y operación | Riesgos | Recomendación |
|---|---|---|---|---|---|
| Tabla propia en Postgres (`tenant_modules` con RLS, versionada) | No aplica | Muy alto: el plan de negocio ya vincula módulos a facturación y a RLS; la comprobación va dentro de políticas y funciones sin llamadas externas; funciona offline si se descarga con la configuración del tenant | Casi cero; unas 1 o 2 tablas y una función | Hay que auditar los cambios (un trigger al ledger de administración) | **ADOPTAR** como solución principal |
| OpenFeature (open-feature/js-sdk, `@openfeature/server-sdk`) | Apache-2.0, LICENSE en main y npm **[V]**, 1.23.0 de 2026-07-28 | Estándar para no atarse a un proveedor: se escribe contra la interfaz y el proveedor es la tabla propia hoy | Bajo | Capa extra si nunca se cambia de proveedor | **VIGILAR**; útil si luego se adopta un servicio |
| GrowthBook | MIT fuera de directorios `enterprise`, que llevan licencia empresarial, LICENSE en main **[V]**. SDK `@growthbook/growthbook` MIT 2.2.0 de 2026-11-18 **[V]** | Bueno para experimentos A/B sobre uso; excesivo para activar módulos | Servicio o autoalojado | Funciones de pago | **VIGILAR** para experimentos futuros |
| PostHog flags | Ver 3.2 | Medio | Servicio | Datos personales | **VIGILAR** |
| Unleash | **AGPL-3.0-or-later**, servidor `unleash-server` 8.3.1 y LICENSE en main **[V]**; SDK `unleash-client` Apache-2.0 6.12.2 **[V]** | Medio | Requiere operar un servidor | Regla AGPL | **DESCARTAR** (el servidor) |
| Vercel Flags / Edge Config | Servicio de Vercel; existen herramientas de flags en el catálogo de Vercel, sin verificar precios **[NV]** | Bajo: ata el negocio a un proveedor de alojamiento | Servicio | Dependencia | **DESCARTAR** |

### 3.4 Copias de seguridad, recuperación ante desastres y secretos

| Candidato | Qué resuelve | Condiciones verificadas | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|
| Copias diarias de Supabase | Copia física diaria automática: 7 días en Pro, 14 en Team, hasta 30 en Enterprise **[V, docs/guides/database/backups]** | No incluyen los objetos de Storage ni las contraseñas de roles personalizados **[V]** | Alto: cubre el caso base de la base de datos | Los manuales cifrados en Storage no están en la copia: hay que replicarlos aparte. Eliminar el proyecto borra también las copias **[V]** | **ADOPTAR** y añadir copia propia de Storage |
| Volcado propio con `supabase db dump` a almacenamiento externo cifrado | Copia fuera de la plataforma (otro proveedor y región UE) | El comando existe en el CLI **[V, mencionado en docs de backups]** | Alto como seguro frente a error o pérdida de cuenta | Hay que probar la restauración trimestralmente | **ADAPTAR** (un script de pocas líneas en Actions programado) |
| PITR (recuperación a un instante) | Restaurar a un segundo concreto | Complemento de pago de Supabase **[R, NV: no leí la página de PITR]** | Recomendable para el ledger | Coste | **VIGILAR** hasta el primer cliente de pago |
| Verificación de integridad del ledger tras restaurar | Comprobar que la cadena SHA-256 es consistente | Es lógica de dominio de OpskrOn, no existe como producto | Esencial para la promesa "inmutable" | Si no se prueba, el ledger restaurado puede romper la cadena | **CONSTRUIR mínimo**: un script de verificación que también sirva en producción |
| SOPS (getsops/sops) | Cifra ficheros de secretos en el repositorio con claves de la nube | MPL-2.0, LICENSE en main **[V]** | Medio. Para un equipo pequeño bastan los secretos de GitHub y de Vercel | Gestión de claves | **VIGILAR** |
| Infisical | Gestor de secretos con interfaz | MIT fuera de `ee/`, LICENSE en main **[V]** | Medio-bajo al inicio | Operar otro servicio | **VIGILAR** |
| Secretos de GitHub Actions, Vercel y Supabase | Primera línea de secretos | Plataformas | Alto | Rotación manual; gitleaks en CI | **ADOPTAR** más gitleaks |

### 3.5 Pruebas E2E, PWA y dispositivos

| Candidato | Qué resuelve | Licencia verificada | Última publicación | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|---|
| Playwright (`@playwright/test`) | E2E en Chromium, Firefox y WebKit, incluida emulación sin red y de móviles | Apache-2.0, LICENSE en main y npm **[V]** | 1.65.1, 2026-11-21 **[V]** | Muy alto: ya lo nombra el plan de negocio para pruebas offline | WebKit no es Safari real | **ADOPTAR** |
| Lighthouse CI (`@lhci/cli`, GoogleChrome/lighthouse-ci) | Puertas de rendimiento y PWA (peso, instalabilidad) | Apache-2.0, LICENSE en main y npm **[V]** | 0.16.1, 2026-11-11 **[V]** | Alto: apoya el objetivo de PWA menor de 5 MB | Puntuaciones variables | **ADOPTAR** con umbrales moderados |
| BrowserStack (u otro dispositivo real en la nube) | iPhone y Android reales, necesarios para el plan ("un iPhone con y sin la PWA instalada") | Servicio comercial **[NV, precios sin verificar]** | Servicio | Alto para Safari/iOS real, que no se puede emular | Coste mensual | **ADOPTAR** una cuenta pequeña solo para la ronda previa a cada versión |
| Maestro (mobile-dev-inc/maestro) | Pruebas de interfaz de aplicaciones nativas Android, con YAML | Apache-2.0, LICENSE en main **[V]** | Sin verificar | Medio: solo si se decide el contenedor nativo Android | No hay contenedor aún | **VIGILAR** |
| Appium (appium/appium) | Automatización de móviles nativos | Apache-2.0, LICENSE en master **[V]** | Sin verificar | Bajo frente a Maestro | Complejidad | **VIGILAR** |
| k6 (grafana/k6) para carga | "Carga con 500 tenants antes de abrir ventas" | **AGPL-3.0**, LICENSE.md en master **[V]** | Activa | Se ejecuta como herramienta externa sin incorporarse al producto; confirmar con abogado | Regla AGPL | **ADAPTAR** solo como herramienta de pruebas externa; alternativa: pgbench y scripts propios |

### 3.6 Flujos de trabajo de agentes de IA para desarrollo seguro

| Candidato | Qué resuelve | Licencia verificada | Encaje | Riesgos | Recomendación |
|---|---|---|---|---|---|
| `anthropics/claude-code-security-review` | Acción de GitHub que revisa los cambios de un PR en busca de vulnerabilidades con Claude | MIT, LICENSE en main **[V]** | Alto: revisión semántica barata como señal adicional | Su README advierte que **no está endurecida frente a inyección de instrucciones** y solo debe usarse con PR de confianza, y recomienda exigir aprobación para ejecutar workflows de PR externos **[V]** | **ADAPTAR**: solo en PR de miembros del equipo; no es puerta bloqueante |
| `anthropics/claude-code-action` | Agente en CI para tareas y revisiones con permisos acotados | MIT, LICENSE en main **[V]** | Medio | Permisos amplios por defecto en algunos flujos **[NV]** | **VIGILAR** |
| Reglas de aprobación de CLAUDE.md sección 9 (esta repo) | Plan, aprobación y fases antes de escribir código | Propias del proyecto **[V]** | Ya existe y es lo que evita "construir de cero lo que ya existía" | Solo funciona si se respeta | **ADOPTAR** y añadir paso "descubrir primero" (ver decisiones) |
| `CODEOWNERS` y ramas protegidas de GitHub | Que el SQL de RLS y los cambios del ledger exijan revisión humana | Funciones de GitHub | Muy alto y gratis | Ninguno | **ADOPTAR** |

---

## Parte 4. Puertas de calidad mínimas y conclusiones

### 4.1 Puertas de calidad para fusionar un cambio

Principio: las puertas bloqueantes son **deterministas** (mismo resultado cada vez). Las herramientas con IA (Strix, revisión con Claude) aportan señal, pero no bloquean solas al principio.

| # | Puerta | Herramienta | Bloquea el merge | Cuándo |
|---|---|---|---|---|
| 1 | Compila, tipos y lint sin errores | TypeScript, ESLint | Sí | Cada PR |
| 2 | Pruebas unitarias y de la cadena SHA-256 con vectores compartidos cliente y servidor | Runner del proyecto | Sí | Cada PR |
| 3 | Pruebas de base de datos: toda tabla de negocio con RLS y política; aislamiento entre dos tenants y cinco roles; ledger sin UPDATE ni DELETE | `supabase test db` con pgTAP y helpers de Basejump copiados | Sí | Cada PR que toque `supabase/` y siempre antes de producción |
| 4 | Advisors de seguridad de Supabase sin hallazgos nuevos | `supabase db advisors` o `splinter` | Sí | Cada PR con migraciones |
| 5 | Sin secretos en el diff ni en el historial | gitleaks | Sí | Cada PR |
| 6 | Sin vulnerabilidades altas o críticas con arreglo disponible en dependencias | OSV-Scanner o Trivy | Sí (altas y críticas) | Cada PR y semanal |
| 7 | Sin licencias prohibidas (AGPL, SSPL, GPL, sin licencia) en dependencias | `license-report` con lista de permitidas, o Trivy | Sí | Cada PR que cambie el lockfile |
| 8 | SAST sin hallazgos nuevos de severidad alta | Semgrep CE | Sí (alta) | Cada PR |
| 9 | Los workflows de Actions pasan el análisis y las acciones están fijadas por SHA | zizmor | Sí | Cada PR que toque `.github/` |
| 10 | E2E críticos: fichaje con red, fichaje sin red y sincronización posterior, kill switch | Playwright | Sí | Cada PR a main |
| 11 | Peso de la PWA y puntuaciones mínimas | Lighthouse CI | Aviso al inicio, bloqueo cuando madure | Cada PR a main |
| 12 | Revisión humana obligatoria en cambios de RLS, ledger, criptografía y autenticación | `CODEOWNERS` y ramas protegidas | Sí | Siempre |
| 13 | Aprobación explícita del plan de la fase (regla de CLAUDE.md sección 9) y registro de decisión de arquitectura antes de implementar | Proceso | Sí | Siempre |

**Puertas previas a producción o a un lanzamiento (no por PR):** DAST con ZAP contra la preview; ronda nocturna de Strix con presupuesto máximo; SBOM generado y archivado (CycloneDX o Syft); prueba de restauración de copia y verificación del ledger; prueba en iPhone y Android reales (BrowserStack); carga con 500 tenants; prueba de penetración externa antes de vender el nivel Crítico; y revisión de licencias con ScanCode.

### 4.2 Qué NO deberíamos construir

1. Un escáner de vulnerabilidades, de secretos o de dependencias propio: existen gitleaks, OSV-Scanner, Trivy y Semgrep, todos permisivos o de uso externo.
2. Un agente de pruebas de penetración propio: Strix existe, es Apache-2.0 y se integra en CI.
3. Un marco de pruebas de base de datos: pgTAP y `supabase test db` ya vienen con Supabase.
4. Un sistema de feature flags con interfaz, porcentajes y experimentos: para activar módulos por tenant basta una tabla con RLS; para experimentos ya hay GrowthBook y PostHog.
5. Un sistema de seguimiento de errores o de métricas propio: Sentry y OpenTelemetry cubren ese terreno.
6. Un gestor de secretos propio, ni un sistema de copias propio completo: usar las copias de Supabase, más un volcado externo programado.
7. Un servidor de Unleash, Grafana o similar autoalojado dentro del producto, por la regla AGPL.
8. Un generador de SBOM o un clasificador de licencias propio: `@cyclonedx/cyclonedx-npm`, Syft y `license-report` sirven.
9. Un servicio de pruebas en dispositivos: BrowserStack u otro.

Lo que **sí** hay que construir, porque no existe como producto y es el diferencial: el generador de pruebas de aislamiento por tabla (pequeño), el verificador de integridad del ledger tras restaurar, el registro inmutable de acciones de administración reutilizando la cadena SHA-256, y la tabla de módulos por tenant.

### 4.3 Decisiones recomendadas

1. **Adoptar ya:** pgTAP con `supabase test db`, Advisors de Supabase, gitleaks, OSV-Scanner, Dependabot, Semgrep CE, zizmor, Playwright, Lighthouse CI, Sentry con filtros de privacidad, Supabase Branching (o entornos con ramas de git si el coste molesta), `license-report` y `@cyclonedx/cyclonedx-npm`, copias de Supabase más volcado externo.
2. **Adaptar:** Strix como ronda nocturna informativa contra preview con datos sintéticos y `--max-budget`; helpers de Basejump copiados al repositorio; claude-code-security-review solo en PR de confianza; posthog solo con analítica agregada y región UE; k6 solo como herramienta externa tras consulta legal.
3. **Política de licencias:** permisivas en el producto (MIT, Apache, BSD, ISC, PostgreSQL); AGPL solo como herramienta externa no modificada y nunca como librería; FSL y licencias de atribución (Sentry autoalojado, FOSSA CLI) solo con aval legal. Lista de licencias permitidas en CI.
4. **Feature flags:** tabla propia `tenant_modules` con RLS, versionada y con auditoría; OpenFeature como interfaz solo si hay planes de cambiar de proveedor.
5. **Añadir una regla de proceso** a CLAUDE.md sección 9: antes de cualquier fase que construya algo, una nota "descubrimiento" con búsqueda de lo que ya existe, licencia leída del LICENSE y decisión adoptar, adaptar o construir. Es la regla pedida por el dueño.
6. **Orden sugerido:** (a) repositorio con CI mínimo y puertas 1 a 7 y 12; (b) pruebas de RLS y Advisors antes de la primera migración real; (c) E2E offline con Playwright cuando exista la cola local; (d) Strix, ZAP y dispositivos reales antes del primer piloto; (e) prueba de penetración externa antes del nivel Crítico.

### 4.4 Dudas por verificar

| # | Duda | Por qué importa | Cómo resolverla |
|---|---|---|---|
| 1 | Fechas de último commit y actividad de la mayoría de repositorios (api.github.com no estaba habilitado) | Mantenimiento real de cada herramienta | Consultar con acceso a la API o desde el navegador |
| 2 | Coste real por escaneo de Strix en CLI y precio del crédito de Strix Cloud | Presupuesto | Prueba de 1 ejecución con `--max-budget 5` en un repo de prueba |
| 3 | Si la licencia de reglas de Semgrep (Semgrep Rules License v1.0) permite su uso en nuestro CI privado | Cumplimiento | Leer la licencia completa y, si se duda, usar solo el motor con reglas propias |
| 4 | CodeQL en repositorios privados: coste de GitHub Code Security | Decidir si Semgrep basta | Consultar planes de GitHub |
| 5 | Plan de Vercel: uso comercial, región UE y precio; compatibilidad de Next.js en Cloudflare | Decisión de despliegue y RGPD | Leer términos oficiales (vercel.com y cloudflare.com no estaban en los hosts permitidos) |
| 6 | Precio de ramas de Supabase Branching y de PITR | Presupuesto mensual | Página de precios de Supabase |
| 7 | Historial de seguridad de las acciones de Trivy (incidentes de cadena de suministro) | Fijar versión segura | Revisar avisos del repositorio y fijar por SHA |
| 8 | Licencia de GlitchTip y de agentes de pentest alternativos (PentAGI, PentestGPT, Shannon) | Plan B | Leer LICENSE |
| 9 | Si los helpers de Basejump siguen funcionando con la versión actual de Supabase | Evitar tiempo perdido | Probarlos en la base local; si fallan, copiar solo `authenticate_as` y `create_supabase_user` |
| 10 | Posición legal sobre ejecutar herramientas AGPL (k6, Grafana, Renovate, Unleash) como herramientas externas | Regla del proyecto | Consulta al abogado (el plan ya la prevé) |
| 11 | Si los datos de operarios enviados a Sentry o PostHog caen bajo RGPD y control laboral | Cumplimiento | Revisión jurídica antes del piloto |
| 12 | Cómo se prueba la cadena SHA-256 con eventos creados offline en varios dispositivos (decisión abierta en CLAUDE.md sección 12) | Define las pruebas de la puerta 2 | Decidir el orden de la cadena antes de escribir los vectores |
