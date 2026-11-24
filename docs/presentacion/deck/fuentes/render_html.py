# -*- coding: utf-8 -*-
import base64, io, html as H_
from fontTools import subset
from fontTools.ttLib import TTFont
from deck_lib import *

def _b64(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(Path(path).read_bytes()).decode()

def font_face(otf, weight):
    opts = subset.Options(); opts.flavor = 'woff'; opts.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk']
    f = TTFont(otf); sub = subset.Subsetter(opts)
    uni = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2192, 0x2212, 0x20AC, 0x00B7]
    sub.populate(unicodes=uni); sub.subset(f); f.flavor = 'woff'
    buf = io.BytesIO(); f.save(buf)
    return ("@font-face{font-family:'InterK';font-weight:%d;font-style:normal;font-display:block;src:url(data:font/woff;base64,%s) format('woff')}"
            % (weight, base64.b64encode(buf.getvalue()).decode()))

def runs_html(text):
    out = []
    for t, b, c in parse_runs(text):
        st = ''
        if b: st += 'font-weight:700;'
        if c: st += f'color:{c};'
        t = H_.escape(t)
        out.append(f'<span style="{st}">{t}</span>' if st else t)
    return ''.join(out)

def el_html(e, slide_n):
    t = e['t']
    pos = f"left:{e['x']:.1f}px;top:{e['y']:.1f}px;width:{e['w']:.1f}px;height:{e['h']:.1f}px;" if t != 'table' else f"left:{e['x']:.1f}px;top:{e['y']:.1f}px;"
    if t == 'rect':
        st = pos
        if e['fill']: st += f"background:{e['fill']};"
        if e['line']: st += f"border:{e['lw']}px {'dashed' if e['dash'] else 'solid'} {e['line']};box-sizing:border-box;"
        if e['r']: st += f"border-radius:{e['r']}px;"
        return f'<div class="e" style="{st}"></div>'
    if t == 'text':
        jc = {'t': 'flex-start', 'm': 'center', 'b': 'flex-end'}[e['anchor']]
        ps = []
        for i, q in enumerate(e['paras']):
            st = (f"font-size:{q['size']}px;line-height:{q['lh']};color:{q['color']};text-align:{ {'l':'left','c':'center','r':'right'}[q['align']] };"
                  f"margin:0 0 {q['sp'] if i < len(e['paras'])-1 else 0}px;")
            if q['bold']: st += 'font-weight:700;'
            if q.get('italic'): st += 'font-style:italic;'
            cls = ' class="bl"' if q['bullet'] else ''
            ps.append(f'<p{cls} style="{st}">{runs_html(q["t"])}</p>')
        tag = 'h2' if e['role'] == 'title' else 'div'
        extra = ' data-fit="1"'
        ls = f"letter-spacing:{e['spacing']}px;" if e['spacing'] else ''
        return f'<{tag} class="e tb" style="{pos}justify-content:{jc};padding:{e["pad"]}px;box-sizing:border-box;{ls}"{extra}>{"".join(ps)}</{tag}>'
    if t == 'img':
        return f'<img class="e" style="{pos}object-fit:cover" src="{_b64(e["path"], "image/jpeg")}" alt="{H_.escape(e["alt"])}">'
    if t == 'svg':
        return f'<img class="e" style="{pos}" src="{_b64(e["svg"], "image/svg+xml")}" alt="{H_.escape(e["alt"])}">'
    if t == 'logo':
        return f'<img class="e" style="{pos}" src="{_b64(e["svg"], "image/svg+xml")}" alt="{H_.escape(e["alt"])}">'
    if t == 'table':
        out = []; y = e['y']; x0 = e['x']
        def row(cells, hgt, fill, color, bold_first, size, bottom, is_h):
            nonlocal y
            xx = x0; parts = []
            for j, c in enumerate(cells):
                b = is_h or (bold_first and j == 0)
                parts.append(f'<div class="e tb" data-fit="1" style="left:{xx}px;top:{y:.1f}px;width:{e["col_w"][j]}px;height:{hgt:.1f}px;padding:0 {e["padx"]}px;'
                             f'box-sizing:border-box;justify-content:center;background:{fill};{"border-bottom:1px solid "+bottom+";" if bottom else ""}">'
                             f'<p style="margin:0;font-size:{size}px;line-height:{e["lh"]};color:{color};{"font-weight:700;" if b else ""}">{runs_html(c)}</p></div>')
                xx += e['col_w'][j]
            y += hgt
            return ''.join(parts)
        out.append(row(e['header'], e['hh'], e['hfill'], e['hcolor'], False, e['hsize'], None, True))
        for i, r in enumerate(e['rows']):
            fill = BG1 if (e['zebra'] and i % 2 == 1) else WHITE
            out.append(row(r, e['rhs'][i], fill, INK, e['first_bold'], e['size'], BORDER, False))
        return ''.join(out)
    return ''

