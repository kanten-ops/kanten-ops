"""Geometría del símbolo y del logotipo. El nombre sale de marca.config.json."""
import json, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(HERE, 'marca.config.json'), encoding='utf-8'))

# Paleta OpskrOn (propuesta aprobada el 18-12-2026). «teal» conserva su nombre de rol (color de marca para
# texto y enlaces) y ahora vale el verde oscuro que pasa 4,5:1 sobre blanco; el verde de relleno y el lima
# son colores nuevos. Contrastes medidos: verde 459A0F sobre blanco 3,57 (solo relleno), 2F6B08 sobre blanco
# 6,5, lima sobre tinta 15,1, lima sobre blanco 1,12 (solo sobre fondo oscuro).
C = dict(ink='#1D1D1B', teal='#2F6B08', accent='#B23F0C', blue='#2455B8', amber='#9A5B00',
         gray='#4A5043', border='#D5D9CE', bg1='#ECEEE8', bg2='#F6F7F4', white='#FFFFFF',
         green='#459A0F', green2='#56A647', lime='#EDFE00')

_fonts = {}
def font(path):
    if path not in _fonts:
        _fonts[path] = TTFont(path)
    return _fonts[path]

KERN = {('K', 'a'): -0.012, ('O', 'p'): 0.0}

def text_path(text, fpath, cap_h, x, y, tracking=-0.005):
    """Devuelve (d, ancho). cap_h = altura de mayúscula en unidades del lienzo; y = línea base."""
    f = font(fpath)
    upm = f['head'].unitsPerEm
    cap = f['OS/2'].sCapHeight / upm
    fs = cap_h / cap
    s = fs / upm
    cmap = f.getBestCmap(); gs = f.getGlyphSet(); hm = f['hmtx']
    d = []; cx = x; prev = None
    for ch in text:
        g = cmap[ord(ch)]
        if prev and (prev, ch) in KERN:
            cx += KERN[(prev, ch)] * fs
        pen = SVGPathPen(gs, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        d.append(pen.getCommands())
        cx += hm[g][0] * s + tracking * fs
        prev = ch
    return ' '.join(d), cx - x - tracking * fs

def symbol_inner(plate, mark, simple=False, mask_id='m', dot_color=None):
    """Símbolo en lienzo 64x64. plate/mark son colores. mark=None -> marcas recortadas (monocromo).
    dot_color pinta el punto con otro color (el lima del logotipo nuevo); si falta, usa el de la marca."""
    r = 14
    dot = '<circle cx="17.5" cy="36.5" r="%s"%s/>' % ('7.4' if simple else '6.6', (' fill="%s" stroke="none"' % dot_color) if dot_color and mark else '')
    sw = 10 if simple else 9
    stroke = '<path d="M28.5 45.5 L47.5 19.5" fill="none" stroke-width="%d" stroke-linecap="round"/>' % sw
    if mark is None:
        return ('<mask id="%s"><rect width="64" height="64" fill="#fff"/><g fill="#000" stroke="#000">%s%s</g></mask>'
                '<rect width="64" height="64" rx="%d" fill="%s" mask="url(#%s)"/>') % (mask_id, dot, stroke, r, plate, mask_id)
    return ('<rect width="64" height="64" rx="%d" fill="%s"/><g fill="%s" stroke="%s">%s%s</g>'
            % (r, plate, mark, mark, dot, stroke))

def wordmark(color_a, color_b, cap_h, x, y):
    n, s = CFG['nombre'], CFG['sufijo']
    d1, w1 = text_path(n, CFG['fuente_wordmark_negrita'], cap_h, x, y)
    sp = cap_h * 0.38
    d2, w2 = text_path(s, CFG['fuente_wordmark_media'], cap_h, x + w1 + sp, y)
    return ('<path fill="%s" d="%s"/><path fill="%s" d="%s"/>' % (color_a, d1, color_b, d2)), w1 + sp + w2

def svg(w, h, inner, title, extra=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%s" height="%s" role="img" aria-label="%s"%s>'
            '<title>%s</title>%s</svg>' % (fmt(w), fmt(h), fmt(w), fmt(h), title, extra, title, inner))

def fmt(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')

def lockup_h(plate, mark, wa, wb, mid='m', dot=None):
    cap = 29
    wm, ww = wordmark(wa, wb, cap, 64 + 17, 32 + cap / 2)
    W = 64 + 17 + ww
    return W, 64, symbol_inner(plate, mark, mask_id=mid, dot_color=dot) + wm

def lockup_v(plate, mark, wa, wb, mid='m', dot=None):
    S = 1.25; cap = 21
    # medir ancho
    _, ww = wordmark(wa, wb, cap, 0, 0)
    W = max(64 * S, ww)
    wm, _ = wordmark(wa, wb, cap, (W - ww) / 2, 64 * S + 18 + cap)
    sym = '<g transform="translate(%s 0) scale(%s)">%s</g>' % (fmt((W - 64 * S) / 2), S, symbol_inner(plate, mark, mask_id=mid, dot_color=dot))
    return W, 64 * S + 18 + cap * 1.32, sym + wm

def full_name():
    return CFG['nombre'] + ' ' + CFG['sufijo']
