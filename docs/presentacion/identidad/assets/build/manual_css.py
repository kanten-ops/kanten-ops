MANUAL_CSS = '''
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--k-bg);color:var(--k-text);font-family:var(--k-font-body);font-size:1rem;line-height:1.55}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
a{color:var(--k-info)}
:focus-visible{outline:3px solid var(--k-focus);outline-offset:2px}
h1,h2,h3,h4{font-family:var(--k-font-title);line-height:1.15;letter-spacing:-.01em;margin:0 0 .5em}
h1{font-size:clamp(2rem,5vw,var(--k-t5))}
h2{font-size:var(--k-t3);margin-top:0}
h3{font-size:var(--k-t2);margin-top:2rem}
h4{font-size:var(--k-t1)}
p,li{max-width:72ch}
p{margin:0 0 1em}
.mut{color:var(--k-text-2);font-size:.85rem}
header.top{background:var(--k-surface);border-bottom:1px solid var(--k-line)}
header.top .wrap{padding-top:40px;padding-bottom:40px}
.kicker{font-size:var(--k-t-1);text-transform:uppercase;letter-spacing:.08em;font-weight:600;color:var(--k-text-2)}
.aviso{border:2px solid var(--k-warn);border-radius:var(--k-r-md);padding:16px 20px;background:var(--k-surface);margin:24px 0}
.aviso strong{color:var(--k-warn)}
nav.toc{background:var(--k-surface-2);border-bottom:1px solid var(--k-line)}
nav.toc ol{margin:0;padding:16px 16px 16px 40px;columns:3 240px;column-gap:24px;font-size:.92rem}
nav.toc li{break-inside:avoid;margin:2px 0}
section{padding:56px 0 8px;border-bottom:1px solid var(--k-line)}
section:last-of-type{border-bottom:0}
.sec-n{break-after:avoid;font-family:var(--k-font-title);color:var(--k-primary);font-weight:700;font-size:var(--k-t1)}
.grid{display:grid;gap:16px}
.g2x{grid-template-columns:1fr 1fr}@media (max-width:640px){.g2x{grid-template-columns:1fr}}
.grid{margin-bottom:16px}
.g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}
.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}
.g4{grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))}
.card{background:var(--k-surface);border:1px solid var(--k-line);border-radius:var(--k-r-md);padding:20px;break-inside:avoid}
.card h4{margin-bottom:.4em}
.card.rec{border:2px solid var(--k-primary)}
.card .cn{font-family:var(--k-font-title);font-weight:700;color:var(--k-text-2);margin-bottom:8px}
.card svg{display:block;margin-bottom:12px}
.tag{font-family:var(--k-font-body);font-size:.72rem;font-weight:600;border:1.5px solid var(--k-primary);color:var(--k-primary);border-radius:99px;padding:1px 9px;vertical-align:middle;letter-spacing:0}
.riesgo{font-size:.9rem;color:var(--k-text-2)}
table{border-collapse:collapse;width:100%;font-size:.92rem;background:var(--k-surface);border:1px solid var(--k-line);border-radius:var(--k-r-sm)}
th,td{padding:10px 12px;text-align:left;vertical-align:top;border-bottom:1px solid var(--k-line)}
th{background:var(--k-surface-2);font-weight:600}
td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.tw{overflow-x:auto;margin:16px 0}
.chip{display:inline-block;min-width:44px;text-align:center;padding:4px 8px;border-radius:6px;font-weight:700;border:1px solid rgba(0,0,0,.12)}
.ok,.no{border-radius:var(--k-r-md);padding:14px 16px;background:var(--k-surface);border-left:6px solid var(--k-primary);margin:0 0 12px}
.no{border-left-color:var(--k-alert)}
.ok b,.no b{display:block;font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px}
.ok b{color:var(--k-primary)}.no b{color:var(--k-alert)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:12px}
.pair>div>*{margin:0}
@media (max-width:640px){.pair{grid-template-columns:1fr}}
.sw{border-radius:var(--k-r-md);overflow:hidden;border:1px solid var(--k-line);background:var(--k-surface);break-inside:avoid}
.sw .c{height:84px;display:flex;align-items:flex-end;padding:8px 12px;font-weight:700}
.sw .i{padding:10px 12px;font-size:.86rem}
.sw .i b{font-size:.95rem}
.sw code{font-size:.84rem}
pre{background:var(--k-ink);color:var(--k-bg1);border-radius:var(--k-r-md);padding:16px;overflow-x:auto;font-size:.82rem;line-height:1.5;break-inside:avoid}
code{font-family:ui-monospace,"JetBrains Mono",Consolas,monospace}
.stage{background:#fff;border:1px solid var(--k-line);border-radius:var(--k-r-md);padding:24px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:24px;break-inside:avoid;color:#12262B}
.stage.dark{background:#12262B;border-color:#12262B;color:#EAF0F0}
.stage.soft{background:#EAF0F0}
.stage.teal{background:#0B7A6F}
.lab{font-size:.78rem;color:var(--k-text-2);margin-top:6px;text-align:center}
.bad-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}
.bad{margin:0;break-inside:avoid}
.bad-in{border:1px solid var(--k-line);border-radius:var(--k-r-md);height:116px;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:12px}
.bad figcaption{font-size:.86rem;margin-top:6px}
.x{display:inline-flex;width:20px;height:20px;border-radius:50%;background:var(--k-alert);color:var(--k-surface);font-size:.7rem;font-weight:700;align-items:center;justify-content:center;margin-right:8px;vertical-align:middle}
.icons{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:12px}
.icons figure{margin:0;background:var(--k-surface);border:1px solid var(--k-line);border-radius:var(--k-r-md);padding:14px 8px 10px;text-align:center;color:var(--k-primary);break-inside:avoid}
.icons figcaption{font-size:.8rem;color:var(--k-text);margin-top:6px}
figure.im{margin:0;break-inside:avoid}
figure.im img{width:100%;height:auto;border-radius:var(--k-r-md);display:block;border:1px solid var(--k-line)}
figure.im figcaption{font-size:.84rem;color:var(--k-text-2);margin-top:6px}
.fit{max-width:100%;overflow:hidden;border:1px solid var(--k-line);border-radius:var(--k-r-md);background:#fff;break-inside:avoid}
.fit-in{transform-origin:0 0}
.fit.nb{border:0;background:transparent}
.scale-row{display:flex;align-items:flex-end;gap:28px;flex-wrap:wrap}
.tb{display:grid;grid-template-columns:110px 1fr;gap:6px 16px;align-items:baseline}
.tscale{display:grid;grid-template-columns:90px minmax(0,1fr);overflow-wrap:anywhere;gap:4px 16px;align-items:baseline;padding:10px 0;border-bottom:1px solid var(--k-line)}
.dk{background:#12262B;color:#EAF0F0;border-radius:var(--k-r-md);padding:20px;border:1px solid #34545A}
footer.pie{padding:40px 0 64px;color:var(--k-text-2);font-size:.88rem}
.lay{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-end}
.lay svg{max-width:100%;height:auto}
@media print{
 :root{--k-bg:#fff}
 body{font-size:10.5pt;background:#fff}
 nav.toc,.noprint{display:none}
 header.top .wrap{padding-top:0}
 section{padding-top:28px;break-before:auto}
 h2,h3,h4{break-after:avoid}
 .fit-in{zoom:var(--ps)!important}
 .fit{width:calc(var(--w)*var(--ps)*1px + 2px)!important}
 a{color:inherit}
 .wrap{max-width:none;padding:0}
}
'''
