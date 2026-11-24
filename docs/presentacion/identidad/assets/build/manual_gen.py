# -*- coding: utf-8 -*-
import os, html
from manual_parts1 import *
from manual_css import MANUAL_CSS
from assets_gen import ROOT
N, S = CFG['nombre'], CFG['sufijo']

def clearspace2():
    W, H, inner = lockup_h(C['teal'], C['white'], C['ink'], C['teal'], 'cz')
    x = 16
    ring = 'M%s %sh%sv%sh%sz M0 0v%sh%sv%sh%sz' % (-x, -x, fmt(W + 2 * x), fmt(H + 2 * x), fmt(-(W + 2 * x)), fmt(H), fmt(W), fmt(-H), fmt(-W))
    return ('<svg viewBox="%s %s %s %s" style="width:100%%;max-width:560px;height:auto" role="img" aria-label="Zona de respeto igual a un cuarto de la altura del símbolo">'
            '<path d="%s" fill-rule="evenodd" fill="%s" fill-opacity=".14"/>'
            '<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="%s" stroke-dasharray="3 2" stroke-width=".8"/>%s'
            '<g font-family="Inter,Arial,sans-serif" font-size="8" fill="%s" text-anchor="middle"><text x="%s" y="%s">x</text><text x="%s" y="%s">x</text><text x="%s" y="%s">x</text></g></svg>'
            ) % (-x - 2, -x - 2, fmt(W + 2 * x + 4), H + 2 * x + 4, ring, C['accent'], -x, -x, fmt(W + 2 * x), H + 2 * x, C['accent'], inner, C['accent'],
                 fmt(W / 2), -5, fmt(-x / 2), 36, fmt(W + x / 2), 36)

def T(s):
    return s.replace('@@NO@@', N + ' ' + S).replace('@@N@@', N).replace('@@S@@', S)

vh = lockup_v(C['teal'], C['white'], C['ink'], C['teal'], 'x'); hh = lockup_h(C['teal'], C['white'], C['ink'], C['teal'], 'x')
MIN_H_PX = round(20 * hh[0] / 64)
MIN_V_PX = round(32 * vh[0] / vh[1] * 1.0 * (vh[1] / 64) / 1) if False else round(vh[0] / 64 * 28)
MIN_H_MM = round(MIN_H_PX * 25 / 96)

def sec(n, id_, title, body):
    return '<section id="%s"><div class="wrap"><div class="sec-n">%s</div><h2>%s</h2>%s</div></section>' % (id_, n, title, body)

