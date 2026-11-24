# -*- coding: utf-8 -*-
"""Biblioteca de montaje de la presentación ejecutiva de Kanten.
Una diapositiva es una lista de primitivas en un lienzo de 1280x720 px.
Los mismos primitivos se dibujan en PPTX (python-pptx) y en HTML."""
import os, re, math, base64, hashlib, html as htmlmod
from pathlib import Path
from PIL import Image, ImageFont

REPO = Path(os.environ.get('KANTEN_REPO') or Path(__file__).resolve().parents[4])
WORK = Path(os.environ.get('KANTEN_WORK') or '/tmp/kanten_deck_work')
WORK.mkdir(parents=True, exist_ok=True)
(WORK / 'img').mkdir(exist_ok=True)

# Paleta de tokens.json (modo claro)
INK, TEAL, ACC, BLUE, AMB, GRAY, BORDER, BG1, BG2, WHITE = (
    '#12262B', '#0B7A6F', '#B23F0C', '#2455B8', '#9A5B00', '#44595E', '#CBD8D9', '#EAF0F0', '#F6F9F9', '#FFFFFF')
TEAL_BG = '#E3F1EF'   # tinte suave del verde azulado
ACC_BG = '#FBEAE2'
AMB_BG = '#FBF1DF'
BLUE_BG = '#E6ECF8'
MARKS = {'[V]': TEAL, '[R]': BLUE, '[NV]': AMB, '[por definir]': ACC}
W, H = 1280, 720
FOOT = 'Documento interno, borrador para revisión, no es asesoramiento legal'
AICAP = 'Imagen de ejemplo creada con IA'

INTER_DIR = Path(os.environ.get('KANTEN_INTER_DIR', '/usr/share/fonts/opentype/inter'))
FONT_R = str(INTER_DIR / 'Inter-Regular.otf')
FONT_B = str(INTER_DIR / 'Inter-Bold.otf')
_fc = {}
def _font(size, bold):
    k = (round(size * 4), bold)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(FONT_B if bold else FONT_R, max(1, int(round(size * 4))))
    return _fc[k]

TOKEN = re.compile(r'(\*\*.+?\*\*|\[V\]|\[R\]|\[NV\]|\[por definir\])')
def parse_runs(text):
    """Devuelve [(texto, bold, color|None)]."""
    out = []
    for part in TOKEN.split(text):
        if not part:
            continue
        if part in MARKS:
            out.append((part, True, MARKS[part]))
        elif part.startswith('**') and part.endswith('**'):
            out.append((part[2:-2], True, None))
        else:
            out.append((part, False, None))
    return out
def plain(text):
    return ''.join(t for t, _, _ in parse_runs(text))

def text_width(s, size, bold):
    return _font(size, bold).getlength(s) / 4.0

def wrap_lines(text, size, bold, width):
    """Número de líneas al ajustar a 'width' px con métrica de Inter."""
    runs = parse_runs(text)
    words = []
    for t, b, _ in runs:
        for w_ in re.split(r'(\s+)', t):
            if w_:
                words.append((w_, bold or b))
    lines, cur = 1, 0.0
    for w_, b in words:
        wl = text_width(w_, size, b)
        if w_.isspace():
            cur += wl
            continue
        if cur + wl > width and cur > 0:
            lines += 1
            cur = wl
        else:
            cur += wl
    return lines

FS = 1.12
def fs(size):
    return round(size * FS * 2) / 2 if 12.5 <= size <= 17.5 else size

