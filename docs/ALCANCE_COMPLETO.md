# Alcance completo de Kanten Ops: qué existe en el producto y en qué orden se construye

Versión 0.1, 26 de noviembre de 2026, borrador. El propietario pidió no construir un Kanten a medias ni amputado. Este documento es la lista completa del producto y garantiza que nada sale de una fase sin una etapa, un criterio de entrada y una razón escritos. Las fases ordenan la construcción, no recortan el producto. Marcas: [V] decidido por el propietario o leído en un documento, [R] documento del repositorio, [NV] propuesta de Kanten. Fuentes: `PLAN_FASE_1.md` secciones 2.2 y 2.3, `PLAN_VERIFICACION_Y_ESCALAMIENTO.md` sección 4, `CLAUDE.md` secciones 2 y 11, `NOTA_DISENO_CAPA_IA.md`, D-010, D-019 a D-024.

## 1. Regla

Todo lo de esta lista forma parte del producto. Una fase construye una parte y deja el resto con su lugar en el orden. Nada se descarta salvo por decisión escrita del propietario. Los recortes de la fase 1 que el propietario confirmó (D-010) son recortes de **orden**, no de alcance, y cada uno aparece abajo con la etapa donde vuelve.

## 2. Mapa del producto

| Componente | Estado | Cuándo | Condición de entrada |
|---|---|---|---|
| Núcleo multi-tenant, roles, RLS | Construido (1.1) | Fase 1 | Cerrada |
| Libro de eventos inmutable y verificador | Por construir | 1.2 | Núcleo cerrado |
| Métodos de presencia: placa NFC (C) y QR fijo (A) | Por construir | 1.3 | Libro cerrado |
| Cliente sin red, cola cifrada y sincronización | Por construir | 1.4 | Métodos de presencia |
| L1 Presencia y jornada, motor de emparejado y política | Por construir | 1.5 a 1.6 | Sincronización |
| Carcasa completa de interfaces por perfil con interruptores (D-021) | Por construir | 1.7 | L1 en marcha |
| Registro de datos para mejora de IA, con consentimiento | Por construir | 1.2 en adelante | Aviso legal revisado |
| Métodos B, D, G, H, F, E (QR rotativo, terminal con tarjeta, puente de cuadrilla, PDA, señales independientes, ancla local) | Diseñados, sin construir | Tras 1.7, uno por uno | Cada uno con su prueba de aparato real (D-024) |
| Alternativa al móvil personal | Diseñada, sin construir | Tras 1.7 | Método D o H en marcha |
| Contenedor nativo para iPhone y atestación del dispositivo | Decisión abierta | Tras 1.7 | Resultado del estudio de hardware |
| L2 Rondas y puntos de control | Diseñada | Tras la fase 1 | L1 cerrada |
| L3 Órdenes y mantenimiento | Diseñada | Tras L2 | L1 cerrada |
| L4 Turnos y cuadrantes | Diseñada | Tras L3 | L1 cerrada |
| Ausencias y vacaciones (módulo con L4) | Incluido por decisión del propietario (D-041), sin diseño | Con L4 | Reglas de convenio como datos versionados y revisión del laboralista |
| Variables de nómina: horas, ausencias y pluses listos para exportar a la nómina | Propuesta de Kanten (D-041), pendiente de confirmar | Con L4 | Formatos de los sistemas de nómina comprobados |
| Cálculo completo de nómina | En estudio (D-041), no decidido | A decidir tras el estudio | Estudio legal y de mercado por país |
| Contabilidad | Fuera por ahora, posible más adelante (D-041) | Después de la madurez | Decisión del propietario |
| L5 Visitantes y accesos | Diseñada | Tras L4 | L1 cerrada |
| L6 Seguridad y emergencias | Diseñada | Al final | Puerta de activación con revisión legal y de seguridad |
| Capa de IA: dictado, lectura en voz alta, asistente sobre manuales locales | Diseñada | Tras la fase 1, por peldaños | Dictamen jurídico del peldaño correspondiente |
| Consola de plataforma | Documentada (`INTERFACES_POR_PERFIL.md`) | Tras 1.7 | Interruptores de la capa A estables |
| Cobro y facturación | Sin diseño | Tras la consola de plataforma | Precio decidido por el propietario |
| Notificaciones por correo y push | Sin diseño | Tras 1.7 | Proveedor con servidores en la UE |
| Mapas, polígonos de geocerca y tiempo real | Diseñado el modelo, sin construir | Tras 1.7 | Pruebas de carga |
| Vista previa de impacto, editor de paneles, marca blanca | Diseñados | Tras 1.7 | Interruptores de la capa B estables |
| Multiempresa en un mismo centro | Decisión abierta (L1, decisión 9) | A decidir | Decisión del propietario |
| Otros sectores y plantillas | Diseñados en el mapa de 55 sectores | Tras L2 y L3 | Receta de implantación repetible |
| Segundo país | Sin diseño | Tras la madurez | Revisión legal por país |
| Región de datos por cliente: Europa al inicio, otras regiones después, para vender en todo el mundo | Sin diseño | Antes del segundo país | Revisión legal de transferencias de datos por región |
| Certificaciones y pentest externo | Previstos | Antes de datos reales | Proyecto de pago propio de la empresa |
| Hardware como servicio y aparato propio | Horizontes H1 a H3 (`VISION_HARDWARE.md`) | Según el estudio | Decisión sobre reventa o marca propia |
| Aviso «no hay rastreo de ubicación» al cerrar el turno y permiso de ubicación explicado en dos pasos | Añadido por la síntesis de capturas (D-058), sin diseño | Con L1 | Textos informativos del cliente |
| Estado de sincronización visible y recibo corto del fichaje con código | Añadido (D-058), sin diseño | Con L1 | Experimento sin red cerrado |
| Carnet digital o tarjeta virtual en el móvil | Añadido (D-058), sin diseño | Con L1 | Método de presencia por QR dinámico |
| Caducidad de certificaciones y de documentos con aviso | Añadido (D-058), sin diseño | Con L3 | Gestor de documentos del tenant |
| Disponibilidad declarada del trabajador y alta por enlace con aprobación | Añadido (D-058), sin diseño | Con L4 | Reglas de turnos como datos |
| Cabecera del supervisor con tres cifras de equipo | Añadido (D-058), sin diseño | Con L1 | Cola de revisión del supervisor |
| No conformidad que abre una acción correctiva y alarma de servicio no iniciado | Añadido (D-058), sin diseño | Con L2 y L3 | Órdenes y rondas |
| Formularios con firma del trabajador y del cliente | Añadido (D-058), sin diseño | Con L3 | Actas firmadas de servicio |
| Traducción automática de avisos y textos al idioma del trabajador | Añadido (D-058), sin diseño | Con L1 | Textos informativos validados por idioma |
| Servidor MCP de solo lectura por tenant | Incluido (D-048), sin diseño | Tras el núcleo de evidencia y reglas | Nota de descubrimiento con la licencia del SDK |
| Automatizaciones con disparador, canal de WhatsApp para avisos, bolsa de horas, costes por proyecto, gastos y previsión de demanda | Añadidos para después (D-058), sin diseño | Con la base estable | Motor de reglas y ausencias en marcha |
| Modo sombra para reglas nuevas: calcular su efecto sobre eventos de prueba sin aplicarlo, antes de publicar la versión | Añadido (D-058), idea de Fichap, sin diseño | Con el motor de reglas | Reglas versionadas como datos |
| Horas por orden de trabajo exportables y cierre de periodo con aprobación y bloqueo | Añadido (D-058), ideas de Trowel y TrackingTime, sin diseño | Con L3 y las variables de nómina | Libro de ausencias y órdenes de trabajo |
| Apps nativas para iPhone, Android, tablets y PDAs con una base de código compartida con la PWA | Incluido en paralelo con la PWA (D-062), sin diseño | Desde ahora, tras la nota de descubrimiento | Elección de herramienta, compilación local en el Mac del propietario, cuentas de tienda solo cuando él apruebe el gasto |
| Canal de denuncias de la Ley 2/2023 | Para después (D-056) | Tras la fase 1 | Análisis de anonimato y plazos |
| Pulso de ánimo voluntario y agregado por equipo, sin identificar a la persona | Añadido (D-059), sin diseño | Con L1, módulo opcional | Información previa al trabajador y tamaño mínimo de grupo |
| Biometría verificada en el dispositivo, riesgo de salida individual, registro automático por actividad, estimación de burnout, monitorización de productividad con IA | **Se construyen como módulos opcionales, apagados por defecto y con compuertas de cumplimiento** (D-060); si se ofrecen lo decide el propietario con el abogado | Tras el núcleo de L1, con los módulos de IA | Compuertas de aviso, representación, evaluación de impacto, supervisión humana y registro; datos ficticios |
| Mensajes de presión comercial como cuenta atrás con cupón | No entran (decisión de estilo, D-059) | No aplica | No aplica |

## 3. Un conflicto que corrijo

El plan de escalamiento condiciona las etapas E2 a E5 a que «los pilotos usen el producto cada semana y pidan esto» o a que clientes «renueven y pidan la siguiente línea» [R]. Eso ata el alcance a la demanda de un piloto y contradice D-023, el piloto no orienta el diseño, y la petición de no construir un producto amputado. El propietario confirmó el 26-11-2026 (D-027) sustituir esas puertas por puertas técnicas y de calidad: cada parte se construye cuando sus dependencias están cerradas y probadas, en el orden de la tabla. Se mantienen sin cambio las puertas que protegen a las personas o el dinero: la activación de L6, las revisiones legales, el proyecto de pago propio, y toda compra o gasto con aprobación del propietario.

## 4. Lo que este documento no hace

No fija fechas ni tamaños, y las condiciones de entrada son propuesta mía [NV]. Las partes marcadas «sin diseño» necesitan su estudio antes de construirse, y cada una lo recibe con el mismo método que el hardware: qué, cómo, con qué, para qué y por qué.