def build_body():
    P = []
    # ---------- 1
    P.append(sec('01', 'proposito', 'Propósito y posicionamiento', T('''
<p>@@NO@@ existe para que una empresa de servicios pueda demostrar, con datos que se comprueban y también cuando no hay red, que su personal estuvo en el sitio y que el trabajo se hizo. La marca debe parecer lo que promete: un instrumento de medida, no un espectáculo. Por eso la identidad usa pocas formas, pocos colores y un lenguaje llano.</p>
<div class="grid g2">
<div class="card"><h4>Propósito</h4><p>Dar a las empresas de servicios una evidencia de presencia y de trabajo de campo que se pueda verificar y que siga funcionando sin conexión.</p></div>
<div class="card"><h4>Posicionamiento</h4><p>Para empresas de servicios con personal repartido en varios centros, @@NO@@ es el sistema de evidencia verificable de presencia y trabajo de campo. Reúne software, placas y terminales NFC con marca propia, instalación y soporte, y muestra con qué nivel de garantía se registró cada evento.</p></div>
</div>
<h3>Cuatro ideas que sostienen el mensaje</h3>
<div class="grid g4">
<div class="card"><h4>Evidencia con garantía visible</h4><p>Cada registro indica cómo se obtuvo, y no solo que existe.</p></div>
<div class="card"><h4>Funciona sin red</h4><p>El dispositivo guarda el evento cifrado y lo envía al recuperar conexión.</p></div>
<div class="card"><h4>Una placa por centro</h4><p>La presencia se marca con un toque en una placa instalada en la zona.</p></div>
<div class="card"><h4>Configurable por sector</h4><p>La limpieza es el primer caso de validación. El producto no se limita a un sector.</p></div>
</div>
<h3>A quién hablamos</h3>
<div class="tw"><table><thead><tr><th>Público</th><th>Qué necesita saber</th><th>Cómo le hablamos</th></tr></thead><tbody>
<tr><td>Gerentes de empresas de servicios</td><td>Cuánto cuesta, qué riesgo reduce y cuánto tarda en funcionar.</td><td>Cifras concretas, comparaciones simples, ningún tecnicismo.</td></tr>
<tr><td>Dirección de operaciones</td><td>Cobertura de centros, turnos, incidencias y huecos de registro.</td><td>Datos ordenados, límites explicados, ejemplos de uso.</td></tr>
<tr><td>Responsables de calidad</td><td>Qué queda registrado, quién lo ve y cómo se conserva.</td><td>Precisión. Se dice qué evidencia hay y qué no se afirma.</td></tr>
<tr><td>Supervisores</td><td>Qué ha pasado hoy y qué requiere una decisión.</td><td>Frases cortas, estados claros, una acción por pantalla.</td></tr>
<tr><td>Personal de campo</td><td>Qué tiene que hacer ahora y si quedó guardado.</td><td>Verbos directos, texto grande, sin jerga.</td></tr></tbody></table></div>
<div class="aviso"><strong>Límite de la promesa.</strong> La marca muestra qué evidencia existe y con qué garantía se obtuvo. No decide su valor legal ni certifica el cumplimiento de ninguna norma. Los avisos de convenio son orientativos.</div>
''')))
    # ---------- 2
    P.append(sec('02', 'voz', 'Personalidad y tono de voz', T('''
<p>La personalidad de @@NO@@ se resume en cuatro rasgos. Cada uno se aplica a los textos, a las imágenes y a la manera de diseñar una pantalla.</p>
<div class="grid g4">
<div class="card"><h4>Riguroso</h4><p>Precisa, da la cifra y el límite. <span class="mut">Suena a: «Guarda la hora, el lugar y el método».</span></p></div>
<div class="card"><h4>Sencillo</h4><p>Usa palabras de todos los días y frases cortas. <span class="mut">Suena a: «Acerque el móvil a la placa».</span></p></div>
<div class="card"><h4>Sereno</h4><p>No alarma, no presume y no promete lo que no controla. <span class="mut">Suena a: «Sin conexión. Se enviará después».</span></p></div>
<div class="card"><h4>Práctico</h4><p>Empieza por lo que la persona hace ahora. <span class="mut">Suena a: «Fichar», no «Gestión de eventos».</span></p></div>
</div>
<h3>Reglas de redacción</h3>
<ul>
<li>Se escribe en español de España, en voz activa y con una idea por frase.</li>
<li>Cada afirmación lleva su cifra y su unidad, o se reformula como lo que el producto hace.</li>
<li>Se dice siempre lo que el producto no hace cuando el lector podría suponer lo contrario.</li>
<li>Tratamiento: tuteo en la aplicación para el personal de campo y «usted» en comunicaciones comerciales y legales. Es una propuesta que debe confirmarse.</li>
<li>Formatos: euros como <code>1.250 €</code>, fechas como <code>24/11/2026</code> o «24 de noviembre de 2026», horas en 24 h (<code>08:42</code>). Mayúscula solo al inicio de frase y en nombres propios.</li>
<li>Sin signos de exclamación en producto, sin superlativos y sin ™ ni ®.</li>
</ul>
<h3>Frases buenas y frases malas</h3>
<div class="pair"><div class="no"><b>Mal</b>Prueba absoluta de que su equipo estuvo allí.</div><div class="ok"><b>Bien</b>Cada fichaje queda registrado con la hora, el lugar y el método usado.</div></div>
<div class="pair"><div class="no"><b>Mal</b>Elimina el fraude en la jornada.</div><div class="ok"><b>Bien</b>Reduce los fichajes dudosos porque muestra con qué garantía se registró cada uno.</div></div>
<div class="pair"><div class="no"><b>Mal</b>Cumplimiento garantizado con su convenio.</div><div class="ok"><b>Bien</b>Avisa cuando un turno puede chocar con el descanso previsto en su convenio. El aviso es orientativo.</div></div>
<div class="pair"><div class="no"><b>Mal</b>Sistema de alarma para trabajadores solos.</div><div class="ok"><b>Bien</b>Avisa a un responsable si no hay actividad durante el tiempo que usted configure. No promete una respuesta.</div></div>
<div class="pair"><div class="no"><b>Mal</b>Funciona siempre, en cualquier lugar.</div><div class="ok"><b>Bien</b>Sin cobertura, el dispositivo guarda el registro cifrado y lo envía cuando vuelve la conexión.</div></div>
<div class="pair"><div class="no"><b>Mal</b>¡Revolucionamos el control de presencia con IA!</div><div class="ok"><b>Bien</b>Fiche con un toque en la placa de la zona.</div></div>
<h3>Expresiones prohibidas</h3>
<p>Estas expresiones prometen más de lo que se puede demostrar. No se usan en web, material comercial, aplicación, ofertas ni conversaciones de venta.</p>
<div class="grid g4">
<div class="no"><b>Prohibida</b>«prueba absoluta»</div><div class="no"><b>Prohibida</b>«elimina el fraude»</div><div class="no"><b>Prohibida</b>«cumplimiento garantizado»</div><div class="no"><b>Prohibida</b>«sistema de alarma»</div></div>
<p><strong>Ampliación propuesta</strong> para que la revise quien decida: «infalible», «a prueba de manipulación», «validez legal asegurada», «100 % seguro», «certificado» o «homologado» sin citar el certificado concreto, y cualquier frase que afirme que la marca está registrada.</p>
<h3>Microtexto de la aplicación</h3>
<div class="tw"><table><thead><tr><th>Situación</th><th>Texto</th></tr></thead><tbody>
<tr><td>Botón principal de campo</td><td>Fichar entrada · Fichar salida</td></tr>
<tr><td>Registro guardado sin red</td><td>Guardado en este dispositivo. Se enviará cuando haya conexión.</td></tr>
<tr><td>Registro enviado</td><td>Enviado a las 08:42</td></tr>
<tr><td>Garantía baja</td><td>Garantía básica: sin placa ni segundo factor. Pida a su supervisor que lo revise.</td></tr>
<tr><td>Dispositivo revocado</td><td>Este dispositivo ya no está autorizado. Contacte con su administrador.</td></tr></tbody></table></div>
''')))
    # ---------- 3
    lineas = [('L1', 'Presencia y jornada'), ('L2', 'Rondas y puntos de control'), ('L3', 'Órdenes y mantenimiento'), ('L4', 'Turnos y cuadrantes'), ('L5', 'Visitantes y accesos'), ('L6', 'Seguridad y emergencias')]
    body3 = (T('''
<p>La arquitectura separa lo que depende del nombre de lo que no depende. Solo el primer término cambia si el nombre se sustituye. Las capas y las líneas se describen con palabras de uso común para que ninguna de ellas dependa de una marca que todavía no se ha comprobado.</p>
<div class="tw"><table><thead><tr><th>Nivel</th><th>Forma</th><th>Ejemplo con el nombre actual</th><th>Estado</th></tr></thead><tbody>
<tr><td>Empresa y ecosistema</td><td>[Nombre] [Sufijo]</td><td><strong>@@NO@@</strong></td><td>Provisional. Variable única de la marca.</td></tr>
<tr><td>Capas técnicas del producto</td><td>[Nombre] [Capa]</td><td>@@N@@ Flow (núcleo operativo), @@N@@ Pulse (monitorización), @@N@@ Veritas (seguridad y auditoría)</td><td>Propuesta. Flow, Pulse y Veritas son palabras comunes en software. Se usan como designaciones descriptivas hasta tener el informe profesional.</td></tr>
<tr><td>Líneas de servicio</td><td>[Nombre] [Función] y código interno L1 a L6</td><td>@@N@@ Presencia (L1), @@N@@ Rondas (L2), @@N@@ Órdenes (L3), @@N@@ Turnos (L4), @@N@@ Accesos (L5), @@N@@ Seguridad (L6)</td><td>Propuesta. El código L1 a L6 se mantiene en documentos internos.</td></tr>
<tr><td>Grados de garantía</td><td>Adjetivo, sin nombre de marca</td><td>Esencial, Reforzado, Crítico</td><td>Propuesta. Son un multiplicador, no una línea.</td></tr>
<tr><td>Hardware</td><td>Objeto + [Nombre]</td><td>Placa @@N@@, Terminal @@N@@, Tarjeta @@N@@</td><td>Provisional.</td></tr></tbody></table></div>
<h3>Líneas L1 a L6</h3>
<div class="grid g3">''')
    + ''.join('<div class="card"><h4>%s</h4><p>%s</p></div>' % (c, n) for c, n in lineas) + T('''</div>
<h3>Reglas</h3>
<ul>
<li>El nombre se escribe en una sola variable. Ningún texto, nombre de archivo ni nombre de producto lo repite a mano.</li>
<li>Las capas y las líneas no llevan símbolo propio. Se distinguen por el texto y por el icono funcional de la sección 7.</li>
<li>No se registran ni se anuncian submarcas hasta tener el informe de anterioridades. Hasta entonces se escriben sin ™ ni ®.</li>
<li>Los códigos internos (L1 a L6, G1 a G5) no aparecen en material comercial.</li>
</ul>
'''))
    P.append(sec('03', 'nombres', 'Arquitectura de nombres', body3))
    # ---------- 4 logotipo
    concepts = ('<div class="grid g3">'
        + concept_card('Concepto A', 'Punto y trazo', sym_svg(size=120), 'Un punto y un trazo ascendente sobre una placa. A tamaño pequeño se lee como una marca de verificación. Al crecer se distingue el punto, que es el toque de presencia, y el trazo, que es la confirmación. La placa remite al hardware de la marca.',
                       'La marca de verificación sobre un cuadrado es un recurso frecuente. La distintividad depende del punto separado, y hay que comprobarla en una búsqueda figurativa.', True)
        + concept_card('Concepto B', 'Eslabones', concept_b(120), 'Dos rectángulos redondeados encadenados. Representa que cada evento enlaza con el anterior, que es la idea del registro inmutable.',
                       'Se parece al icono de enlace de los editores y comunica menos la presencia en un lugar.')
        + concept_card('Concepto C', 'Nodos', concept_c(120), 'Una rejilla de cuatro cuadrados con uno resaltado en el color de acento. Representa sede, zona, trabajador y evento, y un hecho verificado entre varios.',
                       'Es genérico, se confunde con iconos de aplicaciones y con 16 píxeles el resalte pierde fuerza.')
        + '</div>')
    vers = ('<div class="grid g2">'
        '<div class="stage">%s</div><div class="stage">%s</div>'
        '<div class="stage dark">%s</div><div class="stage">%s</div></div>').replace('grid g2','grid g2x') % (
        lockup_svg('h', h=64)[0], lockup_svg('v', h=120)[0],
        lockup_svg('h', plate=C['bg2'], mark=C['teal'], wa='#FFFFFF', wb=C['bg1'], h=64)[0],
        lockup_svg('h', plate=C['ink'], mark=None, wa=C['ink'], wb=C['ink'], h=64)[0])
    sizes = ('<div class="stage"><div class="scale-row">'
        + ''.join('<div>%s<div class="lab">%d px</div></div>' % (sym_svg(size=s, simple=(s <= 32), mid='sz%d' % s), s) for s in (16, 24, 32, 48, 64))
        + '</div></div>')
    P.append(sec('04', 'logotipo', 'Logotipo', T('''
<p>El logotipo combina un símbolo sin letras con un nombre compuesto en tipografía de palo seco. Como el símbolo no contiene ninguna letra, sobrevive a un cambio de nombre. Solo se redibuja el nombre.</p>
<h3>Tres conceptos</h3>''' + concepts + '''
<p>Se desarrolla el concepto A porque es el único que se lee a 16 píxeles, comunica a la vez presencia y verificación, y no recurre al símbolo de ondas de NFC ni al de pago sin contacto, que son marcas ajenas.</p>
<h3>Versiones</h3>''' + vers + '''
<p class="mut">De izquierda a derecha y de arriba abajo: principal horizontal, principal vertical, inversa sobre tinta y monocroma. En la versión monocroma las marcas quedan recortadas, de modo que sirve para sellos, grabado y fax.</p>
<h3>Construcción</h3>
<div class="grid"><div class="stage" style="color:#12262B">''' + construction() + '''</div><div>
<p>El símbolo se dibuja sobre un lienzo de 64 unidades con módulo de 8. La placa lleva esquinas de radio 14. El punto tiene radio 6,6 y el trazo tiene grosor 9 con extremos redondos. En el favicon y en tamaños de 32 píxeles o menos se usa una variante con el punto en 7,4 y el trazo en 10, para que ambos formen una marca de verificación nítida.</p>
<p>El nombre se escribe con la altura de mayúscula en 0,45 de la altura del símbolo y separado de él 17 unidades. «@@N@@» va en negrita y color tinta, y «@@S@@» va en peso medio y color verde azulado. Los trazados del nombre están convertidos a curvas desde Inter, de modo que el archivo no depende de ninguna fuente instalada. Cuando se disponga de Space Grotesk Bold y Medium, el script los usa sin más cambios.</p></div></div>
<h3>Zona de respeto</h3>
<div class="grid g2"><div class="stage">''' + clearspace2() + '''</div><div>
<p>Alrededor del logotipo debe quedar un espacio libre igual a <strong>x</strong>, que es un cuarto de la altura del símbolo. Ningún texto, borde, imagen ni borde de página puede entrar en esa zona. En el logotipo vertical se aplica la misma medida.</p></div></div>
<h3>Tamaño mínimo</h3>''' + sizes + '''
<div class="tw"><table><thead><tr><th>Versión</th><th>Pantalla</th><th>Impresión</th></tr></thead><tbody>
<tr><td>Símbolo</td><td>16 px (usar la variante del favicon hasta 32 px)</td><td>5 mm de lado</td></tr>
<tr><td>Logotipo horizontal</td><td>''' + str(MIN_H_PX) + ''' px de ancho</td><td>''' + str(MIN_H_MM) + ''' mm de ancho</td></tr>
<tr><td>Logotipo vertical</td><td>''' + str(MIN_V_PX) + ''' px de ancho</td><td>''' + str(round(MIN_V_PX * 25 / 96)) + ''' mm de ancho</td></tr></tbody></table></div>
<p>Por debajo de esos tamaños se usa solo el símbolo.</p>
<h3>Fondos</h3>
<p>La versión principal va sobre blanco y sobre los fondos <code>#F6F9F9</code> y <code>#EAF0F0</code>. La versión inversa va sobre tinta, sobre el modo oscuro y sobre imágenes oscuras y despejadas. La monocroma se usa cuando el medio admite un solo color. Sobre fotografías se coloca el logotipo en una zona lisa que dé un contraste de 3 a 1 como mínimo.</p>
<h3>Usos incorrectos</h3>''' + wrong_tiles() + '''
<h3>Cómo cambiar el nombre editando una sola variable</h3>
<p>El nombre vive en <code>assets/build/marca.config.json</code>. Todo lo demás se regenera a partir de él.</p>
<pre>{
  "nombre": "''' + N + '''",     &larr; única variable de marca
  "sufijo": "''' + S + '''",
  ...
}

pip install fonttools            # una sola vez
cd assets/build
python3 build.py                 # regenera SVG, tokens, plantillas y este manual
node export_png.js               # regenera los PNG a 1x y 2x</pre>
<p>No cambian el símbolo, la paleta, la tipografía ni los iconos. Cambian el logotipo, los textos que contienen el nombre y los materiales ya impresos. Si el nombre nuevo es largo, el script lo mide y se debe revisar la versión horizontal. Las aplicaciones web pueden leer también <code>--marca-nombre</code> de <code>tokens.css</code>.</p>
''')))
    # ---------- 5 color
    sw = [('Tinta', 'ink', 'Texto principal, versión inversa de fondo', '#fff'), ('Verde azulado', 'teal', 'Color de marca: símbolo, acciones, estado correcto', '#fff'),
          ('Acento', 'accent', 'Atención, alertas y una única acción destacada', '#fff'), ('Azul', 'blue', 'Información, enlaces, anillo de foco', '#fff'),
          ('Ámbar', 'amber', 'Aviso, pendiente, sin conexión', '#fff'), ('Gris', 'gray', 'Texto secundario y bordes de campos', '#fff'),
          ('Borde', 'border', 'Líneas y separadores decorativos', C['ink']), ('Fondo suave', 'bg1', 'Paneles y zonas agrupadas', C['ink']), ('Fondo claro', 'bg2', 'Fondo general de página', C['ink'])]
    def hsl(h):
        import colorsys
        r, g, b = [v / 255 for v in hex2rgb(h)]; H, L, Sx = colorsys.rgb_to_hls(r, g, b)
        return '%d°, %d %%, %d %%' % (round(H * 360), round(Sx * 100), round(L * 100))
    sws = ''.join('<div class="sw"><div class="c" style="background:%s;color:%s">%s</div><div class="i"><b>%s</b><br><code>%s</code> · RGB %s<br><span class="mut">HSL %s</span><br>%s</div></div>'
                  % (C[k], fg, '' if k not in () else '', n, C[k], ', '.join(map(str, hex2rgb(C[k]))), hsl(C[k]), uso) for n, k, uso, fg in sw)
    dk = [('Fondo', D['bg']), ('Superficie', D['surface']), ('Superficie elevada', D['surface2']), ('Texto', D['text']), ('Texto secundario', D['text2']),
          ('Borde', D['border']), ('Verde azulado', D['teal']), ('Acento', D['accent']), ('Azul', D['blue']), ('Ámbar', D['amber'])]
    dks = ''.join('<div class="sw"><div class="c" style="background:%s;color:%s">%s</div><div class="i"><code>%s</code></div></div>' % (v, '#12262B' if lum(v) > .3 else '#fff', n, v) for n, v in dk)
    P.append(sec('05', 'color', 'Paleta y contraste', T('''
<p>La paleta formaliza los colores que ya usan el dosier y las fichas, sin cambiar su carácter: frío, sobrio y con un solo color protagonista. El verde azulado dirige la atención, el acento señala lo que requiere una decisión y los neutros dejan respirar el contenido.</p>
<div class="grid g3">''' + sws + '''</div>
<h3>Proporción y roles</h3>
<ul>
<li>Neutros y fondos, cerca del 70 % de cualquier pieza. Tinta para el texto, cerca del 15 %. Verde azulado, cerca del 10 %. Acento, azul y ámbar juntos, un máximo del 5 %.</li>
<li>El verde azulado es el color primario y el del estado correcto. El acento marca atención, alerta o una acción que no se puede deshacer. El azul marca información, enlaces y el foco del teclado. El ámbar marca un aviso o un estado pendiente, como «sin conexión».</li>
<li>El color nunca es el único portador del significado. Cada estado lleva además un icono y un texto.</li>
<li>Equivalencias CMYK y Pantone: pendientes de prueba en imprenta <strong>[NV]</strong>. Hasta entonces se imprime desde RGB con perfil del taller.</li>
</ul>
<h3>Contraste comprobado con código</h3>
<p>Las relaciones se han calculado con la fórmula de WCAG 2.2 (luminancia relativa y cociente de contraste) al generar este manual. Los umbrales son 4,5 a 1 para texto normal, 3 a 1 para texto grande de 24 px o más, o de 19 px en negrita, y 3 a 1 para componentes gráficos.</p>
<pre>''' + CODE.replace('<', '&lt;').replace('>', '&gt;') + '''</pre>
<div class="tw"><table><thead><tr><th>Muestra</th><th>Pareja</th><th>Uso</th><th>Relación</th><th>Resultado</th></tr></thead><tbody>''' + contrast_rows(pairs_light()) + '''</tbody></table></div>
<p>Todas las parejas de texto de la paleta clara superan 4,5 a 1. La más ajustada es el verde azulado sobre el fondo suave, con 4,52. El color de borde <code>#CBD8D9</code> queda en 1,46 sobre blanco, así que es solo decorativo. El borde de un campo de formulario usa el gris, con 7,40.</p>
<h3>Modo oscuro</h3>
<p>El modo oscuro parte de la tinta como superficie y aclara cada color de marca solo lo necesario para llegar a 4,5 a 1 sobre la superficie elevada. Los tokens están en <code>tokens.css</code> y se activan con la preferencia del sistema o con <code>data-theme="dark"</code>. El logotipo no se invierte: se cambia por la versión inversa. Las fotografías y las ilustraciones no se oscurecen.</p>
<div class="grid g4">''' + dks + '''</div>
<div class="tw"><table><thead><tr><th>Muestra</th><th>Pareja</th><th>Uso</th><th>Relación</th><th>Resultado</th></tr></thead><tbody>''' + contrast_rows(pairs_dark()) + '''</tbody></table></div>
<div class="dk" style="margin-top:16px"><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">''' + lockup_svg('h', plate=C['bg2'], mark=C['teal'], wa='#FFFFFF', wb=C['bg1'], h=40)[0] + '''<span style="border:1.5px solid ''' + D['amber'] + ''';color:''' + D['amber'] + ''';border-radius:99px;padding:3px 12px;font-weight:600;font-size:.86rem">Sin conexión</span><span style="background:''' + D['teal'] + ''';color:#12262B;border-radius:8px;padding:8px 16px;font-weight:600">Fichar entrada</span></div></div>
''')))
    return P
