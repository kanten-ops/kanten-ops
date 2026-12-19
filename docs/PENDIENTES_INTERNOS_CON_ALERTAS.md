# Pendientes internos con alertas

Fecha de creación: 19-12-2026. Este es el lugar de lo que está sin terminar, sin verificar o por decidir. **No sale en el sitio ni en la app**: lo público no se divulga a sí mismo (CLAUDE.md, sección 9). Ningún pendiente de esta lista frena la construcción. Las alertas marcan lo que hay que cerrar antes de una fecha de apertura comercial o de un cambio de estado.

Cómo leerla: 🚨 es una alerta que bloquea abrir el producto a clientes reales, no construirlo. 🔶 es importante y tiene fecha cercana. ⚪ es mejora o seguimiento. «Quién» dice quién mueve la pieza.

## 🚨 Alertas antes de abrir a clientes reales

| N.º | Pendiente | Quién | Estado | Dónde está el detalle |
|---|---|---|---|---|
| 1 | Titular y sociedad: razón social, NIF, domicilio, registro y correo de privacidad en `sitio/src/datos/entidad.json` (el sitio ya los marca «por completar») | Propietario con abogado | Sin datos | `docs/abogado/PREGUNTAS_NUEVAS.md` N102 |
| 2 | Correo: buzones y alias de `opskron.com` en el hosting, servidor SMTP de Auth y apagar la confirmación automática de correos (`mailer_autoconfirm`) | Propietario (buzones) y equipo (Auth) | Sin hacer | `docs/negocio/ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md` |
| 3 | Pruebas con aparatos reales: etiqueta NTAG 424 DNA con lector USB, `NDEFReader` en Android, iPhone, tableta en quiosco | Propietario (compra), equipo (ejecución) | Verificado contra simulación a nivel de protocolo | `docs/guias/INVENTARIO_DE_COMPRA.md`, `scripts/nfc/provision/LEEME.md` |
| 4 | Pago con la tarjeta de prueba 4242 desde `app.opskron.com` en un navegador normal y llegada del evento al webhook alojado | Propietario | Sin ver | D-107 |
| 5 | Revisión del abogado del paquete completo (36 preguntas nuevas, 66 del dossier, 11 cláusulas, contrato de encargo, acta de aceptación) | Propietario | Paquete enviado al propietario | `docs/abogado/` |
| 6 | Publicar la app actual en `app.opskron.com` (logo, nombre de la PWA, alta con encargo) | Orden del propietario | Esperando orden | URLS_DE_ACCESO.md |
| 7 | Alertas automáticas de servicio sin cubrir por correo o push para vigilancia | Equipo | Sin construir | `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` |
| 8 | Seguro de responsabilidad civil y de ciberriesgo, y prueba de intrusión externa | Propietario | Sin hacer | análisis completo, hoja de ruta |
| 9 | Base de pago de Supabase con copias y restauración probada | Propietario (plan) y equipo (prueba) | Plan gratuito | análisis completo |

## 🔶 Importantes, con fecha

| N.º | Pendiente | Fecha | Estado |
|---|---|---|---|
| 10 | Pasar a fechas relativas las pruebas de base de datos con fechas fijas; la suite deja de valer el 15-01-2027 (las del grupo, hacia el 10-02-2027) | 15-01-2027 | Sin hacer |
| 11 | Corregir la regla «sin autoaprobación» de correcciones, que bloquea a una empresa de una sola persona (D-093 permite autónomos) | Antes de abrir | Sin hacer |
| 12 | Restablecer el segundo factor perdido de un administrador (pantalla y procedimiento) | Antes de abrir | Sin hacer |
| 13 | Periodo de gracia: que empiece solo con el alta, avisos por correo, que la puerta no cierre soporte ni cambios que endurecen la seguridad, cupo de altas y prórroga de 48 horas | Antes de abrir | Construido el núcleo; faltan estos ajustes |
| 14 | Aplicar en la base los topes por plan (D-094); hoy solo existe el de Gratis | Antes de abrir | Sin hacer |
| 15 | Provisión remota de etiquetas: que la herramienta pida al servidor las claves derivadas de cada etiqueta, con sesión de instalador, para no enviar hardware ni entregar la clave maestra al ordenador de provisión (necesario para vender fuera de España) | Antes del primer cliente fuera de España | Diseño propuesto, sin construir |
| 16 | Sentry sin datos personales, notificaciones push, correo transaccional y rotación de la clave JWT | Antes de abrir | Sin hacer |
| 17 | Procedimiento de notificación de vulnerabilidades explotadas (Reglamento de Ciberresiliencia, desde el 11-09-2026) y avisos a la ENISA | Antes de abrir | Sin definir; pregunta N101 |
| 18 | Migrar a la base visual nueva las ~91 pantallas restantes y la pantalla de inicio por perfil | Continuo | En curso |

## ⚪ Seguimiento

| N.º | Pendiente | Estado |
|---|---|---|
| 19 | Recapturar las capturas del sitio con la marca nueva | Sin hacer |
| 20 | Hoja de economía unitaria y medición de coste real por cuenta en el primer piloto | Sin hacer |
| 21 | Certificaciones (ISO 27001 y 27701, SOC 2, ENS, ISO 42001) en fases | Hoja de ruta en `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` |
| 22 | Corregir el error de ESLint de `sitio/src/componentes/Asistente.tsx` | Sin hacer |
| 23 | Probar el sitio y la app en Safari, iPhone y Firefox | Sin hacer |
| 24 | Dominios `opskron.co` y `opskron.es`: se pueden comprar cuando el propietario quiera como redirecciones. Las placas llevan siempre el dominio `.com`, así que comprar otro dominio no las afecta | Decisión de gasto del propietario |

## Lo que se retiró de lo público

Las frases y rótulos de estado que el sitio mostraba («en desarrollo», «todavía no», «en curso», «planificado», «sin probar con placas reales», entre otros) se retiran del sitio y de la app y se anotan una por una en `docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md` con lo que debe estar listo para poder afirmarlo con más fuerza.

## Cómo se mantiene

- Cada informe de subetapa añade aquí lo que quedó sin comprobar, con alerta si bloquea abrir.
- Al cerrar un pendiente se tacha y se anota la fecha y la evidencia.
- Este archivo se revisa al abrir cada conversación y antes de cada publicación.
