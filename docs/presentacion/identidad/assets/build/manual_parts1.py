# -*- coding: utf-8 -*-
import base64, io, os
from PIL import Image
from lib_logo import *
from tokens_gen import *
from templates_gen import inline, toque, portada, membrete, tarjetas, firma, placa, terminal, avatares, AP_CSS
NM = full_name()

def b64img(path, width, q=70):
    im = Image.open(path).convert('RGB'); im = im.resize((width, int(im.height * width / im.width)))
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
import os as _os
DOS = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..', 'dosier')) + '/'
IMG = {k: b64img(DOS + v, 760, 66) for k, v in dict(
    placa='01_placa_nfc.jpg', offline='05_offline.jpg', mant='07_mantenimiento.jpg', turnos='08_turnos.jpg', port10='10_portada.jpg',
    f_port='fotos/dosier_portada.jpg', f_placa='fotos/modelo_c_placa_nfc.jpg', f_mant='fotos/dosier_mantenimiento.jpg').items()}
IMG['portada_tpl'] = b64img(DOS + 'fotos/dosier_portada.jpg', 900, 62)

def fit(frag, w, ps=None, mx=1):
    ps = ps or min(1, 650 / w)
    return '<div class="fit" data-w="%d" data-mx="%s" style="--ps:%.3f;--w:%d"><div class="fit-in" style="width:%dpx">%s</div></div>' % (w, mx, ps, w, w, frag)

def ico(inner, size=44):
    return ('<svg viewBox="0 0 24 24" width="%d" height="%d" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>' % (size, size, inner))
ICONS = [
 ('Toque', '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.5v1.6M12 20.9v1.6M1.5 12h1.6M20.9 12h1.6"/>'),
 ('Terminal', '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><rect x="8.5" y="5.5" width="7" height="5" rx="1"/><path d="M9 15h.01M12 15h.01M15 15h.01M9 18h.01M12 18h.01M15 18h.01"/>'),
 ('Tarjeta', '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19M6 14.5h4"/>'),
 ('Visitantes', '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.2a3 3 0 0 1 0 5.6M17.5 14.3c2 .7 3.5 2.6 3.5 5.7"/>'),
 ('Ronda', '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>'),
 ('Orden', '<rect x="5" y="4" width="14" height="17" rx="2.5"/><rect x="9" y="2.5" width="6" height="3" rx="1"/><path d="M8.5 12l1.5 1.5 2.5-3M14 12.5h2M8.5 17h7"/>'),
 ('Turnos', '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>'),
 ('Sin red', '<path d="M7 18a4 4 0 0 1-.7-7.9A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z"/><path d="M4 4l16 16"/>'),
 ('Encadenado', '<rect x="2.5" y="8.5" width="11" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="11" height="7" rx="3.5"/>'),
 ('Firma', '<path d="M4 20h16M5 16l9.5-9.5 3 3L8 19H5z"/>'),
 ('Alerta', '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".5" fill="currentColor"/>'),
 ('Sede', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>'),
 ('Garantía', '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M9 12l2 2 4-4.5"/>'),
]

def lockup_svg(kind='h', plate=None, mark='w', wa=None, wb=None, h=None, style=''):
    t = C['teal']
    plate = plate or t; mk = C['white'] if mark == 'w' else mark
    wa = wa or C['ink']; wb = wb or t
    i = 'z%d' % (abs(hash((kind, plate, str(mk), style, h))) % 10**8)
    f = lockup_h if kind == 'h' else lockup_v
    W, H, inner = f(plate, mk, wa, wb, i)
    st = ('height:%spx;width:auto;display:block;' % h if h else '') + style
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" style="%s" role="img" aria-label="%s">%s</svg>' % (fmt(W), fmt(H), st, NM, inner), W, H

def sym_svg(plate=None, mark=None, size=64, simple=False, mid=None, style=''):
    plate = plate or C['teal']; mark = C['white'] if mark == 'w' or mark is None and False else mark
    mid = mid or 's%d' % (abs(hash((plate, str(mark), size, simple, style))) % 10**8)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="%s" height="%s" style="%s" aria-hidden="true">%s</svg>'
            % (size, size, style, symbol_inner(plate, mark, simple, mid)))

def concept_b(size=120):
    t, k = C['teal'], C['ink']
    return ('<svg viewBox="0 0 64 64" width="%d" height="%d" aria-hidden="true"><rect width="64" height="64" rx="14" fill="%s"/>'
            '<g fill="none" stroke-width="6" stroke-linecap="round"><rect x="10" y="20" width="29" height="17" rx="8.5" stroke="#fff"/>'
            '<rect x="25" y="27" width="29" height="17" rx="8.5" stroke="%s"/></g></svg>') % (size, size, t, k)
def concept_c(size=120):
    t = C['teal']
    cells = ''
    for r in range(2):
        for c in range(2):
            col = C['accent'] if (r, c) == (0, 1) else t
            cells += '<rect x="%d" y="%d" width="22" height="22" rx="6" fill="%s"/>' % (8 + c * 26, 8 + r * 26, col)
    return '<svg viewBox="0 0 64 64" width="%d" height="%d" aria-hidden="true">%s</svg>' % (size, size, cells)

