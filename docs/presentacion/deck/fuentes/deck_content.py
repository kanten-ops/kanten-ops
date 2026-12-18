# -*- coding: utf-8 -*-
"""Contenido de las 28 diapositivas. Todo sale de OpskrOn_descripcion_ampliada.md."""
from deck_lib import *

DOC = REPO / 'docs'
DOS = DOC / 'dosier'
FOT = DOS / 'fotos'
IDN = DOC / 'presentacion' / 'identidad' / 'assets'
DIA = DOC / 'presentacion' / 'descripcion' / 'diagramas'
SVGPNG = WORK / 'svgpng'
LOGO_PNG = IDN / 'png' / 'logotipo-horizontal@2x.png'
LOGO_SVG = IDN / 'svg' / 'logotipo-horizontal.svg'
LOGO_INV_PNG = IDN / 'png' / 'logotipo-inverso@2x.png'
LOGO_INV_SVG = IDN / 'svg' / 'logotipo-inverso.svg'
SYM_PNG = IDN / 'png' / 'simbolo@2x.png'
SYM_SVG = IDN / 'svg' / 'simbolo.svg'
TOTAL = 28
Y0 = 140

def new(n, title, kicker, notes, ref):
    s = Slide(n, title, kicker, notes, ref)
    s.text(56, 24, 900, 20, kicker.upper(), size=12, color=TEAL, bold=True, lh=1.1, sp=0, spacing=1.2)
    s.text(56, 46, 1168, 76, title, size=28, bold=True, lh=1.15, sp=0, role='title')
    return s

def foot(s, right_limit=1224, left=56):
    s.rect(left, 676, right_limit - left, 1, fill=BORDER)
    s.text(left, 684, 700, 20, FOOT, size=11, color=GRAY, lh=1.2, sp=0)
    s.text(right_limit - 300, 684, 300, 20, f'OpskrOn, identidad provisional  ·  {s.n} / {TOTAL}', size=11, color=GRAY, align='r', lh=1.2, sp=0)

def svgpng(name):
    return SVGPNG / name

def bullets(items, size=13, sp=6, **kw):
    return [dict(t=i, bullet=True, size=size, sp=sp, **kw) for i in items]

