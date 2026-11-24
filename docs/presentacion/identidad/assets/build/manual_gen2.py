# -*- coding: utf-8 -*-
from manual_gen import *

def layouts():
    k = C['ink']; t = C['teal']; b = C['border']
    web = '<svg viewBox="0 0 300 190" width="300" role="img" aria-label="Rejilla web de 12 columnas"><rect width="300" height="190" rx="8" fill="#F6F9F9" stroke="%s"/>' % b
    for i in range(12): web += '<rect x="%d" y="40" width="16" height="130" fill="%s" fill-opacity=".18"/>' % (24 + i * 21.8, t)
    web += '<rect x="24" y="12" width="60" height="14" rx="3" fill="%s"/><rect x="24" y="40" width="130" height="20" rx="3" fill="%s"/><rect x="24" y="68" width="100" height="8" rx="3" fill="%s" fill-opacity=".5"/></svg>' % (t, k, k)
    sl = '<svg viewBox="0 0 320 180" width="300" role="img" aria-label="Diapositiva 16:9"><rect width="320" height="180" rx="4" fill="#F6F9F9" stroke="%s"/><rect x="16" y="14" width="288" height="152" fill="none" stroke="%s" stroke-dasharray="3 3"/><rect x="16" y="14" width="50" height="10" rx="2" fill="%s"/><rect x="16" y="60" width="140" height="18" rx="3" fill="%s"/><rect x="16" y="84" width="110" height="18" rx="3" fill="%s"/><rect x="190" y="14" width="114" height="152" fill="%s" fill-opacity=".25"/></svg>' % (b, C['accent'], t, k, k, t)
    a4 = '<svg viewBox="0 0 150 212" width="150" role="img" aria-label="Página A4"><rect width="150" height="212" fill="#fff" stroke="%s"/><rect x="14" y="14" width="48" height="9" rx="2" fill="%s"/><rect x="14" y="30" width="122" height="1.5" fill="%s"/>' % (b, t, t)
    for i in range(9): a4 += '<rect x="14" y="%d" width="%d" height="3" rx="1" fill="%s" fill-opacity=".45"/>' % (48 + i * 10, 122 if i % 4 != 3 else 80, k)
    a4 += '<rect x="14" y="196" width="122" height="1" fill="%s"/></svg>' % b
    return '<div class="lay"><div>%s<div class="lab">Web: 12 columnas</div></div><div>%s<div class="lab">Diapositiva 1920 × 1080</div></div><div>%s<div class="lab">Documento A4</div></div></div>' % (web, sl, a4)

