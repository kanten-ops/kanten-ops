// Pruebas de la clasificación de tareas de riesgo y del cifrado de la clave de empresa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIAS_DEFECTO, categoriasEfectivas, clasificarRiesgo, leerClasificacion, mensajeRiesgo } from './ia_externa_riesgo.ts';
import { cifrarClave, crearLlavero, descifrarClave, leerKek, limpiarSecretos } from './ia_externa_cifrado.ts';

const ids = (t: string, cfg = {}) => clasificarRiesgo(t, categoriasEfectivas(cfg)).categorias.map((c) => c.id);

test('las siete categorías por defecto detectan sus tareas', () => {
  assert.deepEqual(CATEGORIAS_DEFECTO.map((c) => c.id), ['electricidad', 'gas', 'altura', 'quimicos', 'atrapamiento', 'confinados', 'primeros_auxilios']);
  assert.ok(ids('Cómo cambio el cuadro eléctrico del cuarto de riego').includes('electricidad'));
  assert.ok(ids('El transformador de 24 V del programador está quemado').includes('electricidad'));
  assert.ok(ids('Huele a gas junto a la caldera').includes('gas'));
  assert.ok(ids('Tengo que limpiar los cristales de la fachada con un andamio').includes('altura'));
  assert.ok(ids('Puedo mezclar lejía con amoníaco para el suelo?').includes('quimicos'));
  assert.ok(ids('Cómo quito la protección de la cinta transportadora').includes('atrapamiento'));
  assert.ok(ids('Hay que entrar en una arqueta de la depuradora').includes('confinados'));
  assert.ok(ids('Un compañero está inconsciente y sangrando').includes('primeros_auxilios'));
});

test('la consulta del aspersor no se bloquea, ni las palabras parecidas', () => {
  for (const q of ['Cómo cambio la cabeza de un aspersor pequeño', 'Regular la altura del aspersor emergente', 'Gasto de agua del riego por goteo',
    'Limpiar las escaleras del edificio', 'Cambiar la boquilla de la electroválvula del sector 3']) {
    assert.deepEqual(ids(q), [], q);
  }
});

test('la lista es configurable por empresa y por sector', () => {
  assert.deepEqual(ids('Cómo bajar el ph de la piscina con ácido'), ['quimicos']);
  assert.ok(ids('Hay que dosificar algicida', { sector: 'piscinas' }).includes('quimicos'));
  assert.deepEqual(ids('Hay que dosificar algicida'), []);
  assert.deepEqual(ids('Mezclar lejía con amoníaco', { desactivadas: ['quimicos'] }), []);
  assert.ok(ids('Cambiar la cuchilla del cortacésped', { sector: 'fincas' }).includes('atrapamiento'));
  const propias = { personalizadas: [{ id: 'soldadura', nombre: 'Soldadura', palabras: ['Soldar', 'arco!'] }] };
  assert.deepEqual(ids('Quiero soldar una tubería', propias), ['soldadura']);
  assert.deepEqual(ids('Un arco bonito', propias), ['soldadura']);
  assert.deepEqual(ids('Un arcoiris', propias), []);
  // Una categoría propia no puede ocupar el id de una de plataforma ni traer regex.
  assert.equal(categoriasEfectivas({ personalizadas: [{ id: 'gas', nombre: 'x', palabras: ['holaquetal'] }] }).filter((c) => c.id === 'gas').length, 1);
});

test('lectura del modelo pequeño: falla cerrado', () => {
  const cats = categoriasEfectivas();
  assert.deepEqual(leerClasificacion('{"riesgo": false, "categorias": []}', cats), { ok: true, riesgo: false, categorias: [] });
  const r = leerClasificacion('Claro: {"riesgo": true, "categorias": ["gas", "inventada"]}', cats);
  assert.ok(r.ok && r.riesgo && r.categorias.length === 1 && r.categorias[0]!.id === 'gas');
  const sinId = leerClasificacion('{"riesgo": true, "categorias": []}', cats);
  assert.ok(sinId.ok && sinId.riesgo && sinId.categorias[0]!.id === 'general');
  assert.equal(leerClasificacion('no sé', cats).ok, false);
  assert.equal(leerClasificacion('{"riesgo": "quizá"}', cats).ok, false);
  assert.match(mensajeRiesgo(['Gas y combustibles']), /responsable|procedimiento/);
});

test('cifrado de la clave: ida y vuelta, ligado a la empresa, rotación y sin fugas', async () => {
  const hex = 'ab'.repeat(32);
  assert.ok(leerKek(hex) && leerKek('corta') === null);
  const l = crearLlavero({ kek: hex, version: '2' })!;
  const clave = 'sk-ficticia-0123456789abcdef';
  const c = await cifrarClave(l, 'tenant-a', clave);
  assert.ok(!c.cifrada.includes(clave) && c.kek_version === 2);
  assert.equal(await descifrarClave(l, 'tenant-a', c.cifrada, 2), clave);
  assert.equal(await descifrarClave(l, 'tenant-b', c.cifrada, 2), null, 'otra empresa no descifra');
  const otra = crearLlavero({ kek: 'cd'.repeat(32), version: '3', anteriores: `2:${hex}` })!;
  assert.equal(await descifrarClave(otra, 'tenant-a', c.cifrada, 2), clave, 'rotación: la anterior sigue sirviendo');
  assert.equal(await descifrarClave(crearLlavero({ kek: 'cd'.repeat(32), version: '2' })!, 'tenant-a', c.cifrada, 2), null, 'otra KEK no descifra');
  const c2 = await cifrarClave(l, 'tenant-a', clave);
  assert.notEqual(c.cifrada, c2.cifrada, 'IV distinto en cada cifrado');
  assert.ok(!limpiarSecretos(`fallo con ${clave} y AIzaSyABCDEFGHIJKLMNOPQRSTUV`, [clave]).match(/sk-ficticia|AIza/));
});
