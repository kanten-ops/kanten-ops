#!/usr/bin/env bash
# Regenera el PPTX, el HTML y el PDF de la presentación ejecutiva de OpskrOn.
# Requisitos: python3 con python-pptx, Pillow y fontTools; Node con playwright (chromium); fuente Inter (OTF).
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
export PYTHONDONTWRITEBYTECODE=1
python3 build.py
node make_pdf.js ../OpskrOn_presentacion_ejecutiva.html ../OpskrOn_presentacion_ejecutiva.pdf
echo "Listo: PPTX, HTML y PDF en $(cd .. && pwd)"