def build_body2(P):
    # ---------- 6 tipografía
    scale = [('Etiqueta', '12,8 px', '0,8 rem', '1,4', 'Etiquetas, pies, mayúsculas con espaciado', '', 'font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;font-weight:600'),
             ('Cuerpo', '16 px', '1 rem', '1,5', 'Texto corrido, interfaz', '', 'font-size:1rem'),
             ('Destacado', '20 px', '1,25 rem', '1,45', 'Introducciones y párrafos clave', '', 'font-size:1.25rem'),
             ('Título 4', '25 px', '1,5625 rem', '1,25', 'Subtítulos', 't', 'font-size:1.5625rem;font-weight:700'),
             ('Título 3', '31 px', '1,953 rem', '1,2', 'Títulos de sección', 't', 'font-size:1.953rem;font-weight:700'),
             ('Título 2', '39 px', '2,441 rem', '1,15', 'Títulos de página', 't', 'font-size:2.441rem;font-weight:700'),
             ('Título 1', '49 px', '3,052 rem', '1,1', 'Portadas y cabeceras', 't', 'font-size:3.052rem;font-weight:700'),
             ('Display', '61 px', '3,815 rem', '1,05', 'Cifras grandes y rótulos', 't', 'font-size:3.815rem;font-weight:700')]
    rows = ''.join('<div class="tscale"><div class="mut">%s<br>%s</div><div><div style="%s;line-height:%s;%s">%s</div><div class="mut">%s · %s · interlineado %s</div></div></div>' % (a, b, e, d, 'font-family:var(--k-font-title)' if t else '', ('08:42' if a == 'Display' else 'Registro verificado') if t else 'Cada evento queda registrado con su hora y su lugar.', c, f, d) for a, b, c, d, f, t, e in scale)
    P.append(sec('06', 'tipografia', 'Tipografía', T('''
<p>Se usan dos familias de licencia abierta. <strong>Space Grotesk</strong> da carácter a los títulos y a las cifras grandes. <strong>Inter</strong> da legibilidad al cuerpo, a la interfaz y a las tablas. Las dos tienen buenas cifras tabulares y soportan el español completo.</p>
<div class="tw"><table><thead><tr><th>Familia</th><th>Uso</th><th>Licencia</th><th>Verificación</th></tr></thead><tbody>
<tr><td>Space Grotesk</td><td>Títulos, cifras grandes, rótulos</td><td>SIL Open Font License 1.1, que permite uso comercial, incrustación y redistribución con la licencia</td><td><strong>V</strong>. Leída el 24/11/2026 en el archivo OFL.txt del repositorio oficial (floriankarsten/space-grotesk).</td></tr>
<tr><td>Inter</td><td>Cuerpo, interfaz, tablas</td><td>SIL Open Font License 1.1</td><td><strong>V</strong>. Leída el 24/11/2026 en el archivo LICENSE.txt del repositorio oficial (rsms/inter).</td></tr></tbody></table></div>
<p>Este manual no incrusta ninguna fuente, porque no se han descargado. Si Space Grotesk no está instalada en su equipo, los títulos se ven con la pila de reserva, que empieza por Inter. Las curvas del logotipo salen hoy de Inter por la misma razón.</p>
<h3>Pilas de reserva</h3>
<pre>--k-font-title: "Space Grotesk", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
--k-font-body:  "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;</pre>
<p>En documentos de oficina sin las fuentes instaladas se usa Arial, tanto para títulos como para cuerpo.</p>
<h3>Escala</h3>
<p>La escala sigue una razón de 1,25 sobre una base de 16 px.</p>
''' + rows + '''
<h3>Reglas</h3>
<ul>
<li>Títulos en peso 700 y cuerpo en 400. El énfasis usa 600, nunca cursiva larga ni subrayado, que se reserva a los enlaces.</li>
<li>Interlineado de 1,5 en el cuerpo y de 1,05 a 1,25 en los títulos. Línea de 45 a 75 caracteres.</li>
<li>Alineación a la izquierda. No se justifica el texto.</li>
<li>Las cifras que se comparan usan <code>font-variant-numeric: tabular-nums</code>.</li>
<li>Mayúsculas solo en etiquetas cortas con espaciado de 0,08 em.</li>
<li>Mínimos: 16 px en la web, 10 pt en documentos impresos y, como propuesta, 18 px para valores clave en terminales y PDAs que se usan con guantes.</li>
</ul>
''')))
    # ---------- 7 iconografía
    icons = '<div class="icons">' + ''.join('<figure>%s<figcaption>%s</figcaption></figure>' % (ico(i), n) for n, i in ICONS) + '</div>'
    P.append(sec('07', 'iconos', 'Iconografía', T('''
<p>Los iconos funcionales comparten el mismo lenguaje que el símbolo: formas simples, esquinas redondeadas y un punto como foco. Son un conjunto dibujado para esta identidad. Antes de producción conviene compararlo con las bibliotecas de iconos abiertas para descartar parecidos excesivos <strong>[NV]</strong>.</p>''' + icons + '''
<h3>Reglas</h3>
<ul>
<li>Rejilla de 24 unidades, trazo de 2, extremos y uniones redondos, esquinas de radio 2 a 4.</li>
<li>Un solo color, el del texto que acompaña (<code>currentColor</code>). El relleno se reserva a puntos.</li>
<li>Tamaños de 20, 24 y 44 px. Con guantes, el área táctil mide 56 px aunque el icono sea menor.</li>
<li>Un icono nunca va solo si significa una acción o un estado. Lleva siempre un texto.</li>
</ul>
<h3>El símbolo de ondas de NFC</h3>
<p>Las ilustraciones ya producidas muestran un símbolo de ondas sobre las placas y los móviles, y un símbolo de ondas de conexión en otras. El primero recuerda al símbolo de pago sin contacto. Es un signo ajeno con condiciones de uso, y el N-Mark de NFC Forum tiene además las suyas. <strong>Conviene sustituirlo</strong> en todo material nuevo y al regenerar las ilustraciones. Las condiciones exactas de uso de esos signos no se han verificado con una fuente oficial <strong>[NV]</strong>, y debe confirmarlas quien asesore sobre propiedad industrial.</p>
<p>Como sustituto se propone el <strong>icono de toque</strong>: una placa de esquinas redondeadas con un punto central y cuatro marcas en los lados. Hereda el punto del símbolo y no usa arcos. La palabra «NFC» puede seguir escribiéndose en texto para nombrar la tecnología.</p>
<div class="stage"><div style="color:#0B7A6F">''' + ico(ICONS[0][1], 96) + '''<div class="lab">Icono de toque, propuesto</div></div></div>
''')))
    # ---------- 8 ilustración
    def fig(k, cap): return '<figure class="im"><img src="%s" alt="%s"><figcaption>%s</figcaption></figure>' % (IMG[k], html.escape(cap), cap)
    P.append(sec('08', 'imagen', 'Ilustración isométrica y fotografía realista', T('''
<p>Hay dos registros de imagen y no se mezclan en una misma pieza. La ilustración isométrica explica un concepto. La fotografía realista muestra un lugar o un gesto real. Todas las imágenes de ejemplo de este manual proceden del dosier existente y están generadas con IA.</p>
<h3>Ilustración isométrica</h3>
<div class="grid g3">''' + fig('offline', 'Ejemplo correcto: concepto sin red, sin texto ni marcas.') + fig('mant', 'Ejemplo correcto: un sujeto, luz suave, el acento solo como detalle.') + fig('turnos', 'Ejemplo correcto: paleta contenida y un solo punto naranja.') + '''</div>
<ul>
<li>Proyección isométrica de 30° sobre una plataforma baja, con luz suave desde arriba a la izquierda y sombras difusas.</li>
<li>Fondo en los neutros <code>#EAF0F0</code> a <code>#F6F9F9</code>. Verde azulado como color protagonista, tinta para las partes oscuras, y el acento solo como un punto focal pequeño.</li>
<li>Un sujeto por imagen, con aire alrededor. Formato 16:9 y un recorte seguro del 8 % por cada lado.</li>
<li>Dispositivos genéricos, sin marca, sin sistema operativo reconocible y sin texto legible. Sin personas.</li>
</ul>
<h3>Fotografía realista</h3>
<div class="grid g3">''' + fig('f_port', 'Edificio de oficinas al atardecer: entorno verosímil y neutro.') + fig('f_placa', 'Gesto de fichar en una placa: manos y entorno reales.') + fig('f_mant', 'Mantenimiento técnico: equipamiento creíble, ropa sin logos.') + '''</div>
<ul>
<li>Luz natural, entornos reales de servicios (edificios, pasillos, salas técnicas) y trabajo en curso. Color natural, sin filtros.</li>
<li>Manos, espaldas y planos de detalle antes que rostros. Ropa de trabajo sin logotipos ni texto.</li>
<li>Composición con espacio libre para el texto y sin elementos que compitan con el logotipo.</li>
</ul>
<h3>Reglas para imágenes generadas con IA</h3>
<div class="grid g2">
<div class="card"><h4>Veracidad</h4><p>La imagen solo muestra lo que el producto hace. No se inventan pantallas con cifras, certificaciones, sellos ni resultados. El hardware debe parecerse al prototipo real o llevar el aviso de que puede diferir.</p></div>
<div class="card"><h4>Sin marcas ajenas</h4><p>Ni logotipos de fabricantes, ni sistemas operativos, ni aplicaciones, ni símbolos de NFC, de pago sin contacto o de conectividad. Se revisa la imagen ampliada antes de usarla.</p></div>
<div class="card"><h4>Aviso de imagen de ejemplo</h4><p>Todo material comercial lleva visible el texto <strong>«Imagen de ejemplo generada con IA»</strong> y, si procede, «El producto final puede diferir». En digital, con 14 px como mínimo y contraste de 4,5 a 1. En impreso, con 7 pt como mínimo.</p></div>
<div class="card"><h4>Códigos y textos</h4><p>Un código QR dibujado por una IA no escanea. Se sustituye por un QR real generado aparte o se difumina. Ningún texto legible debe quedar dentro de la imagen.</p></div>
<div class="card"><h4>Personas</h4><p>No se imita a personas reales ni se presentan como clientes o testimonios. Las personas generadas no se identifican con nombre.</p></div>
<div class="card"><h4>Trazabilidad y revisión</h4><p>Cada imagen se guarda con su indicación, el modelo, la fecha y quién la revisó. Ninguna se publica sin revisión humana. Lleva siempre un texto alternativo descriptivo.</p></div>
</div>
<h3>Hallazgos en las imágenes existentes</h3>
<div class="grid g2"><figure class="im"><img src="''' + IMG['port10'] + '''" alt="Ilustración de portada del dosier, con un terminal que muestra un icono de robot"><figcaption>10_portada.jpg: la PDA de la derecha muestra un icono de robot de un sistema operativo ajeno, y hay símbolos de ondas de conexión sobre los dispositivos y la placa. Se debe regenerar o retocar antes de usarla en material externo.</figcaption></figure>
<figure class="im"><img src="''' + IMG['placa'] + '''" alt="Ilustración de una placa NFC con ondas"><figcaption>01_placa_nfc.jpg: usa un símbolo de ondas junto a la placa. Se sustituye por el icono de toque.</figcaption></figure></div>
<p>Las fotografías de los modelos con códigos QR (por ejemplo, modelo_a_qr_fijo.jpg y modelo_b_qr_cambia.jpg) muestran QR generados por IA que no deben presentarse como funcionales. Estos hallazgos proceden de una revisión visual y no de un análisis técnico de los archivos <strong>[R]</strong>.</p>
''')))
    # ---------- 9 maquetación
    P.append(sec('09', 'maquetacion', 'Reglas de maquetación', T('''
<p>La maquetación deja que el contenido hable. Cada pieza tiene una sola idea principal, mucho espacio y un orden de lectura evidente.</p>''' + layouts() + '''
<div class="tw"><table><thead><tr><th>Elemento</th><th>Regla</th></tr></thead><tbody>
<tr><td>Rejilla web</td><td>12 columnas, contenedor de 1120 px como máximo, separación de 24 px. En móvil, 4 columnas y 16 px de margen lateral.</td></tr>
<tr><td>Espaciado</td><td>Base de 4 px. Valores permitidos: 4, 8, 12, 16, 24, 32, 48, 64 y 96.</td></tr>
<tr><td>Forma</td><td>Radios de 6, 12 y 20 px. Bordes de 1 px en <code>#CBD8D9</code>. Sombras mínimas: se prefiere el borde.</td></tr>
<tr><td>Jerarquía</td><td>Un solo título principal por pieza. Tres niveles como máximo. Una acción principal por pantalla.</td></tr>
<tr><td>Documento A4</td><td>Márgenes de 20 mm a los lados, 25 mm arriba y 20 mm abajo. Logotipo de 10 mm de alto en la cabecera. Cuerpo de 10 pt con interlineado de 1,65.</td></tr>
<tr><td>Presentación 16:9</td><td>1920 × 1080 px, margen de 96 px. Título de 92 px en dos líneas como máximo, una idea por diapositiva y texto de 28 px como mínimo.</td></tr>
<tr><td>Tarjeta de visita</td><td>85 × 55 mm, margen de 6 mm. Anverso blanco, reverso verde azulado.</td></tr>
<tr><td>Imágenes</td><td>Esquinas de 12 px, sin marcos ni sombras. El texto sobre imagen se coloca sobre una zona lisa o sobre una banda de tinta.</td></tr></tbody></table></div>
''')))
    # ---------- 10 accesibilidad
    P.append(sec('10', 'accesibilidad', 'Accesibilidad', T('''
<p>Muchas personas usarán la marca en un pasillo, con guantes, con poca luz y con prisa. La accesibilidad es, antes que un requisito, una condición de uso. El objetivo de diseño es el nivel AA de WCAG 2.2. No se declara conformidad con ninguna norma hasta que una auditoría la confirme.</p>
<div class="grid g2">
<div class="card"><h4>Contraste</h4><p>Todas las parejas de texto de la paleta superan 4,5 a 1 y están publicadas en la sección 5. Los componentes gráficos y los bordes de campos alcanzan 3 a 1 como mínimo.</p></div>
<div class="card"><h4>Tamaño y espacio</h4><p>Texto de 16 px como mínimo en la web. Objetivos táctiles de 44 px y, en campo con guantes, de 56 px. Separación de 8 px entre objetivos.</p></div>
<div class="card"><h4>Foco y teclado</h4><p>Todo elemento interactivo tiene un foco visible: contorno de 3 px en azul con una separación de 2 px. El orden de tabulación sigue el orden visual.</p></div>
<div class="card"><h4>Más allá del color</h4><p>Cada estado combina color, icono y texto. «Sin conexión» lleva el icono de sin red y la frase, no solo el ámbar.</p></div>
<div class="card"><h4>Movimiento</h4><p>Se respeta la preferencia de movimiento reducido. No hay parpadeos ni animaciones de más de 5 segundos.</p></div>
<div class="card"><h4>Voz y lectura</h4><p>La voz sintetizada lee en voz alta descripciones, pasos y valores. No se clonan voces. Todo lo que se lee en voz alta también se ve escrito.</p></div>
<div class="card"><h4>Idioma y estructura</h4><p>Documentos y páginas con <code>lang="es"</code>, títulos jerárquicos, etiquetas en cada campo y texto alternativo en las imágenes con significado. Los PDF se exportan con etiquetas.</p></div>
<div class="card"><h4>Modo oscuro</h4><p>Está previsto en los tokens, con contrastes comprobados. Ningún significado depende del tema activo.</p></div>
</div>
''')))
    # ---------- 11 aplicaciones
    P.append(sec('11', 'aplicaciones', 'Aplicaciones', T('''
<p>Las piezas siguientes están construidas con las plantillas editables de <code>assets/plantillas</code>. Todas usan datos de ejemplo y ninguna contiene datos personales ni de empresas reales.</p>
<h3>Portada de presentación</h3>''' + fit(portada(IMG['portada_tpl']), 1920, 0.34) + '''
<h3>Membrete A4</h3>''' + fit(membrete(), 794, 0.78, 0.62) + '''
<h3>Tarjeta de visita</h3>''' + fit(tarjetas(), 710, 0.9) + '''
<h3>Firma de correo</h3>''' + fit(firma(), 560, 0.95) + '''<p class="mut" style="margin-top:8px">En el correo real se usa una imagen PNG alojada por la empresa y tipografía de sistema.</p>
<h3>Etiqueta y cubierta de placa NFC</h3>''' + fit(placa(), 780, 0.85) + '''
<p>La cubierta lleva el icono de toque y una instrucción de una línea. La etiqueta de la cara posterior lleva el identificador, la sede y la zona, y un hueco para un QR de respaldo que se genera por placa. El tamaño físico está por definir con el fabricante <strong>[NV]</strong>.</p>
<div class="grid g2"><div><h3>Rotulación de terminal</h3>''' + fit(terminal(), 460, 0.68) + '''</div><div><h3>Avatar</h3>''' + fit(avatares(), 760, 0.42) + '''<p class="mut" style="margin-top:8px">El símbolo ocupa el 62 % del lado y queda dentro de la zona segura circular.</p></div></div>
''')))
    # ---------- 12 estado
    P.append(sec('12', 'pendientes', 'Estado, verificación y decisiones pendientes', T('''
<div class="aviso"><strong>Identidad provisional.</strong> Se ha construido para cambiar de nombre sin rehacerla. No se usa ™ ni ®. Ningún material debe afirmar que la marca está protegida o registrada hasta que exista una resolución.</div>
<h3>Decisiones que hay que tomar</h3>
<ol>
<li>Confirmar o sustituir el nombre cuando llegue el informe de anterioridades. Hasta entonces no se encarga papelería definitiva.</li>
<li>Confirmar el concepto A, y encargar una búsqueda figurativa del símbolo junto al informe del nombre.</li>
<li>Aportar los archivos de Space Grotesk Bold y Medium para redibujar el logotipo con la tipografía definitiva.</li>
<li>Decidir el tratamiento (tuteo en aplicación y «usted» en comercial) y la ampliación de expresiones prohibidas.</li>
<li>Decidir si Flow, Pulse y Veritas siguen como designaciones descriptivas o se proponen como submarcas.</li>
<li>Regenerar o retocar las ilustraciones que muestran símbolos ajenos, y sustituir los QR de las fotografías.</li>
<li>Definir tamaño y materiales de la placa, la tarjeta y el terminal con los fabricantes, y las equivalencias CMYK y Pantone.</li>
</ol>
<h3>Qué se ha verificado</h3>
<div class="tw"><table><thead><tr><th>Dato</th><th>Marca</th><th>Fuente</th></tr></thead><tbody>
<tr><td>Licencia de Space Grotesk (SIL OFL 1.1)</td><td><strong>V</strong></td><td>OFL.txt del repositorio oficial, leído el 24/11/2026</td></tr>
<tr><td>Licencia de Inter (SIL OFL 1.1)</td><td><strong>V</strong></td><td>LICENSE.txt del repositorio oficial, leído el 24/11/2026</td></tr>
<tr><td>Relaciones de contraste</td><td><strong>V</strong></td><td>Calculadas con el código de la sección 5 al generar el manual</td></tr>
<tr><td>Riesgo de nombres parecidos (Kantan Software, Kantar)</td><td><strong>R</strong> y <strong>NV</strong></td><td>Búsqueda preliminar de marca del 21/11/2026, sin consulta a registros oficiales</td></tr>
<tr><td>Condiciones de uso del N-Mark y del símbolo de pago sin contacto</td><td><strong>NV</strong></td><td>No consultadas en fuente oficial</td></tr>
<tr><td>Hallazgos en las imágenes del dosier</td><td><strong>R</strong></td><td>Revisión visual de las imágenes, sin análisis técnico</td></tr>
<tr><td>Valores CMYK, Pantone y medidas físicas del hardware</td><td><strong>NV</strong></td><td>Pendientes de prueba y de fabricante</td></tr></tbody></table></div>
''')))
    return P

