// Pruebas de la retirada de datos personales y de las utilidades de dirección y enlace del asistente externo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultaAprovechable, retirarDatos } from './ia_externa_privacidad.ts';
import { claveCache, enlaceBusquedaVideos, esIpPrivada, esVideo, limpiarEnlace, palabrasClave, validarUrlServicio } from './ia_externa_util.ts';

const limpio = (t: string, o = {}) => retirarDatos(t, o).texto;

test('retira correos, teléfonos, documentos, cuentas y enlaces', () => {
  const t = limpio('Escribe a marta.gomez@empresa.example o llama al +34 600 123 456 / 955-123-456, DNI 12345678Z, NIE X1234567L, IBAN ES91 2100 0418 4502 0005 1332 y mira https://intranet.ejemplo.invalid/p?id=7');
  for (const dato of ['marta.gomez', '600 123', '955-123', '12345678Z', 'X1234567L', '2100 0418', 'intranet.ejemplo']) assert.ok(!t.includes(dato), `queda ${dato}: ${t}`);
  for (const m of ['[correo]', '[teléfono]', '[documento]', '[cuenta]', '[enlace]']) assert.ok(t.includes(m), `falta ${m}: ${t}`);
});

test('retira códigos de empleado en varias formas', () => {
  const t = limpio('El código de empleado 4821 y el empleado nº 77, también EMP-1234 y #99881 piden cambiar la boquilla');
  for (const dato of ['4821', ' 77', '1234', '99881']) assert.ok(!t.includes(dato), `queda ${dato}: ${t}`);
  assert.ok(t.includes('boquilla'));
});

test('retira nombres de persona por presentación, tratamiento, rol y nombre de pila', () => {
  const casos: [string, string[]][] = [
    ['Me llamo Lucía Fernández y no sé cambiar la boquilla', ['Lucía', 'Fernández']],
    ['Don Antonio Ruiz dice que el aspersor gotea', ['Antonio', 'Ruiz']],
    ['Mi jefe se llama Rodrigo Pardo y pide revisar la válvula', ['Rodrigo', 'Pardo']],
    ['Ayer Marta López de la Cruz cambió la boquilla', ['Marta', 'López', 'Cruz']],
    ['Juan no sabe regular el riego por goteo', ['Juan']],
    ['mi compañero Jorge cambió el filtro', ['Jorge']],
  ];
  for (const [entrada, dentro] of casos) {
    const t = limpio(entrada);
    for (const d of dentro) assert.ok(!t.includes(d), `queda ${d} en «${t}»`);
    assert.ok(t.includes('[persona]'), t);
  }
});

test('no destroza la consulta técnica ni marcas ni cantidades', () => {
  for (const q of [
    'Cómo cambio la boquilla de un aspersor Hunter PGP de 25 mm a 4,5 bar',
    'Regular el programador Rain Bird ESP-TM2 con un transformador de 24 V',
    'Podar la Rosa trepadora y limpiar el pilar del porche',
    'Dosificar 250 ml por cada 10 m3 en el sol de la tarde',
  ]) assert.equal(limpio(q), q, `cambió: ${limpio(q)}`);
});

test('nombres y términos privados de la empresa se retiran sin distinguir acentos ni mayúsculas', () => {
  const r = retirarDatos('en la Sede Níjar de Hotel Cálamo hay que revisar el riego, avisa a Gonzalez', { terminos: ['hotel calamo', 'sede nijar'], nombres: ['gonzalez'] });
  assert.ok(!/calamo|cálamo|nijar|níjar|gonzalez/i.test(r.texto), r.texto);
  assert.equal(r.retirados.terminos, 2);
  assert.equal(r.retirados.nombres, 1);
});

test('el resultado no contiene valores en el recuento y consultaAprovechable detecta consultas vacías de técnica', () => {
  const r = retirarDatos('Juan García 600123456 juangarcia@x.example');
  assert.ok(r.total >= 3);
  assert.equal(consultaAprovechable(r.texto), false);
  assert.equal(consultaAprovechable('cambiar la boquilla del aspersor de [persona]'), true);
  assert.ok(!JSON.stringify(r.retirados).match(/Juan|600123456|@/));
});

test('palabras clave y clave de caché no dependen del orden, los acentos ni la puntuación', async () => {
  assert.deepEqual(palabrasClave('¿Cómo cambio la BOQUILLA del aspersor?'), ['cambio', 'boquilla', 'aspersor']);
  assert.equal(await claveCache('cambiar boquilla aspersor'), await claveCache('Aspersor: ¡boquilla cambiar!'));
  assert.notEqual(await claveCache('cambiar boquilla aspersor'), await claveCache('limpiar boquilla aspersor'));
  assert.equal(await claveCache('cambiar boquilla aspersor'), await claveCache('[persona] [teléfono] cambiar boquilla aspersor'), 'las marcas no cuentan');
});

test('direcciones del servicio propio: solo https y nada interno', () => {
  for (const mala of ['http://api.ejemplo.eu', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://10.0.0.5', 'https://169.254.169.254/latest',
    'https://192.168.1.4', 'https://[::1]/', 'https://u:p@api.ejemplo.eu/v1', 'https://api.ejemplo.eu/v1?x=1', 'https://servidor-interno', 'https://api.internal',
    'https://2130706433', 'https://0x7f000001', 'https://[fd00::1]/', 'https://[::ffff:10.1.1.1]/', 'ftp://x.example', 'no es una url']) {
    assert.equal(validarUrlServicio(mala).ok, false, mala);
  }
  const buena = validarUrlServicio('https://llm.ejemplo.eu/v1/');
  assert.ok(buena.ok && buena.url === 'https://llm.ejemplo.eu/v1');
  assert.equal(validarUrlServicio('http://127.0.0.1:55030/v1').ok, false);
  assert.equal(validarUrlServicio('http://127.0.0.1:55030/v1', { permitirLocal: true }).ok, true);
  assert.equal(validarUrlServicio('http://10.0.0.1/v1', { permitirLocal: true }).ok, false);
  assert.ok(esIpPrivada('172.16.0.1') && !esIpPrivada('8.8.8.8'));
});

test('enlaces: solo http(s), sin rastreadores; vídeos reconocidos; búsqueda de vídeos construida por nosotros', () => {
  assert.equal(limpiarEnlace('javascript:alert(1)'), null);
  assert.equal(limpiarEnlace('https://u:p@x.example/a'), null);
  const e = limpiarEnlace('https://www.ejemplo.eu/guia?utm_source=a&id=3#x', 'Guía');
  assert.ok(e && e.url === 'https://www.ejemplo.eu/guia?id=3#x' && !e.url.includes('utm'));
  assert.ok(esVideo(limpiarEnlace('https://youtu.be/abc')!));
  assert.ok(esVideo(limpiarEnlace('https://www.youtube.com/watch?v=abc')!));
  assert.ok(esVideo(limpiarEnlace('https://vertexaisearch.cloud.google.com/grounding-api-redirect/zzz', 'youtube.com')!));
  assert.ok(!esVideo(limpiarEnlace('https://www.ejemplo.eu/guia')!));
  assert.equal(enlaceBusquedaVideos('cambiar boquilla [persona] aspersor'), 'https://www.youtube.com/results?search_query=cambiar%20boquilla%20aspersor');
});
