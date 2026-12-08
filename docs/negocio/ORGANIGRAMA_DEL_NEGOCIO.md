# Organigrama del negocio de Kanten Ops

Versión 0.1, 8 de diciembre de 2026, borrador para decisión del propietario. Muestra cómo se organiza **lo que Kanten Ops es y vende**: sus unidades de negocio, sus mercados, sus canales y la cadena de personas que intervienen en cada cliente. El organigrama de **recursos** (dinero, personas, tecnología y el resto) está aparte, en `ORGANIGRAMA_DE_RECURSOS.md`, y el organigrama funcional por fases ya existente sigue en `docs/presentacion/organigrama/Kanten_organigrama_operacional.md`, que este documento no sustituye.

Marcas: V decidido o leído en el repositorio, NV propuesta de este documento. Cada caja indica quién la cubre hoy: **P** una persona, **A** un agente de IA con revisión, **E** un especialista externo.

## 1. Estructura del negocio

```
KANTEN OPS (dirección: el propietario, P)
│
├── 1. PLATAFORMA (producto base)
│     ├── Kanten Flow ....... núcleo operativo: órdenes, fichajes, recursos, sincronización
│     ├── Kanten Pulse ...... monitorización: dashboard, geocercas, alertas, terminales
│     └── Kanten Veritas .... seguridad y auditoría: libro inmutable, firma, actas
│
├── 2. LÍNEAS DE SERVICIO (lo que se activa y se cobra por separado)
│     ├── L1 Presencia y jornada ............ línea de entrada
│     ├── L2 Rondas y puntos de control
│     ├── L3 Órdenes y mantenimiento
│     ├── L4 Turnos y cuadrantes (con ausencias y variables de nómina)
│     ├── L5 Visitantes y accesos (con pases temporales)
│     └── L6 Seguridad y emergencias ........ apagada por defecto, con cuatro llaves
│
├── 3. MÓDULOS Y PLANES
│     ├── Módulos por feature flag: credenciales NFC, asistente sobre manuales, dictado
│     │   y voz, portal del trabajador, exportación a la Inspección, revisión de accesos
│     └── Planes de garantía por zona: Esencial (G1 a G2), Reforzado (G3 a G4), Crítico (G5)
│
├── 4. HARDWARE (horizontes H0 a H3)
│     ├── H0 prueba de protocolo ........ aprobado
│     ├── H1 reventa y alquiler certificado
│     ├── H2 componente propio sobre piezas de terceros
│     └── H3 aparato propio ............. sin fecha
│
├── 5. SERVICIOS
│     ├── Implantación e instalación
│     ├── Soporte N1, N2 y N3 con guardia
│     ├── Kit de cumplimiento y formación
│     └── Programa de pilotos
│
├── 6. MERCADOS Y CANALES
│     ├── Mercados: limpieza multicentro (primer caso), facility, mantenimiento técnico,
│     │   control de activos y servicios profesionales; otros sectores en el mapa de 55
│     ├── Canales: venta directa, socios con contrato, programas públicos como Kit Digital
│     └── Geografía: España en euros; otros países tras la revisión legal por país
│
└── 7. GOBIERNO Y CONTROL
      ├── Registro de decisiones (D-001 en adelante)
      ├── Revisión independiente: seguridad, lógica de negocio y comprobación funcional
      └── Dos personas en lo crítico: claves, producción, módulos de riesgo y brechas
```

Las unidades 1 a 3 son producto, la 4 y la 5 son oferta física y de servicio, la 6 es mercado y la 7 es control. Una línea nunca depende de un aparato concreto: el aparato es una modalidad de captura que declara su garantía (V, `docs/VISION_HARDWARE.md`).

## 2. Unidades de negocio: qué hace cada una y cómo se relaciona

| Unidad | Propósito | Cobra por | Depende de | Cubre hoy |
|---|---|---|---|---|
| Plataforma | Dar el motor común: aislamiento, roles, dispositivos, libro y cola sin red | Cuota base de 39 a 79 euros por cliente y mes (S) | Nada, es la base | A con revisión, P para aprobar |
| Líneas | Convertir el motor en servicios concretos por sector y puesto | Por sede, por trabajador activo y por punto (S) | Plataforma | A con revisión |
| Módulos y planes | Añadir funciones y subir el nivel de garantía | Plan por zona y módulo por tenant | Línea correspondiente | A con revisión |
| Hardware | Dar al cliente la forma física de fichar y de identificarse | Venta, alquiler con permanencia de 24 meses o custodia (S) | Líneas L1 y L2 | E para proveedores, P para logística |
| Servicios | Implantar, formar y atender | Instalación, formación y soporte (por definir) | Todas | P y E, hoy sin rol |
| Mercados y canales | Llegar al cliente y repetir la venta | Margen de venta y comisiones de socios (NV) | Producto probado | P, con externo |
| Gobierno y control | Impedir que el producto prometa lo que no puede cumplir | No se cobra | Todo | P, con revisores independientes |

