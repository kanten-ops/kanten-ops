import re, os, io, base64, html, sys
import markdown
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
# Los HTML intermedios se escriben en BUILD_DIR (por defecto, junto a las fuentes).
BUILD_DIR = os.environ.get('KANTEN_BUILD_DIR', HERE.rstrip('/')) + '/'
VERSION = '0.5'
FECHA = '2026-11-24'
IMG = '/home/user/Kanten-Ops/docs/paquetes/modelo_c/imagenes/'
OUT_DIR = '/home/user/Kanten-Ops/docs/paquetes/modelo_c/'

def b64img(fn, w=1400, q=76):
    im = Image.open(IMG + fn).convert('RGB')
    h = int(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

def svg(name):
    return open(HERE + '../diagramas/diagrama_%s.svg' % name, encoding='utf8').read()

def fig_photo(fn, cap):
    return '<figure class="fig"><img src="%s" alt="%s"><figcaption>%s <span class="ia">Imagen de ejemplo creada con IA.</span></figcaption></figure>' % (b64img(fn), html.escape(cap), html.escape(cap))

def fig_svg(name, cap):
    return '<figure class="fig dg">%s<figcaption>%s</figcaption></figure>' % (svg(name), html.escape(cap))

BADGE = {'V': 'v', 'R': 'r', 'NV': 'nv'}
def badges(t):
    t = re.sub(r'\[(V|R|NV)\]', lambda m: '<span class="b %s">%s</span>' % (BADGE[m.group(1)], m.group(1)), t)
    t = t.replace('[por definir]', '<span class="b pd">por definir</span>')
    return t

def md2html(text, demote=0):
    # casillas
    text = re.sub(r'^(\s*[-*]\s*)\[ \]', r'\1☐', text, flags=re.M)
    text = re.sub(r'^(\s*[-*]\s*)\[x\]', r'\1☑', text, flags=re.M)
    if demote:
        text = re.sub(r'^(#{1,5}) ', lambda m: '#' * min(6, len(m.group(1)) + demote) + ' ', text, flags=re.M)
    h = markdown.markdown(text, extensions=['tables', 'sane_lists', 'attr_list'])
    # Los identificadores de prueba no se parten en el guion al ajustar la línea.
    h = re.sub(r'<strong>((?:C-[A-Z]-\d{2})|(?:CA-\d{2}))</strong>', r'<strong class="id">\1</strong>', h)
    h = re.sub(r'<td>((?:C-[A-Z]-\d{2})|(?:CA-\d{2}))</td>', r'<td class="id">\1</td>', h)
    # Lo mismo para los identificadores dentro de texto corrido (fuera de las etiquetas HTML).
    h = re.sub(r'(<[^>]+>)|(?<![\w-])((?:C-[A-Z]-\d{2})|(?:CA-\d{2}))(?![\w-])', lambda m: m.group(1) or '<span class="id">%s</span>' % m.group(2), h)
    return badges(h)

def read(fn):
    p = HERE + fn
    return open(p, encoding='utf8').read() if os.path.exists(p) else '*(pendiente)*'

def strip_h1(text):
    return re.sub(r'^# .*\n', '', text, count=1)

def inject_after(text, heading_regex, block_marker):
    """Inserta un marcador HTML crudo tras el primer encabezado que casa."""
    m = re.search(heading_regex, text, flags=re.M)
    if not m:
        return text + '\n\n' + block_marker + '\n'
    end = text.find('\n', m.end()) + 1
    return text[:end] + '\n' + block_marker + '\n' + text[end:]

CSS = '''
@page { size: A4; margin: 18mm 15mm 18mm 15mm; }
* { box-sizing: border-box; }
body { font-family: "Inter", "Helvetica Neue", Arial, sans-serif; font-size: 10pt; line-height: 1.45; color: #12262B; }
h1, h2, h3, h4 { font-family: "Space Grotesk", "Helvetica Neue", Arial, sans-serif; line-height: 1.2; margin: 0; page-break-after: avoid; }
h1 { font-size: 22pt; color: #0B7A6F; margin-bottom: 10pt; }
h2 { font-size: 14pt; margin: 16pt 0 6pt; border-bottom: 1.5pt solid #0B7A6F; padding-bottom: 3pt; }
h3 { font-size: 11.5pt; margin: 12pt 0 4pt; color: #0B7A6F; }
h4 { font-size: 10pt; margin: 10pt 0 3pt; }
p { margin: 0 0 6pt; }
ul, ol { margin: 0 0 6pt; padding-left: 16pt; }
li { margin-bottom: 2pt; }
a { color: #0B7A6F; text-decoration: none; word-break: break-all; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 8.5pt; }
th, td { border: 0.6pt solid #9FB2B5; padding: 3pt 5pt; vertical-align: top; text-align: left; }
th { background: #EAF0F0; font-weight: 700; }
tr { page-break-inside: avoid; }
code { font-family: ui-monospace, Menlo, monospace; font-size: 8.5pt; background: #EAF0F0; padding: 0 2pt; }
blockquote { margin: 6pt 0; padding: 4pt 10pt; border-left: 3pt solid #B23F0C; background: #FBE7DA; }
.part { page-break-before: always; }
.cover { page-break-after: always; height: 255mm; display: flex; flex-direction: column; justify-content: space-between; }
.cover .top { font-size: 11pt; letter-spacing: 0.08em; text-transform: uppercase; color: #44595E; }
.cover h1 { font-size: 34pt; color: #12262B; margin: 8pt 0 6pt; }
.cover .sub { font-size: 14pt; color: #2C4348; max-width: 150mm; }
.cover img { width: 100%; height: 90mm; object-fit: cover; border-radius: 4pt; }
.cover .meta { font-size: 9pt; color: #44595E; border-top: 1pt solid #CBD8D9; padding-top: 6pt; }
.toc { page-break-after: always; }
.toc ol { list-style: none; padding: 0; counter-reset: p; }
.toc li { font-size: 11pt; padding: 5pt 0; border-bottom: 0.6pt solid #CBD8D9; }
.toc li span { color: #44595E; font-size: 9pt; display: block; }
.fig { margin: 8pt 0 10pt; page-break-inside: avoid; }
.fig img { width: 100%; height: auto; border-radius: 3pt; display: block; }
.fig.dg svg { width: 100%; height: auto; border: 0.6pt solid #CBD8D9; border-radius: 3pt; background: #fff; }
.fig figcaption { font-size: 8pt; color: #44595E; margin-top: 3pt; }
.fig .ia { font-style: italic; }
.b { display: inline-block; font-size: 6.5pt; font-weight: 700; padding: 0 3pt; border-radius: 2pt; vertical-align: 1pt; border: 0.6pt solid; }
.b.v { color: #0B7A6F; border-color: #0B7A6F; }
.b.r { color: #9A5B00; border-color: #9A5B00; }
.b.nv { color: #B23F0C; border-color: #B23F0C; }
.b.pd { color: #2455B8; border-color: #2455B8; font-size: 6.5pt; }
.legend { font-size: 8.5pt; border: 0.6pt solid #CBD8D9; padding: 6pt 8pt; margin: 8pt 0; background: #F6F9F9; }
.note { font-size: 8.5pt; color: #44595E; }
.sheet { page-break-before: always; }
.id { white-space: nowrap; }
td.id, td:first-child code { white-space: nowrap; }
'''

def part(num, title, sub, body_html):
    return '<section class="part"><p class="note">Parte %s</p><h1>%s</h1><p class="note">%s</p>%s</section>' % (num, html.escape(title), html.escape(sub), body_html)

def build(version=VERSION):
    # ----- cuerpo de cada parte -----
    resumen = md2html(read('00_resumen.md'), demote=0)
    hw = md2html(strip_h1(read('01_hardware.md')), demote=0)
    guia_md = strip_h1(read('02_guia_instalacion.md'))
    # figuras en la guía
    guia_md = inject_after(guia_md, r'^## 2\. ', '<!--FIG:plano-->')
    guia_md = inject_after(guia_md, r'^## 3\. ', '<!--FIG:montaje-->')
    guia_md = inject_after(guia_md, r'^## 4\. ', '<!--FIG:cubierta-->')
    guia_md = inject_after(guia_md, r'^## 9\. ', '<!--FIG:kit-->')
    guia_md = inject_after(guia_md, r'^## 11\. ', '<!--FIG:exterior-->')
    guia = md2html(guia_md, demote=0)
    figs = {
        'plano': fig_svg('plano', 'Plano esquemático de un centro con placas de entrada, salida y rondas.') + fig_photo('instalacion_colocacion.jpg', 'Colocación de una placa a la altura de la mano, tras limpiar y comprobar la superficie.'),
        'montaje': fig_svg('montaje', 'Sección de montaje en capas. El separador antimetal solo se usa sobre superficies metálicas.') + fig_photo('superficie_metalica.jpg', 'Placa sobre un separador en una superficie metálica.'),
        'cubierta': fig_photo('cubierta_antimanipulacion.jpg', 'Etiqueta dentro de una cubierta transparente atornillada con tornillos de seguridad.'),
        'kit': fig_photo('kit_instalacion.jpg', 'Kit de instalación por centro: lector USB, placas, adhesivos, toallitas, cubiertas y herramientas.'),
        'exterior': fig_photo('exterior_poste.jpg', 'Variante exterior: placa en carcasa resistente a la intemperie, montada en un poste junto a una puerta de personal.'),
    }
    for k, v in figs.items():
        guia = guia.replace('<!--FIG:%s-->' % k, v)
    pruebas = md2html(strip_h1(read('03_plan_pruebas.md')), demote=0)
    garantia = md2html(strip_h1(read('04_garantia_soporte_normativa.md')), demote=0)

    intro_figs = fig_photo('uso_toque_placa.jpg', 'Un trabajador acerca el móvil a la placa NFC para fichar.') + fig_svg('flujo', 'Recorrido del dato: placa, móvil y servidor, y la cola cifrada cuando no hay internet.')

    partes = [
        ('0', 'Resumen y alcance', 'Qué es el modelo C, qué incluye este paquete y lo que falta decidir.', resumen + intro_figs),
        ('1', 'Hardware y tiendas de referencia', 'Modelos concretos, tres gamas y precios con su fecha y su confianza.', hw),
        ('2', 'Guía de instalación y puesta en marcha', 'Para el instalador: del plano al acta de entrega.', guia),
        ('3', 'Plan de pruebas', 'Banco, campo, seguridad y aceptación, con hojas imprimibles.', pruebas),
        ('4', 'Garantía, soporte y normativa', 'Garantía y soporte en sus dos sentidos, protección de datos y anexo internacional.', garantia),
    ]
    toc = '<section class="toc"><h1>Contenido</h1><ol>' + ''.join('<li><b>Parte %s.</b> %s<span>%s</span></li>' % (n, html.escape(t), html.escape(s)) for n, t, s, _ in partes) + '</ol>' \
        '<div class="legend"><b>Cómo leer la confianza de los datos.</b> <span class="b v">V</span> verificado en la página oficial o del vendedor al preparar este documento. <span class="b r">R</span> reportado por una fuente secundaria. <span class="b nv">NV</span> no verificado o propuesta. <span class="b pd">por definir</span> decisión comercial o legal pendiente.</div>' \
        '<p class="note">Este documento no es asesoramiento legal. Las imágenes fotográficas son ejemplos creados con IA y no muestran un producto concreto. Las listas de comprobación y las hojas de prueba están pensadas para imprimirse.</p></section>'
    cover = ('<section class="cover"><div><p class="top">Kanten Ops · Paquete de modelo</p><h1>Modelo C: placa NFC y móvil</h1>'
             '<p class="sub">Hardware, instalación, soporte, garantía y pruebas, en un documento listo para imprimir.</p></div>'
             '<img src="%s" alt="Un móvil junto a una placa NFC en la pared">'
             '<div class="meta">Versión %s, borrador para revisión · 24 de noviembre de 2026 (%s) · Mercado inicial: España, en euros, con diseño preparado para variantes por país.</div></section>') % (b64img('uso_toque_placa.jpg', 1400), version, FECHA)
    body = cover + toc + ''.join(part(n, t, s, b) for n, t, s, b in partes)
    doc = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Kanten Ops, paquete del modelo C</title><style>%s</style></head><body>%s</body></html>' % (CSS, body)
    out = BUILD_DIR + 'paquete_modelo_c.html'
    open(out, 'w', encoding='utf8').write(doc)
    return out


def cut(text, start_re, end_re):
    m = re.search(start_re, text, flags=re.M)
    if not m: return ''
    e = re.search(end_re, text[m.end():], flags=re.M)
    return text[m.start(): m.end() + (e.start() if e else len(text))]

def build_sheet(title, md, fname, orient='vertical'):
    body = md2html(md, demote=0)
    css = CSS.replace('@page { size: A4;', '@page { size: A4 landscape;') if orient == 'horizontal' else CSS
    doc = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>%s</title><style>%s</style></head><body><section><p class="note">Kanten Ops · Modelo C</p><h1>%s</h1><p class="note">Hoja para imprimir en A4 %s. Rellena a bolígrafo y archiva con el acta de entrega.</p>%s</section></body></html>' % (html.escape(title), css, html.escape(title), orient, body)
    open(BUILD_DIR + fname, 'w', encoding='utf8').write(doc)
    return BUILD_DIR + fname

def build_extras():
    g = strip_h1(read('02_guia_instalacion.md'))
    chk = cut(g, r'^## Lista de comprobación imprimible', r'^## Fuentes citadas')
    p = strip_h1(read('03_plan_pruebas.md'))
    hojas = cut(p, r'^## 12\. ', r'^## 13\. ')
    a = build_sheet('Lista de comprobación de instalación', chk, 'hoja_checklist_instalacion.html')
    b = build_sheet('Hojas de resultados de las pruebas', hojas, 'hoja_pruebas.html', 'horizontal')
    return a, b

if __name__ == '__main__':
    print(build(sys.argv[1] if len(sys.argv) > 1 else VERSION))
    print(build_extras())