class Slide:
    def __init__(self, n, title, kicker, notes, ref):
        self.n, self.title, self.kicker, self.notes, self.ref = n, title, kicker, notes, ref
        self.els = []
        self.warn = []
        self.frame = True
    # --- primitivas
    def rect(self, x, y, w, h, fill=None, line=None, lw=1, r=0, dash=False, name=None):
        self.els.append(dict(t='rect', x=x, y=y, w=w, h=h, fill=fill, line=line, lw=lw, r=r, dash=dash))
    def text(self, x, y, w, h, paras, size=14, color=INK, bold=False, align='l', anchor='t', lh=1.3, sp=6, pad=0,
             italic=False, role=None, spacing=0):
        if isinstance(paras, str):
            paras = [paras]
        ps = []
        for p in paras:
            if isinstance(p, str):
                p = dict(t=p)
            q = dict(size=fs(size), color=color, bold=bold, align=align, lh=lh, sp=sp, bullet=False, italic=italic)
            q.update(p)
            q['size'] = fs(q['size']) if 'size' in p else q['size']
            ps.append(q)
        el = dict(t='text', x=x, y=y, w=w, h=h, paras=ps, anchor=anchor, pad=pad, role=role, spacing=spacing)
        self.els.append(el)
        # comprobación de ajuste con Inter (más ancha que Calibri)
        need = 0
        for i, q in enumerate(ps):
            wi = w - 2 * pad - (16 if q['bullet'] else 0)
            nl = wrap_lines(q['t'], q['size'], q['bold'], wi * 0.985)
            need += nl * q['size'] * q['lh'] + (q['sp'] if i < len(ps) - 1 else 0)
        if need > h - 2 * pad + 1:
            self.warn.append(f'texto desborda {need:.0f}>{h - 2 * pad:.0f}: {plain(ps[0]["t"])[:50]}')
        return need
    def img(self, x, y, w, h, path, alt, ai=True, cap=True):
        self.els.append(dict(t='img', x=x, y=y, w=w, h=h, path=str(path), alt=alt))
        if ai and cap:
            self.text(x, y + h + 3, w, 16, AICAP, size=10.5, color=GRAY, italic=True, lh=1.2, sp=0)
    def svg(self, x, y, w, h, svgpath, pngpath, alt):
        self.els.append(dict(t='svg', x=x, y=y, w=w, h=h, svg=str(svgpath), png=str(pngpath), alt=alt))
    def logo(self, x, y, h, variant, pngpath, svgpath, alt='Kanten Ops, identidad provisional'):
        ratio = {'h': 306.6 / 64, 'sym': 1}[variant]
        self.els.append(dict(t='logo', x=x, y=y, w=h * ratio, h=h, png=str(pngpath), svg=str(svgpath), alt=alt))
    def table(self, x, y, col_w, header, rows, size=12.5, hsize=12, padx=9, pady=7, lh=1.3,
              first_bold=True, hfill=INK, hcolor=WHITE, zebra=True, maxh=None):
        size, hsize = fs(size), fs(hsize)
        heights = []
        def rh(cells, sz, bold_first, is_h=False):
            m = 1
            for i, c in enumerate(cells):
                b = is_h or (bold_first and i == 0)
                m = max(m, wrap_lines(c, sz, b, (col_w[i] - 2 * padx) * 0.985))
            return m * sz * lh + 2 * pady
        hh = rh(header, hsize, False, True)
        rhs = [rh(r, size, first_bold) for r in rows]
        total = hh + sum(rhs)
        if maxh and total > maxh + 1:
            self.warn.append(f'tabla desborda {total:.0f}>{maxh}')
        self.els.append(dict(t='table', x=x, y=y, col_w=col_w, header=header, rows=rows, size=size, hsize=hsize,
                             padx=padx, pady=pady, lh=lh, first_bold=first_bold, hfill=hfill, hcolor=hcolor,
                             zebra=zebra, hh=hh, rhs=rhs))
        return total

# ---- componentes compuestos
def chip(s, x, y, w, h, label, color=TEAL, fill=None, size=11, bold=True):
    s.rect(x, y, w, h, fill=fill, line=color, lw=1.25, r=h / 2)
    s.text(x, y, w, h, label, size=size, color=color, bold=bold, align='c', anchor='m', lh=1.1, sp=0)

def badge(s, x, y, d, label, fill=TEAL, color=WHITE, size=13):
    s.rect(x, y, d, d, fill=fill, r=d / 2)
    s.text(x, y, d, d, label, size=size, color=color, bold=True, align='c', anchor='m', lh=1.0, sp=0)

def card(s, x, y, w, h, head, body, accent=TEAL, fill=WHITE, hh=26, hsize=15, bsize=13, dashed=False, bar=True,
         line=BORDER, hcolor=INK, sp=5, lh=1.32):
    s.rect(x, y, w, h, fill=fill, line=accent if dashed else line, lw=1.5 if dashed else 1, r=8, dash=dashed)
    if bar:
        s.rect(x, y + 10, 4, h - 20, fill=accent)
    if head:
        s.text(x + 16, y + 10, w - 28, hh, head, size=hsize, bold=True, color=hcolor, lh=1.2, sp=0)
    if body:
        s.text(x + 16, y + 10 + hh + 2, w - 28, h - hh - 22, body, size=bsize, color=INK, lh=lh, sp=sp)

# ---- imágenes
def prep_image(src, w, h, focus=(0.5, 0.5), tag=''):
    """Recorta al aspecto w:h y reduce (máx. 1400 px de ancho, calidad 76)."""
    src = str(src)
    key = hashlib.md5(f'{src}{w}{h}{focus}'.encode()).hexdigest()[:12]
    out = WORK / 'img' / f'{Path(src).stem}_{key}.jpg'
    if out.exists():
        return out
    im = Image.open(src).convert('RGB')
    iw, ih = im.size
    ar = w / h
    if iw / ih > ar:
        nw = int(ih * ar); x0 = int((iw - nw) * focus[0]); im = im.crop((x0, 0, x0 + nw, ih))
    else:
        nh = int(iw / ar); y0 = int((ih - nh) * focus[1]); im = im.crop((0, y0, iw, y0 + nh))
    tw = min(int(w * 2), 1400, im.size[0])
    im = im.resize((tw, int(round(tw / ar))), Image.LANCZOS)
    im.save(out, 'JPEG', quality=76, optimize=True)
    return out
