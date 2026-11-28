# Trabajo compartido entre el Mac y Code (nube)

28 de noviembre de 2026. Regla central: **GitHub es el puente**. Lo que no está subido a la rama `claude/eager-dijkstra-a4k5is` no existe para el otro lado.

## Qué se hace dónde

| En Code (nube) | En el Mac |
|---|---|
| Escribir código, migraciones y documentos | Ejecutar Supabase local real con Docker (Colima) |
| Ejecutar las 505 pruebas con PostgreSQL temporal | Probar en iPhone y Android reales |
| Lanzar revisiones de IA y agentes en paralelo | Probar lectores NFC y placas cuando se compren |
| Hacer commits y subirlos a la rama de trabajo | Ver pantallas y navegadores reales |
| Guardar el estado en `docs/ESTADO_Y_PENDIENTES.md` | Guardar archivos que no van al repositorio |

El Mac **no edita código del repositorio**. Solo hace `git pull` para traer lo nuevo y ejecuta pruebas. Si ambos lados editan la misma rama a la vez, se pisan. Los resultados del Mac vuelven pegando la salida en la conversación, y Code los registra en el repositorio.

## Carpetas en el Mac (Finder)

```
~/Proyectos/
├── kanten-ops/                   El repositorio. No se mueve ni se renombra.
└── _kanten-materiales/           Fuera de git. Solo para el propietario.
    ├── resultados-moviles/       Capturas y tablas de la prueba en teléfonos
    ├── revision-humana/          Contacto y papeles del revisor técnico
    ├── hardware/                 Fotos, presupuestos y fichas descargadas
    └── capturas/                 Pantallazos para enseñar a Code
```

Crear las de materiales: `mkdir -p ~/Proyectos/_kanten-materiales/{resultados-moviles,revision-humana,hardware,capturas}`. Abrir en Finder: `open ~/Proyectos`. Para tenerlas en la barra lateral, arrastrar la carpeta `Proyectos` a la barra lateral izquierda del Finder.

## Disco SSD externo

El repositorio pesa pocos megas y se queda en el disco interno, donde Git es más rápido y no se rompe si se desconecta el cable. Lo que sí pesa es el motor de Docker de Colima (varios GB con las imágenes de Supabase) y los materiales de hardware. Esos dos pueden ir al SSD si hace falta espacio. Condiciones: formato **APFS** (no exFAT, que rompe permisos y enlaces) y SSD siempre conectado cuando se use Docker. Comprobar antes si hace falta: `df -h /` y `du -sh ~/.colima`.

## Cada sesión de trabajo

1. En Code: se trabaja y se sube a la rama.
2. En el Mac: `cd ~/Proyectos/kanten-ops`, `git pull origin claude/eager-dijkstra-a4k5is`.
3. Si hay pruebas locales: `supabase db reset` y `scripts/db-test-supabase-local.sh`.
4. Se pegan las salidas en la conversación.