CSS = r"""
:root{--k-ink:#12262B;--k-teal:#0B7A6F;--k-accent:#B23F0C;--k-blue:#2455B8;--k-amber:#9A5B00;--k-gray:#44595E;--k-border:#CBD8D9;--k-bg1:#EAF0F0;--k-bg2:#F6F9F9;--k-white:#FFFFFF;--s:1}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:#0C1A1E;font-family:'InterK',Inter,Calibri,Carlito,Arial,sans-serif;color:var(--k-ink);overflow:hidden}
.deck{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
.slide{display:none}.slide.active{display:block}
.frame{width:calc(1280px*var(--s));height:calc(720px*var(--s));position:relative;overflow:hidden;background:var(--k-bg2);box-shadow:0 8px 40px rgba(0,0,0,.45)}
.canvas{position:absolute;left:0;top:0;width:1280px;height:720px;transform:scale(var(--s));transform-origin:0 0;background:var(--k-bg2)}
.e{position:absolute;display:block;margin:0}
.tb{display:flex;flex-direction:column;overflow:visible;font-weight:400}
h2.tb{font-size:inherit}
.bl{position:relative;padding-left:16px}.bl::before{content:"\2022";position:absolute;left:3px;color:var(--k-teal);font-weight:700}
.notes{display:none}
#ui{position:fixed;left:0;right:0;bottom:0;display:flex;gap:6px;justify-content:center;align-items:center;padding:8px;z-index:20;opacity:.0;transition:opacity .2s}
body:hover #ui,#ui:focus-within{opacity:1}
#ui button,#top button{font:600 13px/1 'InterK',Arial,sans-serif;color:#EAF0F0;background:#12262B;border:1px solid #34545A;border-radius:999px;padding:9px 14px;cursor:pointer}
#ui button:hover,#top button:hover,#ui button:focus-visible,#top button:focus-visible{background:#1A3237;outline:2px solid #7796D3}
#pos{color:#A4B1B3;font:600 13px 'InterK',Arial,sans-serif;min-width:64px;text-align:center}
#bar{position:fixed;left:0;top:0;height:3px;background:#54A29A;z-index:30;width:0}
#idx{position:fixed;top:0;left:0;bottom:0;width:min(420px,92vw);background:#0C1A1E;color:#EAF0F0;z-index:40;transform:translateX(-102%);transition:transform .2s;overflow:auto;padding:16px;border-right:1px solid #34545A}
#idx.open{transform:none}
#idx h3{margin:4px 0 12px;font-size:15px;color:#54A29A}
#idx ol{list-style:none;margin:0;padding:0}
#idx li button{all:unset;display:flex;gap:10px;width:100%;padding:8px 10px;border-radius:8px;cursor:pointer;font:500 14px/1.3 'InterK',Arial,sans-serif;color:#EAF0F0}
#idx li button:hover,#idx li button:focus-visible{background:#1A3237;outline:2px solid #7796D3}
#idx li b{color:#54A29A;min-width:26px}
#idx li.cur button{background:#12262B}
body.print,body.reading{overflow:auto;background:#CBD8D9}
body.print .deck,body.reading .deck{position:static;display:block;padding:16px 0}
body.print .slide,body.reading .slide{display:block;margin:0 auto 20px}
body.print #ui,body.reading #ui{display:none}
body.print .frame{--s:1!important;margin:0 auto}
body.reading .slide{width:calc(100vw - 24px);margin:0 auto 22px}
body.reading .notes{display:block;background:#fff;border:1px solid var(--k-border);border-radius:10px;padding:14px;margin-top:8px;font-size:15px;line-height:1.5;white-space:pre-line}
body.reading .notes b{color:var(--k-teal)}
#top{position:fixed;right:10px;top:10px;z-index:25;display:flex;gap:6px}
body.reading #top{position:sticky;top:0;justify-content:flex-end;background:#12262B;padding:8px;right:0}
@page{size:1280px 720px;margin:0}
@media print{
 html,body{height:auto;overflow:visible;background:#fff}
 #ui,#top,#bar,#idx,.notes{display:none!important}
 .deck{position:static;display:block;padding:0}
 .slide{display:block!important;page-break-after:always;break-after:page;margin:0;width:1280px;height:720px}
 .frame{--s:1!important;width:1280px;height:720px;box-shadow:none}
 .canvas{transform:none}
}
"""
JS = r"""
(function(){
 var slides=[].slice.call(document.querySelectorAll('.slide')),N=slides.length,cur=0;
 var pos=document.getElementById('pos'),bar=document.getElementById('bar'),idx=document.getElementById('idx');
 function mode(){return document.body.classList.contains('print')||document.body.classList.contains('reading')}
 function fit(){
  var small=window.innerWidth<=820&&!document.body.classList.contains('print');
  document.body.classList.toggle('reading',small);
  var frames=document.querySelectorAll('.frame');
  frames.forEach(function(f){
   var s;
   if(document.body.classList.contains('print')) s=1;
   else if(small) s=(window.innerWidth-24)/1280;
   else s=Math.min(window.innerWidth/1280,window.innerHeight/720);
   f.style.setProperty('--s',s);
  });
 }
 function show(n,noHash){
  cur=Math.max(0,Math.min(N-1,n));
  slides.forEach(function(s,i){s.classList.toggle('active',i===cur)});
  pos.textContent=(cur+1)+' / '+N;bar.style.width=((cur+1)/N*100)+'%';
  [].forEach.call(idx.querySelectorAll('li'),function(li,i){li.classList.toggle('cur',i===cur)});
  if(!noHash)history.replaceState(null,'','#'+(cur+1));
  if(mode()){slides[cur].scrollIntoView({block:'start'})}
 }
 function toggleIdx(){idx.classList.toggle('open')}
 function togglePrint(){document.body.classList.toggle('print');fit();show(cur)}
 document.getElementById('prev').onclick=function(){show(cur-1)};
 document.getElementById('next').onclick=function(){show(cur+1)};
 document.getElementById('bidx').onclick=toggleIdx;
 document.getElementById('tidx').onclick=toggleIdx;
 document.getElementById('bprint').onclick=togglePrint;
 document.getElementById('tprint').onclick=function(){window.print()};
 document.getElementById('bfull').onclick=function(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()};
 [].forEach.call(idx.querySelectorAll('li button'),function(b,i){b.onclick=function(){show(i);if(!mode())idx.classList.remove('open')}});
 document.addEventListener('keydown',function(e){
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();show(cur+1)}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();show(cur-1)}
  else if(e.key==='Home')show(0);else if(e.key==='End')show(N-1);
  else if(e.key==='i'||e.key==='I')toggleIdx();
  else if(e.key==='p'||e.key==='P')togglePrint();
  else if(e.key==='Escape')idx.classList.remove('open');
 });
 var tx=null;document.addEventListener('touchstart',function(e){tx=e.touches[0].clientX},{passive:true});
 document.addEventListener('touchend',function(e){if(tx===null||mode())return;var d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>50)show(cur+(d<0?1:-1));tx=null},{passive:true});
 window.addEventListener('resize',fit);window.addEventListener('load',function(){fit();show(cur,true)});window.addEventListener('orientationchange',function(){setTimeout(fit,200)});
 var h=parseInt((location.hash||'').slice(1),10);
 fit();show(isNaN(h)?0:h-1,true);
 window.__fit=function(){return slides.map(function(s,i){var bad=[];s.querySelectorAll('[data-fit]').forEach(function(t){if(t.scrollHeight>t.clientHeight+1||t.scrollWidth>t.clientWidth+1)bad.push((t.textContent||'').slice(0,50))});return [i+1,bad]})};
})();
"""