def build_slides():
    S = []

    # ---------------------------------------------------------------- 1 portada
    s = Slide(1, 'OpskrOn: presentación ejecutiva detallada', 'Portada',
        'Presentación ejecutiva detallada de OpskrOn, preparada para directivos, inversores, clientes grandes y asesores jurídicos. '
        'OpskrOn será un servicio de evidencia verificable de presencia y de trabajo de campo: software en la nube, hardware, instalación y soporte. '
        'Antes de empezar conviene fijar dos ideas. Primera: hoy todo está en diseño y documentación, sin código, sin producto construido y sin clientes de pago. '
        'Segunda: el nombre y la identidad visual son provisionales y el nombre está pendiente de comprobación. '
        'Versión 0.1, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países.',
        'Descripción ampliada, cabecera y avisos de estado y de nombre (inicio del documento) y sección 1.')
    s.rect(667, 0, 613, 720, fill=BG1)
    s.img(667, 0, 613, 720, prep_image(IDN / 'img' / 'ejemplo_portada.jpg', 613, 720, (0.55, 0.5)),
          'Edificios de oficinas y un centro pequeño al anochecer. Imagen de ejemplo creada con IA.', cap=False)
    s.rect(1016, 676, 248, 28, fill=INK, r=6)
    s.text(1016, 676, 248, 28, AICAP, size=11.5, color=WHITE, align='c', anchor='m', lh=1.1, sp=0)
    s.logo(64, 56, 54, 'h', LOGO_PNG, LOGO_SVG)
    s.rect(64, 236, 96, 8, fill=TEAL, r=4)
    s.text(64, 262, 560, 190, 'Evidencia verificable de presencia y trabajo de campo', size=45, bold=True, lh=1.1, sp=0)
    s.text(64, 462, 530, 90, 'Presentación ejecutiva detallada. Hoy todo está en diseño y documentación: no hay código, producto ni clientes.',
           size=19, color=GRAY, lh=1.4, sp=0)
    s.text(64, 586, 540, 22, 'Versión 0.1  ·  borrador para revisión  ·  24 de noviembre de 2026', size=14, color=GRAY, lh=1.2, sp=0)
    chip(s, 64, 624, 196, 32, 'Identidad provisional', color=AMB, size=13)
    s.rect(64, 676, 560, 1, fill=BORDER)
    s.text(64, 684, 470, 20, FOOT, size=11, color=GRAY, lh=1.2, sp=0)
    s.text(534, 684, 90, 20, f'1 / {TOTAL}', size=11, color=GRAY, align='r', lh=1.2, sp=0)
    S.append(s)

    # ---------------------------------------------------------------- 2 estado real
    s = new(2, 'Hoy OpskrOn es diseño y documentación: no hay código, producto ni clientes', 'Estado real del producto',
        'Esta diapositiva dice sin rodeos dónde está OpskrOn. Todo lo que describe la presentación está escrito y revisado en papel. '
        'La palabra diseñado significa escrito y revisado en papel. La palabra implementado significa que funciona en un sistema real, algo que hoy no ocurre con ninguna pieza. '
        'Los 563 casos de prueba escritos para las seis líneas son diseño de pruebas, no resultados: ninguno se ha ejecutado. '
        'No hay hardware fabricado ni probado en campo, no hay clientes de pago ni piloto. Los clientes potenciales han pedido algo parecido, sobre todo para el registro de jornada y las suplencias, pero sin piloto eso es una señal cualitativa y no una medida. '
        'Sobre el nombre: OpskrOn y los nombres de las capas Flow, Pulse y Veritas están pendientes de comprobación. No se pudo consultar ningún registro oficial de marcas, la búsqueda preliminar encontró nombres cercanos en el mismo sector de software y un dominio idéntico con titular desconocido, y fuentes secundarias añaden una marca de ropa de París, una empresa china con un nombre casi idéntico, marcas japonesas de agar y la palabra común en alemán y neerlandés [R]. '
        'Por eso la presentación no usa símbolos de marca registrada y no afirma que el nombre esté libre. Antes de cualquier solicitud se encargará un informe profesional de anterioridades. '
        'Cómo leer las marcas: V es leído en una fuente oficial o primaria, R es fuente secundaria, NV es sin verificar o propuesta propia, y por definir marca una decisión pendiente.',
        'Descripción ampliada, aviso de estado, nota sobre el nombre, cómo leer la confianza de los datos y tabla de estado real de la sección 1. Cautela: ninguna cifra de esta diapositiva describe un hecho medido.')
    h = s.table(56, Y0, [262, 262, 240], ['Elemento', 'Diseñado', 'Implementado'], [
        ['Plan de negocio, modelo de seguridad y catálogo de reutilización', 'Sí', 'No aplica'],
        ['Seis paquetes de línea con 563 pruebas escritas', 'Sí', 'Ninguna prueba ejecutada'],
        ['Software, base de datos y aplicaciones', 'Sí, en papel', 'No'],
        ['Hardware: placas, terminales y PDAs', 'Referencias y guía de instalación', 'Nada fabricado ni probado en campo'],
        ['Clientes y pilotos', 'Plan de piloto escrito', 'Ninguno']], size=13.5, hsize=12.5, maxh=320)
    yb = Y0 + h + 22
    s.rect(56, yb, 764, 78, fill=TEAL, r=8)
    s.text(76, yb, 724, 78, 'Cualquier demostración que se enseñe hoy es una maqueta ilustrativa. Las 563 pruebas escritas son diseño de pruebas, no resultados.',
           size=16, bold=True, color=WHITE, anchor='m', lh=1.3, sp=0)
    s.text(56, yb + 92, 764, 60, 'La demanda citada por clientes potenciales, sobre todo para registro de jornada y suplencias, es una señal cualitativa y no una medida: no hay piloto.',
           size=13.5, color=GRAY, lh=1.35, sp=0)
    card(s, 852, Y0, 372, 262, 'Nombre pendiente de comprobación',
         ['OpskrOn, Flow, Pulse y Veritas no se han podido contrastar con ningún registro oficial de marcas. Hay nombres cercanos en software, una marca de ropa en París, una empresa china de nombre casi idéntico y la palabra común en alemán y neerlandés [R].',
          'Sin símbolos de marca registrada. Se encargará un informe de anterioridades.'],
         accent=AMB, fill=AMB_BG, hh=26, hsize=15, bsize=13, sp=6)
    s.rect(852, Y0 + 278, 372, 188, fill=WHITE, line=BORDER, r=8)
    s.text(868, Y0 + 290, 340, 22, 'Cómo leer las marcas', size=15, bold=True, lh=1.2, sp=0)
    s.text(868, Y0 + 318, 344, 140, [
        '[V] leído en una fuente oficial o primaria',
        '[R] fuente secundaria',
        '[NV] sin verificar o propuesta propia',
        '[por definir] decisión pendiente',
        dict(t='Los datos sin marca describen el diseño de OpskrOn, no un hecho del mundo.', size=12, color=GRAY)], size=13, sp=6)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 3 problema
    s = new(3, 'En campo hay que demostrar quién estuvo y qué hizo, y el papel y el fichaje genérico no bastan', 'El problema en campo',
        'El problema aparece donde el trabajo ocurre fuera de una oficina con ordenador fijo y alguien necesita fiarse de lo que ocurrió. '
        'Cinco ejemplos de campo. Limpieza multicentro: muchos centros pequeños, poca gente en cada uno y desplazamientos durante la jornada, sin ordenador y a veces sin cobertura. '
        'Vigilancia y rondas: el cliente final exige saber que un vigilante pasó por cada punto, en orden y dentro de una ventana horaria. '
        'Mantenimiento reglamentario, por ejemplo ascensores y puertas automáticas: cada revisión debe quedar registrada. Es un sector que estamos validando con empresas reales; OpskrOn no sustituye su software técnico, no certifica el cumplimiento de la norma y no hace diagnóstico. '
        'Suplencias urgentes: debe quedar registrado quién autorizó a la persona y hasta cuándo puede entrar. '
        'Obra con subcontratas: el contratista principal debe saber quién está dentro y con qué permiso. '
        'Una empresa de servicios debe demostrar a sus trabajadores, a su cliente final y a la Inspección que alguien estuvo en un sitio y cumplió una tarea. '
        'El registro de jornada es obligatorio desde 2019, con el texto vigente del artículo 34.9 del Estatuto de los Trabajadores leído en el BOE. '
        'Según las fuentes secundarias consultadas, el fichaje genérico se apoya sobre todo en GPS, dirección IP o reconocimiento facial, y la queja más repetida es que la geolocalización falla.',
        'Descripción ampliada, secciones 1, 2.2 y 4.2. Cautela: la demanda de clientes potenciales es cualitativa; el dato de fichaje genérico es de fuente secundaria.')
    cards = [
        ('Limpieza multicentro', 'Muchos centros pequeños, equipos de pocas personas que se desplazan, sin ordenador y a veces sin cobertura. Hay que registrar la jornada y enseñar al cliente que el servicio se prestó.'),
        ('Vigilancia y rondas', 'El cliente final exige saber que un vigilante pasó por cada punto, en orden y dentro de una ventana horaria. Un papel firmado después no convence.'),
        ('Mantenimiento reglamentario', 'Las empresas que mantienen instalaciones de terceros, como ascensores o puertas automáticas, deben dejar registro de cada revisión. Es un sector que queremos validar con empresas reales: hoy no afirmamos competencia en él.'),
        ('Suplencias urgentes', 'Una residencia cubre un turno en pocas horas con alguien que no está en el sistema. Debe quedar quién lo autorizó y hasta cuándo puede entrar.'),
        ('Obra con subcontratas', 'Varias empresas comparten un recinto. El contratista principal debe saber quién está dentro y con qué permiso.')]
    cw = 224
    for i, (hd, bd) in enumerate(cards):
        card(s, 56 + i * (cw + 12), Y0, cw, 262, hd, bd, accent=TEAL, hh=48, hsize=14.5, bsize=13, lh=1.36)
    yy = Y0 + 262 + 18
    s.rect(56, yy, 380, 214, fill=TEAL_BG, line=TEAL, r=8)
    s.text(74, yy + 12, 344, 24, 'Quién pide la evidencia', size=16, bold=True, color=TEAL, lh=1.2, sp=0)
    s.text(74, yy + 46, 344, 150, bullets(['A sus trabajadores', 'A su cliente final', 'A la Inspección', 'Que alguien estuvo en un sitio y cumplió una tarea'], size=15, sp=8), size=15)
    card(s, 448, yy, 424, 214, 'Registro de jornada obligatorio',
         ['Desde 2019, con el texto vigente del artículo 34.9 del Estatuto de los Trabajadores leído en el BOE [V].',
          'Registro diario con la hora de inicio y fin de cada persona.'], accent=BLUE, hh=26, bsize=13.5, sp=8)
    card(s, 884, yy, 340, 214, 'Fichaje genérico',
         ['Se apoya sobre todo en GPS, dirección IP o reconocimiento facial, y la geolocalización falla [R].'], accent=AMB, hh=26, bsize=13.5, sp=8)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 4 qué es
    s = new(4, 'OpskrOn convierte cada entrada, ronda, orden o visita en un evento verificable', 'Qué es OpskrOn',
        'OpskrOn será un servicio de evidencia verificable de presencia y de trabajo de campo. Combina software en la nube, hardware, instalación y soporte. '
        'La idea en una frase: cada entrada, salida, ronda, orden de trabajo o visita se convierte en un evento con hora, lugar, dispositivo, persona y un nivel de garantía que dice cuánto lo respalda y por qué. '
        'Los eventos entran en un libro de solo inserción, de modo que cualquier alteración posterior se puede detectar. '
        'OpskrOn no declara que una persona estuvo en un sitio: presenta evidencia de presencia con un grado y unos motivos, y una persona decide qué hacer con ella. '
        'El libro demuestra integridad, es decir, que un dispositivo registrado emitió un evento en ese orden y que nadie lo modificó después. No demuestra por sí solo quién sostenía el dispositivo ni dónde estaba. '
        'Es un producto genérico y configurable: la limpieza multicentro es el primer caso de validación, no el límite del alcance. '
        'Si OpskrOn comercializará hardware propio o de reventa es una decisión por definir.',
        'Descripción ampliada, secciones 1, 2.1 y 2.4. Cautela: hardware, marca y condiciones de oferta están por definir.')
    s.text(56, Y0, 700, 56, 'Un evento verificable es un registro con hora, lugar, dispositivo, persona y un nivel de garantía que dice cuánto lo respalda y por qué.', size=17, bold=True, lh=1.35, sp=0)
    labs = ['Hora', 'Lugar', 'Dispositivo', 'Persona', 'Garantía G1 a G5']
    xs = 56
    for i, l in enumerate(labs):
        w_ = 150 if i == 4 else 112
        chip(s, xs, Y0 + 72, w_, 32, l, color=TEAL, fill=TEAL_BG, size=12.5)
        xs += w_ + 10
    cc = [('Qué es', 'Software en la nube para empresas, hardware, instalación y soporte, en seis líneas y ocho modelos de captura.'),
          ('Qué entrega', 'Evidencia de presencia con un grado y unos motivos. Una persona decide qué hacer con ella.'),
          ('Integridad, no autenticidad', 'El libro demuestra que nadie lo alteró después. No prueba por sí solo quién sostenía el dispositivo.'),
          ('Producto genérico', 'La limpieza multicentro es el primer caso de validación, no el límite del alcance.')]
    for i, (hd, bd) in enumerate(cc):
        card(s, 56 + (i % 2) * 346, Y0 + 124 + (i // 2) * 168, 334, 156, hd, bd, accent=[TEAL, BLUE, AMB, TEAL][i], hh=26, bsize=13.5, sp=4)
    s.img(776, Y0, 448, 252, prep_image(FOT / 'modelo_c_placa_nfc.jpg', 448, 252),
          'Una mano acerca un móvil a una placa NFC fijada junto a la puerta de un centro. Imagen de ejemplo creada con IA.')
    s.rect(776, Y0 + 290, 448, 188, fill=INK, r=8)
    s.text(796, Y0 + 290, 408, 188, 'OpskrOn no declara que una persona estuvo en un sitio. Presenta evidencia de presencia con un grado y unos motivos.',
           size=18, bold=True, color=WHITE, anchor='m', lh=1.35, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 5 diferenciación
    s = new(5, 'La propuesta es evidencia con grado visible, sin ordenador fijo por sede y con trabajo sin red', 'Propuesta de valor y diferenciación',
        'La propuesta no es un fichaje más. Es evidencia con nivel de garantía visible, sin ordenador fijo en cada sede y con trabajo sin conexión, en un único producto. Se apoya en siete rasgos: nivel de garantía por evento, alternativas al móvil personal, calidad del tiempo sin red, registrar y marcar antes que bloquear, verificador exterior del libro, configuración sin código y producto genérico. '
        'Frente al fichaje genérico, la diferencia que OpskrOn puede sostener es de método: el fichaje genérico responde sobre todo a quién con una credencial y a dónde con la posición del móvil, mientras que OpskrOn separa quién, dónde y cuándo y pide factores distintos para cada uno. La posición del móvil es un indicio y no una medida. '
        'Cautela comercial: el plan no encontró, en las búsquedas hechas, un producto que combine nivel de garantía, trabajo sin red, placa por centro y configuración por línea, pero eso es una ausencia en esas búsquedas y no una prueba de que no exista [NV], y las piezas sueltas ya se anuncian: FacilityApps junta NFC, QR, GPS, terminal, trabajo sin red y listas [R], TimeTac junta NFC, trabajo sin red, ISO 27001 y DATEV [V] y Kronjop declara hash encadenado y sello RFC 3161 [R]. Por eso OpskrOn no presenta una tabla de competidores. '
        'Sin red y NFC no diferencian por sí solos, y el libro inmutable tampoco: lo que se propone como diferencia es la calidad del tiempo, el ancla firmada y un verificador que ejecuta un tercero, hoy por publicar y probar.',
        'Descripción ampliada, secciones 4.1, 4.2 y 4.3. Cautela: la ausencia de competidores en las búsquedas es NV.')
    rasgos = [('Nivel de garantía por evento', 'Cada evento declara G1 a G5, puntuación, motivos y versión de reglas, y se puede recalcular.'),
              ('Sin depender solo del móvil', 'Terminal con tarjeta, PDA, puente de cuadrilla y fichaje asistido, este con reserva normativa.'),
              ('Calidad del tiempo sin red', 'Otros ya ofrecen sin red [R]. Diferencia: tiempo marcado y ancla firmada.'),
              ('Registrar y marcar antes que bloquear', 'Las anomalías abren revisión humana y nunca declaran un fraude por sí solas.'),
              ('Verificador exterior del libro', 'Hash y sello ya los declara Kronjop [R]. La diferencia: un verificador que ejecuta un tercero.'),
              ('Configurable sin código', 'Plataforma, cliente y sede, con plantillas versionadas que el cliente modifica.'),
              ('Producto genérico', 'Vocabulario neutro (sede, zona, trabajador, evento) y métodos de presencia intercambiables.')]
    for i, (hd, bd) in enumerate(rasgos):
        y_ = Y0 + i * 69
        badge(s, 56, y_ + 6, 30, str(i + 1))
        s.text(100, y_, 660, 62, [dict(t=hd, bold=True, size=15, sp=1), dict(t=bd, size=13, color=GRAY)], lh=1.28, sp=2)
    card(s, 800, Y0, 424, 310, 'Frente al fichaje genérico',
         ['El genérico responde sobre todo a quién con una credencial y a dónde con la posición del móvil [R].',
          'OpskrOn separa quién, dónde y cuándo, y pide factores distintos para cada uno.',
          'La posición del móvil es un indicio, no una medida: se toma solo en el instante del evento.'], accent=TEAL, hh=26, bsize=15, sp=10)
    card(s, 800, Y0 + 326, 424, 170, 'Cautela comercial',
         ['No se encontró un producto con esta combinación en las búsquedas hechas [NV], pero las piezas sueltas ya se anuncian (FacilityApps, TimeTac, Kronjop). Sin tabla de competidores.'],
         accent=AMB, fill=AMB_BG, hh=26, bsize=14.5, sp=4)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 6 recorrido
    s = new(6, 'Un toque se convierte en evidencia en cinco pasos, con red y sin ella', 'Recorrido de un evento, del toque al informe',
        'El recorrido tiene cinco pasos. Uno: el trabajador acerca el móvil a la placa NFC. Dos: el móvil lee el mensaje con contador y código de autenticación, añade posición, hora y la firma de su propio dispositivo. Tres: el servidor valida la firma, el código y el contador, calcula el nivel y la puntuación. Cuatro: el libro añade el evento con el hash del anterior, y solo se puede añadir. Cinco: cada lote se agrupa y se sella fuera del proveedor principal. '
        'Sin conexión, el evento espera en una cola cifrada del móvil con su hora estimada a partir de un ancla firmada, y se envía al volver la red con reintentos idempotentes. Una puntuación baja abre una revisión humana y nunca una sanción automática. Una corrección es un evento nuevo con autor y motivo: nada se edita ni se borra. '
        'Qué demuestra cada paso: los pasos uno y dos, presencia física con un grado de garantía según el método; el paso tres, que se rechazan dispositivos no registrados o revocados y contadores repetidos; el paso cuatro, integridad, que no es lo mismo que saber quién sostenía el dispositivo; el paso cinco, que el lote existía antes de cierta hora, no la hora de cada toque.',
        'Descripción ampliada, sección 7.4 y diagrama recorrido_evento. Todo es diseño, sin implementar.')
    def step_box(x, y, w, h, n_, hd, bd, col=TEAL, fill=WHITE, dash=False):
        s.rect(x, y, w, h, fill=fill, line=col, lw=1.5, r=8, dash=dash)
        if n_:
            badge(s, x + 12, y + 12, 28, n_, fill=col, size=13)
            s.text(x + 48, y + 10, w - 58, 32, hd, size=17, bold=True, anchor='m', lh=1.1, sp=0)
        else:
            s.text(x + 14, y + 10, w - 28, 32, hd, size=17, bold=True, anchor='m', lh=1.1, sp=0)
        s.text(x + 14, y + 50, w - 28, h - 56, bd, size=14, lh=1.32, sp=0)
    s.text(56, Y0 - 2, 400, 18, 'CON RED', size=11.5, bold=True, color=TEAL, lh=1.2, sp=0, spacing=1)
    c5 = [('1', 'Toque', 'El trabajador acerca el móvil a la placa NFC.'),
          ('2', 'Móvil', 'Lee el mensaje con contador y código, y añade posición, hora y la firma del dispositivo.'),
          ('3', 'Servidor', 'Valida firma, código y contador. Calcula nivel y puntuación.'),
          ('4', 'Libro', 'Añade el evento con el hash del anterior. Solo se puede añadir.'),
          ('5', 'Sello', 'Cada lote se agrupa y se sella fuera del proveedor principal.')]
    for i, (n_, hd, bd) in enumerate(c5):
        x_ = 56 + i * 239
        step_box(x_, Y0 + 22, 212, 176, n_, hd, bd)
        if i < 4:
            s.text(x_ + 212, Y0 + 90, 27, 30, '→', size=22, bold=True, color=TEAL, align='c', anchor='m', lh=1, sp=0)
    s.text(56, Y0 + 214, 400, 18, 'SIN RED', size=11.5, bold=True, color=ACC, lh=1.2, sp=0, spacing=1)
    c4 = [('Ancla de hora', 'Hora firmada por el servidor y contador monótono del dispositivo.', BLUE, WHITE, False),
          ('Cola cifrada', 'El evento espera en el móvil con su hora estimada y la calidad marcada.', ACC, ACC_BG, True),
          ('Revisión humana', 'Una puntuación baja abre revisión. Nunca una sanción automática.', AMB, WHITE, False),
          ('Corrección', 'Un evento nuevo con autor y motivo. Nada se edita ni se borra.', TEAL, WHITE, False)]
    for i, (hd, bd, col, fl, ds) in enumerate(c4):
        x_ = 56 + i * (271 + 28)
        step_box(x_, Y0 + 236, 271, 118, None, hd, bd, col=col, fill=fl, dash=ds)
        if i < 3:
            s.text(x_ + 271, Y0 + 276, 28, 30, '→', size=22, bold=True, color=ACC if i == 0 else GRAY, align='c', anchor='m', lh=1, sp=0)
    s.rect(56, Y0 + 368, 1168, 128, fill=TEAL_BG, line=TEAL, r=8)
    s.text(76, Y0 + 374, 1128, 118, [dict(t='QUÉ DEMUESTRA CADA PASO', size=11.5, bold=True, color=TEAL, sp=6)] + bullets([
        'Pasos 1 y 2: presencia física con un grado de garantía según el método.',
        'Paso 3: se rechazan dispositivos no registrados o revocados y contadores repetidos.',
        'Paso 4: integridad. No demuestra quién sostenía el dispositivo ni dónde estaba.',
        'Paso 5: el lote existía antes de cierta hora, no la hora de cada toque.'], size=14, sp=3), size=14, lh=1.3, sp=3)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 7 arquitectura de oferta
    s = new(7, 'Propuesta: una tabla de equivalencias ordena capas, líneas, modelos, garantías y planes', 'Arquitectura de oferta',
        'Hoy conviven cuatro vocabularios en la documentación: las capas Flow, Pulse y Veritas, las líneas L1 a L6, los niveles de garantía G1 a G5 y los planes Esencial, Reforzado y Crítico. A eso se suman los niveles comerciales de hardware del Blueprint, que usan la palabra Crítico con otro significado. Una auditoría de coherencia detectó que ningún documento los cruza. '
        'La tabla es una PROPUESTA pendiente de aprobación: ningún documento del repositorio la ha aprobado y su adopción exige la decisión del propietario, la actualización de las instrucciones del proyecto y la revisión de los textos públicos. '
        'Reglas de lectura: los planes agrupan niveles de garantía y se aplican por zona, no por cliente; una oficina puede estar en Esencial y una zona de caja en Reforzado. Los niveles de hardware pasan a ser el paquete físico del plan y se propone renombrarlos, por ejemplo Básico, Industrial y Gestionado, para que Crítico designe solo el plan y el grado G5. '
        'El libro inmutable pertenece a Veritas según el documento de marca y al Core según el Blueprint: es una decisión abierta que esta propuesta no resuelve. Los precios del plan de negocio no figuran aquí y están por definir.',
        'Descripción ampliada, sección 5 y diagrama arquitectura_oferta. Cautela: todo el contenido es PROPUESTA sin aprobar.')
    chip(s, 56, Y0 - 4, 310, 30, 'PROPUESTA pendiente de aprobación', color=ACC, fill=ACC_BG, size=12.5)
    s.text(384, Y0 - 4, 840, 30, 'Cada zona de un cliente combina modelos. El grado mínimo se configura por zona.', size=14, color=GRAY, anchor='m', lh=1.2, sp=0)
    LX, CX, CWD = 56, 190, 1034
    def rowlab(y, h, a_, b_=''):
        s.text(LX, y, 126, h, [dict(t=a_, size=11.5, bold=True, color=TEAL, sp=1)] + ([dict(t=b_, size=11, color=GRAY)] if b_ else []), anchor='m', lh=1.15, sp=1)
    rowlab(Y0 + 36, 92, 'PLANES', 'por zona')
    pl = [('Esencial', 'G1 a G2', 'A QR fijo. Sin hardware de OpskrOn.', 'B QR rotativo es G3: excepción.', TEAL),
          ('Reforzado', 'G3 a G4', 'B, C, D, G y H.', 'Placas NFC por sede, tablet o terminal fijo.', BLUE),
          ('Crítico', 'G5', 'E y F sumados a C, D o H.', 'Terminales gestionados y sello externo.', ACC)]
    for i, (nm, g, l1, l2, col) in enumerate(pl):
        x_ = CX + i * 351
        s.rect(x_, Y0 + 36, 332, 92, fill=WHITE, line=col, lw=2, r=8)
        s.text(x_ + 14, Y0 + 40, 304, 86, [dict(t=f'{nm} · {g}', size=17, bold=True, color=col, sp=3), dict(t=l1, size=13.5, sp=1), dict(t=l2, size=13.5, color=GRAY)], lh=1.25, sp=1, anchor='m')
    rowlab(Y0 + 140, 54, 'MODELOS', 'cómo se capta')
    ms = [('A', 'G1', 'QR fijo'), ('B', 'G3', 'QR cambia'), ('C', 'G4', 'Placa NFC'), ('D', 'G4', 'Terminal'), ('G', 'G3', 'Puente'), ('H', 'G4', 'PDA'), ('E', 'G5', 'Ancla local'), ('F', 'suma', 'Señales')]
    for i, (l, g, nm) in enumerate(ms):
        x_ = CX + i * ((CWD - 7 * 8) / 8 + 8)
        s.rect(x_, Y0 + 140, (CWD - 56) / 8, 54, fill=BG1, line=BORDER, r=6)
        s.text(x_, Y0 + 140, (CWD - 56) / 8, 54, [dict(t=f'{l} · {g}', size=14, bold=True, sp=1), dict(t=nm, size=12.5, color=GRAY)], align='c', anchor='m', lh=1.15, sp=1)
    rowlab(Y0 + 206, 84, 'LÍNEAS', 'lo que se vende')
    ls_ = [('L1', 'Presencia y jornada'), ('L2', 'Rondas y puntos de control'), ('L3', 'Órdenes y mantenimiento'), ('L4', 'Turnos y cuadrantes'), ('L5', 'Visitantes y accesos'), ('L6', 'Seguridad y emergencias')]
    lw_ = (CWD - 5 * 10) / 6
    for i, (c, nm) in enumerate(ls_):
        x_ = CX + i * (lw_ + 10)
        l6 = (c == 'L6')
        s.rect(x_, Y0 + 206, lw_, 84, fill=ACC_BG if l6 else BG1, line=ACC if l6 else BORDER, lw=1.5 if l6 else 1, r=6, dash=l6)
        s.text(x_ + 4, Y0 + 206, lw_ - 8, 84, [dict(t=c, size=15, bold=True, color=ACC if l6 else INK, sp=1), dict(t=nm, size=13), dict(t='desactivada por defecto', size=11.5, color=ACC)] if l6 else [dict(t=c, size=15, bold=True, sp=1), dict(t=nm, size=13)], align='c', anchor='m', lh=1.15, sp=1)
    rowlab(Y0 + 302, 60, 'CAPAS', 'arquitectura de marca')
    for i, (nm, ds) in enumerate([('Flow', 'Operativo, L1 a L5'), ('Pulse', 'Vistas en vivo y alertas'), ('Veritas', 'Libro, firmas, actas y auditoría')]):
        x_ = CX + i * 351
        s.rect(x_, Y0 + 302, 332, 60, fill=BG1, line=BORDER, r=6)
        s.text(x_, Y0 + 302, 332, 60, [dict(t=nm, size=15, bold=True, sp=1), dict(t=ds, size=13, color=GRAY)], align='c', anchor='m', lh=1.15, sp=1)
    rowlab(Y0 + 374, 52, 'MOTOR COMÚN')
    s.rect(CX, Y0 + 374, CWD, 52, fill=TEAL, r=6)
    s.text(CX + 12, Y0 + 374, CWD - 24, 52, 'Aislamiento entre clientes, dispositivos registrados, libro de solo inserción, cola sin red y política en tres niveles.', size=13.5, color=WHITE, bold=True, align='c', anchor='m', lh=1.25, sp=0)
    s.text(56, Y0 + 442, 1168, 52, 'El libro inmutable se asigna a Veritas en el documento de marca y a Core en el Blueprint: decisión abierta. Los precios del plan de negocio no figuran aquí [por definir]. Crítico designa solo el plan y el grado G5: se propone renombrar los niveles de hardware.',
           size=13.5, color=GRAY, lh=1.35, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 8 seis líneas
    s = new(8, 'Seis líneas se activan por separado, y la sexta nace desactivada', 'Las seis líneas de un vistazo',
        'Una línea es un servicio que se vende y se activa por separado. Todas comparten el mismo motor: aislamiento entre clientes, dispositivos registrados, libro de eventos de solo inserción, cola sin red, motor de política y alertas. '
        'L1 Presencia y jornada es la línea que produce evidencia de presencia y define el plan. L2 Rondas y puntos de control reutiliza la misma placa. L3 Órdenes y mantenimiento genera actas firmadas. L4 Turnos y cuadrantes cruza lo planificado con los fichajes sin bloquear. L5 Visitantes y accesos incluye pases temporales de 1 a 24 horas. L6 Seguridad y emergencias está desactivada por defecto y no se vende por grado, porque los grados miden presencia y no la fiabilidad de una alerta. '
        'Cada línea tiene un paquete de documentación y ninguna está construida. Los 563 casos de prueba escritos para las seis líneas son diseño de pruebas, no resultados. El reparto por capas y el hecho de que L2 a L5 hereden el grado de L1 son parte de la propuesta de equivalencias.',
        'Descripción ampliada, secciones 5 y 6. Cautela: ninguna línea está construida; el reparto por capas es propuesta.')
    lines = [('L1', 'Presencia y jornada', 'Entradas y salidas como eventos verificables. Es la línea que define el plan.', 'Flow, vistas en vivo en Pulse', 'Se vende por grado, por zona', TEAL),
             ('L2', 'Rondas y puntos de control', 'Rutas con orden y ventanas, y avisos si una ronda no ocurre.', 'Flow, alertas en Pulse', 'Por grado, por punto. Reutiliza la placa de L1', TEAL),
             ('L3', 'Órdenes y mantenimiento', 'Órdenes con acta firmada, fotos y manuales sin red.', 'Flow, actas firmadas en Veritas', 'Hereda el grado de L1', TEAL),
             ('L4', 'Turnos y cuadrantes', 'Cuadrantes versionados con avisos orientativos que no bloquean.', 'Flow', 'Hereda el grado de L1', TEAL),
             ('L5', 'Visitantes y accesos', 'Visitas y pases temporales de 1 a 24 horas.', 'Flow', 'Hereda el grado de L1', TEAL),
             ('L6', 'Seguridad y emergencias', 'Apoyo al trabajador solitario. Desactivada por defecto.', 'Flow y Pulse', 'No se vende por grado', ACC)]
    cw, ch = 376, 224
    for i, (c, nm, ds, cap, gr, col) in enumerate(lines):
        x_, y_ = 56 + (i % 3) * (cw + 20), Y0 + (i // 3) * (ch + 14)
        s.rect(x_, y_, cw, ch, fill=ACC_BG if col == ACC else WHITE, line=col if col == ACC else BORDER, lw=1.5 if col == ACC else 1, r=8, dash=(col == ACC))
        badge(s, x_ + 16, y_ + 16, 40, c, fill=col, size=14)
        s.text(x_ + 68, y_ + 14, cw - 84, 46, nm, size=17, bold=True, anchor='m', lh=1.2, sp=0)
        s.text(x_ + 16, y_ + 70, cw - 32, 54, ds, size=13.5, lh=1.35, sp=0)
        s.text(x_ + 16, y_ + 128, cw - 32, 68, [dict(t='**Capa.** ' + cap, size=12.5, color=GRAY, sp=3), dict(t='**Grado.** ' + gr, size=12.5, color=GRAY)], lh=1.25, sp=3)
    s.text(56, Y0 + 2 * ch + 24, 1168, 40, 'Motor común: aislamiento entre clientes, dispositivos registrados, libro de solo inserción, cola sin red y política en tres niveles. Ninguna línea está construida.',
           size=13, color=GRAY, lh=1.35, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 9 a 14 líneas
    def line_slide(n, code, title, notes, ref, blocks, image, alt, key_head, key_body, key_color=TEAL, photo=None):
        s = new(n, title, f'{code} · línea de servicio', notes, ref)
        labels = ['Qué hace', 'Quién la usa', 'Qué la hace segura', 'Sus límites']
        cols = [TEAL, BLUE, TEAL, ACC]
        y_ = Y0
        for lb, txt, col in zip(labels, blocks, cols):
            hbl = 118
            s.rect(56, y_, 4, hbl - 8, fill=col)
            s.text(72, y_ - 2, 640, 18, lb.upper(), size=11.5, bold=True, color=col, lh=1.2, sp=0, spacing=0.8)
            s.text(72, y_ + 17, 646, hbl - 24, txt, size=13.5, lh=1.32, sp=0)
            y_ += hbl + 6
        if image:
            s.img(748, Y0, 476, 268, image, alt)
            ky = Y0 + 268 + 26
            kh = 604 + 0 - ky + 36
        else:
            ky = Y0; kh = 0
        return s, ky

    # L1
    s, ky = line_slide(9, 'L1 Presencia y jornada', 'L1 convierte cada entrada y salida en un evento verificable y define el plan',
        'L1 convierte cada entrada y salida en un evento verificable. Empareja entradas y salidas, admite pausas configurables y una regla de desplazamiento entre sedes, y avisa de las entradas sin salida. Incluye puntuación de confianza con motivos y cola de revisión, correcciones por adición con autor y motivo, portal del trabajador, texto informativo versionado con aceptación, exportación del registro y paquete verificable para la Inspección, y gestión de dispositivos con revocación. Incluye también el alta de trabajadores temporales con caducidad y autorizante registrado. '
        'La usan el operario, el supervisor, el dispatcher y el administrador, con vistas de solo lectura para la representación de los trabajadores y el auditor temporal. '
        'Seguridad: firma de dispositivo en cada evento, validación en el servidor del código de la placa y de su contador, hash calculado en el servidor, hora con calidad marcada, reglas de anomalía y revisión humana de lo dudoso. '
        'Límites: no calcula salarios, pluses, horas extra ni cotizaciones; no usa biometría, no sigue la posición de forma continua y no toma foto ni vídeo en cada fichaje. Una amenaza persiste hasta el grado más alto, el compañero que ficha por otro, y el producto la detecta con reglas y no la elimina. En iPhone el nivel es inferior mientras no exista contenedor nativo. Está diseñada y no construida.',
        'Descripción ampliada, sección 6.1 y diagrama de flujo de L1 del paquete de línea. Cautela: diseño sin implementar.',
        ['Empareja entradas y salidas, admite pausas y desplazamientos entre sedes, avisa de entradas sin salida y puntúa la confianza con motivos. Corrige solo por adición, con autor y motivo, y exporta el registro y un paquete verificable para la Inspección.',
         'El operario ficha y consulta su registro. El supervisor resuelve entradas sin salida y el administrador configura sedes y política sin escribir código. La representación de los trabajadores y el auditor temporal tienen vistas de solo lectura.',
         'Firma de dispositivo en cada evento, validación en el servidor del código de la placa y de su contador, hash calculado en el servidor, hora con calidad marcada y revisión humana de lo dudoso.',
         'No calcula salarios, horas extra ni cotizaciones. Sin biometría, sin seguimiento continuo y sin foto en cada fichaje. En iPhone el nivel es inferior mientras no exista contenedor nativo.'],
        prep_image(DOS / '02_presencia.jpg', 476, 268), 'Ilustración isométrica de un terminal de pared que lee una tarjeta personal. Imagen de ejemplo creada con IA.',
        '', '')
    card(s, 748, ky, 476, 152, 'Amenaza que persiste hasta el grado más alto', 'El compañero que ficha por otro. OpskrOn la dificulta y la detecta con reglas, y abre una revisión humana. No la elimina.', accent=ACC, fill=ACC_BG, hh=26, hsize=15, bsize=13.5, sp=4)
    foot(s); S.append(s)

    # L2
    s, ky = line_slide(10, 'L2 Rondas y puntos de control', 'L2 compara cada ronda con lo planificado y avisa cuando algo no ocurre',
        'L2 define rutas de puntos de control con orden, ventanas de tiempo y tiempos mínimos y máximos entre puntos. El trabajador toca una placa en cada punto, el sistema compara lo ocurrido con lo planificado y avisa cuando una ronda no empieza, se interrumpe, se hace tarde o va en ráfaga. Cada punto puede pedir foto, lista de comprobación o lectura numérica. El informe de ronda para el cliente final lleva una huella verificable. '
        'La usan vigilantes, técnicos de mantenimiento preventivo, personal de limpieza con rondas por zona y operadores de facility. '
        'Seguridad: reutiliza la placa del modelo C con contador y código de autenticación validados en el servidor, y el evaluador de plazos corre en el servidor, de modo que una ronda no iniciada abre un aviso aunque el móvil no conecte. '
        'Límites: no es una central receptora de alarmas ni un servicio de vigilancia, y no garantiza que alguien responda a tiempo. La Ley 5/2014 de Seguridad Privada puede afectar a las rondas de vigilancia y la frontera sobre quién puede activar la plantilla de vigilancia exige revisión jurídica antes de ofrecerla. No hay seguimiento continuo ni ranking individual. La retención de la evidencia de ronda está por definir.',
        'Descripción ampliada, sección 6.2 y diagrama de flujo de ronda de L2. Cautela: revisión jurídica pendiente sobre la Ley 5/2014; diseño sin implementar.',
        ['Rutas con orden, ventanas y tiempos mínimos y máximos. El trabajador toca una placa en cada punto y el sistema avisa si una ronda no empieza, se interrumpe, llega tarde o va en ráfaga. El informe al cliente final lleva una huella verificable.',
         'Vigilantes, técnicos de preventivo, limpieza por zonas y operadores de facility. El supervisor ve las rondas en vivo, el dispatcher reasigna las no atendidas y el administrador diseña rutas y destinatarios.',
         'Reutiliza la placa del modelo C, con contador y código validados en el servidor. El evaluador de plazos corre en el servidor: una ronda no iniciada abre aviso aunque el móvil no conecte.',
         'No es una central receptora ni un servicio de vigilancia, y no garantiza que alguien responda a tiempo. Sin seguimiento continuo ni ranking individual. Retención de la evidencia [por definir].'],
        prep_image(FOT / 'dosier_rondas.jpg', 476, 268), 'Una mano acerca el móvil a una placa NFC en la pared de un pasillo. Imagen de ejemplo creada con IA.', '', '')
    card(s, 748, ky, 476, 152, 'Revisión jurídica antes de ofrecerla', 'La Ley 5/2014 de Seguridad Privada puede afectar a las rondas de vigilancia. La frontera sobre quién puede activar la plantilla de vigilancia exige revisión jurídica.', accent=ACC, fill=ACC_BG, hh=26, hsize=15, bsize=13.5, sp=4)
    foot(s); S.append(s)

    # L3
    s, ky = line_slide(11, 'L3 Órdenes y mantenimiento', 'L3 cierra cada orden con un acta firmada y una cualificación comprobada',
        'L3 gestiona órdenes correctivas, preventivas, de inspección y de seguimiento, sin costes. Una orden recorre nueve estados con puertas validadas en el servidor, y la asignación depende de la sede y de la cualificación. La ejecución se guía con una tarjeta de acción única, fotos con marcadores, mediciones y una calculadora de dosificación. Los activos se identifican con QR o placa NFC, y los manuales se descargan cifrados con su huella SHA-256 comprobada. Los pasos se leen en voz alta, solo lectura. Al cerrar se genera un acta PDF firmada, con resguardo provisional sin red y un verificador independiente. '
        'La usan operarios y técnicos, supervisores y dispatchers, y firma el encargado del cliente. El primer interés está en mantenimiento técnico y facility, donde el cliente final exige evidencia. '
        'Seguridad: una cualificación obligatoria impide iniciar el trabajo, también sin red; la tarjeta de acción única bloquea el avance hasta confirmar la foto de seguridad; los manuales alterados se detectan por su huella; una orden cerrada solo se reabre dejando rastro. '
        'Límites: queda fuera todo lo que sea dinero, es decir, nómina, costes y facturación; tampoco incluye inventario avanzado, mantenimiento predictivo, visión por ordenador, análisis por IA del operario ni reconocimiento de voz. La firma cualificada se compraría a un prestador si el cliente la exige. No certifica el cumplimiento de ninguna norma.',
        'Descripción ampliada, sección 6.3 y diagrama del ciclo de vida de la orden de L3. Cautela: diseño sin implementar; no certifica ninguna norma.',
        ['Órdenes correctivas, preventivas, de inspección y de seguimiento, sin costes, en nueve estados con puertas validadas en el servidor. Guía la ejecución con tarjeta de acción única, fotos, mediciones y manuales cifrados. Cierra con un acta PDF firmada.',
         'Operarios y técnicos ejecutan, supervisores y dispatchers asignan, y firma el encargado del cliente. Primer interés: mantenimiento técnico y facility, donde el cliente final exige evidencia.',
         'Una cualificación obligatoria impide iniciar el trabajo, también sin red. La tarjeta bloquea el avance hasta confirmar la foto de seguridad. Los manuales alterados se detectan por su huella SHA-256.',
         'Queda fuera todo lo que sea dinero: nómina, costes y facturación. Sin mantenimiento predictivo, visión por ordenador ni análisis por IA del operario. No certifica el cumplimiento de ninguna norma.'],
        prep_image(FOT / 'dosier_mantenimiento.jpg', 476, 268), 'Un técnico con guantes consulta una tableta junto a un equipo de climatización con una placa NFC. Imagen de ejemplo creada con IA.', '', '')
    card(s, 748, ky, 476, 152, 'Una orden cerrada deja rastro', 'Ninguna transición reabre una orden cerrada, cancelada o rechazada: el trabajo adicional se registra como orden de seguimiento vinculada.', accent=TEAL, hh=26, hsize=15, bsize=13.5, sp=4)
    foot(s); S.append(s)

    # L4
    s, ky = line_slide(12, 'L4 Turnos y cuadrantes', 'L4 planifica turnos con avisos orientativos que nunca bloquean',
        'L4 planifica quién trabaja dónde y cuándo con una rejilla de una fila por trabajador y una columna por día. Admite tipos de turno nocturnos y partidos, reglas de descanso y de jornada que avisan al planificador, y un cruce con los fichajes de L1 que muestra entradas tarde, salidas anticipadas y diferencias. Cada cuadrante publicado es una versión numerada e inmutable que solo otra versión sustituye. Se puede editar sin red, y la publicación se hace siempre en el servidor. '
        'La usan supervisores, planificadores, dispatcher y el administrador, que activa el módulo por cliente. OpskrOn ofrece una configuración estándar versionada de tipos de turno y reglas de descanso que el administrador puede modificar; las reglas son datos versionados. '
        'Límites: los avisos son orientativos y no certifican cumplimiento legal ni bloquean la publicación. El cruce con L1 nunca bloquea un fichaje. La exportación entrega cantidades y nunca importes. No hay optimización automática de turnos: el Reglamento europeo de IA sitúa el empleo entre los usos de alto riesgo, aplicables desde el 2 de diciembre de 2027 según el plan [R]. La primera versión no incluye contenidos de convenios, solo plantillas de parámetros que el cliente rellena con su fuente. Un cuadrante es evidencia de lo planificado, no del trabajo realizado.',
        'Descripción ampliada, sección 6.4 y diagrama del flujo del cuadrante de L4. Cautela: avisos orientativos; la fecha del Reglamento de IA es de fuente secundaria [R].',
        ['Rejilla de una fila por trabajador y una columna por día, con turnos nocturnos y partidos, reglas de descanso y cruce con los fichajes de L1. Cada cuadrante publicado es una versión numerada e inmutable. Se edita sin red y se publica siempre en el servidor.',
         'Supervisores, planificadores y dispatcher. El administrador activa el módulo por cliente. OpskrOn ofrece una configuración estándar versionada que el administrador puede modificar.',
         'Las reglas son datos versionados: cada celda se evalúa con la regla vigente en la fecha del turno, citando versión y fuente. El historial dice quién propuso, quién aprobó y cuándo se notificó.',
         'Los avisos no certifican cumplimiento legal ni bloquean la publicación. El cruce con L1 nunca bloquea un fichaje. Exporta cantidades, nunca importes. Sin optimización automática de turnos [R].'],
        prep_image(FOT / 'dosier_turnos.jpg', 476, 268), 'Una tableta muestra un cuadrante de turnos por colores sobre una mesa de trabajo. Imagen de ejemplo creada con IA.', '', '')
    card(s, 748, ky, 476, 152, 'Planificado no es trabajado', 'Un cuadrante es evidencia de lo planificado, no del trabajo realizado. El cruce con los fichajes de L1 muestra diferencias y nunca bloquea.', accent=BLUE, hh=26, hsize=15, bsize=13.5, sp=4)
    foot(s); S.append(s)

    # L5
    s, ky = line_slide(13, 'L5 Visitantes y accesos', 'L5 registra visitas y emite pases temporales de 1 a 24 horas con autorizante inmutable',
        'L5 registra quién entra a una sede, a quién visita, cuándo y cuándo sale. Admite preregistro por el anfitrión, registro en el momento en una tablet de recepción o en el móvil del visitante, lista de presentes consultable sin red en su último estado y pase de lista de emergencia con vía manual. Emite pases temporales de 1 a 24 horas para suplencias urgentes, con autorizante inmutable, caducidad y revocación inmediata cuando hay red. '
        'La usan recepción, anfitriones, el administrador del cliente que autoriza los pases y el supervisor, con más peso en obra con subcontratas, industria con contratistas, hospitales, centros sociosanitarios, hoteles y oficinas con zonas restringidas. '
        'Seguridad: cada pase deja en el libro quién lo autorizó y caduca por diseño; la identificación sigue la política del cliente; la foto del visitante está desactivada por defecto. '
        'Límites: no abre puertas, tornos ni cerraduras. No verifica altas en la Seguridad Social, contratos ni formación, solo registra la declaración del cliente y la aceptación del sustituto. No ofrece reconocimiento facial ni cribado frente a listas externas. Apoya el recuento en una evacuación sin sustituir el plan de emergencia del cliente. La responsabilidad laboral y legal de la suplencia es de la empresa cliente, según los Términos de Servicio.',
        'Descripción ampliada, sección 6.5 y diagrama del pase temporal de L5. Cautela: diseño sin implementar; la responsabilidad laboral es del cliente.',
        ['Registra quién entra, a quién visita y cuándo sale, con preregistro, recepción en tablet y lista de presentes consultable sin red. Emite pases de 1 a 24 horas para suplencias urgentes, con caducidad y revocación inmediata cuando hay red.',
         'Recepción, anfitriones, el administrador del cliente que autoriza los pases y el supervisor. Pesa más en obra con subcontratas, industria con contratistas, hospitales, hoteles y oficinas con zonas restringidas.',
         'Cada pase deja en el libro quién lo autorizó y caduca por diseño. La identificación sigue la política del cliente y la foto del visitante está desactivada por defecto.',
         'No abre puertas, tornos ni cerraduras. No verifica altas en la Seguridad Social, contratos ni formación. Sin reconocimiento facial ni cribado frente a listas externas.'],
        prep_image(FOT / 'dosier_visitantes.jpg', 476, 268), 'Una tableta de recepción y una acreditación sobre un mostrador, junto a unos tornos. Imagen de ejemplo creada con IA.', '', '')
    card(s, 748, ky, 476, 152, 'La suplencia es responsabilidad del cliente', 'OpskrOn es un proveedor de herramientas de trazabilidad. La responsabilidad laboral y legal de contrataciones y suplencias es de la empresa cliente, según los Términos de Servicio.', accent=AMB, fill=AMB_BG, hh=26, hsize=15, bsize=13.5, sp=4)
    foot(s); S.append(s)

    # L6 (sin imagen: llaves)
    s, _ = line_slide(14, 'L6 Seguridad y emergencias', 'L6 apoya al trabajador solitario y permanece apagada hasta cumplir su puerta de activación',
        'L6 es el apoyo al trabajador solitario. Combina cuatro mecanismos que el cliente puede mezclar: un aviso de inactividad, un check in periódico, un botón SOS con pulsación sostenida y ventana de cancelación, y un aviso de caída que queda definido como modo reservado y no se implementa. Detrás hay una cadena de alerta: sesión, plazo en el servidor, notificación por varios canales, acuse de una persona y escalado a la siguiente si nadie responde. La cadena es la parte difícil del producto. '
        'Seguridad: el servidor mantiene un plazo vivo por sesión, de modo que si vence abre una alerta aunque el móvil no vuelva a conectar; cada alerta se intenta por más de un canal y a más de una persona, y ningún recibo de entrega sustituye al acuse de una persona. '
        'Límites: no es una central receptora de alarmas, no es un servicio de alarma certificado, no llama a los servicios de emergencia y no verifica nada por sí misma. La Ley 5/2014 reserva esa actividad a empresas de seguridad privada [V] y OpskrOn no pretende serlo. No promete que una alerta llegue, que alguien responda, que no haya falsas alarmas ni que detecte caídas. '
        'Puerta de activación: L6 se enciende solo con cuatro llaves a la vez, ninguna al alcance del cliente por sí sola. La puerta del producto reúne 26 condiciones verificables y hoy las 26 están sin cumplir. El plan admite como primera salida solo el aviso de inactividad, tras una fase interna y un piloto en paralelo con el procedimiento del cliente. L6 no se vende por grado de garantía.',
        'Descripción ampliada, sección 6.6 y diagrama de la cadena de alerta de L6. Cautela: L6 desactivada; las 26 condiciones están sin cumplir; revisión jurídica necesaria.',
        ['Combina aviso de inactividad, check in periódico y botón SOS con ventana de cancelación. El aviso de caída queda como modo reservado y no se implementa. Detrás hay una cadena de alerta con plazo en el servidor, varios canales, acuse de una persona y escalado.',
         'El trabajador solitario, un responsable de respuesta designado por el cliente, el administrador que mantiene los contactos y la dirección o prevención de riesgos, que decide el perfil de riesgo.',
         'El servidor mantiene un plazo vivo por sesión: si vence, abre alerta aunque el móvil no conecte. Cada alerta va por más de un canal a más de una persona, y ningún recibo de entrega sustituye el acuse humano.',
         'No es una central receptora de alarmas, no llama al 112 y no promete que una alerta llegue ni que alguien responda. La Ley 5/2014 reserva esa actividad a empresas de seguridad privada [V]. No se vende por grado de garantía.'],
        None, '', '', '')
    s.text(748, Y0 - 2, 476, 20, 'PUERTA DE ACTIVACIÓN: CUATRO LLAVES A LA VEZ', size=11.5, bold=True, color=ACC, lh=1.2, sp=0, spacing=0.8)
    keys = ['Indicador de plataforma: solo lo cambia el superadministrador con un segundo aprobador.',
            'Registro de activación firmado.',
            'Contrato específico de L6 aceptado, además de los Términos.',
            'Política de protección publicada con al menos dos canales y dos personas verificadas.']
    for i, k in enumerate(keys):
        y_ = Y0 + 26 + i * 62
        s.rect(748, y_, 476, 54, fill=WHITE, line=BORDER, r=8)
        badge(s, 758, y_ + 11, 32, str(i + 1), fill=ACC, size=14)
        s.text(802, y_, 410, 54, k, size=12.5, anchor='m', lh=1.28, sp=0)
    s.rect(748, Y0 + 282, 476, 190, fill=ACC_BG, line=ACC, lw=1.5, r=8, dash=True)
    s.text(766, Y0 + 292, 440, 170, [dict(t='La puerta del producto reúne 26 condiciones verificables.', bold=True, size=15, sp=6),
                                      dict(t='Hoy las 26 están sin cumplir.', bold=True, size=15, color=ACC, sp=8),
                                      dict(t='Primera salida admitida: solo el aviso de inactividad, tras una fase interna y un piloto en paralelo con el procedimiento del cliente.', size=13)], lh=1.3, sp=4)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 15 ocho modelos
    s = new(15, 'Ocho modelos de captura se combinan por zona, y el móvil personal no es el único camino', 'Los ocho modelos de captura',
        'Un modelo de captura es la forma física de obtener la evidencia de presencia. Hay ocho, de la A a la H, cada uno con un nivel de garantía asociado. La línea decide qué se registra y el modelo decide cómo se capta. Un cliente combina modelos por zona, con una garantía mínima configurable por zona. '
        'El diseño parte de una idea: el móvil personal no puede ser el único camino. Un iPhone no lee placas NFC desde el navegador: según las fuentes consultadas la lectura web solo funciona en Chrome para Android y, según algunas, en Samsung Internet [R], con versiones de Chrome que difieren entre fuentes. Es una limitación del cliente web y no de la placa: un contenedor nativo la resuelve, y COREDINATE declara NFC en iOS con aplicación nativa [V]. Obligar a usar el móvil personal es una práctica que la jurisprudencia citada por un agente desaconseja [R]. Por eso la oferta incluye terminal fijo con tarjeta, PDA, puente de cuadrilla y fichaje asistido, y el cliente debe documentar una alternativa real sin coste para el trabajador. '
        'A, QR fijo, G1: respaldo, iPhone, riesgo bajo. B, QR que cambia, G3. C, placa NFC y móvil, G4 en Android con Chrome: es el modelo prioritario. D, terminal con tarjeta, G4 y G5 con corroboración. E, ancla local, G5, entra en la segunda fase del plan. F, señales del cliente, se suma a otro modelo y sube el nivel. G, puente de cuadrilla, G3. H, PDA rugerizada, G4. '
        'Nota sobre las imágenes: los modelos A y B se muestran sin fotografía porque las imágenes de ejemplo de esos modelos incluyen códigos QR generados por IA que no son funcionales. Las demás imágenes son ilustraciones de ejemplo creadas con IA, no fotografías de un producto real.',
        'Descripción ampliada, secciones 7.1 y 7.2. Cautela: las coberturas por nivel son estimaciones NV; las imágenes no son de un producto real.')
    models = [
        ('A', 'QR fijo', 'G1', 'Respaldo, iPhone y puntos sin placa, con riesgo bajo declarado.', None),
        ('B', 'QR que cambia', 'G3', 'Centros con tablet, donde el QR fijo se queda corto.', None),
        ('C', 'Placa NFC y móvil', 'G4', 'Modelo prioritario: muchos centros pequeños. G4 en Android con Chrome, inferior en iPhone web.', FOT / 'modelo_c_placa_nfc.jpg'),
        ('D', 'Terminal con tarjeta', 'G4', 'Acceso fijo y plantilla estable, sin móvil personal. G5 con corroboración.', FOT / 'modelo_d_terminal_tarjeta.jpg'),
        ('E', 'Ancla local', 'G5', 'Red local estable y exigencia máxima. Funciona sin internet. Segunda fase.', FOT / 'modelo_e_ancla_local.jpg'),
        ('F', 'Señales del cliente', 'suma', 'Alarmas, llaves, accesos y sensores del cliente. Se suma y sube el nivel.', FOT / 'modelo_f_senales_cliente.jpg'),
        ('G', 'Puente de cuadrilla', 'G3', 'El supervisor recoge los toques por Bluetooth o NFC local.', FOT / 'modelo_g_puente_cuadrilla.jpg'),
        ('H', 'PDA rugerizada', 'G4', 'Vigilancia nocturna, guantes y entornos hostiles, sin móvil.', DOS / '06_pda.jpg')]
    tw, th, gx = 282, 246, 13
    for i, (l, nm, g, ds, im) in enumerate(models):
        x_, y_ = 56 + (i % 4) * (tw + gx), Y0 + (i // 4) * (th + 8)
        s.rect(x_, y_, tw, th, fill=WHITE, line=BORDER, r=8)
        if im:
            s.img(x_ + 8, y_ + 8, tw - 16, 118, prep_image(im, tw - 16, 118), f'Modelo {l}: {nm}. Imagen de ejemplo creada con IA.', cap=False)
            s.text(x_ + 8, y_ + 128, tw - 16, 14, AICAP, size=9.5, color=GRAY, italic=True, lh=1.1, sp=0)
        else:
            s.rect(x_ + 8, y_ + 8, tw - 16, 118, fill=BG1, r=4)
            s.text(x_ + 8, y_ + 8, tw - 16, 118, [dict(t=l, size=44, bold=True, color=TEAL, align='c', sp=2), dict(t='Sin imagen: los códigos QR de las imágenes de ejemplo no son funcionales', size=10.5, color=GRAY, align='c')], anchor='m', lh=1.15, sp=2, pad=8)
        badge(s, x_ + 12, y_ + 146, 26, l, size=12)
        s.text(x_ + 46, y_ + 144, tw - 110, 30, nm, size=13.5, bold=True, anchor='m', lh=1.15, sp=0)
        chip(s, x_ + tw - 62, y_ + 148, 50, 22, g, color=BLUE if g != 'suma' else AMB, size=11)
        s.text(x_ + 12, y_ + 178, tw - 24, 62, ds, size=12, color=INK, lh=1.3, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 16 escalera
    s = new(16, 'La escalera de garantía G1 a G5 dice cuánto respalda cada evento, y tres amenazas persisten hasta G5', 'Escalera de garantía',
        'Los niveles G1 a G5 no son una garantía legal ni una promesa de resultado. Son una etiqueta técnica que acompaña a cada evento y dice con qué factores se obtuvo. Cada evento lleva además una puntuación de confianza de 0 a 100 en tres bandas, con motivos legibles. Es un índice ordinal y no una probabilidad calibrada. Una puntuación baja abre una revisión humana y nunca declara fraude por sí sola. '
        'G1: QR fijo, geocerca puntual, firma de dispositivo y hora del servidor. G2: G1 más reglas de anomalía, puntuación de confianza y cola de revisión. G3: QR rotativo con ventana corta, firma y geocerca. G4: placa NFC con mensaje dinámico, con variante antimanipulación pendiente de presupuesto (no se encontró en ShopNFC ni en rfid.it; Identiv y Tageos la declaran [R]), más firma de dispositivo. G5: G4 más ancla local, corroboración independiente, terminales gestionados con atestación y sello externo. '
        'Tres amenazas persisten hasta G5 porque la criptografía no las resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es la detección, la auditoría y la separación de funciones. '
        'El nivel mínimo se configura por zona. El diseño propone G2 como estándar, y G3 o G4 como reforzado, y recomienda exigir al menos G3 para el registro de jornada donde sea viable. Esas cifras de cobertura por nivel son estimaciones sin datos medidos [NV].',
        'Descripción ampliada, secciones 7.3 y 10.1. Cautela: la cobertura por nivel es estimación NV; los niveles no son garantía legal.')
    s.text(56, Y0 - 4, 1168, 40, 'Cada evento declara su nivel, su puntuación de confianza, los motivos y la versión de las reglas, de modo que se puede recalcular.', size=14.5, color=GRAY, lh=1.35, sp=0)
    gs = [('G1', 'QR fijo, geocerca puntual, firma de dispositivo y hora del servidor.', 'Compartir o fotografiar el QR, GPS falso, préstamo del móvil.'),
          ('G2', 'G1 más reglas de anomalía, puntuación de confianza y cola de revisión.', 'Todo lo que exige presencia física.'),
          ('G3', 'QR rotativo con ventana corta, firma y geocerca.', 'Reenvío en vivo y préstamo del móvil.'),
          ('G4', 'Placa NFC con mensaje dinámico, firma de dispositivo y antimanipulación por presupuestar.', 'Relé en vivo, préstamo del móvil y etiqueta recolocada.'),
          ('G5', 'G4 más ancla local, corroboración independiente, terminales gestionados y sello externo.', 'Cesión voluntaria de credenciales y colusión humana.')]
    base = Y0 + 368
    sw = 224
    cols = [BLUE_BG, BLUE_BG, TEAL_BG, TEAL_BG, TEAL_BG]
    lines_ = [BLUE, BLUE, TEAL, TEAL, TEAL]
    for i, (g, comp, open_) in enumerate(gs):
        hh_ = 236 + i * 18
        x_ = 56 + i * (sw + 12)
        s.rect(x_, base - hh_, sw, hh_, fill=cols[i], line=lines_[i], lw=1.5, r=8)
        s.text(x_ + 14, base - hh_ + 10, sw - 28, 36, g, size=28, bold=True, color=lines_[i], lh=1.1, sp=0)
        s.text(x_ + 14, base - hh_ + 50, sw - 28, 104, comp, size=13, lh=1.3, sp=0)
        s.text(x_ + 14, base - 98, sw - 28, 90, [dict(t='DEJA ABIERTO', size=10.5, bold=True, color=ACC, sp=2), dict(t=open_, size=12.5, color=INK)], lh=1.28, sp=2)
    s.rect(56, base + 14, 1168, 70, fill=ACC_BG, line=ACC, lw=1.5, r=8, dash=True)
    s.text(74, base + 14, 1132, 70, '**Persisten hasta G5:** el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es la detección, la auditoría y la separación de funciones. Propuesta: G2 como estándar, G3 o G4 como reforzado [NV].',
           size=13.5, anchor='m', lh=1.32, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 17 sin red
    s = new(17, 'Sin red el trabajo continúa: el evento espera cifrado y se valida al volver la conexión', 'Funcionamiento sin red',
        'Toda decisión de diseño se plantea primero con la pregunta de qué ocurre sin red. '
        'Qué sigue funcionando: fichar, tocar una placa, recorrer una ronda, ejecutar una orden con sus manuales descargados, ver la lista de presentes en su último estado y editar un cuadrante. El evento se guarda en una cola cifrada y se envía al volver la conexión, con reintentos idempotentes. '
        'La hora: con red, el dispositivo pide al servidor un ancla firmada con hora y valor único y guarda su contador monótono. La hora de un evento sin red es la del ancla más el intervalo monótono. Si el dispositivo se reinicia sin red, el evento queda no anclado, y si el reloj es incoherente, sospechoso. Cada cliente define una antigüedad máxima aceptada y, superada, el evento va a cuarentena. Los informes muestran siempre la calidad del tiempo. '
        'Qué espera: la validación del código de la placa y de la firma se hace en el servidor al sincronizar; la corroboración externa llega después y sube el nivel, pero su ausencia no lo anula. '
        'Qué no puede hacerse sin red: una revocación no surte efecto hasta que el dispositivo conecte, y los eventos anteriores a ella se aceptan como retenidos y se revisan. Un cuadrante nunca se publica sin red y los avisos no llegan. L6 degrada de forma declarada y no inventa protección. '
        'Cautela: el sello externo prueba que el libro existía antes de cierta hora, no la hora de cada toque. Todo es diseño sin implementar.',
        'Descripción ampliada, sección 8.2. Cautela: diseño sin implementar; la imagen es una ilustración de ejemplo creada con IA.')
    s.img(56, Y0, 440, 248, prep_image(DOS / '05_offline.jpg', 440, 248),
          'Ilustración isométrica de un móvil, una cola cifrada, una nube y un servidor: el evento espera hasta recuperar la red. Imagen de ejemplo creada con IA.')
    s.rect(56, Y0 + 290, 440, 190, fill=INK, r=8)
    s.text(76, Y0 + 290, 400, 190, [dict(t='Regla de diseño', size=12, bold=True, color='#54A29A', sp=6),
                                     dict(t='Toda decisión empieza con la pregunta: qué ocurre sin red.', size=19, bold=True, color=WHITE)], anchor='m', lh=1.3, sp=4)
    qs = [('Sigue funcionando', 'Fichar, tocar una placa, recorrer una ronda, ejecutar una orden con manuales descargados, ver la lista de presentes y editar un cuadrante.', TEAL),
          ('La hora', 'Ancla firmada del servidor más intervalo monótono. Sin ancla, el evento queda no anclado. Con reloj incoherente, sospechoso. Pasada la antigüedad máxima, cuarentena.', BLUE),
          ('Espera al servidor', 'La validación del código de la placa y de la firma se hace al sincronizar. La corroboración externa llega después y sube el nivel.', AMB),
          ('No puede hacerse sin red', 'Una revocación no surte efecto hasta que el dispositivo conecte. No se publica un cuadrante y los avisos no llegan. L6 degrada de forma declarada.', ACC)]
    for i, (hd, bd, col) in enumerate(qs):
        card(s, 524 + (i % 2) * 358, Y0 + (i // 2) * 252, 342, 240, hd, bd, accent=col, hh=26, hsize=16, bsize=15.5, sp=4, lh=1.38)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 18 seguridad por capas
    s = new(18, 'La seguridad descansa en ocho capas: si una falla, las demás limitan el daño o dejan rastro', 'Seguridad por capas',
        'La seguridad de OpskrOn no descansa en una sola pieza. Son capas que se complementan, de modo que si una falla las demás limitan el daño o dejan rastro. Todo lo que sigue es diseño, escrito y revisado, pero sin código que lo implemente. '
        'Uno, aislamiento entre clientes: lo impone la base de datos y no solo la aplicación; una tabla sin política de aislamiento no se incorpora. Dos, libro de eventos inmutable con el hash en el servidor, de solo inserción, con sellado externo por lotes. Tres, firmas y claves: cada dispositivo firma con una clave no exportable y cada placa tiene claves propias derivadas de una maestra. Se propone una firma asimétrica por dispositivo, a la espera de aprobación. Cuatro, dispositivos registrados y revocables. Cinco, kill switch: revoca un dispositivo y ordena el borrado local; en una aplicación web borra los datos del sitio, no todo el dispositivo, y no surte efecto hasta que el equipo se reconecte. Seis, auditoría con registro inmutable y acceso temporal para un auditor. Siete, protección de datos: posición solo en el instante del evento, biometría desactivada, seudónimo en el libro. Es una propuesta [NV] que debe validar un abogado. Ocho, cifrado de documentos, manuales y cola local. '
        'Límite honesto: quien administre la base de datos con permisos totales puede saltarse esas barreras, y por eso existe la copia externa. Las comprobaciones previas a aceptar código, incluida una prueba de penetración externa antes del plan Crítico, están propuestas y no se han ejecutado.',
        'Descripción ampliada, sección 9.1 y diagrama capas_seguridad. Cautela: diseño sin código; la protección de datos es propuesta NV.')
    layers = [('Aislamiento entre clientes', 'Lo impone la base de datos, no solo la aplicación. Un cliente no ve los datos de otro.'),
              ('Libro inmutable', 'Hash en el servidor, solo inserción y sellado externo por lotes. Protege contra la alteración posterior.'),
              ('Firmas y claves', 'Clave no exportable por dispositivo y claves propias por placa. Protege contra suplantación y clonación.'),
              ('Dispositivos registrados', 'Alta con código de un solo uso y revocación con motivo y autor. Solo equipos autorizados.'),
              ('Kill switch', 'Revoca el dispositivo y ordena borrar. En web borra los datos del sitio y actúa al reconectar.'),
              ('Auditoría', 'Acciones administrativas con autor y motivo. Acceso temporal de solo lectura para un auditor.'),
              ('Protección de datos', 'Posición solo al fichar, biometría apagada y seudónimo en el libro. Propuesta [NV].'),
              ('Cifrado de documentos', 'Manuales cifrados con huella SHA-256 y cola local cifrada.')]
    cw, ch = 280, 208
    colr = [TEAL, TEAL, BLUE, BLUE, BLUE, AMB, AMB, GRAY]
    for i, (hd, bd) in enumerate(layers):
        x_, y_ = 56 + (i % 4) * (cw + 16), Y0 + (i // 4) * (ch + 12)
        s.rect(x_, y_, cw, ch, fill=WHITE, line=BORDER, r=8)
        badge(s, x_ + 14, y_ + 14, 34, str(i + 1), fill=colr[i], size=15)
        s.text(x_ + 58, y_ + 10, cw - 70, 42, hd, size=15, bold=True, anchor='m', lh=1.15, sp=0)
        s.text(x_ + 14, y_ + 62, cw - 28, ch - 70, bd, size=14.5, lh=1.36, sp=0)
    s.rect(56, Y0 + 2 * ch + 24, 1168, 56, fill=AMB_BG, line=AMB, r=8)
    s.text(74, Y0 + 2 * ch + 24, 1132, 56, 'Todo esto es diseño sin código. Límite honesto: quien administre la base con permisos totales puede saltarse las barreras, y por eso existe una copia externa.',
           size=13.5, anchor='m', lh=1.3, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 19 garantías en tres sentidos
    s = new(19, 'La palabra garantía tiene tres sentidos con responsables distintos, y no deben confundirse', 'Garantías en tres sentidos',
        'La palabra garantía tiene en OpskrOn tres significados distintos, con responsables y marcos diferentes. Mezclarlos es una fuente de malentendidos comerciales y jurídicos. '
        'Primero, garantía de la evidencia, niveles G1 a G5: cuánto respalda un evento concreto su presencia. No es una garantía legal ni una promesa de resultado; garantiza que el cliente sabe qué respaldo tiene cada registro y por qué, no que el registro sea veraz, que se acepte ante un tribunal o que el cliente cumpla la ley. '
        'Segundo, garantía de hardware: qué ocurre si una placa, un terminal o una tarjeta sale defectuosa. La garantía legal de consumo protege a personas físicas fuera de su actividad y a ciertas entidades sin ánimo de lucro [V]; una empresa de limpieza que compra placas no es consumidora. Entre empresas rige el contrato y, de forma supletoria, el Código Civil, con la responsabilidad del vendedor por vicios ocultos que se extingue a los seis meses desde la entrega [V]. Por eso OpskrOn necesita una garantía contractual propia, escrita y con procedimiento. Plazos, remedios, envío y tope de responsabilidad están por definir. Exclusiones previstas: vandalismo, instalación distinta de la indicada, desgaste normal, manipulación del chip y fuerza mayor. La limitación no puede excluir el dolo [V]. '
        'Tercero, garantía y soporte del servicio: disponibilidad, tiempos de respuesta y asistencia. No existe un estándar obligatorio y el documento no fija ningún porcentaje. Se proponen cuatro severidades y cuatro niveles de soporte; los tiempos y los créditos de servicio están por definir.',
        'Descripción ampliada, sección 10. Cautela: la estructura de garantía de hardware y de servicio es propuesta para discutir con abogados; plazos y cifras por definir.')
    cols3 = [
        ('Garantía de la evidencia', 'Niveles G1 a G5', TEAL,
         ['Responde cuánto respalda un evento concreto su presencia.', 'Decide el diseño técnico y la política del cliente por zona.', 'Estado: diseñada, sin implementar.', 'No es una garantía legal ni una promesa de resultado.']),
        ('Garantía de hardware', 'Placas, terminales y tarjetas', BLUE,
         ['Responde qué pasa si una pieza sale defectuosa. Lo fija el contrato con el cliente y con el fabricante.', 'Entre empresas rige el contrato y el Código Civil: vicios ocultos, seis meses [V]. La garantía de consumo no cubre a una empresa [V].', 'Plazos, remedios y topes [por definir].']),
        ('Garantía y soporte del servicio', 'Software, tiempos y asistencia', AMB,
         ['Responde por disponibilidad, tiempos de respuesta y asistencia.', 'Se proponen cuatro severidades y cuatro niveles de soporte, de autoservicio a instalación in situ.', 'Sin porcentajes: cifras y créditos de servicio [por definir].'])]
    for i, (hd, sub, col, items) in enumerate(cols3):
        x_ = 56 + i * 396
        s.rect(x_, Y0, 376, 386, fill=WHITE, line=BORDER, r=8)
        s.rect(x_, Y0, 376, 8, fill=col)
        s.text(x_ + 18, Y0 + 22, 340, 52, [dict(t=hd, size=17, bold=True, sp=2), dict(t=sub, size=12.5, color=GRAY)], lh=1.2, sp=2)
        s.text(x_ + 18, Y0 + 86, 340, 292, bullets(items, size=15, sp=10), size=15, lh=1.36)
    s.rect(56, Y0 + 402, 1168, 60, fill=ACC_BG, line=ACC, r=8)
    s.text(74, Y0 + 402, 1132, 60, 'Mezclar los tres sentidos es una fuente de malentendidos comerciales y jurídicos. OpskrOn los separa siempre y los plazos y niveles de servicio hoy están sin fijar [por definir].', size=13.5, bold=True, anchor='m', lh=1.3, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 20 protección de datos
    s = new(20, 'El marco legal solo está marcado: un abogado en España debe revisarlo antes del primer cliente de pago', 'Protección de datos y marco legal',
        'Esta diapositiva solo marca y resume. No es asesoramiento jurídico. Todo el marco lo debe revisar un abogado en España antes de comercializar nada, y esa revisión es un requisito previo al primer cliente de pago. Los textos de las leyes se leyeron en el BOE en los casos marcados V; el resto procede de fuentes secundarias o está sin verificar. '
        'Registro de jornada: el artículo 34.9 del Estatuto de los Trabajadores exige un registro diario con la hora de inicio y fin de cada persona, conservado cuatro años [V]. El real decreto de registro digital sigue sin confirmarse: dictamen crítico del Consejo de Estado el 23 de marzo de 2026, declaración de Trabajo a principios de octubre y fuentes hasta el 21 de octubre sin aprobación [R]; la aprobación y la fecha son [NV] y falta leer el BOE y La Moncloa. Reparto de papeles: el cliente es responsable del tratamiento y OpskrOn encargado, con contrato conforme al artículo 28 del RGPD [NV]. Geolocalización: la LOPDGDD exige informar de forma previa, expresa y clara [V]. Móvil personal: el artículo 87 regula solo los dispositivos facilitados por el empleador, así que el uso del móvil propio es zona gris y se exige una alternativa sin coste [V]. Biometría: categoría especial del RGPD; la guía de la AEPD de noviembre de 2023 exige justificar el uso de biometría y no admite el consentimiento como base [V]; una sentencia de la Audiencia Nacional de 30 de junio de 2026 la habría anulado por razones formales, sin valorar el fondo, según fuentes secundarias [R]; por defecto está desactivada. Seguridad privada y prevención: afecta a L2 y a L6 [V]. Normativa de producto: no está resuelto si una placa pasiva cuenta como equipo radioeléctrico [R]. Otros países: España primero, con abogados locales antes de cualquier venta. '
        'En los Términos de Servicio, en propuesta, el cliente acepta que es responsable del tratamiento y de informar a sus trabajadores, que la responsabilidad laboral, de contratación y de suplencias es suya y que OpskrOn no garantiza el valor probatorio. La aceptación se registra por cliente, con versión, fecha y persona.',
        'Descripción ampliada, sección 11. Cautela: no es asesoramiento jurídico; las marcas V, R y NV indican el grado de verificación de cada fila.')
    s.rect(56, Y0 - 2, 1168, 44, fill=ACC_BG, line=ACC, r=8)
    s.text(74, Y0 - 2, 1132, 44, '**No es asesoramiento jurídico.** Un abogado en España debe revisar todo el marco antes de comercializar nada y antes del primer cliente de pago.', size=14, anchor='m', lh=1.25, sp=0)
    h = s.table(56, Y0 + 54, [196, 880, 92], ['Tema', 'Resumen y cautela', 'Marca'], [
        ['Registro de jornada', 'El artículo 34.9 del Estatuto exige registro diario de inicio y fin, conservado cuatro años. El real decreto digital sigue sin confirmarse (dictamen crítico del 23 de marzo; fuentes hasta el 21 de octubre).', '[V] [R]'],
        ['Reparto de papeles', 'El cliente es responsable del tratamiento y OpskrOn encargado, con contrato del artículo 28 del RGPD y anexos.', '[NV]'],
        ['Geolocalización', 'La LOPDGDD exige informar de forma previa, expresa y clara. OpskrOn toma la posición solo al fichar.', '[V]'],
        ['Móvil personal', 'El artículo 87 regula solo dispositivos del empleador. El móvil propio es zona gris: alternativa obligatoria y sin coste.', '[V]'],
        ['Biometría', 'Categoría especial del RGPD, desactivada por defecto. La guía de la AEPD de 2023 exige justificar su uso y no admite el consentimiento; su anulación consta solo en fuentes secundarias.', '[V] [R]'],
        ['Seguridad privada y prevención', 'La ley reserva a empresas autorizadas las centrales de alarmas y mantiene el deber del empresario. Afecta a L2 y L6.', '[V]'],
        ['Normativa de producto', 'Marcado CE, equipos radioeléctricos, residuos de aparatos y responsabilidad por productos. Sin resolver el caso de la placa pasiva.', '[R]'],
        ['Otros países', 'España primero. Abogados locales antes de cualquier venta en otro mercado.', '[R] [NV]']],
        size=13.5, hsize=12.5, pady=5.5, maxh=440)
    s.text(56, Y0 + 54 + h + 8, 1168, 44, 'Términos de Servicio (propuesta): la responsabilidad laboral, de contratación y de suplencias es del cliente, y OpskrOn es proveedor de herramientas de trazabilidad. La aceptación se registra por cliente.', size=12.5, color=GRAY, lh=1.3, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 21 hardware y ciclo de vida
    s = new(21, 'El hardware es hoy un catálogo de referencias, y su ciclo de vida tiene huecos que cerrar antes del primer lote', 'Hardware y ciclo de vida de los equipos',
        'OpskrOn prevé ofrecer hardware junto al software, con instalación y soporte. Hoy es un catálogo de referencias y una guía, no una línea de producto: no hay nada fabricado ni probado en campo. '
        'El ecosistema incluye placas y etiquetas NFC con chip NTAG 424 DNA, tarjetas personales, terminales fijos (tablet Android con NFC en modo kiosco), PDAs rugerizadas de gama baja en modo kiosco, ancla local, móviles y tablets de empresa, lectores USB y ordenadores de provisión, y soportes, cubiertas y precintos. '
        'No se presentan precios en esta diapositiva: los costes de material de las etiquetas y tarjetas se verificaron en dos tiendas, y los de terminales, PDAs y soportes son estimaciones o no tienen cifra. '
        'Marca propia o reventa: si OpskrOn revende hardware de otras marcas con su marcado CE, sus obligaciones son las de un distribuidor; si lo comercializa con su marca, asume las de fabricante. La decisión está por definir y condiciona todo lo demás. '
        'Ciclo de vida: una auditoría inventarió 32 activos, 19 físicos y 13 digitales. Según ese criterio ninguno estaba cubierto del todo por la documentación, 18 lo estaban en parte y 14 no figuraban. Compra y recepción, provisión, instalación, sustitución y baja de un cliente tienen cada una lo que prevé el diseño y lo que falta. La altura de colocación de 80 a 120 centímetros es un criterio por analogía con la accesibilidad y no es obligatoria [V]. Sobre metal hace falta un separador de ferrita [R]. Cuando cambie la lectura web de NFC, hoy experimental y sin soporte en iPhone, habrá que revisar el plan.',
        'Descripción ampliada, secciones 12.1 y 12.2. Cautela: nada fabricado; marca propia o reventa por definir; no se muestran precios.')
    s.img(56, Y0, 330, 186, prep_image(DOS / '01_placa_nfc.jpg', 330, 186), 'Ilustración isométrica de un móvil que se acerca a una placa NFC redonda junto a una puerta de cristal. Imagen de ejemplo creada con IA.')
    card(s, 56, Y0 + 214, 330, 130, 'Hoy es catálogo y guía', 'Referencias de hardware y guía de instalación. Nada fabricado ni probado en campo. Marca propia o reventa: [por definir].', accent=AMB, fill=AMB_BG, hh=26, bsize=13, sp=4)
    s.text(56, Y0 + 358, 330, 150, [dict(t='**Ecosistema previsto.** Placas y etiquetas NFC, tarjetas personales, terminales fijos, PDAs rugerizadas, ancla local, móviles de empresa, lectores USB de provisión, soportes y precintos.', sp=6),
                                    dict(t='Una auditoría inventarió 32 activos: ninguno cubierto del todo, 18 en parte y 14 sin figurar.', color=GRAY)], size=13.5, lh=1.32, sp=6)
    s.table(414, Y0, [112, 372, 326], ['Etapa', 'Qué prevé el diseño', 'Qué falta'], [
        ['Compra y recepción', 'Prueba de lectura del chip y de su firma de originalidad.', 'Procedimiento de recepción, cuarentena de lotes y segunda fuente del chip.'],
        ['Provisión', 'Herramienta propia con lector USB, claves distintas por placa derivadas de una maestra.', 'Política de custodia de la clave maestra.'],
        ['Instalación', 'Plano de visita, altura de 80 a 120 cm por analogía con accesibilidad [V], cubierta atornillada y acta con foto.', 'Decisión sobre el dominio grabado en cada placa, fijo durante toda su vida.'],
        ['Sustitución', 'Revocar la antigua, alta de la nueva con claves nuevas y alerta ante lecturas de la antigua.', 'Plan ante cambios en la lectura web de NFC, hoy experimental y sin soporte en iPhone web.'],
        ['Baja de un cliente', 'Exportación completa, revocación de todo, recogida de hardware, custodia en solo lectura y borrado criptográfico.', 'Cláusulas contractuales y certificados.']],
        size=13.5, hsize=12.5, pady=9, maxh=520)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 22 implantación
    s = new(22, 'La implantación va de la firma al primer fichaje válido de la última sede, y se mide por el tiempo hasta activar', 'Implantación, del contrato a la puesta en marcha',
        'La implantación sigue fases numeradas del 0 al 8. Los tiempos concretos se fijarán tras el piloto y están por definir. El indicador que más importa es el tiempo hasta activar: de la firma al primer fichaje válido de la última sede. '
        'Fase 0, cualificación: reunión para entender sedes, trabajadores, móviles, convenio y método actual; se clasifica la operación y se recomienda un plan. Fase 1, contrato: Términos de Servicio, contrato de encargo con anexos, política de uso aceptable y kit de cumplimiento para el cliente. Fase 2, alta del cliente: activar líneas, elegir plantilla, designar administradores con autenticación fuerte, cargar sedes, zonas y trabajadores por CSV y publicar el texto informativo antes del primer fichaje. Fase 3, hardware: pedido, provisión por lotes, visita previa, instalación, prueba de aceptación y acta de entrega. Fase 4, dispositivos: alta de cada dispositivo con código de un solo uso y comprobación del nivel de garantía real por móvil, con plan de alternativa para quien no use móvil propio. Fase 5, formación por rol. Fase 6, puesta en marcha con primera semana supervisada. Fase 7, revisión a los 30 días. Fase 8, renovación con revisión a los 90 días y al fin de la permanencia. '
        'La formación es breve y práctica, por rol, y se insiste en que la puntuación abre revisión y nunca una sanción automática. El plan de salida de un cliente es una propuesta que revisa un abogado.',
        'Descripción ampliada, secciones 13.1, 13.2 y 13.3. Cautela: tiempos por definir tras el piloto; plan de salida sujeto a revisión jurídica.')
    ph = [('0', 'Cualificación', 'Entender sedes, trabajadores, móviles y convenio. Clasificar la operación y recomendar un plan.'),
          ('1', 'Contrato', 'Términos de Servicio, contrato de encargo, política de uso aceptable y kit de cumplimiento.'),
          ('2', 'Alta del cliente', 'Activar líneas, elegir plantilla, designar administradores, cargar sedes por CSV y publicar el texto informativo.'),
          ('3', 'Hardware', 'Pedido, provisión por lotes, visita previa, instalación, prueba y acta de entrega.'),
          ('4', 'Dispositivos', 'Alta con código de un solo uso y nivel real por móvil. Alternativa para quien no use móvil propio.'),
          ('5', 'Formación', 'Sesiones breves y prácticas por rol.'),
          ('6', 'Puesta en marcha', 'Primera semana supervisada, con revisión diaria de alertas.'),
          ('7', 'Revisión a 30 días', 'Adopción, entradas sin salida, calidad de eventos y ajuste de la política.'),
          ('8', 'Renovación', 'Revisión a los 90 días y al fin de la permanencia.')]
    cw, ch = 220, 218
    for i, (n_, nm, ds) in enumerate(ph):
        x_, y_ = 56 + (i % 5) * (cw + 17), Y0 + (i // 5) * (ch + 14)
        s.rect(x_, y_, cw, ch, fill=WHITE, line=BORDER, r=8)
        badge(s, x_ + 14, y_ + 14, 32, n_, fill=TEAL if i < 4 else BLUE, size=15)
        s.text(x_ + 54, y_ + 12, cw - 64, 36, nm, size=14.5, bold=True, anchor='m', lh=1.15, sp=0)
        s.text(x_ + 14, y_ + 60, cw - 28, ch - 68, ds, size=14.5, lh=1.34, sp=0)
    x_, y_ = 56 + 4 * (cw + 17), Y0 + (ch + 14)
    s.rect(x_, y_, cw, ch, fill=TEAL, r=8)
    s.text(x_ + 16, y_ + 8, cw - 32, ch - 16, [dict(t='INDICADOR CLAVE', size=11, bold=True, color='#CFE8E4', sp=6), dict(t='Tiempo hasta activar', size=17, bold=True, color=WHITE, sp=6),
                                                dict(t='De la firma al primer fichaje válido de la última sede. Tiempos concretos [por definir] tras el piloto.', size=12.5, color=WHITE)], anchor='m', lh=1.3, sp=4)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 23 organización y soporte
    s = new(23, 'Hoy el trabajo lo llevan una persona y agentes con revisión, y el soporte escala por niveles', 'Organización y soporte',
        'La organización se diseña alrededor de una regla: el agente propone y la persona aprueba. Los agentes de IA construyen y revisan con rapidez, pero ninguna decisión de seguridad, legal o de riesgo la toma un agente. Quien produce una pieza no la aprueba, y lo crítico, como claves maestras, acceso a producción, activación de módulos o notificación de una brecha, lo firman dos personas, y la segunda persona no puede ser un agente. '
        'Tres fases. La fase 0, diseño, es hoy: sin clientes ni código en producción, trabajan el propietario, agentes de IA especializados con revisión y especialistas externos contratados por encargo. La fase 1, piloto con clientes controlados, incorpora las primeras personas con rol propio: responsable técnico, producto y cliente, instalación y soporte, más asesores. La fase 2, operación estable, crece en instalación, soporte y logística según los centros activos, no según el número de clientes. '
        'Carencia declarada: hoy nadie con perfil técnico aprueba las piezas críticas, y la organización lo declara en lugar de repartir una responsabilidad sobre quien no puede ejercerla. Todos los tiempos, cadencias y umbrales organizativos son propuestas sin verificar [NV] hasta que el piloto los mida. '
        'Soporte, según la descripción: nivel 0 autoservicio, nivel 1 remoto, nivel 2 escalado técnico y nivel 3 in situ. Los trabajadores no son clientes de soporte de OpskrOn: con miles de trabajadores no es viable, así que el soporte se presta a los administradores designados por el cliente. Los horarios, tiempos y tarifas están por definir.',
        'Descripción ampliada, sección 10.3; Organigrama operacional, secciones 1 y 2 (propuesta). Cautela: tiempos y cadencias NV; horarios y tarifas de soporte por definir.')
    ph3 = [('Fase 0 · diseño, hoy', 'El propietario, agentes de IA con revisión y especialistas externos por encargo. Sin clientes ni código en producción.', AMB),
           ('Fase 1 · piloto', 'Primeras personas con rol propio: responsable técnico, producto y cliente, instalación y soporte, más asesores.', BLUE),
           ('Fase 2 · operación estable', 'Instalación, soporte y logística crecen con los centros activos, no con el número de clientes.', TEAL)]
    for i, (hd, bd, col) in enumerate(ph3):
        card(s, 56, Y0 + i * 106, 520, 98, hd, bd, accent=col, hh=26, hsize=14.5, bsize=13.5, sp=2)
    s.rect(56, Y0 + 322, 520, 150, fill=INK, r=8)
    s.text(76, Y0 + 322, 480, 150, [dict(t='Reglas de organización (propuesta)', size=12, bold=True, color='#54A29A', sp=6),
                                     dict(t='El agente propone y la persona aprueba. Lo crítico lo firman dos personas, y la segunda no es un agente. Quien produce una pieza no la aprueba.', size=14, color=WHITE, bold=True)], anchor='m', lh=1.3, sp=4)
    h = s.table(604, Y0, [116, 262, 242], ['Nivel', 'Qué incluye', 'Estado'], [
        ['0 Autoservicio', 'Base de conocimiento, guías de instalación con fotos y diagnóstico guiado.', 'Propuesto'],
        ['1 Remoto', 'Correo o chat, revisión de configuración, rotación de claves y revocación de dispositivos.', 'Horario y tiempos [por definir]'],
        ['2 Escalado técnico', 'Análisis de incidencias de sincronización, libro e integraciones.', 'Cuándo se factura [por definir]'],
        ['3 In situ', 'Instalación, sustitución o inspección de placas, por OpskrOn o por instalador homologado.', 'Cobertura y tarifa [por definir]']], size=13.5, hsize=12.5, maxh=340)
    s.text(604, Y0 + h + 14, 620, 120, [dict(t='**Carencia declarada.** Hoy nadie con perfil técnico aprueba las piezas críticas. La organización lo dice y no reparte esa responsabilidad sobre quien no puede ejercerla.', sp=8),
                                         dict(t='Los trabajadores no son clientes de soporte: se atiende a los administradores designados por el cliente.', color=GRAY)], size=13, lh=1.35, sp=8)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 24 hoja de ruta
    s = new(24, 'La hoja de ruta avanza por cinco fases y cada una solo se cierra al cumplir sus criterios de salida', 'Hoja de ruta por fases',
        'El plan técnico propone cinco fases. Las estimaciones de plazo que contienen los documentos son internas, divergen entre sí y no están validadas, por lo que esta presentación no muestra fechas. Cada fase se propone, se aprueba y solo entonces se ejecuta, y antes de construir se escribe una nota de descubrimiento con lo que ya existe. Los criterios de salida son los que se derivan de los planes de prueba. '
        'Fase 0, fundamentos: contratos de datos, libro con vectores de prueba, esquema con aislamiento entre clientes y registro de dispositivos. Fase 1, L1 en G1 y G3: aplicación web con QR fijo y rotativo, geocerca, firma de dispositivo, cola sin red, ancla de hora y panel mínimo. Fase 2, L1 completa y L2: política, anomalías, placa NFC en Android, passkeys, pases y herramienta de provisión. Fase 3, L3 y L4. Fase 4, L5, L6, sellado externo y contenedor nativo, con L6 solo tras su puerta. Propuesta pendiente de aprobación del propietario, no decisión tomada: adelantar un sellado básico de tiempo a la etapa E1 o E2 y llevar el contenedor nativo para iPhone a E2, porque el libro verificable depende del sellado. '
        'Experimento previo: antes de elegir el motor de sincronización sin red se propone un experimento de tres días entre PowerSync y una cola propia sobre Dexie. '
        'Piloto: el plan propone tres a cinco clientes de diez a cuarenta centros durante ocho a doce semanas [NV]. Antes del primer cliente de pago: términos y contrato de encargo revisados, kit de evaluación, política de conservación que permita borrar sin romper el libro, plan de brechas, alojamiento en la UE, biometría y visión desactivadas, seguros, marcado CE de los terminales revendidos y L6 desactivada.',
        'Descripción ampliada, sección 14.2. Cautela: sin fechas porque no constan; los plazos del piloto son propuesta NV.')
    fases = [('Fase 0', 'Fundamentos', 'Contratos de datos, libro con vectores de prueba, esquema con aislamiento y registro de dispositivos.',
              'Pruebas de aislamiento entre dos clientes en cada tabla y cadena con manipulaciones deliberadas detectadas.'),
             ('Fase 1', 'L1 en G1 y G3', 'Web con QR fijo y rotativo, geocerca, firma, cola sin red, ancla de hora y panel mínimo.',
              'Pruebas sin red con fallos inyectados y pruebas en dispositivos reales, con iPhone con y sin app instalada.'),
             ('Fase 2', 'L1 completa y L2', 'Política, anomalías, placa NFC en Android, passkeys, pases y herramienta de provisión.',
              'Verificador de placa contrastado con vectores del fabricante, prueba de banco con lector real y piloto con criterios de adopción.'),
             ('Fase 3', 'L3 y L4', 'Órdenes con actas y manuales sin red, y turnos.',
              'Pruebas de cada línea superadas, incluida la frontera con nómina en L4.'),
             ('Fase 4', 'L5, L6, sellado y nativo', 'Visitantes y pases, sellado externo, iPhone y atestación. L6 solo tras su puerta.',
              'Las 26 condiciones de la puerta de L6 cumplidas y firmadas por quien no las produjo.')]
    cw = 224
    for i, (f, nm, ct, cr) in enumerate(fases):
        x_ = 56 + i * (cw + 12)
        s.rect(x_, Y0, cw, 346, fill=WHITE, line=BORDER, r=8)
        s.rect(x_, Y0, cw, 56, fill=TEAL if i < 4 else ACC, r=8)
        s.text(x_ + 14, Y0, cw - 28, 56, [dict(t=f.upper(), size=10.5, bold=True, color='#CFE8E4', sp=0), dict(t=nm, size=14.5, bold=True, color=WHITE)], anchor='m', lh=1.2, sp=1)
        s.text(x_ + 14, Y0 + 66, cw - 28, 100, ct, size=13, lh=1.3, sp=0)
        s.rect(x_ + 10, Y0 + 168, cw - 20, 172, fill=TEAL_BG, r=6)
        s.text(x_ + 18, Y0 + 174, cw - 36, 162, [dict(t='CRITERIO DE SALIDA', size=10.5, bold=True, color=TEAL, sp=3), dict(t=cr, size=13)], lh=1.3, sp=3)
    s.rect(56, Y0 + 362, 1168, 128, fill=AMB_BG, line=AMB, r=8)
    s.text(74, Y0 + 362, 1132, 128, [dict(t='**Sin fechas:** los plazos de los documentos son internos y no están validados. **Antes de construir**, nota de descubrimiento. **Experimento previo** de tres días entre PowerSync y una cola propia sobre Dexie.', sp=6),
                                      dict(t='**Piloto propuesto:** tres a cinco clientes de diez a cuarenta centros durante ocho a doce semanas [NV]. L6 desactivada hasta cumplir su puerta.', sp=6),
                                      dict(t='**Propuesta pendiente de aprobación del propietario, no decisión tomada:** sellado básico de tiempo en E1 o E2 y contenedor nativo para iPhone en E2, en lugar de la fase 4.')], size=13, anchor='m', lh=1.33, sp=6)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 25 no es ni promete
    s = new(25, 'OpskrOn entrega evidencia con grado, y no nómina, alarmas, vigilancia ni garantías jurídicas', 'Lo que OpskrOn no es ni promete',
        'Esta diapositiva fija los límites que protegen tanto al cliente como a OpskrOn. '
        'No es un sistema de nómina, ni de finanzas ni de contabilidad, ni para el cliente ni como servicio a terceros: entrega evidencia y cantidades registradas que el cliente exporta a su sistema. No es una central receptora de alarmas, un servicio de alarma certificado ni un servicio de vigilancia, y no llama al 112. No es un servicio de vigilancia de personas: no hace seguimiento continuo de la posición, no usa biometría por defecto, no hace foto ni vídeo en cada fichaje, no hace análisis por IA de cómo ejecuta el trabajo cada operario y no hace ranking individual. No es un asesor jurídico. '
        'No promete que el registro sea aceptado como prueba por un tribunal o por la Inspección, que nadie pueda ficharse de forma fraudulenta, que una alerta llegue o alguien responda a tiempo, que haya funcionamiento en zonas sin red más allá de lo declarado, que el cliente cumpla la ley por usar el producto, un iPhone con el mismo nivel que un Android con Chrome mientras no exista contenedor nativo, hardware ni precios definitivos, ni que el nombre OpskrOn esté disponible o sea registrable. '
        'Lenguaje comercial permitido: evidencia de presencia con un nivel de garantía, el registro es íntegro y no consta alteración posterior, objetivos de entrega medidos y publicados, y complemento de su evaluación de riesgos.',
        'Descripción ampliada, secciones 4.3 y 15. Cautela: estos límites deben mantenerse en todo texto público.')
    s.rect(56, Y0, 572, 392, fill=WHITE, line=BORDER, r=8); s.rect(56, Y0, 572, 8, fill=ACC)
    s.text(76, Y0 + 20, 532, 28, 'OpskrOn no es', size=19, bold=True, color=ACC, lh=1.2, sp=0)
    s.text(76, Y0 + 58, 532, 326, bullets([
        'Un sistema de nómina, finanzas ni contabilidad. Entrega cantidades registradas que el cliente exporta.',
        'Una central receptora de alarmas, un servicio de alarma certificado ni un servicio de vigilancia. No llama al 112.',
        'Vigilancia de personas: sin seguimiento continuo de la posición, sin biometría por defecto, sin foto ni vídeo en cada fichaje, sin análisis por IA del operario y sin ranking individual.',
        'Un asesor jurídico. Los avisos de convenio y de descanso son orientativos.'], size=15, sp=12), size=15, lh=1.34)
    s.rect(652, Y0, 572, 392, fill=WHITE, line=BORDER, r=8); s.rect(652, Y0, 572, 8, fill=AMB)
    s.text(672, Y0 + 20, 532, 28, 'OpskrOn no promete', size=19, bold=True, color=AMB, lh=1.2, sp=0)
    s.text(672, Y0 + 58, 532, 326, bullets([
        'Que un tribunal o la Inspección acepte el registro como prueba. Lo decide quien juzga.',
        'Que nadie pueda ficharse de forma fraudulenta: se detecta, no se elimina.',
        'Que una alerta llegue o que alguien responda a tiempo.',
        'Funcionamiento sin red más allá de lo declarado.',
        'Que el cliente cumpla la ley por usar el producto.',
        'Un iPhone con el mismo nivel que un Android con Chrome, mientras no exista contenedor nativo.',
        'Hardware, precios, plazos de garantía ni niveles de servicio definitivos.',
        'Que el nombre OpskrOn esté disponible o sea registrable.'], size=14, sp=7), size=14, lh=1.32)
    s.rect(56, Y0 + 408, 1168, 88, fill=TEAL_BG, line=TEAL, r=8)
    s.text(76, Y0 + 408, 1128, 88, [dict(t='LENGUAJE COMERCIAL PERMITIDO', size=11.5, bold=True, color=TEAL, sp=4), dict(t='Evidencia de presencia con un nivel de garantía. El registro es íntegro y no consta alteración posterior. Objetivos de entrega medidos y publicados. Complemento de su evaluación de riesgos.', size=15)], anchor='m', lh=1.32, sp=4)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 26 decisiones abiertas
    s = new(26, 'Ninguna decisión clave está aprobada, y diez pasos propuestos preceden a la construcción', 'Decisiones abiertas y siguientes pasos',
        'Ninguna de las decisiones propuestas en los documentos del proyecto tiene hoy un estado de aprobada o rechazada. Las más importantes: aprobar la tabla de equivalencias y renombrar los niveles de hardware; la capa a la que pertenece el libro inmutable, Core o Veritas; el mecanismo de firma del dispositivo, firma asimétrica frente al código simétrico; aplicación web pura o contenedor nativo; el motor de sincronización sin red, con tres candidatos y un experimento pendiente; la estructura de la cadena del libro y el orden de los eventos creados sin red; móvil personal o de empresa y su alternativa; marca propia o reventa de hardware; plazos de garantía, niveles de servicio y créditos; aplazar L6 y retirar los textos públicos que la anuncien; el dominio grabado en las placas y la custodia de claves maestras; y la entidad que vende, firma contratos, contrata seguros y es titular de la marca y del código, que ningún documento nombra. '
        'Siguientes pasos propuestos: uno, unificar las decisiones en un registro con estado y responsable; dos, aprobar la tabla de equivalencias y actualizar los textos públicos que mencionan L6; tres, comprobar el nombre con un informe de anterioridades de un agente de la propiedad industrial; cuatro, presupuestar la revisión jurídica local antes del primer piloto; cinco, definir la entidad jurídica y la titularidad de marca y código; seis, hacer el experimento de sincronización y la prueba de banco del verificador de placas; siete, escribir las políticas de custodia de claves y del dominio de las placas; ocho, fijar las condiciones de garantía y soporte con un abogado y con el fabricante; nueve, preparar el piloto con criterios de éxito acordados de antemano; diez, mantener L6 desactivada hasta cumplir su puerta.',
        'Descripción ampliada, sección 18. Cautela: todo son propuestas pendientes de decisión del propietario.')
    s.text(56, Y0 - 4, 600, 22, 'DECISIONES ABIERTAS', size=11.5, bold=True, color=ACC, lh=1.2, sp=0, spacing=0.8)
    s.table(56, Y0 + 22, [248, 322], ['Decisión', 'Por qué importa'], [
        ['Aprobar la tabla de equivalencias', 'Unifica cuatro vocabularios y evita dos significados de Crítico.'],
        ['Libro inmutable: Core o Veritas', 'Condiciona la arquitectura de marca.'],
        ['Firma del dispositivo', 'Afecta a la seguridad en navegador.'],
        ['Web pura o contenedor nativo', 'Condiciona iPhone, atestación y detección de root.'],
        ['Motor de sincronización sin red', 'Tres candidatos y un experimento pendiente.'],
        ['Móvil personal o de empresa', 'Condiciona la adopción y el riesgo jurídico.'],
        ['Marca propia o reventa de hardware', 'Cambia las obligaciones normativas.'],
        ['Garantías y niveles de servicio', 'Hoy están [por definir].'],
        ['Entidad que vende y es titular', 'Ningún documento la nombra.']], size=13, hsize=12.5, pady=5.5, maxh=480)
    s.text(660, Y0 - 4, 564, 22, 'SIGUIENTES PASOS PROPUESTOS', size=11.5, bold=True, color=TEAL, lh=1.2, sp=0, spacing=0.8)
    steps = ['Registrar cada decisión con estado y responsable, y resolverla antes de implementar.',
             'Aprobar la tabla de equivalencias y actualizar los textos que mencionan L6.',
             'Comprobar el nombre con un informe de anterioridades de un agente de la propiedad industrial.',
             'Presupuestar la revisión jurídica local, antes del primer piloto.',
             'Definir la entidad jurídica y la titularidad de marca y código.',
             'Hacer el experimento de sincronización y la prueba de banco del verificador de placas.',
             'Escribir las políticas de custodia de claves y del dominio de las placas.',
             'Fijar garantía y soporte con un abogado y con el fabricante.',
             'Preparar el piloto con criterios de éxito acordados de antemano.',
             'Mantener L6 desactivada hasta cumplir su puerta.']
    for i, t_ in enumerate(steps):
        y_ = Y0 + 24 + i * 47
        badge(s, 660, y_ + 8, 28, str(i + 1), size=12)
        s.text(700, y_, 524, 44, t_, size=13.5, anchor='m', lh=1.25, sp=0)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 27 anexo identidad
    s = new(27, 'Anexo: la identidad visual es provisional y se apoya en una paleta y dos tipografías', 'Anexo A · identidad provisional',
        'La identidad corporativa de OpskrOn es provisional, igual que el nombre. Esta presentación usa los tokens de la identidad: la paleta del modo claro, el logotipo horizontal y el símbolo. Las tipografías de la identidad son Space Grotesk para títulos e Inter para cuerpo, ambas con licencia SIL OFL 1.1 [V]. '
        'Por compatibilidad, el archivo PowerPoint usa Calibri como tipografía real y deja Space Grotesk e Inter como referencia; el archivo HTML y el PDF incrustan Inter. '
        'La identidad no usa símbolos de marca registrada porque el nombre está pendiente de comprobación. Los textos mínimos de contraste siguen los umbrales de los tokens: 4,5 para texto normal y 3 para texto grande y elementos no textuales. '
        'Las imágenes de ejemplo de esta presentación son ilustraciones creadas con IA y no representan un producto real. Se han descartado las imágenes con códigos QR generados por IA que no son funcionales y la portada que muestra un robot de Android sobre la PDA.',
        'OpskrOn_identidad_corporativa_provisional.html y assets/tokens.json. Cautela: identidad y nombre provisionales, sujetos a comprobación.')
    s.rect(56, Y0, 560, 150, fill=WHITE, line=BORDER, r=8)
    s.logo(84, Y0 + 40, 70, 'h', LOGO_PNG, LOGO_SVG)
    s.rect(56, Y0 + 166, 560, 150, fill=INK, r=8)
    s.logo(84, Y0 + 206, 70, 'h', LOGO_INV_PNG, LOGO_INV_SVG, alt='Logotipo inverso de OpskrOn, identidad provisional')
    sw_ = [('Tinta', INK), ('Verde azulado', TEAL), ('Acento', ACC), ('Azul', BLUE), ('Ámbar', AMB), ('Gris', GRAY), ('Borde', BORDER), ('Fondo suave', BG1), ('Fondo claro', BG2), ('Blanco', WHITE)]
    for i, (nm, hx) in enumerate(sw_):
        x_, y_ = 56 + (i % 5) * 112, Y0 + 336 + (i // 5) * 82
        s.rect(x_, y_, 100, 46, fill=hx, line=BORDER, r=6)
        s.text(x_, y_ + 48, 104, 30, [dict(t=nm, size=11.5, bold=True, sp=0), dict(t=hx, size=11, color=GRAY)], lh=1.15, sp=0)
    card(s, 648, Y0, 576, 150, 'Tipografías', ['Títulos: Space Grotesk. Cuerpo: Inter. Licencia SIL OFL 1.1 [V].', 'El PowerPoint usa Calibri como tipografía real y deja las de la identidad como referencia. El HTML y el PDF incrustan Inter.'], accent=TEAL, hh=26, bsize=14.5, sp=6)
    card(s, 648, Y0 + 166, 576, 150, 'Reglas de uso', ['Sin símbolos de marca registrada: el nombre está pendiente de comprobación.', 'Contraste mínimo de 4,5 para texto normal y 3 para texto grande.'], accent=BLUE, hh=26, bsize=14.5, sp=6)
    card(s, 648, Y0 + 332, 576, 160, 'Imágenes', ['Todas las imágenes de ejemplo son ilustraciones creadas con IA y no muestran un producto real.', 'Se descartaron las imágenes con QR no funcionales y la que muestra un robot de Android en la PDA.'], accent=AMB, fill=AMB_BG, hh=26, bsize=14.5, sp=6)
    foot(s); S.append(s)

    # ---------------------------------------------------------------- 28 FAQ
    s = new(28, 'Anexo: seis preguntas que hará cualquier directivo, inversor, cliente o asesor jurídico', 'Anexo B · preguntas frecuentes',
        'Las preguntas frecuentes completas están en la sección 16 de la descripción ampliada. Estas seis son las más importantes. '
        'Uno, el producto no existe todavía: existe diseño y documentación; ninguna de las 563 pruebas escritas se ha ejecutado y cualquier demostración es una maqueta ilustrativa. Dos, valor probatorio: OpskrOn no lo garantiza, ofrece evidencia con un nivel declarado, un registro íntegro y un paquete verificable con un verificador independiente, y los Términos excluyen expresamente el valor probatorio. Tres, sin cobertura el evento se guarda en una cola cifrada y se envía al volver la red, con la hora estimada y su calidad marcada; lo que no funciona sin red es la revocación inmediata de un dispositivo y la entrega de avisos. Cuatro, iPhone: con limitaciones, porque la lectura web de NFC solo existe en Chrome para Android y el nivel es inferior hasta que exista un contenedor nativo, decisión pendiente. Cinco, fichar por otro: es una amenaza que ningún grado elimina, y OpskrOn la dificulta, la detecta y abre revisión humana. Seis, móvil personal: no debe obligarse, el diseño exige una alternativa real y sin coste y las dudas jurídicas están marcadas para revisión de un abogado. '
        'La pregunta sobre el precio no se aborda en esta presentación: todavía no hay precios y los importes del plan son hipótesis por definir.',
        'Descripción ampliada, sección 16, preguntas 1, 3, 4, 5, 6 y 7. Cautela: no se presentan precios porque no existen y quedan fuera de alcance.')
    faqs = [('¿Existe ya el producto?', 'No. Existe diseño y documentación. No hay código, hardware probado en campo ni clientes. Ninguna de las 563 pruebas escritas se ha ejecutado.', ACC),
            ('¿Tiene valor probatorio?', 'OpskrOn no lo garantiza. Ofrece evidencia con nivel declarado, registro íntegro y un verificador independiente. Lo que valga ante un tribunal lo decide el tribunal.', AMB),
            ('¿Qué pasa si no hay cobertura?', 'El evento espera en una cola cifrada y se envía al volver la red, con la hora estimada y su calidad marcada. No funcionan sin red la revocación inmediata ni los avisos.', TEAL),
            ('¿Funciona con iPhone?', 'Con limitaciones. Según las fuentes, la lectura web de NFC solo existe en Chrome para Android [R]. Es del cliente web: un contenedor nativo la resolvería. Hasta entonces hay QR o terminal con tarjeta.', BLUE),
            ('¿Puede un trabajador fichar por otro?', 'Puede intentarlo. Ningún grado lo elimina. OpskrOn lo dificulta con la firma del dispositivo y las reglas de anomalía, lo detecta y abre una revisión humana.', ACC),
            ('¿Obliga al móvil personal?', 'No debe. El diseño exige una alternativa real y sin coste, y que el cliente no sancione su rechazo. Las dudas jurídicas están marcadas para un abogado.', TEAL)]
    cw, ch = 376, 236
    for i, (q, a, col) in enumerate(faqs):
        card(s, 56 + (i % 3) * (cw + 20), Y0 + (i // 3) * (ch + 14), cw, ch, q, a, accent=col, hh=26, hsize=15.5, bsize=15, sp=4, lh=1.36)
    foot(s); S.append(s)
    assert len(S) == TOTAL, len(S)
    return S
