#!/usr/bin/env python3
"""Regenera toda la identidad desde marca.config.json.
Uso: python3 build.py   (después: node export_png.js)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import assets_gen, templates_gen, manual_gen2
from lib_logo import CFG

assets_gen.build_svgs()
assets_gen.tokens()
templates_gen.build_templates()
out = os.path.abspath(os.path.join(assets_gen.ROOT, '..', CFG['prefijo_archivos'] + '_identidad_corporativa_provisional.html'))
open(out, 'w', encoding='utf-8').write(manual_gen2.assemble())
print('Generado:', out)