def build_html(slides, out, total):
    faces = font_face(FONT_R, 400) + font_face(FONT_B, 700)
    parts = []
    for s in slides:
        body = ''.join(el_html(e, s.n) for e in s.els)
        notes = H_.escape(s.notes) + '\n\n<b>Referencia:</b> ' + H_.escape(s.ref)
        parts.append(f'<section class="slide" id="s{s.n}" aria-label="Diapositiva {s.n} de {total}: {H_.escape(plain(s.title))}"><div class="frame"><div class="canvas">{body}</div></div><div class="notes"><b>Notas del orador, diapositiva {s.n}.</b>\n{notes}</div></section>')
    lis = ''.join(f'<li><button type="button"><b>{s.n}</b><span>{H_.escape(plain(s.title))}</span></button></li>' for s in slides)
    doc = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kanten Ops: presentación ejecutiva detallada</title>
<meta name="description" content="Borrador para revisión. Documento interno, no es asesoramiento legal. Hoy todo está en diseño y documentación.">
<style>{faces}{CSS}</style></head><body>
<div id="bar"></div>
<div id="top"><button id="tidx" type="button" aria-label="Abrir el índice">Índice</button><button id="tprint" type="button">Imprimir o guardar PDF</button></div>
<nav id="idx" aria-label="Índice de diapositivas"><h3>Índice. Atajos: flechas, I índice, P vista de impresión</h3><ol>{lis}</ol></nav>
<main class="deck">{''.join(parts)}</main>
<div id="ui" role="toolbar" aria-label="Controles"><button id="prev" type="button" aria-label="Diapositiva anterior">Anterior</button><span id="pos">1 / {total}</span><button id="next" type="button" aria-label="Diapositiva siguiente">Siguiente</button><button id="bidx" type="button">Índice</button><button id="bprint" type="button">Vista de impresión</button><button id="bfull" type="button">Pantalla completa</button></div>
<script>{JS}</script></body></html>"""
    Path(out).write_text(doc, encoding='utf-8')
