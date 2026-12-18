"""Tokens de color, contraste WCAG y generación de tokens.css / tokens.json."""
import json, os
from lib_logo import C, CFG, HERE

def hex2rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def rgb2hex(r): return '#%02X%02X%02X' % tuple(int(round(v)) for v in r)
def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
def lum(h):
    r, g, b = hex2rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
def contrast(a, b):
    la, lb = lum(a), lum(b)
    if la < lb: la, lb = lb, la
    return (la + 0.05) / (lb + 0.05)
def mix(a, b, t):
    A, B = hex2rgb(a), hex2rgb(b); return rgb2hex([A[i] + (B[i] - A[i]) * t for i in range(3)])
def lighten_until(color, bg, target, toward='#FFFFFF'):
    for k in range(0, 101):
        c = mix(color, toward, k / 100)
        if contrast(c, bg) >= target: return c
    return toward

# Modo oscuro: superficies derivadas de la tinta; colores de marca aclarados lo mínimo para llegar a 4,5:1 sobre la superficie.
D = {}
D['bg'] = '#121211'; D['surface'] = C['ink']; D['surface2'] = '#2A2B27'
D['text'] = C['bg1']; D['border'] = '#4A4D44'
D['text2'] = lighten_until(C['gray'], D['surface'], 7.0, '#ECEEE8')
for k in ('teal', 'accent', 'blue', 'amber'):
    D[k] = lighten_until(C[k], D['surface2'], 4.5)

def pairs_light():
    P = [
        ('Tinta', C['ink'], 'Blanco', C['white'], 'Texto principal'),
        ('Tinta', C['ink'], 'Fondo suave', C['bg1'], 'Texto sobre fondo suave'),
        ('Tinta', C['ink'], 'Fondo claro', C['bg2'], 'Texto sobre fondo claro'),
        ('Gris', C['gray'], 'Blanco', C['white'], 'Texto secundario'),
        ('Gris', C['gray'], 'Fondo suave', C['bg1'], 'Texto secundario sobre fondo suave'),
        ('Gris', C['gray'], 'Fondo claro', C['bg2'], 'Texto secundario sobre fondo claro'),
        ('Verde', C['teal'], 'Blanco', C['white'], 'Enlaces, títulos de marca, estado correcto'),
        ('Verde', C['teal'], 'Fondo suave', C['bg1'], 'Texto de marca sobre fondo suave'),
        ('Blanco', C['white'], 'Verde', C['teal'], 'Texto sobre botón o símbolo'),
        ('Acento', C['accent'], 'Blanco', C['white'], 'Atención, alertas, acción destacada'),
        ('Acento', C['accent'], 'Fondo suave', C['bg1'], 'Alerta sobre fondo suave'),
        ('Blanco', C['white'], 'Acento', C['accent'], 'Texto sobre botón de acento'),
        ('Azul', C['blue'], 'Blanco', C['white'], 'Información, enlaces en cuerpo, foco'),
        ('Azul', C['blue'], 'Fondo suave', C['bg1'], 'Información sobre fondo suave'),
        ('Blanco', C['white'], 'Azul', C['blue'], 'Texto sobre botón informativo'),
        ('Ámbar', C['amber'], 'Blanco', C['white'], 'Aviso, pendiente'),
        ('Ámbar', C['amber'], 'Fondo suave', C['bg1'], 'Aviso sobre fondo suave'),
        ('Blanco', C['white'], 'Tinta', C['ink'], 'Texto inverso'),
        ('Fondo suave', C['bg1'], 'Tinta', C['ink'], 'Texto inverso sobre tinta'),
        ('Verde', C['teal'], 'Fondo claro', C['bg2'], 'Símbolo inverso sobre fondo claro'),
        ('Borde', C['border'], 'Blanco', C['white'], 'Solo decoración, nunca un campo de formulario'),
        ('Gris', C['gray'], 'Blanco', C['white'], 'Borde de campo de formulario (componente, 3:1)'),
    ]
    return P
def pairs_dark():
    return [
        ('Texto', D['text'], 'Superficie', D['surface'], 'Texto principal'),
        ('Texto', D['text'], 'Fondo', D['bg'], 'Texto principal sobre fondo'),
        ('Texto secundario', D['text2'], 'Superficie', D['surface'], 'Texto secundario'),
        ('Verde', D['teal'], 'Superficie', D['surface'], 'Enlaces y estado correcto'),
        ('Verde', D['teal'], 'Superficie elevada', D['surface2'], 'Sobre tarjetas'),
        ('Acento', D['accent'], 'Superficie', D['surface'], 'Alertas'),
        ('Azul', D['blue'], 'Superficie', D['surface'], 'Información y foco'),
        ('Ámbar', D['amber'], 'Superficie', D['surface'], 'Avisos'),
        ('Tinta', C['ink'], 'Verde azulado (oscuro)', D['teal'], 'Texto sobre botón en oscuro'),
    ]
def verdict(r):
    return dict(aa=r >= 4.5, aa_large=r >= 3.0, aaa=r >= 7.0, nontext=r >= 3.0)

