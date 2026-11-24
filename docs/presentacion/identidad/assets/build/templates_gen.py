import os, itertools
from lib_logo import *
from assets_gen import w, ROOT, TOQUE
_c = itertools.count(1)
def inline(kind, h, dark=False):
    """Logotipo en línea. kind: h|v|s (horizontal, vertical, símbolo)."""
    i = 'q%d' % next(_c)
    t = C['teal']
    if kind == 's':
        W, H, inner = 64, 64, symbol_inner(C['bg2'] if dark else t, t if dark else C['white'], mask_id=i)
    elif kind == 'h':
        a, b = (C['white'], C['bg1']) if dark else (C['ink'], t)
        W, H, inner = lockup_h(C['bg2'] if dark else t, t if dark else C['white'], a, b, i)
    else:
        a, b = (C['white'], C['bg1']) if dark else (C['ink'], t)
        W, H, inner = lockup_v(C['bg2'] if dark else t, t if dark else C['white'], a, b, i)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" style="height:%spx;width:auto;display:block" role="img" aria-label="%s">%s</svg>'
            % (fmt(W), fmt(H), h, full_name(), inner))
def toque(size, color=None):
    s = TOQUE if not color else TOQUE.replace('#0B7A6F', color)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="%s" height="%s" aria-hidden="true">%s</svg>' % (size, size, s)

AP_CSS = '''
.ap{--ink:var(--k-ink,#12262B);--teal:var(--k-teal,#0B7A6F);--acc:var(--k-accent,#B23F0C);--blue:var(--k-blue,#2455B8);--amb:var(--k-amber,#9A5B00);
 --gray:var(--k-gray,#44595E);--bd:var(--k-border,#CBD8D9);--b1:var(--k-bg1,#EAF0F0);--b2:var(--k-bg2,#F6F9F9);
 font-family:var(--k-font-body,Inter,system-ui,Arial,sans-serif);color:var(--ink);box-sizing:border-box;position:relative;overflow:hidden;line-height:1.4}
.ap *{box-sizing:border-box}
.ap h1,.ap h2,.ap .tt{font-family:var(--k-font-title,"Space Grotesk",Inter,system-ui,Arial,sans-serif);margin:0;font-weight:700;letter-spacing:-.01em}
.ap p{margin:0}
/* portada */
.ap-portada{width:1920px;height:1080px;background:var(--b2);display:flex}
.ap-portada .izq{width:1000px;padding:96px 96px 80px;display:flex;flex-direction:column;justify-content:space-between}
.ap-portada h1{font-size:92px;line-height:1.04;max-width:780px;margin-top:32px}
.ap-portada .sub{font-size:34px;line-height:1.4;color:var(--gray);max-width:760px;margin-top:32px}
.ap-portada .barra{width:96px;height:10px;background:var(--teal);border-radius:5px;margin-bottom:40px}
.ap-portada .pie{display:flex;justify-content:space-between;align-items:flex-end;font-size:26px;color:var(--gray)}
.ap-portada .chip{border:2px solid var(--amb);color:var(--amb);border-radius:999px;padding:6px 20px;font-size:22px;font-weight:600}
.ap-portada .der{width:920px;background:var(--b1) center/cover no-repeat;position:relative}
.ap-portada .aviso{position:absolute;right:24px;bottom:24px;background:rgba(18,38,43,.82);color:#fff;font-size:20px;padding:8px 16px;border-radius:8px}
/* membrete */
.ap-membrete{width:794px;height:1123px;background:#fff;padding:56px 64px 48px;display:flex;flex-direction:column;border:1px solid var(--bd)}
.ap-membrete .cab{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:20px;border-bottom:2px solid var(--teal)}
.ap-membrete .dat{font-size:11.5px;line-height:1.6;color:var(--gray);text-align:right}
.ap-membrete .cuerpo{flex:1;padding-top:56px;font-size:13.5px;line-height:1.65;max-width:600px}
.ap-membrete .cuerpo p{margin-bottom:14px}
.ap-membrete .pie{border-top:1px solid var(--bd);padding-top:12px;font-size:10px;line-height:1.5;color:var(--gray);display:flex;justify-content:space-between}
/* tarjeta */
.ap-tarjetas{display:flex;gap:28px;padding:20px;background:transparent}
.ap-tarjeta{width:322px;height:208px;border-radius:6px;position:relative;padding:22px 24px;box-shadow:0 1px 3px rgba(18,38,43,.18),0 0 0 1px rgba(18,38,43,.08)}
.ap-tarjeta.f{background:#fff;display:flex;flex-direction:column;justify-content:space-between}
.ap-tarjeta .nom{font-family:var(--k-font-title,"Space Grotesk",Inter,Arial,sans-serif);font-weight:700;font-size:19px;line-height:1.2}
.ap-tarjeta .car{font-size:12px;color:var(--gray);margin-top:3px}
.ap-tarjeta .con{font-size:11.5px;line-height:1.55;color:var(--ink)}
.ap-tarjeta.d{background:var(--teal);color:#fff;display:flex;flex-direction:column;justify-content:space-between}
.ap-tarjeta.d .lema{font-family:var(--k-font-title,"Space Grotesk",Inter,Arial,sans-serif);font-size:19px;line-height:1.25;font-weight:600;max-width:210px}
/* firma */
.ap-firma{width:560px;background:#fff;padding:20px 24px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#12262B;border:1px solid var(--bd)}
.ap-firma table{border-collapse:collapse}
.ap-firma td{vertical-align:top;padding:0}
/* placa */
.ap-placa{width:780px;display:flex;gap:40px;padding:24px;background:var(--b2);align-items:center}
.ap-cubierta{width:300px;height:300px;border-radius:44px;background:var(--b1);border:2px solid var(--bd);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;flex:none}
.ap-cubierta .t1{font-family:var(--k-font-title,"Space Grotesk",Inter,Arial,sans-serif);font-weight:700;font-size:26px}
.ap-cubierta .t2{font-size:14px;color:var(--gray)}
.ap-etiqueta{width:360px;height:240px;background:#fff;border:1px solid var(--bd);border-radius:6px;padding:18px 20px;display:flex;flex-direction:column;justify-content:space-between;flex:none}
.ap-etiqueta .fila{display:flex;justify-content:space-between;align-items:flex-end;gap:12px}
.ap-etiqueta .lb{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--gray)}
.ap-etiqueta .vl{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}
.ap-etiqueta .qr{width:74px;height:74px;border:1.5px dashed var(--gray);display:flex;align-items:center;justify-content:center;font-size:9px;text-align:center;color:var(--gray);line-height:1.2;flex:none}
/* terminal */
.ap-terminal{width:460px;padding:24px;background:var(--b1);display:flex;justify-content:center}
.ap-dev{width:340px;border-radius:36px;background:var(--ink);padding:18px 16px 22px;display:flex;flex-direction:column;gap:14px;align-items:stretch}
.ap-dev .rot{display:flex;align-items:center;justify-content:center;padding:4px 0 2px}
.ap-dev .pan{background:var(--b2);border-radius:18px;padding:22px 18px 18px;display:flex;flex-direction:column;align-items:center;gap:14px;min-height:360px;text-align:center}
.ap-dev .hora{font-family:var(--k-font-title,"Space Grotesk",Inter,Arial,sans-serif);font-size:44px;font-weight:700;font-variant-numeric:tabular-nums}
.ap-dev .ms{font-size:18px;font-weight:600}
.ap-dev .est{font-size:13px;font-weight:600;color:var(--amb);border:1.5px solid var(--amb);border-radius:999px;padding:4px 12px}
.ap-dev .zona{width:100%;border:2px dashed var(--teal);border-radius:16px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:14px;color:var(--gray)}
.ap-dev .pie{text-align:center;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#CBD8D9}
/* avatar */
.ap-avatares{display:flex;gap:28px;padding:24px;background:var(--b2);align-items:center}
'''

