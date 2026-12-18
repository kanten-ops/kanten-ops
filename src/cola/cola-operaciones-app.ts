// Montaje de la cola de operaciones del turno en la app: almacén IndexedDB y clave WebCrypto propios de cada persona
// (dos personas que comparten el teléfono no ven las pendientes de la otra). Solo en el cliente.
import { crearAlmacenLocal, crearClaveLocal } from "../plataforma/seleccion.ts";
import { crearBloqueoNavegador } from "../plataforma/bloqueo.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import { ColaOperaciones } from "./cola-operaciones.ts";
import { crearEjecutorTurno } from "./ejecutor-turno.ts";

const abiertas = new Map<string, ColaOperaciones>();

export function abrirColaOperaciones(cliente: ClienteOps, usuario: string): ColaOperaciones {
  let c = abiertas.get(usuario);
  if (!c) {
    c = ColaOperaciones.abrir({
      almacen: crearAlmacenLocal({ nombre: `ops-turno-${usuario}` }),
      clave: crearClaveLocal({ nombre: `ops-turno-claves-${usuario}`, idClave: "ops-turno-v1" }),
      bloqueo: crearBloqueoNavegador(),
      ejecutor: crearEjecutorTurno(cliente),
    });
    abiertas.set(usuario, c);
  }
  return c;
}