CODE = '''function luminancia(hex){            // WCAG 2.2, luminancia relativa
  const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));
  return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
}
function contraste(a,b){
  const [x,y]=[luminancia(a),luminancia(b)].sort((p,q)=>q-p);
  return (x+0.05)/(y+0.05);
}'''

def tokens_json():
    return {
        'nombre_provisional': True,
        'marca': {'nombre': CFG['nombre'], 'sufijo': CFG['sufijo']},
        'color': {
            'claro': {'verde': C['green'], 'verde2': C['green2'], 'lima': C['lime'], 'tinta': C['ink'], 'verdeAzulado': C['teal'], 'acento': C['accent'], 'azul': C['blue'], 'ambar': C['amber'],
                      'gris': C['gray'], 'borde': C['border'], 'fondoSuave': C['bg1'], 'fondoClaro': C['bg2'], 'blanco': C['white']},
            'oscuro': {'verde': C['green2'], 'lima': C['lime'], 'fondo': D['bg'], 'superficie': D['surface'], 'superficieElevada': D['surface2'], 'texto': D['text'],
                       'textoSecundario': D['text2'], 'borde': D['border'], 'verdeAzulado': D['teal'], 'acento': D['accent'],
                       'azul': D['blue'], 'ambar': D['amber']},
        },
        'tipografia': {
            'titulos': {'familia': 'Space Grotesk', 'pila': '"Space Grotesk", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', 'licencia': 'SIL OFL 1.1 (V)'},
            'cuerpo': {'familia': 'Inter', 'pila': '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', 'licencia': 'SIL OFL 1.1 (V)'},
            'escala': {'ratio': 1.25, 'base_px': 16, 'pasos_px': [12.8, 16, 20, 25, 31.25, 39.06, 48.83, 61.04]},
        },
        'espaciado_px': [4, 8, 12, 16, 24, 32, 48, 64, 96],
        'radio_px': {'sm': 6, 'md': 12, 'lg': 20, 'pill': 999},
        'contraste_minimos': {'texto_normal': 4.5, 'texto_grande': 3.0, 'no_texto': 3.0},
    }

def tokens_css():
    n = CFG['nombre'] + ' ' + CFG['sufijo']
    L = C
    return f'''/* Tokens de identidad provisional. Generado por assets/build/build.py desde marca.config.json. */
:root {{
  --marca-nombre: "{CFG['nombre']}";
  --marca-sufijo: "{CFG['sufijo']}";
  /* Paleta base */
  --k-ink: {L['ink']};  --k-teal: {L['teal']};  --k-accent: {L['accent']};  --k-blue: {L['blue']};
  --k-amber: {L['amber']};  --k-gray: {L['gray']};  --k-border: {L['border']};
  --k-bg1: {L['bg1']};  --k-bg2: {L['bg2']};  --k-white: {L['white']};
  /* Roles (cambian en modo oscuro) */
  --k-bg: var(--k-bg2);  --k-surface: var(--k-white);  --k-surface-2: var(--k-bg1);
  --k-text: var(--k-ink);  --k-text-2: var(--k-gray);  --k-line: var(--k-border);
  --k-primary: var(--k-teal);  --k-on-primary: var(--k-white);
  --k-alert: var(--k-accent);  --k-info: var(--k-blue);  --k-warn: var(--k-amber);  --k-focus: var(--k-blue);
  /* Tipografía */
  --k-font-title: "Space Grotesk", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  --k-font-body: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  --k-t-1: 0.8rem; --k-t0: 1rem; --k-t1: 1.25rem; --k-t2: 1.5625rem; --k-t3: 1.9531rem; --k-t4: 2.4414rem; --k-t5: 3.0518rem; --k-t6: 3.8147rem;
  /* Espaciado y forma */
  --k-s1: 4px; --k-s2: 8px; --k-s3: 12px; --k-s4: 16px; --k-s5: 24px; --k-s6: 32px; --k-s7: 48px; --k-s8: 64px; --k-s9: 96px;
  --k-r-sm: 6px; --k-r-md: 12px; --k-r-lg: 20px; --k-r-pill: 999px;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --k-bg: {D['bg']}; --k-surface: {D['surface']}; --k-surface-2: {D['surface2']};
    --k-text: {D['text']}; --k-text-2: {D['text2']}; --k-line: {D['border']};
    --k-primary: {D['teal']}; --k-on-primary: {L['ink']};
    --k-alert: {D['accent']}; --k-info: {D['blue']}; --k-warn: {D['amber']}; --k-focus: {D['blue']};
  }}
}}
:root[data-theme="dark"] {{
  --k-bg: {D['bg']}; --k-surface: {D['surface']}; --k-surface-2: {D['surface2']};
  --k-text: {D['text']}; --k-text-2: {D['text2']}; --k-line: {D['border']};
  --k-primary: {D['teal']}; --k-on-primary: {L['ink']};
  --k-alert: {D['accent']}; --k-info: {D['blue']}; --k-warn: {D['amber']}; --k-focus: {D['blue']};
}}
'''
if __name__ == '__main__':
    for p in pairs_light() + pairs_dark():
        print('%-18s %-18s %5.2f %s' % (p[0], p[2], contrast(p[1], p[3]), p[4]))
    print(D)
