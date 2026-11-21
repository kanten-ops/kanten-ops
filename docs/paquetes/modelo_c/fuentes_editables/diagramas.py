# Diagramas técnicos del paquete del modelo C, como SVG en línea para impresión (tinta sobre blanco).
INK = '#12262B'; TEAL = '#0B7A6F'; ORG = '#B23F0C'; GREY = '#8FA3A6'; LIGHT = '#EAF0F0'

def montaje():
    # Sección transversal: de izquierda (pared) a derecha (usuario)
    layers = [
        ('Pared o soporte', 'pintada, azulejo, madera o metal', '#D5DDDE', 90),
        ('Fijación', 'adhesivo industrial o tornillos', '#BCD6D2', 28),
        ('Separador antimetal', 'solo sobre metal (ferrita)', '#F2D9A8', 22),
        ('Placa o etiqueta NFC', 'NTAG 424 DNA', '#0B7A6F', 18),
        ('Cubierta', 'transparente, antimanipulación', '#CFE3F2', 26),
    ]
    x = 40; parts = []
    for i, (t, s, c, w) in enumerate(layers):
        parts.append('<rect x="%d" y="70" width="%d" height="170" fill="%s" stroke="%s" stroke-width="1.5"/>' % (x, w, c, INK))
        cx = x + w / 2
        ly = 40 if i % 2 == 0 else 280
        y1 = 70 if i % 2 == 0 else 240
        parts.append('<path d="M%.1f %d L%.1f %d" stroke="%s" stroke-width="1" fill="none"/>' % (cx, y1, cx, ly + (6 if i % 2 == 0 else -14), GREY))
        anchor = 'start' if i < 2 else 'start'
        tx = max(10, cx - 20)
        parts.append('<text x="%.1f" y="%d" font-size="12" font-weight="700" fill="%s">%s</text>' % (tx, ly, INK, t))
        parts.append('<text x="%.1f" y="%d" font-size="10.5" fill="#44595E">%s</text>' % (tx, ly + 14, s))
        x += w
    parts.append('<path d="M%d 150 L%d 150" stroke="%s" stroke-width="2.2" marker-end="url(#a)"/>' % (x + 70, x + 12, TEAL))
    parts.append('<text x="%d" y="140" font-size="11.5" font-weight="700" fill="%s">El móvil se acerca</text>' % (x + 20, TEAL))
    parts.append('<text x="%d" y="170" font-size="10.5" fill="#44595E">lectura de hasta 10 cm según NXP [V]</text>' % (x + 20))
    return ('<svg viewBox="0 0 620 300" role="img" aria-label="Sección de montaje en capas de una placa NFC">'
            '<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="%s"/></marker></defs>%s</svg>') % (TEAL, ''.join(parts))

