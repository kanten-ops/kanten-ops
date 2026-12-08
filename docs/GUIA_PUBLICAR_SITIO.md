# Guía: publicar el sitio en producción con el dominio kantenops.com

Preparada el 30-11-2026 por orden del propietario (D-068). Todo se hace desde tu Mac. Yo no puedo ejecutar el despliegue porque Vercel no ve el repositorio de GitHub. No pegues contraseñas, claves ni códigos en el chat. Lo que no se pudo comprobar desde aquí está marcado.

## 1. Preparar

En la Terminal del Mac (el símbolo `%` al inicio de la línea):

```
cd ~/ruta/a/kanten-ops
git pull
cd sitio
npm install
```

Sustituye la ruta por la de tu proyecto, o escribe `cd ` con un espacio y arrastra la carpeta del proyecto desde el Finder a la Terminal.

## 2. Comprobar que compila en modo público

```
npm run build:publico-prueba
```

Debe terminar con «Compiled successfully» y sin errores. Después borra lo generado para no estorbar a las comprobaciones: `rm -rf out`.

## 3. Publicar en producción

El archivo `vercel.publico.json` ya lleva fijados el correo de contacto (`contacto@kantenops.com`) y la dirección del sitio (`https://kantenops.com`). Ejecuta:

```
npx vercel deploy --prod --local-config vercel.publico.json
```

Respuestas a las preguntas de la primera vez: iniciar sesión en el navegador, scope VisualizaStudio, proyecto nuevo con el nombre `kanten-sitio`, directorio `./`, y `n` si ofrece cambiar ajustes. Si el programa dice que no reconoce la opción `--local-config` (no pude comprobarla desde aquí), haz esto en su lugar:

```
cp vercel.json vercel.privado.json
cp vercel.publico.json vercel.json
npx vercel deploy --prod
mv vercel.privado.json vercel.json
```

Así el archivo privado vuelve a su sitio y no se sube nada al repositorio por error. Al terminar verás una dirección acabada en `vercel.app`.

## 4. Que cualquiera pueda verla

En el panel de Vercel, proyecto `kanten-sitio`, ve a Settings y luego Deployment Protection. En «Vercel Authentication» elige la opción que protege solo las vistas previas, para que la producción sea pública. Si no, las personas sin cuenta verán una pantalla de inicio de sesión.

## 5. Conectar kantenops.com

1. En Vercel, proyecto `kanten-sitio`, Settings, Domains: añade `kantenops.com` y `www.kantenops.com`.
2. Vercel te mostrará los registros DNS que necesita. Normalmente son un registro A para `@` y un CNAME para `www` (los valores exactos te los da Vercel, usa esos y no los de memoria).
3. Entra en tu proveedor del dominio, que el propietario confirmó el 8-12-2026 que es Bluehost (D-006), busca la gestión de DNS y crea esos registros. **No cambies los servidores de nombres (nameservers)**: si lo haces, puedes romper el correo del dominio.
4. Espera de unos minutos a unas horas, y abre `https://kantenops.com/es/`.

## 6. El correo contacto@kantenops.com

El formulario del piloto abre el programa de correo del visitante con el mensaje dirigido a `contacto@kantenops.com`. Para que ese buzón exista, créalo (o un reenvío) en el proveedor de correo de tu dominio, que también es Bluehost según el propietario. En su panel de correo busca «Cuentas de correo» o «Reenviadores» (el nombre exacto depende de tu plan, NV). Hasta entonces los mensajes no llegarán a nadie. Puede recibir correo no deseado, porque la dirección queda visible en el sitio.

## 7. Qué comprobar después

Abre la dirección en el móvil y en el ordenador, prueba el botón de fichar de la maqueta con y sin red, rellena el formulario y comprueba que se abre tu programa de correo con el mensaje y la dirección correctos, y revisa que las páginas legales digan que son borrador. Mándame la dirección pública y la compruebo con el navegador automatizado.

## 8. Lo que no cambia

El nombre «Kanten» sigue marcado como provisional hasta la búsqueda de marca del 1-12-2026. Las páginas legales son borrador y el aviso legal con tus datos como prestador sigue pendiente. Si algo falla, copia el mensaje de error de la Terminal y mándamelo, sin contraseñas.
