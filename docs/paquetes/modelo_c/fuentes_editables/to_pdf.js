const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const src = process.argv[2];
  const out = process.argv[3];
  const landscape = process.argv[4] === 'landscape';
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.resolve(src));
  await p.waitForTimeout(500);
  await p.pdf({
    path: out, format: 'A4', landscape: landscape, preferCSSPageSize: landscape, printBackground: true, displayHeaderFooter: true,
    margin: { top: '16mm', bottom: '16mm', left: '15mm', right: '15mm' },
    headerTemplate: '<div style="font-size:7px;color:#667;width:100%;padding:0 15mm;">Kanten Ops · Modelo C, placa NFC y móvil · versión 0.4, 2026-11-21, borrador para revisión</div>',
    footerTemplate: '<div style="font-size:7px;color:#667;width:100%;padding:0 15mm;display:flex;justify-content:space-between;"><span>Documento interno, no es asesoramiento legal</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>'
  });
  await b.close();
})();
