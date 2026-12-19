# Plantillas y herramientas para el sitio público de OpskrOn

Fecha: 19-12-2026. Marcas: V leído en la fuente, R fuente secundaria, NV sin verificar. Regla aplicada: descubrimiento antes de construir, con la licencia leída del archivo (CLAUDE.md, sección 9).

## Pregunta

El propietario pidió partir de plantillas gratuitas y completas y de herramientas que lean sitios enteros, en lugar de construir desde cero, y citó la plantilla Cosmic de shadcnuikit.com como ejemplo de lo que quiere.

## Lo que se encontró

| Candidata | Licencia | Marca | Qué es | Decisión |
|---|---|---|---|---|
| Cosmic (shadcnuikit.com/template/cosmic-landing-page-template) | De pago: «Buy for $49»; licencias Pro, Plus y Max de Bundui, de pago único | V (página de la plantilla y shadcnuikit.com/license) | Página de aterrizaje de una sola página con hero, beneficios, cómo funciona, características, servicios, integraciones, testimonios, equipo, precios, contacto y preguntas frecuentes | No adoptar el código. Estudiar su demo pública solo como referencia visual. Comprarla es decisión y gasto del propietario |
| `leoMirandaa/shadcn-landing-page` | MIT, © 2024 Leopoldo Miranda | V (LICENSE leído en raw.githubusercontent.com) | Plantilla gratuita con Navbar, Hero, Sponsors, About, Stats, How It Works, Features, Services, CTA, Testimonials, Team, Pricing, Newsletter, FAQ y Footer; ShadcnUI, React, TypeScript y Tailwind | Adoptable con su aviso de licencia. Su código no se leyó porque el sistema impidió traer el repositorio a la sesión |
| Magic UI (`magicuidesign/magicui`) | MIT, © Magic UI | V (LICENSE.md leído) | Componentes animados para páginas de aterrizaje (marquesinas, bordes con luz, cuadrículas) | Adoptable pieza a pieza con su aviso |
| `bundui/shadcn-ui-kit` | MIT, © 2024 Mohd. Nisab | V (LICENSE leído) | Panel de administración, no una página de aterrizaje | Útil para la consola del cliente, no para el sitio |
| Elementos gratuitos de shadcnuikit.com | «Los elementos marcados como gratuitos se usan sin licencia en proyectos comerciales; no se pueden redistribuir como kit propio» | V (shadcnuikit.com/license) | Por ejemplo la plantilla de lista de espera Waitly | No leídos todavía |

## Lo que muestra la demo de Cosmic y se adapta con código propio

Portada centrada con una insignia, titular con una palabra de acento, dos botones y una línea de garantías; captura grande del producto con un degradado que la funde con el fondo; tira de marcas; beneficios en tarjetas apiladas junto a un título fijo; tres pasos unidos por líneas discontinuas; rejilla de características con iconos; marquesina de integraciones; acordeón de preguntas. Son patrones de composición, no código. En OpskrOn no se inventan marcas de clientes, testimonios ni cifras de equipo: esos bloques se sustituyen por hechos verificables del producto.

## Lo que se hizo con ello (19-12-2026)

La portada de `/es/` se recompuso con esos patrones y con código propio: insignia, titular con la frase de acento subrayada en lima, captura grande del producto en una ventana que se funde con el fondo, tres pasos unidos por una línea discontinua, tarjetas con elevación al pasar el ratón y etiquetas de sección. Las ilustraciones de sectores pasaron a fotografías reales (D-092). Pruebas superadas: tipado, 16 unitarias, términos vigilados, peso, extremo a extremo en modo privado y público.

## Lo que no se hizo

No se leyó el código de ninguna de las plantillas: el sistema impidió traer `leoMirandaa/shadcn-landing-page` a la sesión y no se obtuvo por otra vía. No se compró nada. No se probó Subframe, Figma ni 21st.dev para generar páginas, que consumen créditos del propietario. Las demás páginas del sitio (producto, sectores, precios y el resto) conservan el diseño anterior.
