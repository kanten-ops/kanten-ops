# Estado real del avance frente al 100% (19-12-2026)

Este informe responde a la pregunta del propietario sobre cuánto se ha avanzado y qué falta. Separa dos cosas que hasta ahora se mezclaban: lo **construido** (existe código y pruebas automáticas) y lo **verificado** (probado en condiciones reales, por perfil, en teléfono y por una revisión independiente). El 100% significa un producto que se puede vender a un primer cliente real con confianza, no solo uno con muchas funciones.

Los porcentajes son una estimación del equipo a partir de la evidencia que se cita, no una medición. Sirven para ordenar el trabajo y deben corregirse cuando haya más pruebas.

## Evidencia medida hoy sobre el commit `7ebaf21`

| Comprobación | Resultado |
|---|---|
| Tipos (`tsc`) | Sin errores |
| ESLint | 0 errores y 6 avisos |
| Pruebas unitarias | 593, con 592 aprobadas, 0 fallidas y 1 omitida |
| Licencias | Todas permitidas o con excepción escrita |
| Pruebas de base de datos | 29 archivos y 5.156 comprobaciones aprobadas a las 00:30 UTC |
| Pruebas de base de datos con la fecha de Madrid distinta de la UTC | **Fallan 7 comprobaciones** entre las 23:00 y las 24:00 UTC (serie diaria de tareas, informe de rondas y «entrada hoy» del panel). Sin arreglar |
| Recorrido de navegador completo | **No se pudo repetir hoy**: el entorno local necesita PostgreSQL y PostgREST levantados a mano. No se reproduce con un solo comando |

## Por áreas

| Área | Peso | Construido | Verificado | Base de la estimación |
|---|---|---|---|---|
| Núcleo de datos y seguridad (empresas aisladas, libro inmutable, acceso, segundo factor) | 12 | 90% | 65% | 5.156 pruebas de base de datos. Faltan revisión externa, rotación de la clave JWT y avisos del asesor de Supabase |
| Fichaje y registro (QR, PIN, NFC, foto, zona, sin red) | 10 | 85% | 55% | Recorridos en navegador con servidor simulado. Ninguna lectura NFC ni prueba en móvil real |
| Planificación, ausencias, solicitudes y nómina | 10 | 75% | 50% | Recorridos propios. Faltan casos con volumen y convenios |
| Rondas, activos, visitas, equipo, horas por cliente y pausas | 10 | 75% | 45% | Recorridos por módulo. Sin prueba cruzada entre módulos |
| Consola de administración y panel en vivo | 10 | 70% | 35% | 54 rutas. Solo 4 de las 95 pantallas se migraron a la base visual nueva |
| App del trabajador (instalable) | 8 | 75% | 40% | 27 rutas. Sin prueba en iPhone ni Android reales |
| App nativa (Android e iPhone) | 8 | 50% | 10% | El APK compila. Nunca arrancó en un teléfono. Push, atestación y kiosco apagados |
| Perfiles y terminales por rol | 8 | 70% | 30% | Cobertura de recorridos por rol: supervisor 14 archivos, operario 7, dispatcher 3, administrador 2, superadministrador 0. El perfil de dispatcher no tiene consola propia |
| Cobro y planes | 8 | 70% | 30% | Stripe en modo de prueba con webhook firmado. Falta recorrer un pago completo y el ciclo de vida de una suscripción |
| Sitio web público | 8 | 50% | 20% | 10 páginas. Ver el apartado siguiente |
| Base de conocimiento y asistente | 6 | 65% | 40% | 63 procedimientos. Asistente probado una vez en vivo. Búsqueda externa y semántica sin terminar |
| Operación (monitorización, copias, correo, avisos push) | 6 | 25% | 10% | El SDK de Sentry no está instalado. Sin push ni búsqueda semántica. El correo transaccional no está conectado |
| Legal y cumplimiento | 2 | 30% | 5% | Borradores. La sociedad está por constituir |
| **Total ponderado (98 sobre 100)** | | **68%** | **38%** | La revisión independiente aporta el 2% restante y hoy está en cero |

Lectura: el producto está **aproximadamente en dos tercios de lo construido y en poco más de un tercio de lo verificado**. Lo que falta no es tanto escribir más funciones como comprobar y unir las que hay.

## Lo que señala el propietario, comprobado

1. **El sitio funciona como una página de aterrizaje.** Cierto. Tiene 10 páginas, un configurador de plan y componentes de movimiento, pero no una experiencia de producto completa.
2. **La composición de un paquete existe a medias.** El configurador permite marcar módulos y ver el plan y el precio, pero su botón principal lleva a «Pedir una demo» (`hrefDemo` en `Configurador.tsx`), no a contratar. En la aplicación no existe un alta de empresa por cuenta propia: solo hay un pago para empresas ya creadas. El recorrido «componer paquete, pagar y recibir la cuenta» no está construido.
3. **La petición de demo contradice la lógica modular.** Cierto. Aparece en la cabecera, en el cierre de la portada y en el cierre de varias páginas, y es la salida del configurador.
4. **Falta profundidad en la descripción de servicios y productos, y las animaciones pedidas.** Cierto. Hay una página de producto y una de sectores, sin una ficha por módulo con qué hace, cómo se usa, límites, plan y capturas. Las animaciones se limitan a contadores y transiciones sencillas.
5. **La interfaz y los terminales por perfil no se han probado de punta a punta.** Cierto. Hay recorridos por módulo, no un recorrido completo por cada perfil. El de superadministrador no tiene ninguno y el de dispatcher casi ninguno.
6. **Sin verificaciones no se sostiene la estabilidad.** Cierto en lo que pesa: ninguna prueba se hizo en un teléfono real, ninguna revisión independiente se ejecutó contra el servicio alojado y el recorrido completo de navegador no es reproducible con un comando.

## Qué falta, por orden

1. **Campaña de verificación por perfil.** Hacer reproducible con un comando el entorno de navegador. Recorrer cada perfil (operario, supervisor, dispatcher, administrador, superadministrador) con capturas de cada pantalla y lista de fallos. Repetirla sobre el servicio alojado. Después, prueba en teléfonos reales y una revisión independiente por otro modelo y un intento de ataque.
2. **Sitio como producto.** Ficha por módulo con su profundidad, composición de paquete como camino principal, fin de la petición de demo (solo contacto para necesidades especiales), animaciones y fotografía real, y los textos sin notas internas.
3. **Compra de punta a punta.** Componer paquete, pagar, crear la empresa de forma automática y guiarla en su primer día. Incluye factura, portal del cliente y la entidad legal.
4. **Interfaz.** Migrar las 91 pantallas restantes a la base visual nueva, con una pantalla de inicio por perfil, una consola de dispatcher y una de superadministrador.
5. **Operación.** Instalar Sentry, avisos push, búsqueda semántica, copias de seguridad comprobadas, correo y estado del servicio.
6. **Defectos conocidos.** Los siete fallos de fecha, los avisos del asesor de Supabase, la rotación de la clave JWT antes de usar datos reales y la carga de los contactos reales cuando el importador esté verificado.
7. **Legal.** Términos, encargo de tratamiento, política de privacidad y la sociedad. La marca queda después de esto: la solicitud no tiene sentido hasta que exista un titular y el producto esté terminado.