## 3. Cadena de valor y flujo de un cliente

```
 Mercado ──► Piloto ──► Implantación ──► Operación diaria ──► Evidencia ──► Renovación
   │           │            │                  │                  │             │
 canal      30 días      placas, altas,    fichajes, rondas,   informe,      soporte,
 y venta    gratis       política,         órdenes, turnos     exportación   renovación
            hasta 3      formación                             y verificador y nuevas
            sedes                                                            líneas
```

Cada etapa tiene un responsable de la tabla de recursos y una puerta que la protege. Antes de usar datos reales de personas hacen falta entidad, contratos, seguro y plan de brechas (V, `Q_empresa_y_operaciones.md`, sección 9). Hasta entonces todo trabajo usa datos sintéticos (D-044).

## 4. El negocio visto desde el cliente: roles dentro de cada tenant

Cada cliente es un **tenant** aislado. Estas son las personas que intervienen y lo que cada una hace (V, `CLAUDE.md`, sección 4, y descripción ampliada, sección 8).

```
KANTEN (plataforma)
│  SuperAdmin de plataforma ......... gestiona tenants y flags; sin lectura de la evidencia
│
└── TENANT (empresa cliente)
      ├── Admin del tenant ........... configura sedes, política, altas, módulos y marca
      ├── Dispatcher o Call Center ... ve qué sedes están cubiertas y reasigna
      ├── Supervisor ................. ve quién está dentro y resuelve la cola de revisión
      ├── Operario ................... ficha, hace rondas y órdenes, consulta su registro
      └── Vistas de solo lectura
            ├── Representación de los trabajadores
            └── Auditor o inspector temporal
```

| Rol | Entra por | Ve | Decide | No puede |
|---|---|---|---|---|
| SuperAdmin de plataforma | Consola de plataforma | Tenants y estado, nunca la evidencia | Activar flags con segundo aprobador | Escribir en el libro ni leer datos de negocio |
| Admin del tenant | Panel del cliente | Todo su tenant | Política, altas, módulos, pases y revocación | Bajar los mínimos de plataforma ni editar el libro |
| Dispatcher | Panel | Cobertura de sedes | Reasignar | Aprobar su propia corrección |
| Supervisor | Panel y app | Su equipo | Resolver revisiones y proponer correcciones | Aprobar su propia propuesta |
| Operario | App o web ligera | Su propio registro | Fichar y solicitar correcciones | Ver a otros ni editar eventos |
| Representación y auditor | Vista temporal | Lectura acotada | Nada | Cualquier escritura |

## 5. Fases del negocio

| Fase | Qué es | Producto | Mercado |
|---|---|---|---|
| 0, diseño (hoy) | Sin clientes ni datos reales. Se construye con datos sintéticos | L1 en base de datos, aplicación con cola sin red, sitio prototipo privado | Ninguno |
| 1, piloto | De tres a cinco pilotos de diez a cuarenta centros durante ocho a doce semanas (S, plan) | L1 completa con consola, placas NFC y exportación | Limpieza multicentro |
| 2, operación estable | Venta repetible con procedimiento ejecutable sin el fundador | L2 y L3, y después L4 y L5 | Facility y mantenimiento técnico |
| Madurez | Varios sectores y países | L6 con puerta, hardware H2, certificaciones | Otros sectores y segundo país |

El orden de las líneas es L1, L2, L3, L4, L5 y L6 (V, `docs/ALCANCE_COMPLETO.md`). Los criterios de paso entre fases son técnicos y de calidad y no dependen de la demanda de un piloto (D-027).

## 6. Lo que este organigrama deja abierto

* La aprobación de la propuesta de planes Esencial, Reforzado y Crítico y del renombrado de los paquetes de hardware.
* Si el libro inmutable pertenece a Veritas o al núcleo, y el nombre de marca del esquema `ledger` (D-030).
* Los canales comerciales concretos y las condiciones de los socios, que son propuesta mía (NV).
* La forma jurídica y el capital, que decide el propietario con el abogado mercantil.
