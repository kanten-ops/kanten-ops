import os
from lib_logo import *
ROOT = os.path.abspath(os.path.join(HERE, '..'))
def w(path, s):
    p = os.path.join(ROOT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(s)

NM = full_name()
def sym(plate, mark, title, simple=False, mid='m', dot=None):
    return svg(64, 64, symbol_inner(plate, mark, simple, mid, dot), title)
def lh(plate, mark, wa, wb, title, mid='m', dot=None):
    W, H, i = lockup_h(plate, mark, wa, wb, mid, dot); return svg(W, H, i, title)
def lv(plate, mark, wa, wb, title, mid='m', dot=None):
    W, H, i = lockup_v(plate, mark, wa, wb, mid, dot); return svg(W, H, i, title)

def build_svgs():
    g = C['green']; g2 = C['green2']; li = C['lime']; k = C['ink']; wh = C['white']
    # Variantes del logotipo del propietario (misma forma, solo cambia el color): sobre claro, monocromo y sobre oscuro.
    w('svg/simbolo.svg', sym(g, wh, 'Símbolo de ' + NM, dot=li))
    w('svg/simbolo-monocromo.svg', sym(k, None, 'Símbolo monocromo de ' + NM, mid='mk'))
    w('svg/simbolo-inverso.svg', sym(li, k, 'Símbolo inverso de ' + NM))
    w('svg/logotipo-horizontal.svg', lh(g, wh, k, k, 'Logotipo horizontal de ' + NM, dot=li))
    w('svg/logotipo-vertical.svg', lv(g, wh, k, k, 'Logotipo vertical de ' + NM, dot=li))
    w('svg/logotipo-monocromo.svg', lh(k, None, k, k, 'Logotipo monocromo de ' + NM, 'mk'))
    w('svg/logotipo-monocromo-vertical.svg', lv(k, None, k, k, 'Logotipo monocromo vertical de ' + NM, 'mk'))
    w('svg/logotipo-inverso.svg', lh(g, wh, wh, wh, 'Logotipo inverso de ' + NM, dot=li))
    w('svg/logotipo-inverso-vertical.svg', lv(g, wh, wh, wh, 'Logotipo inverso vertical de ' + NM, dot=li))
    w('svg/logotipo-inverso-lima.svg', lh(li, k, li, li, 'Logotipo inverso lima de ' + NM))
    w('svg/logotipo-inverso-blanco.svg', lh(wh, k, wh, wh, 'Logotipo inverso blanco de ' + NM))
    w('svg/logotipo-inverso-verde.svg', lh(g2, wh, g2, g2, 'Logotipo inverso verde de ' + NM, dot=wh))
    w('svg/favicon.svg', sym(g, wh, 'Favicon de ' + NM, simple=True, dot=li))
    # Avatar cuadrado: símbolo centrado con margen, fondo de color, zona segura circular
    for nm, bg, pl, mk in (('avatar.svg', C['bg1'], g, wh), ('avatar-inverso.svg', C['ink'], li, k)):
        w('plantillas/' + nm, svg(512, 512, '<rect width="512" height="512" fill="%s"/><g transform="translate(96 96) scale(5)">%s</g>'
          % (bg, symbol_inner(pl, mk, mask_id='av')), 'Avatar de ' + NM,
          ''))
    # icono de toque propio (sustituto del símbolo de ondas)
    w('svg/icono-toque.svg', svg(24, 24, TOQUE, 'Icono de toque'))

TOQUE = ('<g fill="none" stroke="#2F6B08" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
         '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2.2" fill="#2F6B08"/>'
         '<path d="M12 1.5v1.6M12 20.9v1.6M1.5 12h1.6M20.9 12h1.6"/></g>')

def tokens():
    import json
    from tokens_gen import tokens_css, tokens_json
    w('tokens.css', tokens_css())
    w('tokens.json', json.dumps(tokens_json(), ensure_ascii=False, indent=2) + '\n')
if __name__ == '__main__':
    build_svgs(); tokens()
