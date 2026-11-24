// Exporta PNG a 1x y 2x con Playwright. Uso: node export_png.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const A = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(A, f), 'utf8');
const out = (n, x) => path.join(A, 'png', `${n}@${x}x.png`);
(async () => {
  fs.mkdirSync(path.join(A, 'png'), { recursive: true });
  const b = await chromium.launch();
  // Logotipos y símbolos: SVG con tamaño nominal (1x = altura del símbolo 96 px; 2x = 192 px)
  const svgs = { 'simbolo': 'svg/simbolo.svg', 'simbolo-monocromo': 'svg/simbolo-monocromo.svg', 'simbolo-inverso': 'svg/simbolo-inverso.svg',
    'logotipo-horizontal': 'svg/logotipo-horizontal.svg', 'logotipo-vertical': 'svg/logotipo-vertical.svg',
    'logotipo-monocromo': 'svg/logotipo-monocromo.svg', 'logotipo-inverso': 'svg/logotipo-inverso.svg', 'favicon': 'svg/favicon.svg' };
  for (const [n, f] of Object.entries(svgs)) {
    const s = read(f); const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const k = n === 'favicon' ? 32 / 64 : 96 / 64;
    const w = Math.round(m[1] * k), h = Math.round(m[2] * k);
    const img = s.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${w}" height="${h}"`);
    for (const x of [1, 2]) {
      const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: x });
      await p.setContent(`<body style="margin:0;background:transparent">${img}</body>`);
      await p.screenshot({ path: out(n, x), omitBackground: true }); await p.close();
    }
  }
  // Plantillas HTML y avatar: tamaño fijo del elemento .ap (o del SVG)
  const tpls = { 'plantillas/portada-presentacion-16x9.html': 'portada-16x9', 'plantillas/membrete-a4.html': 'membrete-a4',
    'plantillas/tarjeta-visita.html': 'tarjeta-visita', 'plantillas/firma-correo.html': 'firma-correo',
    'plantillas/etiqueta-placa.html': 'etiqueta-placa', 'plantillas/rotulacion-terminal.html': 'rotulacion-terminal', 'plantillas/avatar-ejemplo.html': 'avatar-ejemplo' };
  for (const [f, n] of Object.entries(tpls)) {
    for (const x of [1, 2]) {
      const p = await b.newPage({ viewport: { width: 1920, height: 1100 }, deviceScaleFactor: x });
      await p.goto('file://' + path.join(A, f)); await p.waitForTimeout(300);
      await p.locator('.ap').first().screenshot({ path: out(n, x) }); await p.close();
    }
  }
  for (const n of ['avatar', 'avatar-inverso']) {
    for (const x of [1, 2]) {
      const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: x });
      await p.setContent(`<body style="margin:0">${read('plantillas/' + n + '.svg')}</body>`);
      await p.screenshot({ path: out(n, x) }); await p.close();
    }
  }
  await b.close();
})();
