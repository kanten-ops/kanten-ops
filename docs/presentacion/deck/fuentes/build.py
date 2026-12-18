# -*- coding: utf-8 -*-
"""Genera PPTX y HTML. Uso: python3 build.py [carpeta_salida]"""
import os, sys
from pathlib import Path
from deck_lib import *
import deck_content as C
from render_pptx import build_pptx
from render_html import build_html

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / 'docs' / 'presentacion' / 'deck'
OUT.mkdir(parents=True, exist_ok=True)

slides = C.build_slides()
bad = 0
for s in slides:
    for w in s.warn:
        bad += 1; print(f'AVISO diapositiva {s.n}: {w}')
print('diapositivas', len(slides), 'avisos', bad)
build_pptx(slides, OUT / 'OpskrOn_presentacion_ejecutiva.pptx', len(slides))
build_html(slides, OUT / 'OpskrOn_presentacion_ejecutiva.html', len(slides))
print('ok', OUT)