def portada(img):
    bg = "background-image:url('%s')" % img if img else ''
    return ('<div class="ap ap-portada"><div class="izq"><div>%s<div style="height:120px"></div><div class="barra"></div>'
            '<h1>Título de la presentación en dos líneas como máximo</h1>'
            '<p class="sub">Subtítulo que explica en una frase qué se presenta y a quién.</p></div>'
            '<div class="pie"><span>Nombre del ponente · 24/11/2026</span><span class="chip">Identidad provisional</span></div></div>'
            '<div class="der" style="%s"><span class="aviso">Imagen de ejemplo generada con IA</span></div></div>') % (inline('h', 72), bg)
def membrete():
    return ('<div class="ap ap-membrete"><div class="cab">%s<div class="dat">Razón social: pendiente<br>NIF y domicilio: pendientes<br>Teléfono: 000 000 000<br>nombre@empresa.ejemplo</div></div>'
            '<div class="cuerpo"><p>Madrid, 24 de noviembre de 2026</p><p>Estimado/a [nombre]:</p>'
            '<p>Este es el texto de ejemplo de una carta. Se escribe en Inter a 10 puntos, con interlineado de 1,65 y un ancho de línea que no pasa de 75 caracteres, para que se lea sin esfuerzo.</p>'
            '<p>Los párrafos se separan con un espacio y no llevan sangría. Las cifras se escriben con el formato español, por ejemplo 1.250,00 €, y las fechas con el día primero.</p>'
            '<p>Atentamente,<br>[Nombre y cargo]</p></div>'
            '<div class="pie"><span>%s · Identidad provisional, sin marca registrada</span><span>Pág. 1 de 1</span></div></div>') % (inline('h', 40), full_name())
