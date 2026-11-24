import os
from lib_logo import *
ROOT = os.path.abspath(os.path.join(HERE, '..'))
def w(path, s):
    p = os.path.join(ROOT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(s)

NM = full_name()
def sym(plate, mark, title, simple=False, mid='m'):
    return svg(64, 64, symbol_inner(plate, mark, simple, mid), title)
def lh(plate, mark, wa, wb, title, mid='m'):
    W, H, i = lockup_h(plate, mark, wa, wb, mid); return svg(W, H, i, title)
def lv(plate, mark, wa, wb, title, mid='m'):
    W, H, i = lockup_v(plate, mark, wa, wb, mid); return svg(W, H, i, title)

def build_svgs():
    t = C['teal']; k = C['ink']; wh = C['white']; l2 = C['bg2']
    w('svg/simbolo.svg', sym(t, wh, 'Símbolo de ' + NM + ' (provisional)'))
    w('svg/simbolo-monocromo.svg', sym(k, None, 'Símbolo monocromo de ' + NM, mid='mk'))
    w('svg/simbolo-inverso.svg', sym(l2, t, 'Símbolo inverso de ' + NM))
    w('svg/logotipo-horizontal.svg', lh(t, wh, k, t, 'Logotipo horizontal de ' + NM))
    w('svg/logotipo-vertical.svg', lv(t, wh, k, t, 'Logotipo vertical de ' + NM))
    w('svg/logotipo-monocromo.svg', lh(k, None, k, k, 'Logotipo monocromo de ' + NM, 'mk'))
    w('svg/logotipo-monocromo-vertical.svg', lv(k, None, k, k, 'Logotipo monocromo vertical de ' + NM, 'mk'))
    w('svg/logotipo-inverso.svg', lh(l2, t, wh, C['bg1'], 'Logotipo inverso de ' + NM))
    w('svg/logotipo-inverso-vertical.svg', lv(l2, t, wh, C['bg1'], 'Logotipo inverso vertical de ' + NM))
    w('svg/favicon.svg', sym(t, wh, 'Favicon de ' + NM, simple=True))
    # Avatar cuadrado: símbolo centrado con margen, fondo de color, zona segura circular
    for nm, bg, pl, mk in (('avatar.svg', C['bg1'], t, wh), ('avatar-inverso.svg', C['ink'], l2, t)):
        w('plantillas/' + nm, svg(512, 512, '<rect width="512" height="512" fill="%s"/><g transform="translate(96 96) scale(5)">%s</g>'
          % (bg, symbol_inner(pl, mk, mask_id='av')), 'Avatar de ' + NM,
          ''))
    # icono de toque propio (sustituto del símbolo de ondas)
    w('svg/icono-toque.svg', svg(24, 24, TOQUE, 'Icono de toque'))

TOQUE = ('<g fill="none" stroke="#0B7A6F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
         '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2.2" fill="#0B7A6F"/>'
         '<path d="M12 1.5v1.6M12 20.9v1.6M1.5 12h1.6M20.9 12h1.6"/></g>')

def tokens():
    import json
    from tokens_gen import tokens_css, tokens_json
    w('tokens.css', tokens_css())
    w('tokens.json', json.dumps(tokens_json(), ensure_ascii=False, indent=2) + '\n')
if __name__ == '__main__':
    build_svgs(); tokens()
