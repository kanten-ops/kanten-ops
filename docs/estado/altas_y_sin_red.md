# Estado del bloque de altas y funcionamiento sin red (17-12-2026)

Rama `bloque/altas`. Decisiones D-ALTA-01 a D-ALTA-12 en `docs/REGISTRO_DE_DECISIONES.md`. Catálogo de piezas de terceros en `docs/descubrimiento/CATALOGO_REUTILIZACION.md`.

## Hecho y comprobado

- Importación masiva en `/consola/altas/importar`: CSV o Excel, propuesta automática de columnas, vista previa, validación fila a fila, duplicados dentro del archivo y contra la empresa, informe de rechazadas en CSV y Excel, importación en una transacción con auditoría y datos personales cifrados.
- Invitaciones por código en `/consola/altas/invitaciones` (uno o en lote, hoja imprimible con QR y enlace) y alta de la cuenta en `/acceso/invitacion`; recuperación de acceso por código en `/acceso/invitacion/recuperar`.
- Varios roles por cuenta y selector de rol en la cuenta y en la cabecera de la consola.
- Sin red: perfil, planificación, saldos y solicitudes guardados cifrados con marca de hora; solicitudes en cola con reintento idempotente y rechazo explicado; app que abre sin red con sesión previa, también con el token caducado.

## Pendiente o no probado

- La función de borde no se ejecutó en Deno ni contra un Supabase real; se probó su lógica con `node --test` y con el servidor simulado.
- No se probó en un móvil real ni con el contenedor nativo (Capacitor): el service worker no existe allí y la copia local usa IndexedDB.
- Sin interfaz para dar roles adicionales (solo la API `api.dar_rol_adicional`).
- Las demás escrituras del trabajador (ofertas e intercambios de turno) no pasan por la cola nueva.
- Al cambiar la contraseña por recuperación no se cierran las otras sesiones de la cuenta.
- La vista previa muestra 100 filas; el informe trae todas.