def tarjetas():
    f = ('<div class="ap-tarjeta f"><div>%s</div><div><div class="nom">Nombre Apellido</div><div class="car">Cargo en la empresa</div></div>'
         '<div class="con">+34 000 000 000<br>nombre@empresa.ejemplo</div></div>') % inline('h', 26)
    d = ('<div class="ap-tarjeta d">%s<div class="lema">%s</div></div>') % (inline('s', 40, True), 'Evidencia verificable de presencia y trabajo de campo')
    return '<div class="ap ap-tarjetas">%s%s</div>' % (f, d)
def firma(logo=None):
    logo = logo or inline('s', 56)
    return ('<div class="ap ap-firma"><table><tr><td style="padding-right:16px">%s</td><td>'
            '<div style="font-weight:700;font-size:15px">Nombre Apellido</div><div style="color:#44595E">Cargo en la empresa</div>'
            '<div style="margin-top:8px;color:#0B7A6F;font-weight:700">%s</div>'
            '<div style="margin-top:4px;color:#44595E">+34 000 000 000 · nombre@empresa.ejemplo</div>'
            '<div style="margin-top:10px;font-size:11px;color:#44595E;max-width:380px">Mensaje confidencial. Si lo ha recibido por error, avise al remitente y bórrelo.</div>'
            '</td></tr></table></div>') % (logo, full_name())
def placa():
    cub = ('<div class="ap-cubierta">%s<div class="t1">Acerque el móvil</div><div class="t2">Fiche aquí con un toque</div></div>') % toque(96)
    eti = ('<div class="ap-etiqueta"><div>%s</div><div class="fila"><div><div class="lb">ID de placa</div><div class="vl">PL-000123</div>'
           '<div class="lb" style="margin-top:8px">Sede · Zona</div><div class="vl" style="font-size:13px">Sede ejemplo · Planta 1</div></div>'
           '<div class="qr">QR de respaldo<br>(se genera por placa)</div></div></div>') % inline('h', 28)
    return '<div class="ap ap-placa">%s%s</div>' % (cub, eti)
def terminal():
    return ('<div class="ap ap-terminal"><div class="ap-dev"><div class="rot">%s</div><div class="pan"><div class="hora">08:42</div>'
            '<div class="ms">Acerque su tarjeta</div><div class="zona">%s<span>Zona de lectura</span></div>'
            '<div class="est">Sin conexión: los fichajes se guardan</div></div><div class="pie">Terminal %s</div></div></div>') % (inline('h', 30, True), toque(64), CFG['nombre'])
def avatares():
    from assets_gen import symbol_inner as si
    def av(bg, pl, mk, i):
        return '<svg viewBox="0 0 512 512" width="180" height="180" aria-label="Avatar"><rect width="512" height="512" fill="%s"/><g transform="translate(96 96) scale(5)">%s</g></svg>' % (bg, si(pl, mk, mask_id=i))
    a = av(C['bg1'], C['teal'], C['white'], 'av1'); b = av(C['ink'], C['bg2'], C['teal'], 'av2')
    return '<div class="ap ap-avatares">%s<div style="border-radius:50%%;overflow:hidden;width:180px;height:180px">%s</div><div style="border-radius:50%%;overflow:hidden;width:180px;height:180px">%s</div></div>' % (a, a, b)

def page(title, frag, bodycss='', pagecss=''):
    return ('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>%s</title><link rel="stylesheet" href="../tokens.css"><style>html,body{margin:0;background:#fff}%s%s%s</style></head><body>%s</body></html>'
            % (title, AP_CSS, bodycss, pagecss, frag))

def build_templates():
    n = full_name()
    w('plantillas/portada-presentacion-16x9.html', page('Plantilla de portada 16:9 de ' + n, portada('../img/ejemplo_portada.jpg'), '', '@page{size:1920px 1080px;margin:0}'))
    w('plantillas/membrete-a4.html', page('Plantilla de membrete A4 de ' + n, membrete(), '.ap-membrete{border:0}', '@page{size:A4;margin:0}'))
    w('plantillas/tarjeta-visita.html', page('Plantilla de tarjeta de visita de ' + n, tarjetas(), '', '@page{size:A5 landscape;margin:10mm}'))
    w('plantillas/firma-correo.html', page('Plantilla de firma de correo de ' + n,
        firma('<img src="../png/simbolo@2x.png" width="56" height="56" alt="' + n + '" style="display:block;border:0">'), '', ''))
    w('plantillas/etiqueta-placa.html', page('Plantilla de etiqueta y cubierta de placa de ' + n, placa(), '', ''))
    w('plantillas/rotulacion-terminal.html', page('Plantilla de rotulación de terminal de ' + n, terminal(), '', ''))
    w('plantillas/avatar-ejemplo.html', page('Avatar de ' + n, avatares(), '', ''))
if __name__ == '__main__':
    build_templates()
