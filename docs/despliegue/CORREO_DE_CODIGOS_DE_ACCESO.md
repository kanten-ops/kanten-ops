# Correo de los códigos de acceso (Supabase Auth)

Fecha: 20-12-2026. Problema: el proyecto de ensayo no tiene servidor de correo propio, y el servicio que trae Supabase por defecto solo entrega mensajes a direcciones que son miembros del equipo de la organización (a las demás les responde «Email address not authorized») y limita los envíos, en este proyecto a 2 por hora (`rate_limit_email_sent = 2`, leído en la configuración de Auth el 20-12-2026; la regla está en https://supabase.com/docs/guides/auth/auth-smtp). Por eso una persona ajena al equipo no recibe el código de seis cifras al activar una cuenta. Es el pendiente 2 de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`.

## Qué se intentó y por qué no se hizo con Resend

La cuenta de Resend del propietario ya tiene tres dominios de otros proyectos y el plan gratuito no admite más (error 403 «domain limit of your plan» al crear `send.opskron.com`). No se borró ningún dominio ajeno ni se pasó a un plan de pago.

## Camino recomendado hoy: el buzón del hosting

Sin cuentas nuevas y sin coste.

1. En el cPanel de Bluehost, crear el buzón `no-responder@opskron.com` con una contraseña larga y propia.
2. En cPanel, abrir «Email Deliverability» (entrega de correo) y pulsar «Repair» o «Reparar» en `opskron.com`: instala el SPF y la firma DKIM en la zona DNS, que ya está en Bluehost.
3. En cPanel, abrir el buzón y «Connect Devices» o «Configurar cliente de correo» y anotar el servidor de salida (SMTP), el puerto seguro (normalmente 465) y el usuario (la dirección completa).
4. En el panel de Supabase del proyecto `opskron-ensayo`, en Authentication, SMTP Settings, activar «Enable Custom SMTP» y rellenar: remitente `no-responder@opskron.com`, nombre `OpskrOn`, servidor, puerto, usuario y la contraseña del buzón. **La contraseña se escribe solo en ese panel, nunca por el chat.**
5. Avisar al equipo: se apaga `mailer_autoconfirm`, se sube el límite de envíos por hora y se prueba con un correo ajeno al equipo.

Límite conocido (NV): el hosting compartido fija un tope de correos por hora. Para el ensayo y los primeros clientes basta. Con volumen real se pasa al camino siguiente.

## Camino alternativo: Resend con una cuenta aparte

Crear una cuenta gratuita de Resend dedicada a OpskrOn, con una dirección `@opskron.com`, añadir el dominio `send.opskron.com` en región de la Unión Europea y pegar en Bluehost los tres registros que Resend indique (un MX y un TXT de SPF para `send`, y un TXT de DKIM para `resend._domainkey.send`). Después, en Supabase, servidor `smtp.resend.com`, usuario `resend` y la clave de Resend como contraseña. Mejor entrega y estadísticas, a cambio de una cuenta más.

## Antes de abrir a personas reales

Apagar la confirmación automática (`mailer_autoconfirm`) y comprobar que el código llega a una dirección ajena al equipo. Sin eso, cualquier correo cuenta como verificado.