def assemble():
    P = build_body2(build_body())
    toc = [('proposito', 'Propósito y posicionamiento'), ('voz', 'Personalidad y tono de voz'), ('nombres', 'Arquitectura de nombres'), ('logotipo', 'Logotipo'), ('color', 'Paleta y contraste'),
           ('tipografia', 'Tipografía'), ('iconos', 'Iconografía'), ('imagen', 'Ilustración y fotografía'), ('maquetacion', 'Maquetación'), ('accesibilidad', 'Accesibilidad'),
           ('aplicaciones', 'Aplicaciones'), ('pendientes', 'Estado y decisiones')]
    tokens = open(os.path.join(ROOT, 'tokens.css'), encoding='utf-8').read()
    head = T('''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Identidad corporativa provisional de @@NO@@</title>
<meta name="description" content="Manual de marca provisional de @@NO@@, pensado para cambiar de nombre sin rehacerlo.">
<link rel="icon" href="data:image/svg+xml,%s">
<style>''') % ('%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2714%27 fill=%27%230B7A6F%27/%3E%3Ccircle cx=%2717.5%27 cy=%2736.5%27 r=%277.4%27 fill=%27white%27/%3E%3Cpath d=%27M28.5 45.5L47.5 19.5%27 stroke=%27white%27 stroke-width=%2710%27 stroke-linecap=%27round%27/%3E%3C/svg%3E')
    css = tokens + MANUAL_CSS + AP_CSS
    top = T('''</style></head><body>
<header class="top"><div class="wrap">''') + lockup_svg('h', h=56)[0] + T('''
<p class="kicker" style="margin-top:32px">Manual de marca · versión @@V@@ · @@F@@</p>
<h1>Identidad corporativa provisional</h1>
<p style="font-size:1.25rem;color:var(--k-text-2)">@@D@@. Un sistema de identidad completo y utilizable, construido sobre una sola variable de nombre y unos pocos tokens.</p>
<div class="aviso"><strong>Provisional.</strong> El nombre «@@NO@@» está pendiente de comprobación de marca. Hay nombres parecidos en el sector, entre ellos Kantan Software y Kantar, según la búsqueda preliminar. No se usa ™ ni ®, y no debe afirmarse que la marca esté registrada.</div>
</div></header>
<nav class="toc" aria-label="Índice"><div class="wrap"><ol>''').replace('@@V@@', CFG['version']).replace('@@F@@', CFG['fecha']).replace('@@D@@', CFG['descriptor'])
    top += ''.join('<li><a href="#%s">%s</a></li>' % (a, b) for a, b in toc) + '</ol></div></nav><main>'
    js = '''</main><footer class="pie"><div class="wrap">@@NO@@ · Identidad provisional · Generado con assets/build/build.py desde marca.config.json. Sin ™ ni ®.</div></footer>
<script>
function fit(){document.querySelectorAll('.fit').forEach(function(f){var w=+f.dataset.w,i=f.firstElementChild,mx=+f.dataset.mx||1;f.style.width='100%';var s=Math.min(mx,f.parentElement.clientWidth/w);i.style.zoom=s;f.style.width=Math.ceil(w*s+6)+'px';});}
addEventListener('load',fit);addEventListener('resize',fit);
</script></body></html>'''.replace('@@NO@@', N + ' ' + S)
    return head + css + top + '\n'.join(P) + js

if __name__ == '__main__':
    out = os.path.abspath(os.path.join(ROOT, '..', CFG['prefijo_archivos'] + '_identidad_corporativa_provisional.html'))
    open(out, 'w', encoding='utf-8').write(assemble()); print(out, os.path.getsize(out))
