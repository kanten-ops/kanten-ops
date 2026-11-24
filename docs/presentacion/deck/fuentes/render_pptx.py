# -*- coding: utf-8 -*-
from pptx import Presentation
from pptx.util import Emu, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR, MSO_AUTO_SIZE
from pptx.enum.dml import MSO_LINE
from pptx.oxml.ns import qn
from lxml import etree
from deck_lib import *

PX = 9525
FONT = 'Calibri'
PTS = 0.75 * 1.08   # Calibri es más estrecha que Inter: se compensa para igualar la mancha de texto
def pt(px): return Pt(round(px * PTS * 2) / 2)
def E(v): return Emu(int(round(v * PX)))
def rgb(h): return RGBColor.from_string(h.lstrip('#').upper())
ALIGN = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}
ANCH = {'t': MSO_ANCHOR.TOP, 'm': MSO_ANCHOR.MIDDLE, 'b': MSO_ANCHOR.BOTTOM}

def _fill_paras(tf, paras, pad, anchor):
    tf.word_wrap = True
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = E(pad)
    tf.vertical_anchor = ANCH[anchor]
    for i, q in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = ALIGN[q['align']]
        p.line_spacing = max(0.8, q['lh'] / 1.32)
        p.space_after = Pt(q['sp'] * 0.75) if i < len(paras) - 1 else Pt(0)
        p.space_before = Pt(0)
        for t, b, c in parse_runs(q['t']):
            r = p.add_run()
            r.text = t
            f = r.font
            f.name = FONT
            f.size = pt(q['size'])
            f.bold = bool(q['bold'] or b)
            f.italic = bool(q.get('italic'))
            f.color.rgb = rgb(c or q['color'])
        if q['bullet']:
            pPr = p._p.get_or_add_pPr()
            pPr.set('marL', str(16 * PX)); pPr.set('indent', str(-14 * PX))
            clr = etree.SubElement(pPr, qn('a:buClr')); sc = etree.SubElement(clr, qn('a:srgbClr')); sc.set('val', TEAL.lstrip('#'))
            bf = etree.SubElement(pPr, qn('a:buFont')); bf.set('typeface', 'Arial')
            bc = etree.SubElement(pPr, qn('a:buChar')); bc.set('char', '•')

def _cell_border(cell, bottom_color=None):
    tcPr = cell._tc.get_or_add_tcPr()
    def ln(tag, color):
        e = etree.Element(qn(tag))
        if color:
            e.set('w', '9525'); e.set('cap', 'flat'); e.set('cmpd', 'sng'); e.set('algn', 'ctr')
            sf = etree.SubElement(e, qn('a:solidFill')); c = etree.SubElement(sf, qn('a:srgbClr')); c.set('val', color.lstrip('#'))
            d = etree.SubElement(e, qn('a:prstDash')); d.set('val', 'solid')
        else:
            e.set('w', '0'); etree.SubElement(e, qn('a:noFill'))
        return e
    for i, (tag, col) in enumerate([('a:lnL', None), ('a:lnR', None), ('a:lnT', None), ('a:lnB', bottom_color)]):
        tcPr.insert(i, ln(tag, col))

def build_pptx(slides, out, total):
    prs = Presentation()
    prs.slide_width = E(W); prs.slide_height = E(H)
    layout = prs.slide_layouts[5]  # solo título
    cp = prs.core_properties
    cp.title = 'Kanten Ops: presentación ejecutiva detallada'
    cp.author = 'Kanten Ops'
    cp.subject = 'Borrador para revisión. Documento interno, no es asesoramiento legal.'
    cp.keywords = 'Kanten; evidencia de presencia; trabajo de campo; borrador'
    for s in slides:
        sl = prs.slides.add_slide(layout)
        bg = sl.background.fill; bg.solid(); bg.fore_color.rgb = rgb(BG2)
        for e in s.els:
            t = e['t']
            if t == 'rect':
                shp = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if e['r'] else MSO_SHAPE.RECTANGLE, E(e['x']), E(e['y']), E(e['w']), E(e['h']))
                if e['r']:
                    shp.adjustments[0] = min(0.5, e['r'] / max(1, min(e['w'], e['h'])))
                if e['fill']:
                    shp.fill.solid(); shp.fill.fore_color.rgb = rgb(e['fill'])
                else:
                    shp.fill.background()
                if e['line']:
                    shp.line.color.rgb = rgb(e['line']); shp.line.width = Pt(e['lw'] * 0.75)
                    if e['dash']: shp.line.dash_style = MSO_LINE.DASH
                else:
                    shp.line.fill.background()
                shp.shadow.inherit = False
                st_ = shp._element.find(qn('p:style'))
                if st_ is not None:
                    shp._element.remove(st_)
            elif t == 'text':
                if e['role'] == 'title':
                    tb = sl.shapes.title
                    tb.left, tb.top, tb.width, tb.height = E(e['x']), E(e['y']), E(e['w']), E(e['h'])
                    tf = tb.text_frame
                else:
                    tb = sl.shapes.add_textbox(E(e['x']), E(e['y']), E(e['w']), E(e['h']))
                    tf = tb.text_frame
                _fill_paras(tf, e['paras'], e['pad'], e['anchor'])
            elif t in ('img', 'svg', 'logo'):
                path = e['path'] if t == 'img' else e['png']
                pic = sl.shapes.add_picture(path, E(e['x']), E(e['y']), E(e['w']), E(e['h']))
                pic._element.nvPicPr.cNvPr.set('descr', e['alt'])
            elif t == 'table':
                nrows, ncols = len(e['rows']) + 1, len(e['col_w'])
                tw = sum(e['col_w']); th = e['hh'] + sum(e['rhs'])
                gf = sl.shapes.add_table(nrows, ncols, E(e['x']), E(e['y']), E(tw), E(th))
                tbl = gf.table
                tblPr = tbl._tbl.tblPr
                for a in ('firstRow', 'bandRow'): tblPr.set(a, '0')
                for i, cw in enumerate(e['col_w']): tbl.columns[i].width = E(cw)
                tbl.rows[0].height = E(e['hh'])
                for i, rh in enumerate(e['rhs']): tbl.rows[i + 1].height = E(rh)
                def setcell(cell, txt, size, bold, color, fill, bottom):
                    cell.margin_left = cell.margin_right = E(e['padx']); cell.margin_top = cell.margin_bottom = E(e['pady'])
                    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                    cell.fill.solid(); cell.fill.fore_color.rgb = rgb(fill)
                    tf = cell.text_frame; tf.word_wrap = True
                    p = tf.paragraphs[0]; p.line_spacing = max(0.8, e['lh'] / 1.32)
                    for tt, b, c in parse_runs(txt):
                        r = p.add_run(); r.text = tt; f = r.font; f.name = FONT
                        f.size = pt(size); f.bold = bool(bold or b); f.color.rgb = rgb(c or color)
                    _cell_border(cell, bottom)
                for j, htxt in enumerate(e['header']):
                    setcell(tbl.cell(0, j), htxt, e['hsize'], True, e['hcolor'], e['hfill'], None)
                for i, row in enumerate(e['rows']):
                    fill = BG1 if (e['zebra'] and i % 2 == 1) else WHITE
                    for j, ctxt in enumerate(row):
                        setcell(tbl.cell(i + 1, j), ctxt, e['size'], e['first_bold'] and j == 0, INK, fill, BORDER)
        sl.notes_slide.notes_text_frame.text = s.notes + '\n\nReferencia: ' + s.ref
    prs.save(out)