def construction():
    s = symbol_inner(C['teal'], C['white'], mask_id='cn')
    g = ''.join('<path d="M%d 0V64M0 %dH64" stroke="#fff" stroke-opacity=".28" stroke-width=".25"/>' % (i * 8, i * 8) for i in range(9))
    ann = ('<circle cx="17.5" cy="36.5" r="6.6" fill="none" stroke="%s" stroke-width=".5" stroke-dasharray="1.2 1"/>'
           '<path d="M28.5 45.5L47.5 19.5" stroke="%s" stroke-width=".5" stroke-dasharray="1.2 1"/>'
           '<path d="M0 14A14 14 0 0 1 14 0" fill="none" stroke="#FFD2B8" stroke-width=".6"/>') % ('#FFD2B8', '#FFD2B8')
    return ('<svg viewBox="-12 -8 148 80" role="img" aria-label="Construcción del símbolo sobre una rejilla de 8 unidades" style="width:100%%;max-width:560px;height:auto">'
            '<g>%s%s%s</g>'
            '<g font-family="Inter,Arial,sans-serif" font-size="3" fill="currentColor">'
            '<text x="68" y="12">Lienzo 64 × 64</text><text x="68" y="17">Radio de esquina 14</text>'
            '<text x="68" y="22">Punto: r 6,6 en (17,5; 36,5)</text><text x="68" y="27">Trazo: grosor 9, extremos</text><text x="68" y="31">redondos, de (28,5; 45,5)</text><text x="68" y="35">a (47,5; 19,5)</text>'
            '<text x="68" y="41">Rejilla: módulo de 8</text><text x="-11" y="-3">Favicon (≤ 32 px): punto r 7,4 y trazo 10</text></g></svg>') % (s, g, ann)

def clearspace():
    svg, W, H = lockup_svg('h')
    x = 16
    return ('<svg viewBox="%s %s %s %s" style="width:100%%;max-width:560px;height:auto" role="img" aria-label="Zona de respeto de un cuarto de la altura del símbolo">'
            '<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="%s" stroke-dasharray="3 2" stroke-width=".8"/>'
            '<g fill="%s" fill-opacity=".10"><rect x="%s" y="%s" width="%s" height="%s"/></g>%s'
            '<g font-family="Inter,Arial,sans-serif" font-size="7" fill="%s" text-anchor="middle"><text x="%s" y="%s">x</text><text x="%s" y="%s">x</text></g></svg>'
            ) % (-x - 1, -x - 1, W + 2 * x + 2, H + 2 * x + 2, -x, -x, W + 2 * x, H + 2 * x, C['accent'], C['accent'], -x, -x, W + 2 * x, H + 2 * x,
                 svg.split('role="img"')[1].split('>', 1)[1].rsplit('</svg>', 1)[0].replace('<title>', '<title>') if False else lockup_h(C['teal'], C['white'], C['ink'], C['teal'], 'cz')[2],
                 C['accent'], -x / 2, 4, W + x / 2, 4)

def wrong_tiles():
    t = C['teal']
    def L(extra='', **kw):
        s, W, H = lockup_svg('h', **kw); return s
    tiles = []
    def tile(label, content, bg='#fff'):
        tiles.append('<figure class="bad"><div class="bad-in" style="background:%s">%s</div><figcaption><span class="x" aria-hidden="true">✕</span>%s</figcaption></figure>' % (bg, content, label))
    s, W, H = lockup_svg('h', h=40)
    tile('No deformar ni estirar', '<div style="transform:scaleX(1.45);transform-origin:left">%s</div>' % lockup_svg('h', h=34)[0])
    tile('No girar ni inclinar', '<div style="transform:rotate(-12deg)">%s</div>' % lockup_svg('h', h=36)[0])
    tile('No cambiar los colores', lockup_svg('h', plate=C['accent'], wa=C['amber'], wb=C['blue'], h=36)[0])
    tile('No añadir sombras ni efectos', lockup_svg('h', h=36, style='filter:drop-shadow(3px 4px 3px rgba(0,0,0,.5))')[0])
    tile('No usar sobre fondos sin contraste', lockup_svg('h', h=36)[0], bg=C['teal'])
    tile('No reordenar ni separar el símbolo', '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">%s<div style="font:700 22px Inter,Arial,sans-serif;color:%s">%s <span style="color:%s;font-weight:500">%s</span></div></div>' % (sym_svg(size=26), C['ink'], CFG['nombre'], t, CFG['sufijo']))
    tile('No añadir ™ ni ®', '<div style="display:flex;align-items:flex-start;gap:2px">%s<span style="font:600 14px Inter,Arial,sans-serif;color:%s">™</span></div>' % (lockup_svg('h', h=36)[0], C['ink']))
    tile('No recortar ni tapar con imágenes', '<div style="width:140px;overflow:hidden">%s</div>' % lockup_svg('h', h=40)[0])
    return '<div class="bad-grid">%s</div>' % ''.join(tiles)

def concept_card(num, name, svg, why, risk, rec=False):
    return ('<div class="card%s"><div class="cn">%s</div>%s<h4>%s%s</h4><p>%s</p><p class="riesgo"><strong>Riesgo.</strong> %s</p></div>'
            % (' rec' if rec else '', num, svg, name, ' <span class="tag">Recomendado</span>' if rec else '', why, risk))

def contrast_rows(pairs):
    rows = ''
    for fn, fc, bn, bc, uso in pairs:
        r = contrast(fc, bc); v = verdict(r)
        niv = 'AAA' if v['aaa'] else ('AA' if v['aa'] else ('AA solo texto grande y componentes' if v['aa_large'] else 'No cumple'))
        rows += ('<tr><td><span class="chip" style="background:%s;color:%s" aria-hidden="true">Aa</span></td><td>%s sobre %s<br><span class="mut">%s sobre %s</span></td><td>%s</td><td class="num">%.2f : 1</td><td>%s</td></tr>'
                 % (bc, fc, fn, bn, fc, bc, uso, r, niv))
    return rows
