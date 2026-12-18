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

# Geometría del logotipo del propietario (OpskrOn_logotipos_propietario.svg): placa, trazo y punto tal como
# los dibujó, sin retocar su forma, y el texto «Opskron» (Inter Tight 700 para la O y 500 para el resto)
# convertido a trazos. Aquí solo se cambian los colores. Ver logo_propietario.json.
G = json.load(open(os.path.join(HERE, 'logo_propietario.json'), encoding='utf-8'))
SY = G['simbolo']['y']; SS = G['simbolo']['w']
TX0 = G['texto']['x0']; TX1 = G['texto']['x1']; TY0 = G['texto']['y0']; TY1 = G['texto']['y1']

def _dot_color(plate, mark, dot_color):
    """Sobre placa verde con marca blanca el punto es lima, como en el logotipo del propietario."""
    if dot_color:
        return dot_color
    if mark and mark.upper() == '#FFFFFF' and plate.upper() in (C['green'].upper(), C['teal'].upper(), C['green2'].upper()):
        return C['lime'] if plate.upper() != C['green2'].upper() else mark
    return mark

def _placa(plate):
    # En los usos antiguos la placa se pedía con el color de texto de la marca; la placa del logotipo es el verde de relleno.
    return C['green'] if plate.upper() == C['teal'].upper() else plate

def symbol_inner(plate, mark, simple=False, mask_id='m', dot_color=None):
    """Símbolo en lienzo 64x64 con la forma del propietario. mark=None -> trazo y punto recortados (monocromo)."""
    k = 64 / SS
    T = 'scale(%s) translate(0 %s)' % (fmt(k), fmt(-SY))
    plate = _placa(plate)
    if mark is None:
        return ('<mask id="%s" maskUnits="userSpaceOnUse" x="0" y="%s" width="%s" height="%s"><rect x="0" y="%s" width="%s" height="%s" fill="#fff"/>'
                '<path d="%s" fill="#000"/><path d="%s" fill="#000"/></mask>'
                '<g transform="%s"><path fill="%s" d="%s" mask="url(#%s)"/></g>') % (
            mask_id, fmt(SY), fmt(SS), fmt(SS), fmt(SY), fmt(SS), fmt(SS), G['slash'], G['dot'], T, plate, G['plate'], mask_id)
    return ('<g transform="%s"><path fill="%s" d="%s"/><path fill="%s" d="%s"/><path fill="%s" d="%s"/></g>'
            % (T, plate, G['plate'], mark, G['slash'], _dot_color(plate, mark, dot_color), G['dot']))

def wordmark(color_a, color_b, cap_h, x, y):
    raise NotImplementedError('El texto del logotipo es el del propietario: usa lockup_h o lockup_v.')

def lockup_h(plate, mark, wa, wb, mid='m', dot=None):
    """Logotipo horizontal: la misma proporción del propietario, con el símbolo a 64 de alto."""
    k = 64 / SS
    texto = '<g transform="scale(%s) translate(0 %s)"><path fill="%s" d="%s"/></g>' % (fmt(k), fmt(-SY), wa, G['texto']['d'])
    return TX1 * k, 64, symbol_inner(plate, mark, mask_id=mid, dot_color=dot) + texto

def lockup_v(plate, mark, wa, wb, mid='m', dot=None):
    """Logotipo vertical: el símbolo centrado sobre el texto, con los mismos elementos."""
    kv = 0.30
    tw = (TX1 - TX0) * kv; th = (TY1 - TY0) * kv
    S = 88; gap = 16
    W = max(tw, S)
    sym = '<g transform="translate(%s 0) scale(%s)">%s</g>' % (fmt((W - S) / 2), fmt(S / 64), symbol_inner(plate, mark, mask_id=mid, dot_color=dot))
    texto = '<g transform="translate(%s %s) scale(%s)"><path fill="%s" d="%s"/></g>' % (
        fmt((W - tw) / 2 - TX0 * kv), fmt(S + gap - TY0 * kv), fmt(kv), wa, G['texto']['d'])
    return W, S + gap + th, sym + texto

def svg(w, h, inner, title, extra=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%s" height="%s" role="img" aria-label="%s"%s>'
            '<title>%s</title>%s</svg>' % (fmt(w), fmt(h), fmt(w), fmt(h), title, extra, title, inner))

def fmt(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')

def full_name():
    return CFG['nombre'] + ' ' + CFG['sufijo']