def flujo():
    def box(x, y, w, h, title, lines, color=INK):
        s = '<rect x="%d" y="%d" width="%d" height="%d" rx="8" fill="#fff" stroke="%s" stroke-width="2"/>' % (x, y, w, h, color)
        s += '<text x="%d" y="%d" font-size="13" font-weight="700" fill="%s">%s</text>' % (x + 12, y + 24, INK, title)
        for i, l in enumerate(lines):
            s += '<text x="%d" y="%d" font-size="10.5" fill="#44595E">%s</text>' % (x + 12, y + 44 + i * 15, l)
        return s
    p = ''
    p += box(10, 40, 180, 130, 'Placa NFC', ['Genera un mensaje único', 'con contador que sube y', 'MAC de la etiqueta (CMAC)', '(no se puede falsificar)'], TEAL)
    p += box(230, 40, 190, 130, 'Móvil del trabajador', ['Lee el mensaje al tocar', 'Añade posición y hora', 'Firma con la clave de su', 'dispositivo'], INK)
    p += box(460, 40, 150, 130, 'Servidor', ['Verifica el MAC de la placa', 'Rechaza contador repetido', 'Encadena en el libro', 'de eventos (SHA-256)'], '#2455B8')
    p += '<path d="M192 105 L228 105" stroke="%s" stroke-width="2.2" marker-end="url(#b)"/>' % TEAL
    p += '<path d="M422 105 L458 105" stroke="%s" stroke-width="2.2" marker-end="url(#b)"/>' % INK
    p += '<text x="232" y="196" font-size="11" fill="%s" font-weight="700">Sin internet</text>' % ORG
    p += '<text x="232" y="212" font-size="10.5" fill="#44595E">El evento espera en una cola cifrada y se envía al volver la red.</text>'
    p += '<rect x="230" y="224" width="190" height="34" rx="6" fill="#FBE7DA" stroke="%s" stroke-width="1.2"/>' % ORG
    p += '<text x="240" y="245" font-size="10.5" fill="%s" font-weight="700">Cola cifrada del móvil</text>' % ORG
    p += '<path d="M325 172 L325 222" stroke="%s" stroke-width="1.5" stroke-dasharray="5 4" fill="none"/>' % ORG
    p += '<path d="M422 241 C 440 241 460 200 500 172" stroke="%s" stroke-width="1.5" stroke-dasharray="5 4" fill="none" marker-end="url(#b)"/>' % ORG
    return ('<svg viewBox="0 0 620 280" role="img" aria-label="Flujo del dato en el modelo C">'
            '<defs><marker id="b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="%s"/></marker></defs>%s</svg>') % (INK, p)

def plano():
    s = ''
    s += '<rect x="20" y="20" width="580" height="240" rx="4" fill="#fff" stroke="%s" stroke-width="3"/>' % INK
    # puerta en el muro izquierdo
    s += '<path d="M20 125 L20 185" stroke="#fff" stroke-width="5"/>'
    s += '<path d="M20 125 L20 185" stroke="%s" stroke-width="1.5" stroke-dasharray="4 3"/>' % GREY
    s += '<path d="M24 125 A56 56 0 0 1 80 181" fill="none" stroke="%s" stroke-width="1.2"/>' % GREY
    s += '<text x="92" y="172" font-size="11" font-weight="700" fill="%s">Puerta de acceso</text>' % INK
    # zonas
    s += '<line x1="310" y1="20" x2="310" y2="260" stroke="%s" stroke-width="1.5"/>' % INK
    s += '<line x1="310" y1="140" x2="600" y2="140" stroke="%s" stroke-width="1.5"/>' % INK
    for (x, y, t) in [(160, 52, 'Zona A: recepción'), (455, 52, 'Zona B: oficinas'), (455, 250, 'Zona C: baños y almacén')]:
        s += '<text x="%d" y="%d" font-size="11.5" fill="#44595E" text-anchor="middle">%s</text>' % (x, y, t)
    def tag(x, y, lab, col):
        return ('<circle cx="%d" cy="%d" r="11" fill="%s" stroke="%s" stroke-width="1.5"/>'
                '<text x="%d" y="%d" font-size="10.5" font-weight="700" fill="%s">%s</text>') % (x, y, col, INK, x + 16, y + 4, INK, lab)
    s += tag(52, 100, 'Entrada', TEAL)
    s += tag(52, 215, 'Salida', '#9FD6CE')
    s += tag(324, 100, 'Ronda 1', '#F2D9A8')
    s += tag(324, 200, 'Ronda 2', '#F2D9A8')
    s += '<text x="20" y="284" font-size="10.5" fill="#44595E">Plano esquemático, sin escala. Las placas van dentro del local y a la vista del trabajador, no desde la calle.</text>'
    s += '<text x="20" y="299" font-size="10.5" fill="#44595E">Entrada y salida son dos placas distintas.</text>'
    return '<svg viewBox="0 0 620 310" role="img" aria-label="Plano tipo de un centro con placas de entrada, salida y rondas">%s</svg>' % s

if __name__ == '__main__':
    import os
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'diagramas')
    for n, f in [('montaje', montaje), ('flujo', flujo), ('plano', plano)]:
        open(os.path.join(here, 'diagrama_%s.svg' % n), 'w', encoding='utf8').write(f())
    print('ok')
