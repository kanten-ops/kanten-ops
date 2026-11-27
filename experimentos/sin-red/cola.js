// Cola local de eventos sin red, sobre IndexedDB con Dexie. Experimento de la subetapa 1.4.
// Cada evento se cifra con AES-GCM y una clave no exportable que vive en la misma base. Un evento
// solo se marca como enviado cuando el servidor confirma, y reenviarlo es seguro porque el
// servidor responde «duplicado» por el event_id (el libro de la 1.2 hace lo mismo).
import Dexie from './vendor/dexie.mjs';

export function abrir(nombre = 'kanten-cola') {
  const db = new Dexie(nombre);
  db.version(1).stores({ eventos: 'event_id, estado, creado_en', claves: 'id' });
  return db;
}

async function clave(db) {
  let fila = await db.claves.get('principal');
  if (!fila) {
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    fila = { id: 'principal', k };
    await db.claves.put(fila);
  }
  return fila.k;
}

export async function crear(db, evento) {
  const k = await clave(db);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const texto = JSON.stringify(evento);
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(texto));
  await db.eventos.put({ event_id: evento.event_id, estado: 'pendiente', iv, datos, creado_en: performance.timeOrigin + performance.now(), intentos: 0 });
}

export async function contar(db) {
  const [pendientes, enviados] = await Promise.all([
    db.eventos.where('estado').equals('pendiente').count(),
    db.eventos.where('estado').equals('enviado').count()
  ]);
  return { pendientes, enviados };
}

// Sube los pendientes en orden de creación. Se detiene en el primer fallo de red. Un fallo de
// respuesta tras procesar (el servidor lo recibió, la confirmación se perdió) deja el evento
// pendiente, y el reintento recibe «duplicado».
export async function subir(db, url = '/ingerir') {
  const k = await clave(db);
  const lista = await db.eventos.where('estado').equals('pendiente').sortBy('creado_en');
  let enviados = 0, fallos = 0;
  for (const fila of lista) {
    try {
      const claro = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fila.iv }, k, fila.datos));
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: claro });
      const j = await r.json();
      if (r.ok && (j.estado === 'creado' || j.estado === 'duplicado')) {
        await db.eventos.update(fila.event_id, { estado: 'enviado', datos: null, iv: null });
        enviados++;
      } else {
        await db.eventos.update(fila.event_id, { intentos: fila.intentos + 1 });
        fallos++;
      }
    } catch {
      await db.eventos.update(fila.event_id, { intentos: fila.intentos + 1 });
      fallos++;
      break;
    }
  }
  return { enviados, fallos };
}

export function eventoDePrueba(i) {
  return { event_id: crypto.randomUUID(), origen: 'aparato', n: i, event_type: 'entrada', t_wall: new Date().toISOString() };
}
