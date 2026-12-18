# DNS de opskron.com en Bluehost, apuntando a Vercel

Fecha: 18-12-2026. Marca: V leído en Vercel, NV no comprobado.

## Qué quedó hecho en Vercel (V)

Añadí tres dominios a los proyectos del equipo VisualizaStudio, sin gasto ni cambios en los dominios `kantenops.com`, que siguen funcionando:

| Dominio | Proyecto | Comportamiento |
|---|---|---|
| `opskron.com` | `kanten-ops` (sitio público) | sirve el sitio |
| `www.opskron.com` | `kanten-ops` | redirige con 308 a `opskron.com` |
| `app.opskron.com` | `kanten-ops-app` (aplicación) | sirve la aplicación |

Vercel los marca como configurados por un tercero y todavía como mal configurados, porque falta lo que sigue en Bluehost.

## Qué falta en Bluehost (lo hace el propietario)

El archivo `opskron.com.zone` contiene la zona en formato BIND, y `opskron.com_registros_bluehost.csv` la misma lista en tabla. Bluehost no ofrece, según mi conocimiento, importar un archivo de zona en su editor de DNS (NV), de modo que se teclean las cuatro filas a mano:

1. En Bluehost abra Dominios, luego DNS de `opskron.com`.
2. Borre el registro A de la raíz y el CNAME de `www` que Bluehost crea por defecto, porque chocan con los de Vercel.
3. Cree estos cuatro registros:

| Tipo | Host | Valor |
|---|---|---|
| A | @ | 216.150.1.1 |
| A | @ | 216.150.16.1 |
| CNAME | www | 37672e88ab770331.vercel-dns-016.com. |
| CNAME | app | 8be9b64b3ab1e232.vercel-dns-016.com. |

4. No toque los registros MX, SPF ni DKIM que ya existan en la zona.
5. Espere entre 5 minutos y unas horas. Vercel emite el candado solo cuando ve los registros.

Alternativa más simple (NV): cambiar los servidores de nombres del dominio a los de Vercel (`ns1.vercel-dns.com` y `ns2.vercel-dns.com`), pero entonces el correo hay que recrearlo en Vercel, y no lo recomiendo mientras el correo siga en Bluehost.

## Lo que no hice a propósito

* No cambié `kantenops.com` ni el correo `contacto@kantenops.com`.
* No inventé registros de correo para `opskron.com`.
* El código del sitio sigue apuntando a `kantenops.com` (legal, enlaces, URL canónica) hasta que `opskron.com` responda con candado. Después se cambia en una pasada y se redespliega.
