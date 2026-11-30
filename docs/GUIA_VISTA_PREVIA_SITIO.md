# Guía: vista previa privada del sitio en Vercel, paso a paso

Preparada el 30-11-2026. Es una vista previa **protegida** del prototipo del sitio (carpeta `sitio/`): solo la ven las personas que han iniciado sesión en tu equipo de Vercel, no se indexa y no es la web pública. Yo no puedo hacerlo desde aquí porque Vercel no ve el repositorio de GitHub, de modo que lo haces tú una vez desde tu Mac. No pegues contraseñas, claves ni códigos en el chat.

## 1. Antes de empezar

Necesitas Node 22 (en la Terminal, `node -v` debe dar 22 o más) y una sesión de Vercel. Abre la Terminal del Mac. Si aparece `%` al inicio de la línea, estás en el lugar correcto.

## 2. Descargar lo último y entrar en la carpeta

```
cd ~/ruta/a/kanten-ops
git pull
cd sitio
```

Sustituye `~/ruta/a/kanten-ops` por la carpeta donde tienes el proyecto. Si no lo recuerdas, escribe `cd ` (con un espacio) y arrastra la carpeta del proyecto desde el Finder a la Terminal, y pulsa Enter.

## 3. Instalar y comprobar que compila

```
npm install
npm run build
```

Al final debe verse una lista de páginas con el texto «prerendered as static content» y ningún error.

## 4. Publicar la vista previa

```
npx vercel
```

La primera vez te preguntará si instala el programa, di que sí (`y`). Después irá preguntando:

1. **Log in:** elige «Continue with GitHub» o tu correo. Se abre el navegador para que inicies sesión tú. No lo pegues en ningún chat.
2. **Set up and deploy?** `y`.
3. **Which scope?** elige tu equipo, VisualizaStudio.
4. **Link to existing project?** `n`.
5. **Project name?** escribe `kanten-sitio-prueba`.
6. **In which directory is your code located?** pulsa Enter (es `./`).
7. Si pregunta por cambiar ajustes, di `n`: ya están en el archivo `vercel.json`.

Al terminar verás una dirección que acaba en `vercel.app` y la palabra «Preview». **No uses** `--prod`: eso sería producción y requiere tu orden.

## 5. Verlo en el móvil o en cualquier lugar

Abre esa dirección en el navegador del móvil. Como está protegida, te pedirá iniciar sesión con tu cuenta de Vercel: hazlo una vez y quedará abierta. Si prefieres un enlace para enseñarlo a otra persona sin cuenta, en el panel de Vercel, dentro del proyecto, usa «Share» en el despliegue (el enlace caduca). Mándame la dirección de la vista previa, **nunca** los enlaces con claves de compartir, y compruebo que carga bien.

## 6. Si algo falla

Copia el mensaje de error de la Terminal y envíamelo, sin contraseñas. Los fallos más frecuentes son no tener Node 22 o no haber iniciado sesión en Vercel.
