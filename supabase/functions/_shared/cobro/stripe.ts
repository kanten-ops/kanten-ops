/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Cliente mínimo de la API REST de Stripe para las funciones de cobro. Sin SDK: solo fetch y
// WebCrypto, de modo que corre igual en Deno (Supabase Edge Functions) y en Node. Solo modo de
// prueba: rechaza claves de producción y se detiene si Stripe devuelve algo con livemode: true.
//
// La clave NO se escribe en el repositorio: la función la lee de sus secretos (STRIPE_SECRET_KEY).

export class ErrorStripe extends Error {
  status: number;
  tipo: string;
  codigo: string | undefined;
  constructor(status: number, tipo: string, message: string, codigo?: string) {
    super(message);
    this.name = 'ErrorStripe';
    this.status = status;
    this.tipo = tipo;
    this.codigo = codigo;
  }
}

export class CobroSinConfigurar extends Error {
  constructor(que: string) {
    super(`Cobro sin configurar: falta ${que}`);
    this.name = 'CobroSinConfigurar';
  }
}

export type Valor = string | number | boolean | null | undefined | Valor[] | { [k: string]: Valor };

/** Codifica un objeto anidado como Stripe espera: a[b][0][c]=valor. Ignora nulos e indefinidos. */
export function aFormulario(obj: Record<string, Valor>, prefijo = '', salida: [string, string][] = []): [string, string][] {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const clave = prefijo ? `${prefijo}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((x, i) => {
        if (x !== null && typeof x === 'object') aFormulario(x as Record<string, Valor>, `${clave}[${i}]`, salida);
        else if (x !== undefined && x !== null) salida.push([`${clave}[${i}]`, String(x)]);
      });
    } else if (typeof v === 'object') aFormulario(v as Record<string, Valor>, clave, salida);
    else salida.push([clave, String(v)]);
  }
  return salida;
}

export interface OpcionesStripe {
  clave: string | undefined;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  /** Fija la versión de la API (cabecera Stripe-Version), por ejemplo desde el secreto STRIPE_API_VERSION. Sin ella, la de la cuenta. */
  version?: string;
}

export interface ClienteStripe {
  get(ruta: string, params?: Record<string, Valor>): Promise<any>;
  post(ruta: string, params: Record<string, Valor>, idempotencia?: string): Promise<any>;
}

export function crearClienteStripe(o: OpcionesStripe): ClienteStripe {
  if (!o.clave) throw new CobroSinConfigurar('la clave secreta de Stripe (STRIPE_SECRET_KEY)');
  if (/^(sk|rk)_live_/.test(o.clave)) {
    throw new CobroSinConfigurar('una clave de prueba: este cobro solo trabaja en modo de prueba (clave de producción rechazada)');
  }
  if (!/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(o.clave)) throw new CobroSinConfigurar('una clave de prueba con formato sk_test_...');
  const f = o.fetchFn ?? fetch;
  const base = o.baseUrl ?? 'https://api.stripe.com';

  async function llamar(metodo: 'GET' | 'POST', ruta: string, params?: Record<string, Valor>, idem?: string): Promise<any> {
    const cuerpo = new URLSearchParams(params ? aFormulario(params) : []);
    const cab: Record<string, string> = { Authorization: `Bearer ${o.clave}` };
    if (o.version) cab['Stripe-Version'] = o.version;
    let url = base + ruta;
    const init: RequestInit = { method: metodo, headers: cab };
    if (metodo === 'GET') {
      if ([...cuerpo].length > 0) url += `?${cuerpo}`;
    } else {
      init.body = cuerpo;
      cab['Content-Type'] = 'application/x-www-form-urlencoded';
      if (idem) cab['Idempotency-Key'] = idem;
    }
    const r = await f(url, init);
    let j: any;
    try {
      j = await r.json();
    } catch {
      throw new ErrorStripe(r.status, 'respuesta_no_json', `Stripe devolvió una respuesta que no es JSON (HTTP ${r.status})`);
    }
    if (j?.livemode === true || (Array.isArray(j?.data) && j.data.some((x: any) => x?.livemode === true))) {
      throw new ErrorStripe(r.status, 'livemode', `DETENIDO: ${ruta} devolvió livemode: true. Este cobro solo trabaja en modo de prueba.`);
    }
    if (!r.ok) {
      const e = j?.error ?? {};
      throw new ErrorStripe(r.status, e.type ?? 'desconocido', e.message ?? `Error de Stripe (HTTP ${r.status})`, e.code);
    }
    return j;
  }

  return {
    get: (ruta, params) => llamar('GET', ruta, params),
    post: (ruta, params, idem) => llamar('POST', ruta, params, idem),
  };
}
